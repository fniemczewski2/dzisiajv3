// lib/amountUtils.ts

export function isValidAmountInput(raw: string): boolean {
  return /^\d*(?:[.,]\d*)?$/.test(raw);
}

export function parseAmountInput(raw: string): number {
  const parsed = Number.parseFloat(raw.replace(",", "."));
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Kwota po polsku: przecinek dziesiętny, bez waluty („2630,00”). */
export function formatAmount(value: number, digits = 2): string {
  return value.toLocaleString("pl-PL", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Kwota wpisana w polu: przyjmuje przecinek, kropkę i spacje; puste lub nieczytelne pole = 0. */
export function parseAmount(raw: string | null | undefined): number {
  const value = Number((raw ?? "").replaceAll(/\s/g, "").replace(",", "."));
  return Number.isFinite(value) ? value : 0;
}

/** Wartość do pola formularza: kropka zamieniona na przecinek. */
export function toAmountInput(value: number | string | null | undefined): string {
  return String(value ?? "").replace(".", ",");
}
