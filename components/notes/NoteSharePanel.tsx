// components/notes/NoteSharePanel.tsx
//
// Udostępnianie notatek: całej listy lub folderu (panel w Ustawieniach) albo jednej notatki (panel w karcie).

import React, { useMemo } from "react";
import SharePanel from "../sharing/SharePanel";
import { folderOptions, normalizeFolder } from "@/lib/notes/folders";
import { shareCovers } from "@/lib/shares";
import type { Note } from "@/types/notes";
import type { ContentShare, OwnSharing, ShareSubject } from "@/types/shares";

interface Props extends OwnSharing {
  /** Jedna notatka; bez niej – cała lista lub folder. */
  note?: Note;
  /** Wszystkie notatki: foldery do wyboru i tytuły do opisu udostępnień. */
  notes?: readonly Note[];
  onClose?: () => void;
}

export default function NoteSharePanel({ note, notes, outgoing, ...rest }: Readonly<Props>) {
  const subjects = useMemo<ShareSubject[]>(() => {
    if (note) {
      return [{ scope: "item", target: String(note.id), label: note.title, folder: normalizeFolder(note.folder) }];
    }
    return [
      { scope: "all", target: "", label: "Cała lista" },
      ...folderOptions(notes ?? []).map((folder): ShareSubject => ({
        scope: "folder",
        target: folder,
        label: `Folder: ${folder}`,
      })),
    ];
  }, [note, notes]);
  const titles = useMemo(() => new Map(notes?.map((n) => [String(n.id), n.title])), [notes]);

  const describe = (s: ContentShare) => {
    if (s.scope === "all") return "Cała lista";
    if (s.scope === "folder") return `Folder: ${s.target}`;
    return note ? "Ta notatka" : `Notatka: ${titles.get(s.target) ?? "usunięta"}`;
  };

  return (
    <SharePanel
      {...rest}
      outgoing={note ? outgoing.filter((s) => shareCovers(s, subjects[0])) : outgoing}
      title={note ? "Udostępnianie notatki" : "Udostępnianie notatek"}
      description={
        note
          ? "Wybrana osoba zobaczy tę notatkę i jej późniejsze zmiany, ale jej nie edytuje."
          : "Wybrana osoba zobaczy notatki i ich późniejsze zmiany, ale ich nie edytuje. Lista i folder (z podfolderami) obejmują też notatki dodane później. Zarchiwizowane są ukryte."
      }
      subjects={subjects}
      describeShare={describe}
      className={note ? "mt-3 space-y-4 rounded-lg border border-line bg-card p-3" : "form-card mb-4 max-w-3xl"}
    />
  );
}
