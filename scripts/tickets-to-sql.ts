// scripts/tickets-to-sql.ts
//
// Jednorazowy import biletów PKP Intercity z folderu PDF: generuje SQL do Supabase SQL Editor.
// Pierwszeństwo mają dane z bazy – bilet uzupełnia tylko puste pola i dodaje brakujące przejazdy.
// Skrypt sam nie łączy się z bazą. Użycie: npx tsx scripts/tickets-to-sql.ts <folder z PDF> <user_id>

import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { extractPdfText } from "@/lib/server/ticketPdf";
import { extractTicketQr } from "@/lib/server/ticketQr";
import { fillLegDistances, type DistanceTicket } from "@/lib/ticketDistances";
import { parseTicketLegs, ticketDateToIso } from "@/lib/ticketParser";

/** Kolejność kolumn tabeli tymczasowej i wierszy VALUES. */
const COLUMNS = [
  "date",
  "train_number",
  "train_name",
  "departure_time",
  "planned_arrival",
  "from_station",
  "to_station",
  "wagon",
  "seat",
  "distance_km",
  "qr_payload",
  "qr_format",
] as const;
type Row = Record<(typeof COLUMNS)[number], string | number | null>;

const digits = (value: unknown) => String(value).replaceAll(/\D/g, "");

/** Pociąg danego dnia. Jedna podróż może mieć w nim kilka biletów na kolejne odcinki. */
const trainKey = (r: Row) => `${r.date}|${digits(r.train_number)}`;

/** Literał SQL; pusty tekst zapisujemy jako NULL. Postgres nie przyjmuje znaku NUL w kolumnie text. */
function literal(value: string | number | null): string {
  if (typeof value === "number") return String(value);
  if (!value || value.includes("\u0000")) return "null";
  return `'${value.replaceAll("'", "''")}'`;
}

/** Godzina odjazdu → godzina przyjazdu (parser aplikacji przyjazdu nie zwraca). */
function arrivals(text: string): Map<string, string> {
  const flat = text.replaceAll(/\s+/g, " ");
  const pattern = /Godzina odjazdu[^0-9]{0,40}(\d{2}:\d{2})[^0-9]{0,10}(\d{2}:\d{2})/g;
  return new Map([...flat.matchAll(pattern)].map((m) => [m[1], m[2]]));
}

type Ticket = DistanceTicket & { legs: (Row & DistanceTicket["legs"][number])[] };

/** Odległość taryfowa całego biletu (parser aplikacji podaje ją tylko dla biletu bez przesiadki). */
function totalKm(text: string): number | null {
  const match = /Odległość\s+taryfowa\D{0,20}?(\d{1,4})\s*km/i.exec(text.replaceAll(/\s+/g, " "));
  return match ? Number(match[1]) || null : null;
}

async function readTicket(path: string, name: string, warnings: string[]): Promise<Ticket | null> {
  const pdf = await readFile(path);
  // pdfjs przejmuje bufor, więc każdy odczyt dostaje własną kopię.
  const text = await extractPdfText(Buffer.from(pdf));
  const legs = parseTicketLegs(text).filter((l) => ticketDateToIso(l.date) && l.departureTime && l.trainNumber);
  if (legs.length === 0) {
    warnings.push(`${path}: nie rozpoznano biletu`);
    return null;
  }
  const code = await extractTicketQr(Buffer.from(pdf));
  if (!code) warnings.push(`${path}: nie odczytano kodu biletu`);
  else if (code.payload.includes("\u0000")) warnings.push(`${path}: kod zawiera znak NUL, pominięty`);
  const usableCode = code && !code.payload.includes("\u0000") ? code : null;
  const arrival = arrivals(text);
  const rows = legs.map((leg) => ({
    date: ticketDateToIso(leg.date),
    train_number: leg.trainNumber,
    train_name: leg.trainName,
    departure_time: leg.departureTime,
    planned_arrival: arrival.get(leg.departureTime) ?? null,
    from_station: leg.from,
    to_station: leg.to,
    wagon: leg.wagon,
    seat: leg.seat,
    distance_km: leg.distanceKm,
    qr_payload: usableCode?.payload ?? null,
    qr_format: usableCode?.format ?? null,
  }));
  return { name, totalKm: totalKm(text), legs: rows };
}

