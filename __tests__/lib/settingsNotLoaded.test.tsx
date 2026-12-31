// __tests__/lib/settingsNotLoaded.test.tsx
//
// Zapis ustawienia przed ich pobraniem (wejście prosto na Pocztę) nie może zastąpić ustawień domyślnymi.

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => {
  const state = { release: () => {}, upserts: [] as unknown[] };
  const table = {
    select: () => table,
    eq: () => table,
    abortSignal: () => table,
    maybeSingle: () =>
      new Promise((resolve) => {
        state.release = () => resolve({ data: { user_id: "u1", main_view: "day_view" }, error: null });
      }),
    upsert: (row: unknown) => {
      state.upserts.push(row);
      return Promise.resolve({ error: null });
    },
  };
  return {
    state,
    auth: { user: { id: "u1" }, loadingUser: false, supabase: { from: () => table } },
    toast: { toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), confirm: vi.fn() } },
  };
});

vi.mock("next/router", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/providers/AuthProvider", () => ({ useAuth: () => h.auth }));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => h.toast }));

import { SettingsProvider } from "@/providers/SettingsProvider";
import { useSettings } from "@/hooks/db/useSettings";

beforeEach(() => {
  h.state.upserts = [];
  vi.clearAllMocks();
});

describe("SettingsProvider – zapis przed pobraniem", () => {
  it("wysyła zmianę, ale czeka na ustawienia z bazy", async () => {
    const { result } = renderHook(() => useSettings(), {
      wrapper: ({ children }: { children: React.ReactNode }) => <SettingsProvider>{children}</SettingsProvider>,
    });
    let saving: Promise<unknown> = Promise.resolve();
    act(() => {
      saving = result.current.updateSettings({ mail_checked_on: "2026-12-31" }, { silent: true });
    });
    await waitFor(() => expect(h.state.upserts).toEqual([{ user_id: "u1", mail_checked_on: "2026-12-31" }]));
    expect(result.current.fetching).toBe(true);

    await act(async () => {
      h.state.release();
      await Promise.resolve();
      h.state.release();
      await saving;
    });
    await waitFor(() => expect(result.current.settings.main_view).toBe("day_view"));
    expect(h.toast.toast.success).not.toHaveBeenCalled();
  });
});
