// __tests__/components/RecurringBillsPaid.test.tsx
//
// Oznaczanie rachunku jako opłaconego bez transakcji: przycisk przy nieopłaconym, zdjęcie oznaczenia,
// brak obu przy płatności powiązanej.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import RecurringBillsSection from "@/components/finance/RecurringBillsSection";
import type { RecurringBill, Transaction } from "@/types/finance";

vi.mock("@/components/finance/RecurringBillForm", () => ({ default: () => null }));

const onMarkPaid = vi.fn();
const bill = {
  id: "b1",
  user_id: "u1",
  profile_id: null,
  name: "Prąd",
  amount: 120,
  currency: "PLN",
  amount_pln: 120,
  category_id: null,
  start_date: "2026-01-10",
  recurrence: { freq: "monthly", interval: 1 },
  active: true,
} as RecurringBill;

const show = (paid_months: string[], transactions: Partial<Transaction>[] = []) =>
  render(
    <RecurringBillsSection
      bills={[{ ...bill, paid_months }]}
      monthKey="2026-02"
      monthLabel="luty 2026"
      nextMonthLabel="marzec 2026"
      transactions={transactions as Transaction[]}
      categories={[]}
      profiles={[]}
      profileId={null}
      onSave={vi.fn()}
      onRemove={vi.fn()}
      onMarkPaid={onMarkPaid}
      editing={null}
      onEditingChange={vi.fn()}
    />
  );

beforeEach(() => onMarkPaid.mockClear());

describe("oznaczanie rachunku jako opłaconego", () => {
  it("nieopłacony ma przycisk „Opłacony”", () => {
    show([]);
    fireEvent.click(screen.getByRole("button", { name: "Oznacz jako opłacony: Prąd" }));
    expect(onMarkPaid).toHaveBeenCalledWith("b1", true);
  });

  it("oznaczony pokazuje status i pozwala zdjąć oznaczenie", () => {
    show(["2026-02"]);
    expect(screen.getByText("Status: zapłacony")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Zdejmij oznaczenie opłacenia: Prąd" }));
    expect(onMarkPaid).toHaveBeenCalledWith("b1", false);
  });

  it("płatność powiązana: bez przycisków oznaczania", () => {
    show(["2026-02"], [{ recurring_bill_id: "b1", date: "2026-02-10", amount: 120, amount_pln: 120 }]);
    expect(screen.queryByRole("button", { name: /opłac/i })).toBeNull();
  });
});
