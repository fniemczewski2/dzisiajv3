// lib/letterRecipients.ts
//
// Podpowiedzi adresatów pism: lista już użytych, od najczęstszych, filtrowana po dowolnym fragmencie
// bez względu na wielkość liter i polskie znaki.

import { nameKey } from "@/lib/prices/text";

const MAX_SUGGESTIONS = 8;

export function usedRecipients(letters: readonly { recipient: string }[]): string[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const { recipient } of letters) {
    const name = recipient.trim();
    if (!name) continue;
    const key = name.toLocaleLowerCase("pl");
    const entry = counts.get(key);
    if (entry) entry.count++;
    else counts.set(key, { name, count: 1 });
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "pl"))
    .map((e) => e.name);
}

/** Puste pole → najczęściej używani. Wartość już wpisana w całości nie jest podpowiadana. */
export function matchRecipients(used: readonly string[], query: string): string[] {
  const key = nameKey(query);
  if (!key) return used.slice(0, MAX_SUGGESTIONS);
  return used.filter((name) => nameKey(name) !== key && nameKey(name).includes(key)).slice(0, MAX_SUGGESTIONS);
}
