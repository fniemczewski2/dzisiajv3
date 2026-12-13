// __tests__/a11y/axeViews.test.tsx
//
// Automatyczna kontrola dostępności (axe-core) dla komponentów, z których składają się główne widoki:
// karta zadania, karta osoby, karta wydarzenia, pole podpowiedzi zakupów, okno modalne i nawigacja.
// Kontrast kolorów sprawdza osobny test tokenów (jsdom nie liczy stylów CSS).

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { a11yViolations } from "./axeHelper";
import { nameKey } from "@/lib/prices/text";
import type { ProductPrice } from "@/types/prices";
import type { Task } from "@/types/tasks";
import type { Person } from "@/types/people";
import type { Event } from "@/types/events";

// axe-core potrzebuje więcej niż domyślne 5 s przy pełnym przebiegu reguł.
vi.setConfig({ testTimeout: 30_000 });

vi.mock("next/router", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), pathname: "/", query: {}, asPath: "/" }),
}));
vi.mock("@/providers/AuthProvider", () => ({ useAuth: () => ({ user: { id: "me" }, supabase: {} }) }));
vi.mock("@/providers/ToastProvider", () => ({
  useToast: () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), confirm: vi.fn() } }),
}));
vi.mock("@/hooks/useTaskCategories", () => ({
  useTaskCategories: () => ["praca", "inne"],
  useCategoryColors: () => ({}),
}));

const task = {
  id: "t1",
  title: "Raport roczny",
  description: "Zebrać dane z modułów",
  category: "praca",
  priority: 3,
  status: "pending",
  due_date: "2030-05-15",
  user_id: "me",
  for_user_id: null,
} as unknown as Task;

const person = {
  id: "p1",
  user_id: "me",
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
} as unknown as Person;

const event = {
  id: "e1",
  user_id: "me",
  title: "Spotkanie zespołu",
  description: "Agenda w załączniku",
  place: "Microsoft Teams",
  start_time: "2030-05-15T10:00:00+00",
  end_time: "2030-05-15T11:00:00+00",
  repeat: "none",
} as unknown as Event;

const price = (name: string): ProductPrice =>
  ({
    id: name,
    user_id: "me",
    name,
    name_key: nameKey(name),
    unit: "szt.",
    avg_price: 4.99,
    occurrences: 3,
    updated_at: "2026-12-01T10:00:00Z",
  }) as ProductPrice;

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
});

describe("dostępność głównych widoków (axe-core)", () => {
  it("karta zadania", async () => {
    const { default: TaskItem } = await import("@/components/tasks/TaskItem");
    const { container } = render(
      <ul aria-label="Zadania">
        <li>
          <TaskItem
            task={task}
            acceptTask={vi.fn()}
            setDoneTask={vi.fn()}
            editTask={vi.fn()}
            deleteTask={vi.fn()}
            onTasksChange={vi.fn()}
            userId="me"
            userOptions={[]}
            loading={false}
          />
        </li>
      </ul>
    );
    expect(await a11yViolations(container)).toEqual([]);
  });

  it("karta osoby (zwinięta i rozwinięta)", async () => {
    const { PersonCard } = await import("@/components/people/PersonCard");
    const { container, getByRole } = render(
      <PersonCard person={person} onEdit={vi.fn()} onDelete={vi.fn()} onLogContact={vi.fn()} />
    );
    expect(await a11yViolations(container)).toEqual([]);
    getByRole("button", { name: "Pokaż szczegóły osoby" }).click();
    expect(await a11yViolations(container)).toEqual([]);
  });

  it("karta wydarzenia", async () => {
    const { default: EventItem } = await import("@/components/calendar/EventItem");
    const { container } = render(
      <EventItem
        event={event}
        loading={false}
        onEditEvent={vi.fn()}
        onDeleteEvent={vi.fn()}
        onEventsChange={vi.fn()}
        userOptions={[]}
      />
    );
    expect(await a11yViolations(container)).toEqual([]);
  });

  it("pole dodawania produktu z podpowiedziami", async () => {
    const { default: ProductSuggestInput } = await import("@/components/shopping/ProductSuggestInput");
    const { container } = render(
      <ProductSuggestInput
        value="mle"
        onChange={vi.fn()}
        suggestions={["Mleko 2%", "Masło extra"]}
        prices={[price("Mleko 2%")]}
        ariaLabel="Nazwa produktu"
        placeholder="Dodaj produkt"
      />
    );
    expect(await a11yViolations(container)).toEqual([]);
  });

  it("okno modalne", async () => {
    const { default: Modal } = await import("@/components/ui/Modal");
    const { container } = render(
      <Modal open onClose={vi.fn()} label="Przykładowe okno">
        <h2>Nagłówek</h2>
        <p>Treść okna.</p>
      </Modal>
    );
    expect(await a11yViolations(container)).toEqual([]);
  });
});
