// __tests__/lib/rejectShared.test.ts

import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rejectSharedItem } from "@/lib/rejectShared";
import { getUserIdByEmail, ShareNotAllowedError } from "@/lib/share";

const toast = (confirmed: boolean) => ({
  confirm: vi.fn().mockResolvedValue(confirmed),
  success: vi.fn(),
  error: vi.fn(),
});
const client = (data: unknown) => {
  const rpc = vi.fn().mockResolvedValue({ data, error: null });
  return { rpc, supabase: { rpc } as unknown as SupabaseClient };
};

describe("rejectSharedItem", () => {
  it("po potwierdzeniu woła bazę", async () => {
    const { rpc, supabase } = client(true);
    await expect(rejectSharedItem({ supabase, toast: toast(true), kind: "task", id: "7" })).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith("reject_shared_item", { p_kind: "task", p_id: "7" });
  });

  it("bez potwierdzenia nic nie zmienia", async () => {
    const { rpc, supabase } = client(true);
    await expect(rejectSharedItem({ supabase, toast: toast(false), kind: "event", id: "x" })).resolves.toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("udostępnienie bez wzajemnego zaufania", () => {
  it("zgłasza błąd zamiast zapisać wpis jako prywatny", async () => {
    await expect(getUserIdByEmail("a@x.pl", client(null).supabase)).rejects.toBeInstanceOf(ShareNotAllowedError);
    await expect(getUserIdByEmail("", client(null).supabase)).resolves.toBeNull();
  });
});
