// components/notes/NoteForm.tsx

import { DEFAULT_NOTE_COLOR } from "@/config/noteColors";
import React, { useMemo, useRef, useState, SyntheticEvent, KeyboardEvent } from "react";
import { Note } from "@/types/notes";
import { useNotes } from "@/hooks/db/useNotes";
import { useAuth } from "@/providers/AuthProvider";
import { FormButtons } from "@/components/ui/CommonButtons";
import { folderOptions, MAX_FOLDER_LENGTH, normalizeFolder } from "@/lib/notes/folders";
import NoteColorPicker from "@/components/notes/NoteColorPicker";
import NoteFormatToolbar from "./NoteFormatToolbar";
import { normalizeNoteLine } from "@/lib/notesUtils";
import { handleListContinuation } from "@/lib/noteEditing";

interface NoteFormProps {
  onChange: () => void;
  onCancel?: () => void;
}

export default function NoteForm({ onChange, onCancel }: Readonly<NoteFormProps>) {
  const { addNote, loading, notes } = useNotes();
  const folders = useMemo(() => folderOptions(notes), [notes]);
  const { user } = useAuth();
  const titleRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<HTMLTextAreaElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [bgColor, setBgColor] = useState(DEFAULT_NOTE_COLOR);

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter") return;
    if (handleListContinuation(e.currentTarget)) {
      e.preventDefault();
    }
  };

  const handleSubmit = async (e: SyntheticEvent) => {
    e.preventDefault();
    const title = titleRef.current?.value.trim() || "";
    const items = (itemsRef.current?.value || "").split("\n").map(normalizeNoteLine).filter(Boolean);

    const payload: Note = {
      user_id: user?.id || "",
      title,
      items,
      bg_color: bgColor,
      folder: normalizeFolder(folderRef.current?.value),
    } as Note;

    if (!(await addNote(payload))) return;
    onChange();
    onCancel?.();
  };

  return (
    <form onSubmit={handleSubmit} className="form-card max-w-lg">
      <div>
        <label className="form-label" htmlFor="title">
          Tytuł:
        </label>
        <input
          id="title"
          ref={titleRef}
          type="text"
          placeholder="Tytuł notatki"
          className="input-field"
          required
          disabled={loading}
        />
      </div>
      <div>
        <label className="form-label" htmlFor="desc">
          Treść:
        </label>
        <div className="mb-2">
          <NoteFormatToolbar textareaRef={itemsRef} disabled={loading} />
        </div>
        <textarea
          data-mentions
          id="desc"
          ref={itemsRef}
          onKeyDown={handleTextareaKeyDown}
          placeholder="Notatka… linki wklejone w tekście stają się klikalne automatycznie"
          className="input-field min-h-[120px]"
          required
          disabled={loading}
        />
      </div>
      <div>
        <label className="form-label" htmlFor="folder">
          Folder (opcjonalnie):
        </label>
        <input
          id="folder"
          ref={folderRef}
          type="text"
          list="note-folders"
          maxLength={MAX_FOLDER_LENGTH}
          placeholder="np. Fundacje/Zapłon"
          className="input-field"
          disabled={loading}
        />
        <datalist id="note-folders">
          {folders.map((folder) => (
            <option key={folder} value={folder}>
              {folder}
            </option>
          ))}
        </datalist>
      </div>
      <NoteColorPicker value={bgColor} onChange={setBgColor} disabled={loading} />
      <FormButtons onClickClose={onCancel} loading={loading} />
    </form>
  );
}
