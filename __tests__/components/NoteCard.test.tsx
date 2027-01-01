// __tests__/components/NoteCard.test.tsx

import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import NoteCard from "@/components/notes/NoteCard";
import type { Note } from "@/types/notes";

function makeNote(items: string[]): Note {
  return {
    id: "note-1",
    title: "Test",
    items,
    bg_color: "zinc-50",
    user_id: "user-1",
  };
}

const noop = vi.fn();

describe("NoteCard formatting", () => {
  it("renders a bullet block as a <ul>", () => {
    render(
      <NoteCard
        note={makeNote(["- milk", "- bread"])}
        onEdit={noop}
        onDelete={noop}
        onTogglePin={noop}
        onToggleArchive={noop}
      />
    );
    expect(document.querySelector("ul")).not.toBeNull();
    expect(screen.getByText("milk")).toBeInTheDocument();
    expect(screen.getByText("bread")).toBeInTheDocument();
  });

  it("renders a numbered block as an <ol>", () => {
    render(
      <NoteCard
        note={makeNote(["1. first", "2. second"])}
        onEdit={noop}
        onDelete={noop}
        onTogglePin={noop}
        onToggleArchive={noop}
      />
    );
    expect(document.querySelector("ol")).not.toBeNull();
  });

  it("renders **bold** markers as <strong>", () => {
    render(
      <NoteCard
        note={makeNote(["hello **world**"])}
        onEdit={noop}
        onDelete={noop}
        onTogglePin={noop}
        onToggleArchive={noop}
      />
    );
    const strong = document.querySelector("strong");
    expect(strong).not.toBeNull();
    expect(strong?.textContent).toBe("world");
  });

  it("auto-links a bare domain mentioned mid-sentence", () => {
    render(
      <NoteCard
        note={makeNote(["zobacz na google.pl jutro"])}
        onEdit={noop}
        onDelete={noop}
        onTogglePin={noop}
        onToggleArchive={noop}
      />
    );
    const link = screen.getByRole("link", { name: "google.pl" });
    expect(link).toHaveAttribute("href", "https://google.pl/");
  });

  it("does not render archived note content", () => {
    const note = makeNote(["- milk"]);
    note.archived = true;
    render(<NoteCard note={note} onEdit={noop} onDelete={noop} onTogglePin={noop} onToggleArchive={noop} />);
    expect(document.querySelector("ul")).toBeNull();
  });
});

describe("NoteCard – długa treść", () => {
  it("krótka notatka nie ma przycisku zwijania", () => {
    render(<NoteCard note={makeNote(["jeden", "dwa"])} />);
    expect(screen.queryByRole("button", { name: "Pokaż więcej" })).toBeNull();
  });

  it("długą notatkę można rozwinąć i zwinąć", () => {
    render(<NoteCard note={makeNote(Array.from({ length: 20 }, (_, i) => `wiersz ${i}`))} />);
    const button = screen.getByRole("button", { name: "Pokaż więcej" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Zwiń" })).toHaveAttribute("aria-expanded", "true");
  });
});
