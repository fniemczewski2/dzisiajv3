// __tests__/lib/server/letterInbound.test.ts

import { describe, it, expect, vi } from "vitest";
import { importLetterMail } from "@/lib/server/letterInbound";
import type { InboundMessage } from "@/lib/mail/inbound";
import type { SupabaseClient } from "@supabase/supabase-js";

interface FakeOptions {
  letterCase?: { id: string } | null;
  letter?: { id: string } | null;
  responseCount?: number;
}

/** Atrapa klienta: każdy łańcuch jest thenable i zwraca dane przypisane do tabeli. */
function fakeAdmin({ letterCase = { id: "c1" }, letter = { id: "l1" }, responseCount = 0 }: FakeOptions = {}) {
  const insert = vi.fn(async () => ({ error: null }));
  const upload = vi.fn(async () => ({ error: null }));
  const remove = vi.fn(async () => ({ error: null }));

  const from = (table: string) => {
    const result = table === "letter_attachments" ? { count: responseCount, error: null } : { data: null, error: null };
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => ({
        data: table === "letter_cases" ? letterCase : letter,
        error: null,
      }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
      insert,
    };
    return chain;
  };

  const admin = { from, storage: { from: () => ({ upload, remove }) } } as unknown as SupabaseClient;
  return { admin, insert, upload, remove };
}

const message = (overrides: Partial<InboundMessage> = {}): InboundMessage => ({
  recipient: "s-x@poczta.dzisiaj.fun",
  from: "sekretariat@um.poznan.pl",
  subject: "Odpowiedź na wniosek 1.12.2026.U",
  text: "W załączeniu.",
  html: null,
  attachments: [{ attachmentId: "inbound-0", filename: "odp.pdf", mimeType: "application/pdf", pdfBase64: "QQ==" }],
  ...overrides,
});

describe("importLetterMail", () => {
  it("dołącza PDF jako odpowiedź do ostatniego pisma w sprawie", async () => {
    const { admin, insert, upload } = fakeAdmin();
    const outcome = await importLetterMail(admin, "u1", message(), []);
    expect(outcome).toEqual({ status: "filed", signature: "1.12.2026.U", attachments: 2 });
    expect(upload).toHaveBeenCalledTimes(2);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ letter_id: "l1", kind: "response", user_id: "u1" }));
  });

  it("odrzuca nadawcę spoza listy przed odczytem sprawy", async () => {
    const { admin, insert } = fakeAdmin();
    const outcome = await importLetterMail(admin, "u1", message(), ["gov.pl"]);
    expect(outcome).toEqual({ status: "sender-rejected" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("dopuszcza nadawcę z dozwolonej domeny", async () => {
    const { admin } = fakeAdmin();
    const outcome = await importLetterMail(admin, "u1", message(), ["um.poznan.pl"]);
    expect(outcome).toMatchObject({ status: "filed" });
  });

  it("temat bez sygnatury – nic nie zapisuje", async () => {
    const { admin, insert } = fakeAdmin();
    const outcome = await importLetterMail(admin, "u1", message({ subject: "Odpowiedź" }), []);
    expect(outcome).toEqual({ status: "no-signature" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("nieznana sygnatura – nic nie zapisuje", async () => {
    const { admin, insert } = fakeAdmin({ letterCase: null });
    const outcome = await importLetterMail(admin, "u1", message(), []);
    expect(outcome).toEqual({ status: "unknown-case", signature: "1.12.2026.U" });
    expect(insert).not.toHaveBeenCalled();
  });

  it("wiadomość bez PDF i bez treści – sprawa bez zmian", async () => {
    const { admin, upload } = fakeAdmin();
    const outcome = await importLetterMail(admin, "u1", message({ attachments: [], text: "" }), []);
    expect(outcome).toEqual({ status: "no-attachments", signature: "1.12.2026.U" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("autoodpowiedź – nic nie zapisuje", async () => {
    const { admin, upload } = fakeAdmin();
    const subject = "Fwd: Automatyczna odpowiedź: 1.12.2026.U";
    expect(await importLetterMail(admin, "u1", message({ subject }), [])).toEqual({ status: "auto-reply" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("pełna sekcja odpowiedzi – nie dokłada plików", async () => {
    const { admin, upload } = fakeAdmin({ responseCount: 99 });
    const outcome = await importLetterMail(admin, "u1", message(), []);
    expect(outcome).toMatchObject({ status: "limit", attachments: 0 });
    expect(upload).not.toHaveBeenCalled();
  });
});
