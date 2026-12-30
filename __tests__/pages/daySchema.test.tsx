// __tests__/pages/daySchema.test.tsx

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DaySchemaPage from "@/pages/tasks/daySchema";

const schema = (id: string, name: string, label: string) => ({
  id,
  name,
  days: [0, 1, 2, 3, 4, 5, 6],
  is_default: id === "1",
  entries: [{ time: "08:00", label }],
});

vi.mock("@/hooks/db/useDaySchemas", () => ({
  useDaySchemas: () => ({
    schemas: [schema("1", "Zwykły", "Śniadanie"), schema("2", "Warsztaty", "Wyjazd")],
    loading: false,
    fetching: false,
    fetchSchemas: vi.fn(),
    deleteSchema: vi.fn(),
    duplicateSchema: vi.fn(),
  }),
}));
vi.mock("@/components/daySchema/DaySchemaForm", () => ({ default: () => null }));
vi.mock("@/components/ui/SEO", () => ({ default: () => null }));

describe("DaySchemaPage", () => {
  it("pokazuje poniżej kliknięty schemat", () => {
    render(<DaySchemaPage />);
    expect(screen.getByText("Śniadanie")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Warsztaty" }));

    expect(screen.getByText("Wyjazd")).toBeTruthy();
    expect(screen.queryByText("Śniadanie")).toBeNull();
    expect(screen.getByRole("button", { name: "Warsztaty" }).getAttribute("aria-pressed")).toBe("true");
  });
});