function buildSql(rows: Row[], userId: string): { preview: string; apply: string } {
  const user = literal(userId);
  const legsPerTrain = new Map<string, number>();
  for (const r of rows) legsPerTrain.set(trainKey(r), (legsPerTrain.get(trainKey(r)) ?? 0) + 1);
  const values = rows
    .map((r) => {
      const cells = COLUMNS.map((c) => {
        if (c === "date") return `${literal(r[c])}::date`;
        if (c === "distance_km") return `${literal(r[c])}::integer`;
        return `${literal(r[c])}::text`;
      });
      return `  (${cells.join(", ")}, ${legsPerTrain.get(trainKey(r)) === 1})`;
    })
    .join(",\n");
  // Ten sam przejazd: dzień i cyfry numeru pociągu („IC 3600” = „3600”). Gdy bilety obejmują kilka
  // odcinków tego pociągu, musi się też zgadzać godzina odjazdu albo stacja początkowa.
  const same = `u.user_id = ${user} and u.date = t.date
  and regexp_replace(u.train_number, '\\D', '', 'g') = regexp_replace(t.train_number, '\\D', '', 'g')
  and (t.single_leg or u.departure_time = t.departure_time or lower(u.from_station) = lower(t.from_station))`;
  const source = `(values\n${values}\n) as t (${COLUMNS.join(", ")}, single_leg)`;

  const preview = `select t.date, t.train_number, t.departure_time, t.from_station, t.to_station,
  case when u.id is null then 'nowy' else 'uzupełnienie' end as akcja,
  u.departure_time as godzina_w_bazie, u.wagon as wagon_w_bazie, u.seat as miejsce_w_bazie, u.final_delay
from ${source}
left join public.user_trains u on ${same}
order by t.date, t.departure_time;
`;

  const text = (c: string) => `  ${c} = coalesce(nullif(u.${c}, ''), t.${c})`;
  // Kopia przed zmianami, poza schematem public (niedostępna przez API). Ponowny import jej nie nadpisuje.
  const apply = `begin;

create schema if not exists backup;
create table if not exists backup.user_trains_przed_importem as select * from public.user_trains;

create temp table t on commit drop as
select * from ${source};

update public.user_trains u set
${["train_name", "planned_arrival", "from_station", "to_station", "wagon", "seat", "qr_payload", "qr_format"].map(text).join(",\n")},
  distance_km = coalesce(u.distance_km, t.distance_km)
from t
where ${same};

insert into public.user_trains (user_id, ${COLUMNS.join(", ")})
select ${user}, ${COLUMNS.map((c) => `t.${c}`).join(", ")}
from t
where not exists (select 1 from public.user_trains u where ${same});

commit;
`;
  return { preview, apply };
}

async function main() {
  const [folder, userId] = process.argv.slice(2);
  if (!folder || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(userId ?? "")) {
    throw new Error("Użycie: npx tsx scripts/tickets-to-sql.ts <folder z PDF> <user_id>");
  }
  const files = (await readdir(folder)).filter((f) => f.toLowerCase().endsWith(".pdf")).sort();
  const warnings: string[] = [];
  const tickets: Ticket[] = [];
  for (const file of files) {
    const ticket = await readTicket(join(folder, file), file, warnings);
    if (ticket) tickets.push(ticket);
  }
  warnings.push(...fillLegDistances(tickets));

  const rides = new Map<string, Row>();
  const sources = new Map<string, string>();
  for (const ticket of tickets) {
    for (const row of ticket.legs) {
      const key = `${trainKey(row)}|${row.departure_time}`;
      // Dwa bilety na ten sam odcinek (np. po wymianie miejsca) – jeden wpis, do ręcznego sprawdzenia.
      if (rides.has(key)) warnings.push(`${ticket.name}: drugi bilet na ${key}, użyty ${sources.get(key)}`);
      else {
        rides.set(key, row);
        sources.set(key, ticket.name);
      }
    }
  }
  if (rides.size === 0) throw new Error(`Brak biletów w ${folder}\n${warnings.join("\n")}`);

  const { preview, apply } = buildSql([...rides.values()], userId);
  await writeFile(join(folder, "1-podglad.sql"), preview, "utf8");
  await writeFile(join(folder, "2-import.sql"), apply, "utf8");
  console.log(`Pliki PDF: ${files.length}, przejazdy: ${rides.size}. SQL zapisany w ${folder}`);
  if (warnings.length > 0) console.log(`Do sprawdzenia:\n- ${warnings.join("\n- ")}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
