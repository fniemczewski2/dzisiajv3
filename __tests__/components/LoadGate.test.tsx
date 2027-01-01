// __tests__/components/LoadGate.test.tsx
//
// Awaria pobierania: zamiast „Brak…” błąd z ponowieniem; dane z pamięci zostają na ekranie.

import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import LoadGate from "@/components/ui/LoadGate";
import { useQueryState } from "@/hooks/useQueryState";

const EMPTY: string[] = [];

function List({ queryFn }: Readonly<{ queryFn: () => Promise<string[]> }>) {
  const { data, fetching } = useQueryState<string[]>({
    queryKey: ["crud", "notes", "u1", ""],
    queryFn,
    initial: EMPTY,
  });
  return (
    <LoadGate queries={["notes"]} message="Nie udało się pobrać notatek.">
      {fetching ? "Wczytywanie" : data.join(",") || "Brak notatek"}
    </LoadGate>
  );
}

const show = (queryFn: () => Promise<string[]>) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <List queryFn={queryFn} />
    </QueryClientProvider>
  );
  return client;
};

describe("LoadGate", () => {
  it("po błędzie nie twierdzi, że danych nie ma, a ponowienie je wczytuje", async () => {
    const queryFn = vi
      .fn<() => Promise<string[]>>()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue(["Lista lektur"]);
    show(queryFn);
    expect((await screen.findByRole("alert")).textContent).toContain("Nie udało się pobrać notatek.");
    expect(screen.queryByText("Brak notatek")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Spróbuj ponownie/ }));
    expect(await screen.findByText("Lista lektur")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("pusta odpowiedź to nadal brak wpisów", async () => {
    show(async () => []);
    expect(await screen.findByText("Brak notatek")).toBeTruthy();
  });

  it("nieudane odświeżenie zostawia dane z pamięci", async () => {
    const queryFn = vi.fn<() => Promise<string[]>>().mockResolvedValueOnce(["A"]).mockRejectedValue(new Error("boom"));
    const client = show(queryFn);
    await screen.findByText("A");
    await act(() => client.refetchQueries());
    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
    expect(screen.getByText("A")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("bez klienta zapytań (testy widoków) pokazuje treść", () => {
    render(<LoadGate queries={["notes"]}>treść</LoadGate>);
    expect(screen.getByText("treść")).toBeTruthy();
  });
});
