// components/calendar/EventItem.tsx

import { focusElementId } from "@/hooks/useFocusTarget";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { Clock, MapPin, User, Globe, Repeat } from "lucide-react";
import { Event } from "@/types/events";
import { useAuth } from "@/providers/AuthProvider";
import { formatTime, localDateTimeToISO, parseEventDate } from "@/lib/dateUtils";
import { useEventConflicts } from "@/hooks/useEventConflicts";
import { useCategoryColors } from "@/hooks/useTaskCategories";
import { isAllDayEvent } from "@/lib/eventConflicts";
import { eventMeetingLink } from "@/lib/meetingLinks";
import ConflictNotice from "./ConflictNotice";
import EventCategorySelect from "./EventCategorySelect";
import EventShowAsSelect from "./EventShowAsSelect";
import RecurrenceEditor from "../ui/RecurrenceEditor";
import { describeRule, legacyRepeatFor } from "@/shared/recurrence";
import {
  EditButton,
  DeleteButton,
  FormButtons,
  DownloadButton,
  CancelOccurrenceButton,
  RestoreOccurrenceButton,
} from "../ui/CommonButtons";
import { eventRule, seriesOccurrence } from "@/lib/eventUtils";
import { linkifyText } from "@/lib/noteFormatting";
import { sanitizeHref } from "@/lib/sanitize";
import { getEmailById } from "@/lib/share";

interface EventItemProps {
  event: Event;
  loading: boolean;
  onEditEvent: (event: Event) => Promise<boolean | void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onEventsChange: () => void;
  userOptions: string[];
  /** Odwołanie tego jednego terminu serii (wystąpienie, nie cała seria). */
  onCancelOccurrence?: (event: Event, occurrenceDate: string) => Promise<void> | void;
  /** Powrót wystąpienia na termin z reguły; pokazywane tylko dla zmienionego terminu. */
  onRestoreOccurrence?: (event: Event, occurrenceDate: string) => Promise<void> | void;
  /** Czy to wystąpienie ma już wyjątek terminu. */
  occurrenceChanged?: boolean;
}

