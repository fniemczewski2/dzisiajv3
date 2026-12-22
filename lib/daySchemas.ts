// lib/daySchemas.ts
//
// Kilka schematów może obejmować ten sam dzień tygodnia (np. „Zwykły
// czwartek” i „Czwartek z warsztatem”). Na dany dzień obowiązuje:
// 1) schemat wybrany ręcznie na planie dnia (albo „bez schematu”),
// 2) w przeciwnym razie schemat oznaczony jako domyślny dla tego dnia,
// 3) w przeciwnym razie pierwszy schemat obejmujący ten dzień.

import type { Schema } from "@/types/schemas";

/** undefined = brak ręcznego wyboru; null = „bez schematu”; string = id schematu. */
export type SchemaChoice = string | null | undefined;

export function schemasForWeekday(schemas: readonly Schema[], weekday: number): Schema[] {
  return schemas.filter((s) => s.days?.includes(weekday));
}

export function defaultSchemaFor(schemas: readonly Schema[], weekday: number): Schema | null {
  const candidates = schemasForWeekday(schemas, weekday);
  return candidates.find((s) => s.is_default) ?? candidates[0] ?? null;
}

export function resolveActiveSchema(schemas: readonly Schema[], weekday: number, choice: SchemaChoice): Schema | null {
  if (choice === null) return null;
  if (typeof choice === "string") {
    const chosen = schemas.find((s) => s.id === choice);
    if (chosen) return chosen; // usunięty schemat – wracamy do domyślnego
  }
  return defaultSchemaFor(schemas, weekday);
}

/** Pierwsza wolna nazwa kopii: „X (kopia)”, „X (kopia 2)”, … (bez względu na wielkość liter). */
export function uniqueCopyName(name: string, existingNames: readonly string[]): string {
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const base = name.trim();
  let candidate = `${base} (kopia)`;
  for (let n = 2; taken.has(candidate.toLowerCase()); n += 1) {
    candidate = `${base} (kopia ${n})`;
  }
  return candidate;
}

/**
 * Dane nowego schematu na podstawie istniejącego: te same dni i punkty planu,
 * świeże id punktów, bez znacznika „domyślny” (kopia nie przejmuje roli oryginału).
 */
export function buildSchemaCopy(schema: Schema, existingNames: readonly string[]): Schema {
  return {
    name: uniqueCopyName(schema.name, existingNames),
    days: [...(schema.days ?? [])],
    entries: (schema.entries ?? []).map((entry) => ({
      ...entry,
      ...(entry.id ? { id: crypto.randomUUID() } : {}),
    })),
  };
}
