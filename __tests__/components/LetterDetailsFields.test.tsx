// __tests__/components/LetterDetailsFields.test.tsx

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LetterDetailsFields, { linesToList } from "@/components/letters/LetterDetailsFields";

describe("LetterDetailsFields", () => {
  it("pokazuje pola wspólne z Obsidianem i zgłasza zmiany", () => {
    const onChange = vi.fn();
    render(
      <LetterDetailsFields
        idPrefix="t"
        value={{ status: "szkic", enclosures: ["Pełnomocnictwo"], copies_to: [] }}
        onChange={onChange}
      />
    );
    expect((screen.getByLabelText("Status:") as HTMLSelectElement).value).toBe("szkic");
    expect((screen.getByLabelText("Załączniki (jeden w wierszu):") as HTMLTextAreaElement).value).toBe(
      "Pełnomocnictwo"
    );

    fireEvent.change(screen.getByLabelText("Status:"), { target: { value: "wysłane" } });
    expect(onChange).toHaveBeenLastCalledWith({ status: "wysłane" });
    fireEvent.change(screen.getByLabelText("Znak sprawy (organu):"), { target: { value: "  " } });
    expect(onChange).toHaveBeenLastCalledWith({ case_number: null });
    fireEvent.change(screen.getByLabelText("Data złożenia (wysłania):"), { target: { value: "2026-12-07" } });
    expect(onChange).toHaveBeenLastCalledWith({ sent_date: "2026-12-07" });
  });

  it("linesToList pomija puste wiersze i spacje", () => {
    expect(linesToList(" a \n\n b ")).toEqual(["a", "b"]);
  });
});
