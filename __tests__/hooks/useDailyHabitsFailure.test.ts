// __tests__/hooks/useDailyHabitsFailure.test.ts
//
// Nieudany odczyt nawyków nie może udawać pustego dnia: odhaczenie nadpisałoby w bazie wodę i pozostałe nawyki.

import { expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ upsert: vi.fn(async () => ({ error: null })), error: vi.fn() }));
const builder = () => {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "abortSignal"]) b[m] = () => b;
  b.maybeSingle = async () => ({ data: null, error: { message: "boom" } });
  b.upsert = h.upsert;
  return b;
};
const auth = { user: { id: "u1" }, supabase: { from: builder } };
const toastValue = { toast: { error: h.error } };
const retry = (fn: () => unknown) => fn();
vi.mock("@/providers/AuthProvider", () => ({ useAuth: () => auth }));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => toastValue }));
vi.mock("@/hooks/useRetry", () => ({ useRetry: () => retry }));

import { useDailyHabits } from "@/hooks/db/useDailyHabits";

it("po błędzie odczytu nic nie zapisuje", async () => {
  const { result } = renderHook(() => useDailyHabits("2027-01-01"));
  await waitFor(() => expect(h.error).toHaveBeenCalled());
  expect(result.current.habits).toBeNull();
  await act(async () => {
    await result.current.toggleHabit("pills");
    await result.current.updateWater(1);
  });
  expect(h.upsert).not.toHaveBeenCalled();
});
