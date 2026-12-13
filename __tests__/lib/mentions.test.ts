// __tests__/lib/mentions.test.ts

import { describe, it, expect } from "vitest";
import { findMentions, fromObsidianLinks, obsidianTag, splitMentions, toObsidianLinks } from "@/lib/mentions";
import { pickCandidate, resolveMention } from "@/lib/mentionTargets";

describe("findMentions", () => {
  it("rozpoznaje osoby, zadania i rachunki; podkreślenie = spacja", () => {
    expect(findMentions("Zadzwoń do @Anna_Nowak w sprawie !Wniosek_o_dotację i $Prąd.")).toEqual([
      { kind: "person", name: "Anna Nowak", raw: "@Anna_Nowak", index: 11 },
      { kind: "task", name: "Wniosek o dotację", raw: "!Wniosek_o_dotację", index: 33 },
      { kind: "bill", name: "Prąd", raw: "$Prąd", index: 54 },
    ]);
  });

  it("pomija e-mail, kwotę, wykrzyknik po słowie i osadzenie Obsidiana", () => {
    expect(findMentions("jan@example.pl kosztuje $100, Uwaga!Test, ![[obraz.png]]")).toEqual([]);
  });

  it("splitMentions zachowuje cały tekst", () => {
    const text = "Przed @Jan i po.";
    const joined = splitMentions(text)
      .map((p) => (p.type === "text" ? p.text : p.mention.raw))
      .join("");
    expect(joined).toBe(text);
  });
});

describe("Obsidian", () => {
  it("eksport do [[…]] i powrót przy imporcie", () => {
    const out = toObsidianLinks("Spotkanie z @Anna_Nowak, potem !Raport_roczny");
    expect(out.text).toBe("Spotkanie z [[Anna Nowak]], potem [[Raport roczny]]");
    expect(out.links).toEqual(["osoba:Anna Nowak", "zadanie:Raport roczny"]);
    expect(out.tags).toEqual(["osoba", "zadanie"]);
    expect(fromObsidianLinks(out.text, out.links)).toBe("Spotkanie z @Anna_Nowak, potem !Raport_roczny");
  });

  it("link spoza listy zostaje bez zmian", () => {
    expect(fromObsidianLinks("[[Inna notatka]]", ["osoba:Anna"])).toBe("[[Inna notatka]]");
  });

  it("obsidianTag: bez spacji i samych cyfr", () => {
    expect(obsidianTag("Fundacje Zapłon")).toBe("fundacje-zapłon");
    expect(obsidianTag("2026")).toBeNull();
    expect(obsidianTag("")).toBeNull();
  });
});

describe("pickCandidate", () => {
  it("przy powtórzonej nazwie wygrywa najmłodszy wpis", () => {
    const list = [
      { id: "stary", label: "Prąd", createdAt: "2026-01-10T00:00:00+00" },
      { id: "nowy", label: "Prąd", createdAt: "2026-11-02T00:00:00+00" },
      { id: "bez-daty", label: "Prąd", createdAt: null },
    ];
    expect(pickCandidate("Prąd", list)).toBe("nowy");
  });

  it("zakończony wpis przegrywa z nowszym, ale też ze starszym niezakończonym", () => {
    const list = [
      { id: "done-nowy", label: "Raport", done: true, createdAt: "2026-11-02T00:00:00+00" },
      { id: "open-stary", label: "Raport", done: false, createdAt: "2026-01-02T00:00:00+00" },
    ];
    expect(pickCandidate("Raport", list)).toBe("open-stary");
  });

  it("dokładna nazwa przed prefiksową, niezakończone przed zakończonymi", () => {
    const list = [
      { id: "1", label: "Raport roczny 2025", done: false },
      { id: "2", label: "Raport roczny", done: true },
      { id: "3", label: "raport roczny", done: false },
    ];
    expect(pickCandidate("Raport roczny", list)).toBe("3");
    expect(pickCandidate("Brak", list)).toBeNull();
  });
});

describe("resolveMention dla rachunków", () => {
  /** Atrapa: dwie tabele, każda ze swoją listą wyników. */
  function fakeSupabase(recurring: unknown[], transactions: unknown[]) {
    return {
      from(table: string) {
        const data = table === "recurring_bills" ? recurring : transactions;
        const chain = {
          select: () => chain,
          ilike: () => chain,
          order: () => chain,
          limit: async () => ({ data, error: null }),
        };
        return chain;
      },
    } as unknown as Parameters<typeof resolveMention>[0];
  }

  it("rachunek cykliczny prowadzi na stronę płatności cyklicznych", async () => {
    const supabase = fakeSupabase([{ id: "r1", name: "Prąd", active: true, created_at: "2026-01-01T10:00:00+00" }], []);
    expect(await resolveMention(supabase, "bill", "Prąd")).toEqual({ id: "r1", href: "/bills/recurring" });
  });

  it("rachunek jednorazowy (transakcja) prowadzi na stronę finansów", async () => {
    const supabase = fakeSupabase([], [{ id: "t1", description: "Prąd", created_at: "2026-02-01T10:00:00+00" }]);
    expect(await resolveMention(supabase, "bill", "Prąd")).toEqual({ id: "t1", href: "/bills" });
  });

  it("przy tej samej nazwie wygrywa nowszy wpis, niezależnie od tabeli", async () => {
    const supabase = fakeSupabase(
      [{ id: "r1", name: "Prąd", active: true, created_at: "2026-01-01T10:00:00+00" }],
      [{ id: "t1", description: "Prąd", created_at: "2026-03-01T10:00:00+00" }]
    );
    expect(await resolveMention(supabase, "bill", "Prąd")).toEqual({ id: "t1", href: "/bills" });
  });

  it("brak dopasowania daje null", async () => {
    expect(await resolveMention(fakeSupabase([], []), "bill", "Woda")).toBeNull();
  });
});
