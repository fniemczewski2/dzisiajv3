// supabase/functions/_shared/notificationLinks.ts
//
// Adresy otwierane po kliknięciu powiadomienia: strona modułu i konkretny wpis (`?focus=<id>`).

type Id = string | number;

const focused = (path: string, id: Id) => `${path}?focus=${encodeURIComponent(String(id))}`;

export const taskLink = (id: Id) => focused("/tasks", id);
export const letterLink = (id: Id) => focused("/notes/letters", id);
export const personLink = (id: Id) => focused("/people", id);
export const trainLink = (id: Id) => focused("/trains", id);
export const shoppingListLink = (id: Id) => focused("/notes/shopping", id);
export const pollLink = (id: Id) => `/meetings/${encodeURIComponent(String(id))}`;

/** Jeden rachunek – ten wpis; kilka – sama lista reguł cyklicznych. */
export const recurringBillsLink = (ids: readonly Id[]) =>
  ids.length === 1 ? focused("/bills/recurring", ids[0]) : "/bills/recurring";

/** Dzień wydarzenia w kalendarzu; `startTime` to czas ścienny „yyyy-MM-dd…”. Bez daty – sam kalendarz. */
export function eventLink(id: Id, startTime: string | null | undefined): string {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(startTime ?? "")?.[0];
  return day ? `/calendar?day=${day}&focus=${encodeURIComponent(String(id))}` : "/calendar";
}
