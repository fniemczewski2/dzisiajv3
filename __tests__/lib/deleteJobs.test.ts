// __tests__/lib/deleteJobs.test.ts
//
// Usunięcie opisane danymi: warunki zapytania, wykrycie odmowy RLS, pliki i ponowienie po zamknięciu aplikacji.

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { finishDeleteJob, runDeleteJob, type DeleteJob } from "@/lib/deleteJobs";

const db = { exists: true, deletedRows: [{ id: "a" }] as unknown[], error: null as unknown };
const log: string[] = [];

function query(kind: "select" | "delete") {
  const filters: string[] = [];
  const builder = {
    eq: (column: string, value: unknown) => {
      filters.push(`${column}=${String(value)}`);
      return builder;
    },
    select: () => builder,
    limit: async () => ({ data: db.exists ? [{ id: "a" }] : [], error: null }),
    then: (resolve: (value: unknown) => unknown) => {
      log.push(`${kind} ${filters.join(",")}`);
      return Promise.resolve({ data: db.deletedRows, error: db.error }).then(resolve);
    },
  };
  return builder;
}

const context = {
  supabase: {
    from: () => ({ select: () => query("select"), delete: () => query("delete") }),
    storage: {
      from: (bucket: string) => ({
        remove: async (paths: string[]) => {
          log.push(`files ${bucket}:${paths.join("|")}`);
          return { error: null };
        },
      }),
    },
  } as unknown as SupabaseClient,
  userId: "u1",
  withRetry: async <T>(operation: () => PromiseLike<T>) => operation(),
};
const row: DeleteJob = {
  kind: "row",
  table: "letters",
  match: { id: "a", user_id: "u1" },
  files: { bucket: "letters", paths: ["u1/a.pdf"] },
};

beforeEach(() => {
  log.length = 0;
  db.exists = true;
  db.deletedRows = [{ id: "a" }];
  db.error = null;
});

describe("deleteJobs", () => {
  it("usuwa wiersz z wszystkimi warunkami, a dopiero potem pliki", async () => {
    await runDeleteJob(row, context);
    expect(log).toEqual(["delete id=a,user_id=u1", "files letters:u1/a.pdf"]);
  });

  it("błąd bazy i zero wierszy przy mustExist są wyjątkiem; pliki zostają", async () => {
    db.error = { message: "RLS" };
    await expect(runDeleteJob(row, context)).rejects.toEqual({ message: "RLS" });
    db.error = null;
    db.deletedRows = [];
    await expect(runDeleteJob({ ...row, mustExist: true }, context)).rejects.toThrow("NO_ROWS_DELETED");
    expect(log.some((line) => line.startsWith("files"))).toBe(false);
  });

  it("ponowienie, gdy poprzednie żądanie doszło: sprząta pliki bez usuwania wiersza", async () => {
    db.exists = false;
    await finishDeleteJob({ ...row, mustExist: true }, context);
    expect(log).toEqual(["files letters:u1/a.pdf"]);
  });

  it("odmowa API ankiety jest wyjątkiem", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 403 }))
    );
    await expect(runDeleteJob({ kind: "pollResponse", pollId: "p", responseId: "r" }, context)).rejects.toThrow(
      "HTTP 403"
    );
    vi.unstubAllGlobals();
  });
});
