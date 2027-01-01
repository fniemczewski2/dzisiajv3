// __tests__/lib/shares.test.ts
//
// Zakres udostępnienia: cała lista, folder z podfolderami, pojedynczy wpis.

import { describe, expect, it } from "vitest";
import { shareCovers, sharingPeople } from "@/lib/shares";
import type { ContentShare, ShareSubject } from "@/types/shares";

const note = (folder: string | null): ShareSubject => ({ scope: "item", target: "7", label: "Notatka", folder });
const folder = (target: string): ShareSubject => ({ scope: "folder", target, label: target });

describe("shareCovers", () => {
  it("cała lista obejmuje folder i wpis", () => {
    const all = { scope: "all", target: "" } as const;
    expect(shareCovers(all, folder("Studia"))).toBe(true);
    expect(shareCovers(all, note(null))).toBe(true);
  });

  it("folder obejmuje podfoldery i ich notatki, ale nie folder o podobnej nazwie ani całą listę", () => {
    const studies = { scope: "folder", target: "Studia" } as const;
    expect(shareCovers(studies, folder("Studia/Praca"))).toBe(true);
    expect(shareCovers(studies, note("Studia/Praca"))).toBe(true);
    expect(shareCovers(studies, note("Studia2"))).toBe(false);
    expect(shareCovers(studies, note(null))).toBe(false);
    expect(shareCovers(studies, { scope: "all", target: "", label: "" })).toBe(false);
  });

  it("wpis obejmuje tylko siebie", () => {
    expect(shareCovers({ scope: "item", target: "7" }, note(null))).toBe(true);
    expect(shareCovers({ scope: "item", target: "8" }, note(null))).toBe(false);
  });
});

it("kilka udostępnień jednej osoby to jedna pozycja na liście", () => {
  const share = (id: string, user_id: string, email: string) => ({ id, user_id, email }) as ContentShare;
  expect(
    sharingPeople([share("1", "j", "jan@x.pl"), share("2", "a", "anna@x.pl"), share("3", "j", "jan@x.pl")])
  ).toEqual([
    { id: "a", email: "anna@x.pl" },
    { id: "j", email: "jan@x.pl" },
  ]);
});
