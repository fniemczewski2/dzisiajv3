// __tests__/components/PersonCard.test.tsx

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PersonCard } from "@/components/people/PersonCard";
import type { Person } from "@/types/people";

const person: Person = {
  id: "p1",
  user_id: "u1",
  first_name: "Anna",
  last_name: "Nowak",
  relationship: "siostra",
  priority: 2,
  phones: ["123456789"],
  emails: ["anna@example.com"],
  birthday: null,
  nameday: null,
  notes: null,
  last_contact_date: null,
  created_at: "2026-01-01T00:00:00+00",
} as unknown as Person;

function renderCard(onLogContact = vi.fn()) {
  render(<PersonCard person={person} onEdit={vi.fn()} onDelete={vi.fn()} onLogContact={onLogContact} />);
  return onLogContact;
}

describe("PersonCard", () => {
  it("pokazuje priorytet bez rozwijania karty", () => {
    renderCard();
    expect(screen.getByText(/Priorytet 2, Raz na miesiąc/)).toBeInTheDocument();
  });

  it("przycisk Kontakt działa na zwiniętej karcie", () => {
    const onLogContact = renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Kontakt" }));
    expect(onLogContact).toHaveBeenCalledTimes(1);
  });

  it("dane kontaktowe dopiero po rozwinięciu", () => {
    renderCard();
    expect(screen.queryByText("anna@example.com")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pokaż szczegóły osoby" }));
    expect(screen.getByText("anna@example.com")).toBeInTheDocument();
  });
});
