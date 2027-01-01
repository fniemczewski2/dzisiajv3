// components/notes/NoteCard.tsx
//
// Karta notatki. Długa treść jest zwinięta (przycisk „Pokaż więcej”), żeby lista nie wymagała przewijania.

import { noteColorClass } from "@/config/noteColors";
import React, { useId, useState } from "react";
import clsx from "clsx";
import { Pin, Archive, Folder } from "lucide-react";
import { Note } from "@/types/notes";
import { formatTime } from "@/lib/dateUtils";
import { groupNoteLines, renderNoteLineContent } from "@/lib/noteFormatting";
import { ArchiveButton, DeleteButton, DownloadButton, EditButton, PinButton, ShareButton } from "../ui/CommonButtons";

interface NoteCardProps {
  note: Note;
  /** Akcje bez podanej funkcji nie mają przycisku (notatka innej osoby jest tylko do odczytu). */
  onEdit?: (note: Note) => void;
  /** Pobranie notatki jako plik .md; bez tego przycisk się nie pokazuje. */
  onDownload?: (note: Note) => void;
  onDelete?: (id: string) => void;
  onTogglePin?: (id: string) => void;
  onToggleArchive?: (id: string) => void;
  onShare?: (note: Note) => void;
  sharingOpen?: boolean;
  /** Dodatkowa akcja na końcu (np. kopia do własnych notatek). */
  action?: React.ReactNode;
  /** Panel pod przyciskami (udostępnianie). */
  children?: React.ReactNode;
}

/** Od tylu szacowanych wierszy treść jest zwijana; wysokość zwiniętej (max-h-48) to około 8 wierszy. */
const COLLAPSE_FROM_LINES = 10;
/** Przybliżona liczba znaków w wierszu karty. */
const CHARS_PER_LINE = 40;

const isLong = (lines: readonly string[]) =>
  lines.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / CHARS_PER_LINE)), 0) > COLLAPSE_FROM_LINES;

export default function NoteCard({
  note,
  onEdit,
  onDownload,
  onDelete,
  onTogglePin,
  onToggleArchive,
  onShare,
  sharingOpen,
  action,
  children,
}: Readonly<NoteCardProps>) {
  const contentId = useId();
  const [expanded, setExpanded] = useState(false);
  const long = !note.archived && isLong(note.items);

  return (
    <li
      className={clsx(
        "relative mt-4 flex max-h-fit max-w-sm min-w-75 break-inside-avoid flex-col justify-start rounded-card border p-4 transition-colors first:mt-0",
        noteColorClass(note.bg_color),
        note.archived && "opacity-60 grayscale-[0.3]"
      )}
    >
      {note.pinned && !note.archived && (
        <div className="card absolute -top-2 -right-2 rounded-full p-1.5">
          <Pin className="h-4 w-4 fill-primary text-primary" />
        </div>
      )}
      {note.archived && (
        <div className="card absolute -top-2 -right-2 rounded-full p-1.5">
          <Archive className="h-4 w-4 text-text-muted" />
        </div>
      )}

      <div className="mb-3 flex items-end justify-between border-b border-line-strong">
        <h3 className="pr-2 text-lg font-bold text-text">{note.title}</h3>
        <p className="flex-1 text-right text-xs font-medium whitespace-nowrap text-text-muted">
          {note.updated_at && formatTime(note.updated_at, true)}
        </p>
      </div>

      {note.folder && (
        <p className="mb-1 flex items-center gap-1 text-xs font-medium text-text-muted">
          <Folder className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{note.folder}</span>
        </p>
      )}

      {!note.archived && (
        <div id={contentId} className={clsx("my-2 space-y-1.5", long && !expanded && "max-h-48 overflow-hidden")}>
          {groupNoteLines(note.items).map((block, blockIndex) => {
            const blockKey = `${note.id}-block-${blockIndex}`;
            const itemClass = "text-sm text-text-secondary leading-relaxed marker:text-text-muted";

            if (block.kind === "bullet") {
              return (
                <ul key={blockKey} className="list-disc space-y-1 pl-5">
                  {block.lines.map((line, lineIndex) => (
                    <li key={`${blockKey}-${lineIndex}`} className={itemClass}>
                      {renderNoteLineContent(line, `${blockKey}-${lineIndex}`)}
                    </li>
                  ))}
                </ul>
              );
            }

            if (block.kind === "number") {
              return (
                <ol key={blockKey} className="list-decimal space-y-1 pl-5">
                  {block.lines.map((line, lineIndex) => (
                    <li key={`${blockKey}-${lineIndex}`} className={itemClass}>
                      {renderNoteLineContent(line, `${blockKey}-${lineIndex}`)}
                    </li>
                  ))}
                </ol>
              );
            }

            return (
              <p key={blockKey} className="text-sm leading-relaxed text-text-secondary">
                {renderNoteLineContent(block.lines[0], blockKey)}
              </p>
            );
          })}
        </div>
      )}

      {long && (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          aria-controls={contentId}
          className="min-h-11 w-full border-t border-line text-sm font-semibold text-primary transition-colors hover:text-primary-strong"
        >
          {expanded ? "Zwiń" : "Pokaż więcej"}
        </button>
      )}

      {/* Sześć akcji: dwa równe wiersze po trzy; przy mniejszej liczbie jeden wiersz. */}
      <div
        className={`relative mt-auto gap-1.5 pt-3 ${onShare ? "grid grid-cols-3" : "flex flex-wrap items-center justify-end"}`}
      >
        {onTogglePin && <PinButton onClick={() => onTogglePin(note.id)} isPinned={!!note.pinned} />}
        {onToggleArchive && <ArchiveButton onClick={() => onToggleArchive(note.id)} isArchived={!!note.archived} />}
        {onDownload && <DownloadButton onClick={() => onDownload(note)} fileFormat=".md" />}
        {onShare && (
          <ShareButton
            label="Udostępnij"
            ariaLabel={`Udostępnij notatkę: ${note.title}`}
            expanded={Boolean(sharingOpen)}
            onClick={() => onShare(note)}
          />
        )}
        {onEdit && <EditButton onClick={() => onEdit(note)} />}
        {onDelete && <DeleteButton onClick={() => onDelete(note.id)} />}
        {action}
      </div>
      {children}
    </li>
  );
}
