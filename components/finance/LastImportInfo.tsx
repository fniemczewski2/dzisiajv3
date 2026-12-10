// components/finance/LastImportInfo.tsx
//
// Data ostatniego importu wyciągu. Osobny komponent, bo TransactionsSection dostaje dane w propsach
// i nie sięga do bazy – dzięki temu da się go testować bez providerów.

import React from "react";
import { useLastCsvImport } from "@/hooks/db/useLastCsvImport";

export default function LastImportInfo() {
  const { lastImportAt } = useLastCsvImport();
  return (
    <p className="mb-3 text-xs text-text-secondary">
      {lastImportAt
        ? `Ostatni import wyciągu: ${new Date(lastImportAt).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}`
        : "Wyciąg nie był jeszcze importowany."}
    </p>
  );
}
