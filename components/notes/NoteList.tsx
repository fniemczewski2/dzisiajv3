// components/notes/NoteList.tsx

import React, { useState, useMemo } from "react";
import { Note } from "@/types/notes";
import { useNotes } from "@/hooks/db/useNotes";
import { useSettings } from "@/hooks/db/useSettings";
import SearchBar from "../ui/SearchBar";
import ChipRow from "@/components/ui/ChipRow";
import { ToggleChip } from "../ui/CommonButtons";
import { downloadNoteMarkdown } from "@/lib/notes/export";
import { ALL_FOLDERS, folderCounts, folderOptions, matchesFolder, type FolderFilter } from "@/lib/notes/folders";
import NoteCard from "./NoteCard";
import NoteEditForm from "./NoteEditForm";
import NoteSharePanel from "./NoteSharePanel";
import { CopyToMine } from "../sharing/SharedListControls";
import type { OwnSharing } from "@/types/shares";
import { filterNotes, getNoteTitles } from "@/lib/notesUtils";
import NoResultsState from "../ui/NoResultsState";
import { useIncrementalList } from "@/hooks/useIncrementalList";

interface NoteListProps {
  notes: Note[];
  onNotesChange: () => void;
  /** Udostępnianie pojedynczej notatki (własna lista). */
  sharing?: OwnSharing;
  /** Notatki innej osoby: tylko odczyt, z kopiowaniem do własnych. */
  copy?: { isMine: (note: Note) => boolean; onCopy: (note: Note) => Promise<unknown> };
}

export default function NoteList({ notes, onNotesChange, sharing, copy }: Readonly<NoteListProps>) {
  const { deleteNote, editNote, togglePin, toggleArchive, loading } = useNotes();
  const { settings } = useSettings();
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedNote, setEditedNote] = useState<Note | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState<FolderFilter>(ALL_FOLDERS);

  const sortedNotes = useMemo(() => {
    const sortType = settings?.sort_notes || "updated_desc";
    return [...notes].sort((a, b) => {
      if (a.archived !== b.archived) {
        return a.archived ? 1 : -1;
      }

      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      if (sortType === "alphabetical") {
        return (a.title || "").localeCompare(b.title || "", "pl");
      }
      return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
    });
  }, [notes, settings?.sort_notes]);

  const folders = useMemo(() => folderOptions(notes), [notes]);
  const counts = useMemo(() => folderCounts(notes), [notes]);
  // Wybrany folder, który już nie istnieje (ostatnia notatka przeniesiona), traktujemy jak „Wszystkie”.
  const activeFilter: FolderFilter =
    folderFilter.kind === "folder" && !folders.includes(folderFilter.folder) ? ALL_FOLDERS : folderFilter;
  const inFolder = useMemo(
    () => sortedNotes.filter((n) => matchesFolder(n, activeFilter)),
    [sortedNotes, activeFilter]
  );
  const filteredNotes = useMemo(() => filterNotes(inFolder, searchQuery), [inFolder, searchQuery]);
  const {
    visible: visibleNotes,
    hasMore: hasMoreNotes,
    sentinelRef: notesSentinelRef,
  } = useIncrementalList(filteredNotes);
  const suggestions = useMemo(() => getNoteTitles(notes), [notes]);

  const resultsLabel = useMemo(() => {
    const n = filteredNotes.length;
    if (n === 0) return "Nie znaleziono notatek";
    if (n === 1) return "Znaleziono: 1 notatkę";
    if (n < 5) return `Znaleziono: ${n} notatki`;
    return `Znaleziono: ${n} notatek`;
  }, [filteredNotes.length]);

  const handleDelete = async (id: string) => {
    await deleteNote(id);
    onNotesChange();
  };

  const handleEdit = (note: Note) => {
    setEditingId(note.id);
    setEditedNote({ ...note });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditedNote(null);
  };

  const handleSaveEdit = async (note: Note) => {
    if (!(await editNote(note))) return;
    setEditingId(null);
    setEditedNote(null);
    onNotesChange();
  };

  const handleTogglePin = async (id: string) => {
    await togglePin(id);
    onNotesChange();
  };

  const handleToggleArchive = async (id: string) => {
    await toggleArchive(id);
    onNotesChange();
  };

  return (
    <div>
      {folders.length > 0 && (
        <ChipRow legend="Foldery notatek">
          <ToggleChip
            label={`Wszystkie (${notes.length})`}
            active={activeFilter.kind === "all"}
            onClick={() => setFolderFilter(ALL_FOLDERS)}
          />
          {counts.none > 0 && (
            <ToggleChip
              label={`Bez folderu (${counts.none})`}
              active={activeFilter.kind === "none"}
              onClick={() => setFolderFilter({ kind: "none" })}
            />
          )}
          {folders.map((folder) => (
            <ToggleChip
              key={folder}
              label={`${folder} (${counts.byFolder.get(folder) ?? 0})`}
              active={activeFilter.kind === "folder" && activeFilter.folder === folder}
              onClick={() => setFolderFilter({ kind: "folder", folder })}
            />
          ))}
        </ChipRow>
      )}

      <SearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Szukaj w notatkach…"
        suggestions={suggestions}
        resultsCount={searchQuery ? filteredNotes.length : undefined}
        resultsLabel={searchQuery ? resultsLabel : undefined}
        className="mb-6 max-w-md"
      />

      {filteredNotes.length === 0 && <NoResultsState text="notatek" isSearch={searchQuery.trim().length > 0} />}

      <h2 className="sr-only">Lista notatek</h2>
      <ul className="mx-auto w-full columns-1 gap-4 gap-y-2 sm:columns-2 lg:columns-3">
        {visibleNotes.map((note) => {
          if (editingId === note.id && editedNote) {
            return (
              <NoteEditForm
                key={note.id}
                note={editedNote}
                onSave={handleSaveEdit}
                onCancel={handleCancelEdit}
                onChange={setEditedNote}
                loading={loading}
                folders={folders}
              />
            );
          }
          if (copy) {
            return (
              <NoteCard
                key={note.id}
                note={note}
                onDownload={downloadNoteMarkdown}
                action={<CopyToMine name={note.title} onMyList={copy.isMine(note)} onCopy={() => copy.onCopy(note)} />}
              />
            );
          }
          return (
            <NoteCard
              key={note.id}
              note={note}
              onEdit={handleEdit}
              onDownload={downloadNoteMarkdown}
              onDelete={handleDelete}
              onTogglePin={handleTogglePin}
              onToggleArchive={handleToggleArchive}
              sharingOpen={sharingId === note.id}
              onShare={sharing && (() => setSharingId((current) => (current === note.id ? null : note.id)))}
            >
              {sharing && sharingId === note.id && (
                <NoteSharePanel {...sharing} note={note} onClose={() => setSharingId(null)} />
              )}
            </NoteCard>
          );
        })}
        {hasMoreNotes && <li ref={notesSentinelRef} aria-hidden="true" className="h-px w-full" />}
      </ul>
    </div>
  );
}
