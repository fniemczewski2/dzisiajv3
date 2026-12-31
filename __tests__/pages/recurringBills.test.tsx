// __tests__/pages/recurringBills.test.tsx

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { RecurringBill } from "@/types/finance";

const h = vi.hoisted(() => ({
  bills: [] as RecurringBill[],
  removeBill: vi.fn(async () => undefined),
}));

vi.mock("next/router", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/ui/SEO", () => ({ default: () => null }));
vi.mock("@/hooks/useQuickAction", () => ({ useQuickAction: () => undefined }));
vi.mock("@/hooks/useFocusTarget", () => ({
  useFocusTarget: () => undefined,
  focusElementId: (id: string) => `item-${id}`,
}));
vi.mock("@/hooks/db/useBudgetCategories", () => ({
  useBudgetCategories: () => ({ categories: [{ id: "c1", name: "Opłaty stałe" }], loading: false }),
}));
vi.mock("@/hooks/db/useFinance", () => ({
  useFinanceProfiles: () => ({ profiles: [] }),
  useRecurringBills: () => ({ bills: h.bills, loading: false, saveBill: vi.fn(), removeBill: h.removeBill }),
  useTransactions: () => ({ transactions: [], loading: false }),
  useCategoryNameMap: () => new Map([["c1", "Opłaty stałe"]]),
}));
vi.mock("@/hooks/db/useSettings", () => ({
  useSettings: () => ({ settings: { sort_bills: "date_asc" } }),
}));
// Atrapa sekcji: interesuje nas, co strona do niej przekazuje (filtr, miesiąc, otwarty formularz).
vi.mock("@/components/finance/RecurringBillsSection", () => ({
  default: ({
    bills,
    nextMonthLabel,
    editing,
  }: {
    bills: readonly RecurringBill[];
    nextMonthLabel: string;
    editing: RecurringBill | "new" | null;
  }) => (
    <div>
      <span>prognoza: {nextMonthLabel}</span>
      <span>formularz: {editing === "new" ? "nowy" : "zamknięty"}</span>
      {bills.map((b) => (
        <span key={b.id}>{b.name}</span>
      ))}
    </div>
  ),
}));

import RecurringBillsPage from "@/pages/bills/recurring";

const bill = (over: Partial<RecurringBill> = {}): RecurringBill => ({
  id: "b1",
  user_id: "u1",
  profile_id: null,
  name: "Prąd",
  amount: 120,
  currency: "PLN",
  amount_pln: 120,
  category_id: "c1",
  start_date: "2026-01-10",
  recurrence: { freq: "monthly", interval: 1, monthlyBy: "monthday" },
  active: true,
  ...over,
});

describe("widok rachunków cyklicznych", () => {
  beforeEach(() => {
    h.bills = [bill(), bill({ id: "b2", name: "Internet", amount: 70, active: false })];
    h.removeBill.mockClear();
  });

  it("przekazuje wszystkie reguły do sekcji", () => {
    render(<RecurringBillsPage />);
    expect(screen.getByText("Prąd")).toBeTruthy();
    expect(screen.getByText("Internet")).toBeTruthy();
  });

  it("wyszukiwarka zawęża reguły, z których liczy się też prognoza", () => {
    render(<RecurringBillsPage />);
    fireEvent.change(screen.getByLabelText("Szukaj rachunków…"), { target: { value: "inter" } });
    expect(screen.queryByText("Prąd")).toBeNull();
    expect(screen.getByText("Internet")).toBeTruthy();
  });

  it("filtr miesiąca przesuwa prognozę na kolejny miesiąc", () => {
    render(<RecurringBillsPage />);
    const before = screen.getByText(/^prognoza:/).textContent;
    fireEvent.click(screen.getByLabelText("Następny miesiąc"));
    expect(screen.getByText(/^prognoza:/).textContent).not.toBe(before);
  });

  it("przycisk dodawania wysyła sygnał do sekcji", () => {
    render(<RecurringBillsPage />);
    expect(screen.getByText(/^formularz:/).textContent).toBe("formularz: zamknięty");
    fireEvent.click(screen.getByLabelText("Dodaj"));
    expect(screen.getByText(/^formularz:/).textContent).toBe("formularz: nowy");
    // Otwarty formularz: „Dodaj” znika z nagłówka, jak w pozostałych modułach.
    expect(screen.queryByLabelText("Dodaj")).toBeNull();
  });

  it("filtr kategorii zawęża reguły", () => {
    h.bills = [bill(), bill({ id: "b3", name: "Karma", category_id: null })];
    render(<RecurringBillsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Bez kategorii (1)" }));
    expect(screen.queryByText("Prąd")).toBeNull();
    expect(screen.getByText("Karma")).toBeTruthy();
  });
});
