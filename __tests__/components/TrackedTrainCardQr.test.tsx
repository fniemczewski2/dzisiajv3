// __tests__/components/TrackedTrainCardQr.test.tsx
//
// Przycisk „Pokaż” odtwarza kod QR biletu. Pojawia się tylko wtedy, gdy wpis ma zapisaną treść kodu
// (bilety dodane ręcznie przed tą zmianą jej nie mają), a kliknięcie otwiera okno z kodem.

import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("@/components/ui/QrCode", () => ({
  default: ({ value }: { value: string }) => <div data-testid="qr">{value}</div>,
}));
// Karta sama odpytuje PKP PLK o status – w tym teście liczy się tylko kod QR.
vi.mock("@/hooks/db/useTrains", () => ({
  useTrainStatus: () => ({ status: null, loading: false, refresh: vi.fn() }),
}));

import { TrackedTrainCard } from "@/components/transport/TrackedTrainCard";
import type { TrackedTrain } from "@/types/transport";

const train = {
  id: "t1",
  userId: "u1",
  trainNumber: "3806",
  trainName: "Zefir",
  date: "2026-12-10",
  departureTime: "13:40",
  from: "Poznań Główny",
  to: "Szczecinek",
  wagon: "17",
  seat: "88",
  createdAt: "2026-12-01T10:00:00Z",
} as unknown as TrackedTrain;

const renderCard = (overrides: Partial<TrackedTrain>) =>
  render(
    <TrackedTrainCard train={{ ...train, ...overrides } as TrackedTrain} onDelete={vi.fn()} onEdit={vi.fn()} upcoming />
  );

describe("TrackedTrainCard – kod QR biletu", () => {
  it("bez zapisanej treści kodu nie pokazuje przycisku", () => {
    renderCard({ qrPayload: null });
    expect(screen.queryByRole("button", { name: /Pokaż kod biletu/ })).toBeNull();
  });

  it("z treścią kodu pokazuje przycisk i rysuje kod po kliknięciu", () => {
    renderCard({ qrPayload: "PKPIC:TEST-PAYLOAD" });
    const button = screen.getByRole("button", { name: /Pokaż kod biletu dla pociągu 3806/ });
    fireEvent.click(button);
    expect(screen.getByTestId("qr")).toHaveTextContent("PKPIC:TEST-PAYLOAD");
  });
});