export default function EventItem({
  event,
  loading,
  onEditEvent,
  onDeleteEvent,
  onEventsChange,
  userOptions,
  onCancelOccurrence,
  onRestoreOccurrence,
  occurrenceChanged = false,
}: Readonly<EventItemProps>) {
  // Wystąpienie serii ma id „<id serii>_<yyyy-MM-dd>” – dla niego działa odwołanie i przywrócenie terminu.
  const occurrence = seriesOccurrence(String(event.id));
  const { supabase, user } = useAuth();
  const isOwner = !event.user_id || event.user_id === user?.id;
  const loadedEmailRef = useRef("");
  const [isEditing, setIsEditing] = useState(false);
  const [editedEvent, setEditedEvent] = useState<Event | null>(null);
  const [sharedEmail, setSharedEmail] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);
  const conflictRef = useRef<HTMLDivElement>(null);
  const categoryColors = useCategoryColors();

  const editStart = useMemo(() => (editedEvent ? parseEventDate(editedEvent.start_time) : null), [editedEvent]);
  const editEnd = useMemo(() => (editedEvent ? parseEventDate(editedEvent.end_time) : null), [editedEvent]);
  const editAllDay = editedEvent ? isAllDayEvent(editedEvent) : false;
  const { report: conflicts, hasOverlaps } = useEventConflicts(editStart, editEnd, {
    ignoreId: event.id,
    allDay: editAllDay,
    enabled: isEditing,
  });

  // Potwierdzenie „zapisz mimo kolizji” dotyczy konkretnego terminu – po zmianie terminu wygasa.
  const conflictKey = `${editedEvent?.start_time ?? ""}|${editedEvent?.end_time ?? ""}`;
  const [acknowledgedKey, setAcknowledgedKey] = useState<string | null>(null);
  const conflictAcknowledged = acknowledgedKey === conflictKey;

  useEffect(() => {
    if (isEditing && titleRef.current) titleRef.current.focus();
  }, [isEditing]);

  const handleEdit = async () => {
    setIsEditing(true);
    setEditedEvent({ ...event });
    const email = isOwner && event.shared_with_id ? await getEmailById(event.shared_with_id, supabase) : "";
    setSharedEmail(email);
    loadedEmailRef.current = email;
  };

  const handleSaveEdit = async () => {
    if (!editedEvent) return;
    if (hasOverlaps && !conflictAcknowledged) {
      setAcknowledgedKey(conflictKey);
      conflictRef.current?.focus();
      return;
    }
    // Adres wysyłamy tylko po zmianie odbiorcy (zaufanie sprawdzane jest dla nowego udostępnienia).
    const shareChange = sharedEmail === loadedEmailRef.current ? {} : { shared_with_email: sharedEmail };
    if ((await onEditEvent({ ...editedEvent, ...shareChange })) === false) return;
    setIsEditing(false);
    setEditedEvent(null);
    setSharedEmail("");
    onEventsChange();
  };

  const handleDelete = async () => {
    await onDeleteEvent(event.id);
    onEventsChange();
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedEvent(null);
  };

  const isSameDay = event.start_time.slice(0, 10) === event.end_time.slice(0, 10);

  const renderedTime = isSameDay ? (
    <>
      {formatTime(event.start_time)}-{formatTime(event.end_time)}
    </>
  ) : (
    <>
      {formatTime(event.start_time, true)}, {formatTime(event.end_time, true)}
    </>
  );

  const placeHref = event.place && /^https?:\/\/\S+$/i.test(event.place.trim()) ? sanitizeHref(event.place) : null;
  // Spotkanie online: adres bierzemy z miejsca albo z opisu, a pokazujemy nazwą dostawcy (lib/meetingLinks.ts).
  const meeting = eventMeetingLink(event);
  const meetingHref = meeting ? sanitizeHref(meeting.url) : null;
  const fixedPlace = placeHref ? (
    <div className="flex items-center truncate text-sm font-medium text-text-secondary underline">
      <Globe className="mr-2 h-4 w-4 text-primary" aria-hidden="true" />
      <a href={placeHref} rel="noopener noreferrer" target="_blank">
        {meeting ? meeting.provider : "Link do spotkania"}
        <span className="sr-only"> (otwiera się w nowej karcie)</span>
      </a>
    </div>
  ) : (
    <div className="flex items-center text-sm font-medium text-text-secondary">
      <MapPin className="mr-2 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 truncate">{linkifyText(event.place ?? "", `place-${event.id}`)}</span>
    </div>
  );

  // Miejsce opisowe („sala 3”, „Microsoft Teams Meeting”) i link do dołączenia to dwie różne rzeczy –
  // przycisk pokazujemy wtedy, gdy adres nie jest już samym miejscem.
  const joinLink =
    meetingHref && !placeHref ? (
      <div className="flex items-center text-sm font-medium text-text-secondary">
        <Globe className="mr-2 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <a href={meetingHref} rel="noopener noreferrer" target="_blank" className="truncate underline">
          Dołącz: {meeting?.provider}
          <span className="sr-only"> (otwiera się w nowej karcie)</span>
        </a>
      </div>
    ) : null;

  if (isEditing && editedEvent) {
    const editPrefix = `edit-event-${event.id}`;

    return (
      <div data-form className="w-full max-w-md space-y-4 rounded-card border border-primary bg-card p-4">
        <div>
          <label htmlFor={`${editPrefix}-title`} className="form-label">
            Tytuł wydarzenia:
          </label>
          <input
            id={`${editPrefix}-title`}
            ref={titleRef}
            type="text"
            value={editedEvent.title}
            onChange={(e) => setEditedEvent({ ...editedEvent, title: e.target.value })}
            className="input-field font-medium"
            required
          />
        </div>
        <div>
          <label htmlFor={`${editPrefix}-desc`} className="form-label">
            Opis (opcjonalnie):
          </label>
          <textarea
            data-mentions
            id={`${editPrefix}-desc`}
            value={editedEvent.description || ""}
            onChange={(e) => setEditedEvent({ ...editedEvent, description: e.target.value })}
            className="input-field"
            rows={3}
          />
        </div>
        <div className="grid grid-cols-2 gap-1 md:gap-3">
          <div className="max-w-full min-w-0">
            <label htmlFor={`${editPrefix}-start`} className="form-label">
              Rozpoczęcie:
            </label>
            <input
              id={`${editPrefix}-start`}
              type="datetime-local"
              value={editedEvent.start_time.slice(0, 16)}
              onChange={(e) => setEditedEvent({ ...editedEvent, start_time: localDateTimeToISO(e.target.value) })}
              className="input-field w-full min-w-0 px-2"
            />
          </div>
          <div className="max-w-full min-w-0">
            <label htmlFor={`${editPrefix}-end`} className="form-label">
              Zakończenie:
            </label>
            <input
              id={`${editPrefix}-end`}
              type="datetime-local"
              value={editedEvent.end_time.slice(0, 16)}
              onChange={(e) => setEditedEvent({ ...editedEvent, end_time: localDateTimeToISO(e.target.value) })}
              className="input-field w-full min-w-0 px-2"
            />
          </div>
        </div>
        <ConflictNotice ref={conflictRef} report={conflicts} acknowledged={conflictAcknowledged} />
        <div>
          <label htmlFor={`${editPrefix}-place`} className="form-label">
            Miejsce:
          </label>
          <input
            id={`${editPrefix}-place`}
            type="text"
            value={editedEvent.place || ""}
            onChange={(e) => setEditedEvent({ ...editedEvent, place: e.target.value })}
            className="input-field"
            placeholder="Gdzie się odbędzie?"
          />
        </div>
        <RecurrenceEditor
          idPrefix={`${editPrefix}-recurrence`}
          value={eventRule(editedEvent)}
          startDay={editedEvent.start_time.slice(0, 10)}
          onChange={(rule) => setEditedEvent({ ...editedEvent, recurrence: rule, repeat: legacyRepeatFor(rule) })}
        />
        <EventCategorySelect
          id={`${editPrefix}-category`}
          value={editedEvent.category}
          onChange={(category) => setEditedEvent({ ...editedEvent, category })}
        />
        <EventShowAsSelect
          id={`${editPrefix}-show-as`}
          value={editedEvent.show_as}
          onChange={(show_as) => setEditedEvent({ ...editedEvent, show_as })}
        />
        <div className="grid grid-cols-2 gap-3">
          {isOwner && userOptions.length > 0 && (
            <div>
              <label htmlFor={`${editPrefix}-share`} className="form-label">
                Udostępnij dla:
              </label>
              <select
                id={`${editPrefix}-share`}
                value={sharedEmail}
                onChange={(e) => setSharedEmail(e.target.value)}
                className="input-field"
              >
                <option value="">Tylko dla mnie</option>
                {userOptions.map((email) => (
                  <option key={email} value={email}>
                    {email}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <FormButtons onClickClose={handleCancelEdit} onClickSave={handleSaveEdit} loading={loading} />
      </div>
    );
  }

  return (
    <div id={focusElementId(event.id)} className="card flex w-full max-w-md flex-col p-4 transition-all">
      <div className="mb-4 flex items-start justify-between border-b border-line pb-3">
        <h3 className="text-lg leading-tight font-bold text-text">{event.title}</h3>
        {event.category && (
          <span className="ml-3 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-sm text-text-secondary">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: categoryColors[event.category] ?? "var(--event-default)" }}
            />
            {event.category}
          </span>
        )}
      </div>
      <div className="mb-4 space-y-2.5">
        <div className="flex items-center text-sm font-medium text-text-secondary">
          <Clock className="mr-2 h-4 w-4 text-primary" aria-hidden="true" />
          {renderedTime}
        </div>
        {eventRule(event) && (
          <div className="flex items-center text-sm font-medium text-text-secondary">
            <Repeat className="mr-2 h-4 w-4 text-primary" aria-hidden="true" />
            {describeRule(eventRule(event), event.start_time.slice(0, 10))}
          </div>
        )}
        {event.place && fixedPlace}
        {joinLink}
        {event.display_share_info && (
          <div className="flex items-center truncate text-sm font-medium text-text-secondary">
            <User className="mr-2 h-4 w-4 text-primary" aria-hidden="true" />
            <span className="truncate">{event.display_share_info}</span>
          </div>
        )}
      </div>
      {event.description && (
        <p className="mb-4 rounded-xl border border-line bg-surface p-3 text-sm leading-relaxed wrap-break-word whitespace-pre-wrap text-text-secondary">
          {linkifyText(event.description, `desc-${event.id}`)}
        </p>
      )}
      <div className="mt-auto flex w-full justify-between gap-1 border-t border-line pt-4 sm:gap-1.5">
        <DownloadButton
          onClick={() => {
            // ical.js ładuje się dopiero przy pobieraniu pliku.
            void import("@/lib/icsGenerator").then((module) => module.generateSingleEventICS(event));
          }}
          fileFormat=".ics"
        />
        {occurrence && onCancelOccurrence && (
          <CancelOccurrenceButton
            onClick={() => void onCancelOccurrence(event, occurrence.occurrenceDate)}
            loading={loading}
          />
        )}
        {occurrence && occurrenceChanged && onRestoreOccurrence && (
          <RestoreOccurrenceButton
            onClick={() => void onRestoreOccurrence(event, occurrence.occurrenceDate)}
            loading={loading}
          />
        )}
        <EditButton onClick={handleEdit} />
        <DeleteButton onClick={handleDelete} label={isOwner ? "Usuń" : "Odrzuć"} />
      </div>
    </div>
  );
}
