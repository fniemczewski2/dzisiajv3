// lib/billSplit.ts
//
// Podział kosztów między dwie osoby i tekst podziału do wysłania (schowek, udostępnianie, e-mail).
// Wiadomość zawiera wyłącznie kwoty i procenty; dochody netto nie są jej częścią.

import { formatAmount } from "@/lib/amountUtils";

export const BILL_SPLIT_SUBJECT = "Podział kosztów mieszkania";

export interface BillSplitSummary {
  total: number;
  share1: number;
  share2: number;
}

const money = (value: number): string => `${formatAmount(value)} zł`;

/** Procent w tej samej postaci, jaka jest pokazana w kalkulatorze (zaokrąglenie do pełnych). */
const percent = (share: number, total: number): string => ((share / total) * 100 || 0).toFixed(0);

export function formatBillSplit(summary: BillSplitSummary): string {
  return [
    BILL_SPLIT_SUBJECT,
    `Suma kosztów: ${money(summary.total)}`,
    `Osoba 1: ${money(summary.share1)} (${percent(summary.share1, summary.total)}%)`,
    `Osoba 2: ${money(summary.share2)} (${percent(summary.share2, summary.total)}%)`,
  ].join("\n");
}

/** Link `mailto:` z tematem i treścią; wiadomość wysyła użytkownik we własnym kliencie poczty. */
export function buildMailtoHref(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const clampPercent = (value: number): number => Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));

export interface BillSplitInput {
  total: number;
  netIncome1: number;
  netIncome2: number;
  /** Jaka część kwoty dzieli się po równo (0–100); reszta idzie proporcjonalnie do dochodu netto. */
  equalPercent: number;
  /**
   * Największa dopuszczalna różnica między osobami, w procentach całej kwoty; null – bez ograniczenia.
   * Po przekroczeniu udziały są ściągane ku połowie tak, żeby różnica wyniosła dokładnie tyle, ile limit.
   */
  maxDifferencePercent: number | null;
}

export interface BillSplitResult {
  share1: number;
  share2: number;
  /** true, gdy limit różnicy zmienił wynik wyliczony z dochodów. */
  capped: boolean;
}

/**
 * Podział kwoty: część po równo, reszta proporcjonalnie do dochodów netto, z opcjonalnym limitem różnicy.
 * Przy zerowych dochodach obu osób całość dzieli się po równo – inaczej proporcja byłaby nieokreślona.
 */
export function splitBill(input: BillSplitInput): BillSplitResult {
  const { total, netIncome1, netIncome2, equalPercent, maxDifferencePercent } = input;
  const equalPart = total * (clampPercent(equalPercent) / 100);
  const proportionalPart = total - equalPart;
  const income = Math.max(0, netIncome1) + Math.max(0, netIncome2);

  const proportional1 = income > 0 ? proportionalPart * (Math.max(0, netIncome1) / income) : proportionalPart / 2;
  let share1 = equalPart / 2 + proportional1;
  let share2 = total - share1;
  let capped = false;

  if (maxDifferencePercent !== null) {
    // Limit liczony od wartości bezwzględnej sumy – przy nadpłacie większej niż koszty suma bywa ujemna.
    const maxDifference = Math.abs(total) * (clampPercent(maxDifferencePercent) / 100);
    const difference = share1 - share2;
    if (Math.abs(difference) - maxDifference > 1e-9) {
      const sign = difference > 0 ? 1 : -1;
      share1 = total / 2 + (sign * maxDifference) / 2;
      share2 = total - share1;
      capped = true;
    }
  }

  return { share1, share2, capped };
}
