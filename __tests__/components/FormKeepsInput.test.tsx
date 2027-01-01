// __tests__/components/FormKeepsInput.test.tsx
//
// Nieudany zapis nie może zamknąć formularza – wpisana treść by zginęła.

import { beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import NoteForm from "@/components/notes/NoteForm";
import ShoppingForm from "@/components/shopping/ShoppingForm";
import StreakForm from "@/components/streaks/StreakForm";
import TaskForm from "@/components/tasks/TaskForm";

const h = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@/providers/AuthProvider", () => ({ useAuth: () => ({ user: { id: "u1" }, supabase: {} }) }));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => ({ toast: { info: vi.fn(), error: vi.fn() } }) }));
vi.mock("@/hooks/db/useSettings", () => ({ useSettings: () => ({ settings: { users: [] } }) }));
vi.mock("@/hooks/useTaskCategories", () => ({ useTaskCategories: () => ["praca"] }));
vi.mock("@/hooks/db/useSlackListOptions", () => ({
  useSlackListOptions: () => ({ lists: [] }),
  setSlackTaskTarget: vi.fn(),
}));
vi.mock("@/hooks/db/useNotes", () => ({ useNotes: () => ({ notes: [], addNote: h.save }) }));
vi.mock("@/hooks/db/useStreaks", () => ({ useStreaks: () => ({ addStreak: h.save }) }));
vi.mock("@/components/ui/MentionAutocomplete", () => ({ default: () => null }));

const onDone = vi.fn();
const FORMS = {
  notatka: () => <NoteForm onChange={onDone} onCancel={onDone} />,
  "lista zakupów": () => <ShoppingForm addShoppingList={h.save} onChange={onDone} onCancel={onDone} loading={false} />,
  cel: () => <StreakForm onChange={onDone} onCancel={onDone} />,
  zadanie: () => <TaskForm addTask={h.save} onTasksChange={onDone} onCancel={onDone} loading={false} />,
};

const submit = async () => {
  const input = document.querySelector<HTMLInputElement>("form input[type=text], form input:not([type])")!;
  fireEvent.change(input, { target: { value: "Ważna treść" } });
  await act(async () => void fireEvent.submit(input.closest("form")!));
  return input;
};

beforeEach(() => vi.clearAllMocks());

it.each(Object.keys(FORMS) as (keyof typeof FORMS)[])("%s: po błędzie formularz zostaje z treścią", async (name) => {
  h.save.mockResolvedValue(undefined);
  render(FORMS[name]());
  const input = await submit();
  expect(h.save).toHaveBeenCalledTimes(1);
  expect(onDone).not.toHaveBeenCalled();
  expect(input.value).toBe("Ważna treść");
});

it.each(Object.keys(FORMS) as (keyof typeof FORMS)[])("%s: po zapisie formularz się zamyka", async (name) => {
  h.save.mockResolvedValue({ id: "1" });
  render(FORMS[name]());
  await submit();
  expect(onDone).toHaveBeenCalled();
});
