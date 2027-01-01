// __tests__/components/ContentSharing.test.tsx
//
// Udostępnianie przepisów i notatek: wybór zakresu po stronie właściciela, tylko odczyt i kopia u odbiorcy.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import NoteList from "@/components/notes/NoteList";
import NoteSharePanel from "@/components/notes/NoteSharePanel";
import RecipesList from "@/components/recipes/RecipesList";
import RecipeSharePanel from "@/components/recipes/RecipeSharePanel";
import type { Note } from "@/types/notes";
import type { Recipe } from "@/types/recipes";
import type { ContentShare, ShareKind, ShareScope } from "@/types/shares";

vi.mock("@/hooks/db/useSettings", () => ({
  useSettings: () => ({ settings: { users: ["anna@x.pl", "jan@x.pl"] } }),
}));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => ({ toast: {} }) }));
vi.mock("@/hooks/db/useNotes", () => ({ useNotes: () => ({}) }));
vi.mock("next/router", () => ({ useRouter: () => ({ query: {}, isReady: true, push: vi.fn(), replace: vi.fn() }) }));

const note = (id: number, title: string, folder: string | null) =>
  ({
    id,
    title,
    items: ["treść"],
    bg_color: "zinc-50",
    folder,
    user_id: "u1",
    updated_at: "2027-01-01T10:00:00+00:00",
  }) as unknown as Note;
const notes = [note(1, "Bez folderu", null), note(2, "Seminarium", "Studia/Praca")];
const recipes = [
  { id: "r1", name: "Zupa", category: "obiad", products: ["sól"], description: "", user_id: "u1" },
] as unknown as Recipe[];

const share = (kind: ShareKind, scope: ShareScope, target: string): ContentShare => ({
  id: `${scope}-${target}`,
  user_id: "u1",
  shared_with_id: "anna",
  kind,
  scope,
  target,
  created_at: "",
  email: "anna@x.pl",
});

const onShare = vi.fn(async () => true);
const onRemove = vi.fn();
const sharing = { outgoing: [] as ContentShare[], onShare, onRemove };
const people = () => [...screen.getByLabelText<HTMLSelectElement>("Udostępnij osobie:").options].map((o) => o.value);

beforeEach(() => vi.clearAllMocks());

describe("właściciel", () => {
  it("udostępnia folder notatek wybranej osobie", async () => {
    render(<NoteSharePanel {...sharing} notes={notes} onClose={onRemove} />);
    fireEvent.change(screen.getByLabelText("Co udostępnić:"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Udostępnij osobie:"), { target: { value: "jan@x.pl" } });
    fireEvent.click(screen.getByRole("button", { name: "Udostępnij" }));
    await waitFor(() => expect(onShare).toHaveBeenCalled());
    expect(onShare.mock.calls[0]).toEqual(["jan@x.pl", expect.objectContaining({ scope: "folder" })]);
  });

  it("nie proponuje osoby, która widzi notatkę przez folder", () => {
    render(
      <NoteSharePanel
        {...sharing}
        outgoing={[share("notes", "folder", "Studia"), share("notes", "item", "1")]}
        note={notes[1]}
        onClose={onRemove}
      />
    );
    expect(people()).toEqual(["", "jan@x.pl"]);
    expect(screen.getByText("Folder: Studia")).toBeTruthy();
    expect(screen.queryByText("Ta notatka")).toBeNull();
  });

  it("udostępnia jedną notatkę z jej karty", async () => {
    render(<NoteList notes={notes} onNotesChange={onRemove} sharing={sharing} />);
    fireEvent.click(screen.getByRole("button", { name: "Udostępnij notatkę: Seminarium" }));
    fireEvent.change(screen.getByLabelText("Udostępnij osobie:"), { target: { value: "anna@x.pl" } });
    fireEvent.click(screen.getByRole("button", { name: "Udostępnij" }));
    await waitFor(() =>
      expect(onShare).toHaveBeenCalledWith("anna@x.pl", expect.objectContaining({ scope: "item", target: "2" }))
    );
  });

  it("udostępnia jeden przepis z jego karty", async () => {
    render(<RecipesList recipes={recipes} products={[]} sharing={sharing} />);
    fireEvent.click(screen.getByRole("button", { name: /Zupa/ }));
    fireEvent.click(screen.getByRole("button", { name: "Udostępnij przepis: Zupa" }));
    fireEvent.change(screen.getByLabelText("Udostępnij osobie:"), { target: { value: "anna@x.pl" } });
    fireEvent.click(screen.getByRole("button", { name: "Udostępnij" }));
    await waitFor(() =>
      expect(onShare).toHaveBeenCalledWith("anna@x.pl", expect.objectContaining({ scope: "item", target: "r1" }))
    );
  });

  it("panel całej listy wymienia pojedyncze udostępnienia i odbiera dostęp", () => {
    const one = share("recipes", "item", "r1");
    render(<RecipeSharePanel {...sharing} outgoing={[one]} recipes={recipes} onClose={onRemove} />);
    // Jeden przepis nie wyklucza udostępnienia całej listy tej samej osobie.
    expect(people()).toContain("anna@x.pl");
    fireEvent.click(screen.getByRole("button", { name: "Odbierz dostęp: anna@x.pl, Przepis: Zupa" }));
    expect(onRemove).toHaveBeenCalledWith(one);
  });
});

describe("odbiorca", () => {
  const WRITE = /^(Edytuj|Usuń|Przypnij|Odepnij|Archiwizuj|Przywróć|Udostępnij)/;

  it("notatki: bez akcji zmieniających, z kopią do siebie", () => {
    const onCopy = vi.fn(async () => undefined);
    render(
      <NoteList notes={notes} onNotesChange={onRemove} copy={{ isMine: (n) => n.title !== "Seminarium", onCopy }} />
    );
    expect(screen.queryByRole("button", { name: WRITE })).toBeNull();
    expect(screen.getByText("Na Twojej liście")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj do mojej listy: Seminarium" }));
    expect(onCopy).toHaveBeenCalledWith(notes[1]);
  });

  it("przepisy: bez edycji i usuwania, z kopią do siebie", () => {
    const onCopy = vi.fn(async () => undefined);
    const { container } = render(
      <RecipesList recipes={recipes} products={[]} copy={{ isMine: () => false, onCopy }} />
    );
    fireEvent.click(screen.getByRole("button", { name: /Zupa/ }));
    expect(within(container).queryByRole("button", { name: WRITE })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj do mojej listy: Zupa" }));
    expect(onCopy).toHaveBeenCalledWith(recipes[0]);
  });
});
