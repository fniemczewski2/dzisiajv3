// pages/notes/index.tsx

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useNotes } from "@/hooks/db/useNotes";
import NoteList from "@/components/notes/NoteList";
import { LeaveListButton, SharedListSwitcher } from "@/components/sharing/SharedListControls";
import { useSharedContent, useSharing } from "@/hooks/db/useSharing";
import type { Note } from "@/types/notes";
import type { OwnSharing } from "@/types/shares";
import { AddButton, DownloadButton } from "@/components/ui/CommonButtons";
import { downloadAllNotesMarkdown } from "@/lib/notes/export";
import { useQuickAction } from "@/hooks/useQuickAction";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonList } from "@/components/ui/Skeleton";
import Seo from "@/components/ui/SEO";
const NoteForm = dynamic(() => import("@/components/notes/NoteForm"), {
  ssr: false,
});

/** Ta sama notatka u siebie: tytuł i treść. */
const noteKey = (note: Pick<Note, "title" | "items">) => JSON.stringify([note.title, note.items]);

export default function NotesPage() {
  const { notes, fetching, fetchNotes, addNote } = useNotes();
  const { outgoing, people, viewed, view, shareWith, removeShare, leave } = useSharing("notes");
  const shared = useSharedContent<Omit<Note, "user_id">>("notes", viewed?.id ?? null);
  const sharedNotes = useMemo<Note[]>(
    () => (shared.rows ?? []).map((n) => ({ ...n, user_id: viewed?.id ?? "" })),
    [shared.rows, viewed?.id]
  );
  const myNotes = useMemo(() => new Set(notes.map(noteKey)), [notes]);
  const sharing: OwnSharing = {
    outgoing,
    onShare: shareWith,
    onRemove: (share) => void removeShare(share),
  };
  // Folder właściciela pomijamy: kopia trafia do głównego katalogu.
  const copyNote = ({ title, items, bg_color }: Note) => addNote({ title, items, bg_color, folder: null } as Note);
  const [showForm, setShowForm] = useState(false);

  const openNew = () => setShowForm(true);

  useQuickAction({ onActionAdd: () => setShowForm(true) });

  return (
    <>
      <Seo
        title="Notatki"
        description="Szybkie notatki z prostym formatowaniem tekstu, zapisuj pomysły, informacje i listy w jednym miejscu."
        canonical="https://www.dzisiaj.fun/notes"
      />
      <div className="mb-6 flex items-center justify-between gap-2">
        <div className="flex flex-row items-center gap-3 sm:gap-4">
          <h1 className="page-title">Notatki</h1>
        </div>

        {viewed && <LeaveListButton onClick={() => void leave(viewed)} />}
        {!viewed && !showForm && (
          <div className="flex items-center gap-2">
            {notes.length > 0 && (
              <DownloadButton onClick={() => downloadAllNotesMarkdown(notes)} small fileFormat=".md" />
            )}
            <AddButton onClick={openNew} />
          </div>
        )}
      </div>

      <SharedListSwitcher people={people} viewed={viewed} onView={view} />

      {!viewed && showForm && (
        <div className="mb-6 animate-in fade-in slide-in-from-top-4">
          <NoteForm
            onChange={() => {
              void fetchNotes();
              setShowForm(false);
            }}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      <LoadGate queries={[viewed ? "shared-content" : "notes"]} message="Nie udało się pobrać notatek.">
        {(viewed ? shared.loading : fetching) && <SkeletonList count={6} variant="card" />}
        {viewed && !shared.loading && (
          <NoteList
            key={viewed.id}
            notes={sharedNotes}
            onNotesChange={fetchNotes}
            copy={{ isMine: (note) => myNotes.has(noteKey(note)), onCopy: copyNote }}
          />
        )}
        {!viewed && !fetching && <NoteList notes={notes} onNotesChange={fetchNotes} sharing={sharing} />}
      </LoadGate>
    </>
  );
}
