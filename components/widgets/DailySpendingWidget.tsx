// components/widgets/DailySpendingWidget.tsx
//
// Wydatki dnia – znacznik tylko do odczytu z paskiem względem limitu dziennego.

import React, { useMemo } from "react";
import { Coins } from "lucide-react";
import { getAppDate } from "@/lib/dateUtils";
import { useSettings } from "@/hooks/db/useSettings";
import { useBudgetCategories } from "@/hooks/db/useBudgetCategories";
import { useTransactions } from "@/hooks/db/useFinance";
import { dailySpending, formatPln } from "@/lib/finance";
import { WidgetChip } from "./WidgetShell";

interface DailySpendingFormProps {
  date?: string;
}

export default function DailySpendingWidget({ date }: Readonly<DailySpendingFormProps>) {
  const today = getAppDate();
  const targetDate = date ?? today;
  const year = Number(targetDate.slice(0, 4));
  const { settings } = useSettings();
  const { categories } = useBudgetCategories(year);
  const { transactions, loading } = useTransactions({ from: targetDate, to: targetDate });

  const selectedNames = useMemo(() => settings.daily_spending_categories ?? [], [settings.daily_spending_categories]);
  const total = dailySpending(transactions, targetDate, selectedNames, categories);

  if (loading) return null;
  const limit = settings.daily_spending_limit || 0;
  const percentage = limit > 0 ? Math.min(100, Math.max(0, (total / limit) * 100)) : 0;
  const isOverLimit = total > limit;

  return (
    <WidgetChip
      Icon={Coins}
      label="Wydatki dnia"
      value={formatPln(total)}
      progress={limit > 0 ? percentage : undefined}
      warn={limit > 0 && isOverLimit}
    />
  );
}
