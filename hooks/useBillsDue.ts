// hooks/useBillsDue.ts
//
// Rachunki na dziś i zaległe dla obu briefingów. „Zaległy” znaczy: nie ma powiązanej płatności, więc wolno to
// stwierdzić tylko na świeżych danych. Aplikacja otwarta z pamięci (IndexedDB) albo wznowiona następnego dnia ma
// stan sprzed płatności dodanej na innym urządzeniu – do czasu pobrania zwracamy null zamiast fałszywej zaległości.

import { useEffect, useMemo, useState } from "react";
import { QUERY_STALE_MS } from "@/config/timing";
import { useRecurringBills, useTransactions } from "@/hooks/db/useFinance";
import { useLatestRef } from "@/hooks/useLatestRef";
import { billsDue, type BillsDue } from "@/lib/dailyBrief";
import { monthRange } from "@/lib/finance";

export function useBillsDue(today: string): BillsDue | null {
  const { bills, updatedAt: billsAt, fetchBills } = useRecurringBills();
  const { transactions, updatedAt: transactionsAt, fetchTransactions } = useTransactions(monthRange(today.slice(0, 7)));
  /** Chwila otwarcia, powrotu do aplikacji lub odzyskania sieci. */
  const [shownAt, setShownAt] = useState(() => Date.now());

  const isFresh = (updatedAt: number, since: number) => updatedAt >= since - QUERY_STALE_MS;
  // Przy otwarciu nieaktualne zapytania pobierają się same; powrót do aplikacji tego nie robi.
  const refreshRef = useLatestRef((since: number) => {
    if (!isFresh(billsAt, since)) void fetchBills();
    if (!isFresh(transactionsAt, since)) void fetchTransactions();
  });

  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState !== "visible") return;
      const since = Date.now();
      setShownAt(since);
      refreshRef.current(since);
    };
    document.addEventListener("visibilitychange", onReturn);
    globalThis.addEventListener("online", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      globalThis.removeEventListener("online", onReturn);
    };
  }, [refreshRef]);

  const fresh = isFresh(billsAt, shownAt) && isFresh(transactionsAt, shownAt);
  return useMemo(() => (fresh ? billsDue(bills, transactions, today) : null), [fresh, bills, transactions, today]);
}
