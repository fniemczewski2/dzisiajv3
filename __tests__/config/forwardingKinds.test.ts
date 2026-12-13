// __tests__/config/forwardingKinds.test.ts
//
// Rodzaje adresów przekierowań żyją w dwóch miejscach: w typie `ForwardingKind` i w ograniczeniu `check`
// na kolumnie `kind`. Rozjazd kończy się błędem zapisu dopiero na produkcji (tak było z rodzajem „letters”),
// więc test porównuje oba źródła.

import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isForwardingKind } from "@/lib/mail/forwarding";

const SQL_DIR = join(import.meta.dirname, "..", "..", "supabase", "sql");
const KINDS = ["mail", "tickets", "letters"];

/** Ostatnia (najnowsza) definicja ograniczenia na kolumnę kind w datowanych skryptach SQL. */
function latestKindConstraint(): string {
  const files = readdirSync(SQL_DIR)
    .filter((name) => name.endsWith(".sql"))
    .sort();

  let found = "";
  for (const name of files) {
    const sql = readFileSync(join(SQL_DIR, name), "utf8");
    for (const match of sql.matchAll(
      /mail_forwarding_addresses_kind_check[\s\S]{0,120}?check \(kind in \(([^)]*)\)/g
    )) {
      found = match[1];
    }
  }
  return found;
}

describe("rodzaje adresów przekierowań", () => {
  it("typ i ograniczenie w bazie wymieniają te same rodzaje", () => {
    const constraint = latestKindConstraint();
    expect(constraint).not.toBe("");

    const inSql = [...constraint.matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort();
    expect(inSql).toEqual([...KINDS].sort());
  });

  it("każdy rodzaj z ograniczenia przechodzi walidację typu", () => {
    for (const kind of KINDS) expect(isForwardingKind(kind)).toBe(true);
    expect(isForwardingKind("inne")).toBe(false);
  });
});
