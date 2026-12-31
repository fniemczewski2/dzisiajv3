// types/finance.ts
//
// Finanse (od 1.40): profile, rachunki stałe (zaplanowane, z regułą
// powtarzania) i transakcje (faktyczne wpływy/wydatki).

import type { Currency } from "@/lib/currency";
import type { RecurrenceRule } from "@/shared/recurrence";

export interface FinanceProfile {
  id: string;
  user_id: string;
  name: string;
  color: string | null;
  sort_order: number;
}

export interface RecurringBill {
  id: string;
  user_id: string;
  profile_id: string | null;
  name: string;
  /** Kwota w walucie rachunku. */
  amount: number;
  currency: Currency;
  /** Równowartość w złotych (kurs NBP z dnia terminu); to ona wchodzi do limitów i prognoz. */
  amount_pln: number;
  category_id: string | null;
  /** Pierwszy termin (yyyy-MM-dd). */
  start_date: string;
  /** null = rachunek jednorazowy. */
  recurrence: RecurrenceRule | null;
  active: boolean;
  /** Miesiące (yyyy-MM) oznaczone ręcznie jako opłacone, bez powiązanej transakcji. */
  paid_months?: string[] | null;
}

export type TransactionLinkStatus = "manual" | "suggested";

export interface Transaction {
  id: string;
  user_id: string;
  profile_id: string | null;
  date: string;
  /** Kwota w walucie operacji. */
  amount: number;
  currency: Currency;
  /** Równowartość w złotych (kurs średni NBP z dnia operacji); to ona wchodzi do limitów i budżetu. */
  amount_pln: number;
  is_income: boolean;
  description: string;
  category_id: string | null;
  recurring_bill_id: string | null;
  link_status: TransactionLinkStatus | null;
  /** „shortcut” – automatyzacja Apple Pay w Skrótach iOS (pages/api/finance/shortcut.ts). */
  source: "manual" | "csv" | "legacy" | "shortcut";
  import_key: string | null;
  /** Kategoria „Do zwrotu”: od kogo spodziewany jest zwrot (puste dla pozostałych kategorii). */
  refund_from?: string | null;
}

export type NewTransaction = Omit<Transaction, "id" | "user_id">;
