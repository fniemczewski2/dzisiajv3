// lib/planGaps.ts
//
// Grupowanie godzin planu dnia: co najmniej dwie kolejne puste godziny tworzą jedną przerwę („wolne”).

export type PlanRow = { kind: "hour"; key: string } | { kind: "gap"; key: string; end: string; hours: string[] };

const hourOf = (key: string) => Number(key.slice(0, 2));
const label = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

export function planRows(plan: Readonly<Record<string, readonly unknown[]>>): PlanRow[] {
  const rows: PlanRow[] = [];
  let empty: string[] = [];
  const flush = () => {
    if (empty.length >= 2) {
      rows.push({ kind: "gap", key: empty[0], end: label(hourOf(empty.at(-1) as string) + 1), hours: empty });
    } else {
      rows.push(...empty.map((key) => ({ kind: "hour" as const, key })));
    }
    empty = [];
  };

  for (const key of Object.keys(plan).sort((a, b) => a.localeCompare(b))) {
    const isEmpty = plan[key].length === 0;
    const last = empty.at(-1);
    if (!isEmpty || (last && hourOf(key) !== hourOf(last) + 1)) flush();
    if (isEmpty) empty.push(key);
    else rows.push({ kind: "hour", key });
  }
  flush();
  return rows;
}
