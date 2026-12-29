// __tests__/components/MentionAutocomplete.test.tsx

import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import MentionAutocomplete from "@/components/ui/MentionAutocomplete";
import { suggestMentions } from "@/lib/mentionTargets";

vi.mock("@/providers/AuthProvider", () => {
  const value = { supabase: {}, user: { id: "u" } };
  return { useAuth: () => value };
});
vi.mock("@/lib/mentionTargets", () => ({
  suggestMentions: vi.fn().mockResolvedValue([{ label: "Anna Nowak", token: "Anna_Nowak" }]),
}));

function Form() {
  const [value, setValue] = useState("");
  return (
    <>
      <textarea data-mentions aria-label="Opis" value={value} onChange={(e) => setValue(e.target.value)} />
      <p data-testid="value">{value}</p>
      <MentionAutocomplete />
    </>
  );
}

const type = (text: string) =>
  fireEvent.input(screen.getByLabelText("Opis"), { target: { value: text, selectionStart: text.length } });

describe("MentionAutocomplete", () => {
  it("podpowiada po @ i wstawia wybór Enterem do pola kontrolowanego", async () => {
    render(<Form />);
    type("do @An");
    expect(await screen.findByRole("option", { name: /Anna Nowak/ })).toBeDefined();
    expect(suggestMentions).toHaveBeenCalledWith(expect.anything(), "person", "An");
    fireEvent.keyDown(screen.getByLabelText("Opis"), { key: "Enter" });
    expect(screen.getByTestId("value").textContent).toBe("do @Anna_Nowak ");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("Escape zamyka listę bez zmian w tekście", async () => {
    render(<Form />);
    type("@An");
    await screen.findByRole("listbox");
    fireEvent.keyDown(screen.getByLabelText("Opis"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect((screen.getByLabelText("Opis") as HTMLTextAreaElement).value).toBe("@An");
  });
});
