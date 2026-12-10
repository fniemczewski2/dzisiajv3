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
}));
vi.mock("@/components/finance/RecurringBillForm", () => ({ default: () => <div>Formularz rachunku</div> }));

import RecurringBillsPage from "@/pages/bills/recurring";

const bill = (over: Partial<RecurringBill> = {}): RecurringBill => ({
  id: "b1",
  user_id: "u1",
  profile_id: null,
  name: "Prąd",
  amount: 120,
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

  it("pokazuje wszystkie reguły, także wstrzymane", () => {
    render(<RecurringBillsPage />);
    expect(screen.getByText("Prąd")).toBeTruthy();
    expect(screen.getByText("Internet")).toBeTruthy();
    expect(screen.getByText("wstrzymany")).toBeTruthy();
  });

  it("wyszukiwanie filtruje po nazwie", () => {
    render(<RecurringBillsPage />);
    fireEvent.change(screen.getByLabelText("Szukaj rachunków…"), { target: { value: "inter" } });
    expect(screen.queryByText("Prąd")).toBeNull();
    expect(screen.getByText("Internet")).toBeTruthy();
  });

  it("usunięcie wywołuje removeBill z identyfikatorem reguły", () => {
    render(<RecurringBillsPage />);
    fireEvent.click(screen.getByLabelText("Usuń Prąd"));
    expect(h.removeBill).toHaveBeenCalledWith("b1");
  });

  it("przycisk dodawania otwiera formularz", () => {
    h.bills = [];
    render(<RecurringBillsPage />);
    fireEvent.click(screen.getByLabelText("Dodaj"));
    expect(screen.getByText("Formularz rachunku")).toBeTruthy();
  });
});
