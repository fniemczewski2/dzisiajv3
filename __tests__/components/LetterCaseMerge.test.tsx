// __tests__/components/LetterCaseMerge.test.tsx

import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LetterCaseHeader from "@/components/letters/LetterCaseHeader";

describe("LetterCaseHeader", () => {
  it("otwiera łączenie i przekazuje wybraną sprawę", async () => {
    const onMerge = vi.fn();
    render(
      <LetterCaseHeader
        caseId="c1"
        signature="2.02.2026.S"
        count={1}
        refs={["AB.1"]}
        mergeOptions={[{ caseId: "c2", label: "3.02.2026.S" }]}
        onSaveRefs={vi.fn()}
        onMerge={onMerge}
        onAddLetter={vi.fn()}
      />
    );
    expect(screen.getByText(/Sygnatury obce: AB\.1/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Połącz z inną sprawą" }));
    await userEvent.selectOptions(screen.getByRole("combobox"), "c2");
    expect(onMerge).toHaveBeenCalledWith("c2");
  });
});
