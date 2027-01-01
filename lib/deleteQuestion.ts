// lib/deleteQuestion.ts
//
// Pytanie o usunięcie z nazwą wpisu: „Usunąć „Faktura za grudzień”?”. Długa nazwa jest skracana, a cudzysłów w niej zamieniany na wewnętrzny.

const MAX_NAME = 60;

export function deleteQuestion(name: string | null | undefined, note?: string): string {
  const clean = (name ?? "").replace(/\s+/g, " ").replaceAll("„", "»").replaceAll("”", "«").trim();
  const shown = clean.length > MAX_NAME ? `${clean.slice(0, MAX_NAME - 1).trimEnd()}…` : clean;
  return `Usunąć ${shown ? `„${shown}”` : "ten wpis"}?${note ? ` ${note}` : ""}`;
}
