// __tests__/hooks/useBillsDue.test.ts
//
// Briefing nie zgłasza zaległości na nieodświeżonych danych: pamięć sprzed płatności, powrót następnego dnia.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useBillsDue } from "@/hooks/useBillsDue";

const MORNING = new Date("2026-12-31T08:00:00+01:00").getTime();
const EVENING_BEFORE = MORNING - 12 * 60 * 60_000;

const h = vi.hoisted(() => ({
  billsAt: 0,
  transactionsAt: 0,
  transactions: [] as unknown[],
  fetchBills: vi.fn(),
  fetchTransactions: vi.fn(),
}));
const bill = {
  id: "b1",
  name: "Mieszkanie",
  amount: 100,
  active: true,
  start_date: "2026-01-10",
  recurrence: { freq: "monthly", interval: 1 },
};
const payment = { recurring_bill_id: "b1", date: "2026-12-10", amount: 100, amount_pln: 100 };

vi.mock("@/hooks/db/useFinance", () => ({
  useRecurringBills: () => ({ bills: [bill], updatedAt: h.billsAt, fetchBills: h.fetchBills }),
  useTransactions: () => ({
    transactions: h.transactions,
    updatedAt: h.transactionsAt,
    fetchTransactions: h.fetchTransactions,
  }),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(MORNING);
  h.transactions = [];
  h.fetchBills.mockClear();
  h.fetchTransactions.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("useBillsDue", () => {
  it("transakcje z pamięci sprzed płatności: brak wyniku, po pobraniu rachunek opłacony", () => {
    h.billsAt = MORNING;
    h.transactionsAt = EVENING_BEFORE;
    const { result, rerender } = renderHook(() => useBillsDue("2026-12-31"));
    expect(result.current).toBeNull();

    h.transactions = [payment];
    h.transactionsAt = MORNING + 300;
    rerender();
    expect(result.current).toEqual({ dueToday: [], overdue: [] });
  });

  it("świeże dane bez płatności: rachunek jest zaległy", () => {
    h.billsAt = h.transactionsAt = MORNING;
    const { result } = renderHook(() => useBillsDue("2026-12-31"));
    expect(result.current?.overdue.map((b) => b.id)).toEqual(["b1"]);
  });

  it("powrót do aplikacji po dłuższym czasie pobiera dane i wstrzymuje wynik", () => {
    h.billsAt = h.transactionsAt = MORNING;
    const { result } = renderHook(() => useBillsDue("2026-12-31"));
    vi.setSystemTime(MORNING + 60 * 60_000);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(h.fetchBills).toHaveBeenCalledOnce();
    expect(h.fetchTransactions).toHaveBeenCalledOnce();
    expect(result.current).toBeNull();
  });
});
