// components/dashboard/DayView.tsx

import { useNow } from "@/hooks/useNow";
import React, { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { format } from "date-fns";
import { Calendar, ListTodo, SaveAll, Trophy } from "lucide-react";
import { DndContext, DragOverlay, defaultDropAnimationSideEffects } from "@dnd-kit/core";

import { useAuth } from "@/providers/AuthProvider";
import { useSettings } from "@/hooks/db/useSettings";
import { useTasks } from "@/hooks/db/useTasks";
import { useEvents } from "@/hooks/db/useEvents";
import { useStreaks } from "@/hooks/db/useStreaks";
import { useDaySchemas } from "@/hooks/db/useDaySchemas";
import { PLAN_DND_ACCESSIBILITY, useDashboardDnd, usePlanSensors } from "@/hooks/useDashboardDnd";
import { useOccurrenceScope } from "@/hooks/useOccurrenceScope";
import { useCalendarProviders } from "@/hooks/db/useCalendarProviders";
import { seriesOccurrence } from "@/lib/eventUtils";
import { useToast } from "@/providers/ToastProvider";
import type { Event } from "@/types/events";
import { useConfirmedMove } from "@/hooks/useConfirmedMove";
import { usePlanByHour } from "@/hooks/usePlanByHour";
import { useEnabledModules } from "@/hooks/useEnabledModules";
import { activeEnergy, filterByEnergy } from "@/lib/energy";
import { NEXT_DAY_DROP_ID } from "./DroppableNextDay";
import DayNews from "@/components/dashboard/DayNews";
import { useDragAutoscroll } from "@/hooks/useDragAutoscroll";
import type { DragStartEvent, DragEndEvent } from "@dnd-kit/core";
import { useDailyOverrides } from "@/hooks/db/useDailyOverrides";

import { DayEvents } from "./DayEvents";
import { DailyPlan } from "./DailyPlan";
import { DayTasks } from "./DayTasks";
import { DayStreaks } from "./DayStreaks";
import { DraggingTaskItem, DraggingEventItem } from "./DraggingItem";
import { AddButton, CancelButton } from "../ui/CommonButtons";
import DayHeader from "./DayHeader";
import QuickNotes from "./QuickNotes";
import DailyBrief from "./DailyBrief";
import RecurringPreviewList from "../tasks/RecurringPreviewList";
import { useRecurringTaskPreviews } from "@/hooks/db/useRecurringTaskPreviews";
import DaySchemaSwitcher from "./DaySchemaSwitcher";
import { useDaySchemaChoice } from "@/hooks/db/useDaySchemaChoice";
import { resolveActiveSchema } from "@/lib/daySchemas";
import { useWorkLogs } from "@/hooks/db/useWorkLogs";
import { useTrainsForDate } from "@/hooks/db/useTrains";

const EventForm = dynamic(() => import("../calendar/EventForm"), { ssr: false });
const TaskForm = dynamic(() => import("../tasks/TaskForm"), { ssr: false });

/** Rutyna ze schematu albo przeniesiona z poprzedniego dnia (nie jest zadaniem). */
const isRoutineId = (id: string) => id.startsWith("schema-") || id.startsWith("carried-");

interface DayViewProps {
  date: Date;
  onDateChange?: (newDate: Date) => void;
}

type DraftForm = {
  id: string;
  type: "task" | "event";
};

export default function DayView({ date, onDateChange }: Readonly<DayViewProps>) {
  const { user } = useAuth();
  const userId = user!.id;
  const { settings, loading: loadingSettings, fetching: fetchingSettings, updateSettings } = useSettings();
  const { isEnabled } = useEnabledModules();
  const newsEnabled = isEnabled("/news");

  const dateStr = useMemo(() => format(date, "yyyy-MM-dd"), [date]);
  const currentDayOfWeek = (date.getDay() + 6) % 7;
  const userOptions = settings?.users ?? [];
  const now = useNow();
  const isToday = dateStr === format(now, "yyyy-MM-dd");

  const handlePrevDay = () => {
    if (onDateChange) {
      const prev = new Date(date);
      prev.setDate(prev.getDate() - 1);
      onDateChange(prev);
    }
  };

  const handleNextDay = () => {
    if (onDateChange) {
      const next = new Date(date);
      next.setDate(next.getDate() + 1);
      onDateChange(next);
    }
  };

  const [draftForms, setDraftForms] = useState<DraftForm[]>([]);
  const [draggedSchemaTitle, setDraggedSchemaTitle] = useState<string | null>(null);

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showEventForm, setShowEventForm] = useState(false);

  const {
    tasks,
    fetchTasks,
    setDoneTask,
    addTask,
    deleteTask,
    editTask,
    loading: loadingTasks,
    fetching: fetchingTasks,
    acceptTask,
  } = useTasks(dateStr, dateStr);
  const {
    events,
    fetchEvents,
    addEvent,
    deleteEvent,
    editEvent,
    fetching: fetchingEvents,
    loading: loadingEvents,
    moveOccurrence,
    cancelOccurrence,
    resetOccurrence,
    overrideFor,
  } = useEvents(dateStr, dateStr);
  const askOccurrenceScope = useOccurrenceScope();
  const calendarProviderOf = useCalendarProviders();
  const { toast } = useToast();
  const { streaks, getMilestoneMessage, fetching: fetchingStreaks } = useStreaks();
  const { schemas } = useDaySchemas();
  const { workLogs } = useWorkLogs(dateStr);
  const { trains } = useTrainsForDate(dateStr);

  // Szkielety tylko przy pierwszym wczytaniu danego dnia; powrót do odwiedzonego dnia
  // pokazuje dotychczasowe dane od razu. Zbiór aktualizowany w trakcie renderu.
  const [loadedDates, setLoadedDates] = useState<ReadonlySet<string>>(() => new Set());
  if (!fetchingTasks && !fetchingEvents && !loadedDates.has(dateStr)) {
    setLoadedDates((prev) => new Set(prev).add(dateStr));
  }
  const isFirstLoadForDate = !loadedDates.has(dateStr);

  const { overrides, hideSchema, moveSchema, restoreSchema, carryToNextDay, fetchOverrides } =
    useDailyOverrides(dateStr);
  const confirmMove = useConfirmedMove();
  const {
    choice: schemaChoice,
    setChoice: setSchemaChoice,
    available: schemaChoiceAvailable,
    saving: savingSchemaChoice,
  } = useDaySchemaChoice(dateStr, () => void fetchOverrides());
  const activeSchema = useMemo(
    () => resolveActiveSchema(schemas, currentDayOfWeek, schemaChoice),
    [schemas, currentDayOfWeek, schemaChoice]
  );

  /** Czy wystąpienie serii ma już własny termin (wtedy da się go przywrócić). */
  const isOccurrenceChanged = useCallback(
    (event: Event) => {
      const occurrence = seriesOccurrence(String(event.id));
      return Boolean(occurrence && overrideFor(occurrence.seriesId, occurrence.occurrenceDate));
    },
    [overrideFor]
  );

  /** Odwołanie jednego terminu serii: pytamy o potwierdzenie, a przy wydarzeniu dzielonym – o zakres. */
  const handleCancelOccurrence = useCallback(
    async (event: Event, occurrenceDate: string) => {
      // Outlook nie zna odwołanego wystąpienia – Graph usuwa je z serii i aplikacja go już nie odtworzy.
      const outlookWarning =
        calendarProviderOf(event) === "outlook"
          ? " Wydarzenie jest powiązane z Outlookiem: ten termin zostanie tam usunięty z serii i nie da się go przywrócić z aplikacji."
          : "";
      const ok = await toast.confirm(
        `Odwołać ten jeden termin „${event.title}”? Kolejne terminy zostają.${outlookWarning}`,
        {
          confirmLabel: "Odwołaj termin",
          cancelLabel: "Zostaw",
        }
      );
      if (!ok) return;
      const { shared } = await askOccurrenceScope(event, "cancel");
      if (await cancelOccurrence(event, occurrenceDate, { shared })) toast.success("Termin odwołany");
    },
    [toast, askOccurrenceScope, cancelOccurrence, calendarProviderOf]
  );

  /** Powrót wystąpienia na termin z reguły. */
  const handleRestoreOccurrence = useCallback(
    async (event: Event, occurrenceDate: string) => {
      if (await resetOccurrence(event, occurrenceDate)) toast.success("Przywrócono termin z serii");
    },
    [resetOccurrence, toast]
  );

  const { draggedTask, draggedEventTitle, handleDragStart, handleDragEnd } = useDashboardDnd({
    tasks,
    events,
    userId,
    date,
    editTask,
    editEvent,
    moveOccurrence,
    resetOccurrence,
    overrideFor,
  });

  const sensors = usePlanSensors();

  useDragAutoscroll(Boolean(draggedTask || draggedEventTitle || draggedSchemaTitle));

  // Przyszłe wystąpienia zadań cyklicznych na ten dzień (podgląd).
  const repeatPreviews = useRecurringTaskPreviews(dateStr, dateStr, tasks);

  const activeTasks = useMemo(() => tasks.filter((t) => t.status != "done"), [tasks]);
  // Tryb energii dotyczy tylko dnia, na który wybrano poziom; „Pokaż wszystko” działa do zmiany dnia.
  const energy = activeEnergy(settings, dateStr);
  const [showAllFor, setShowAllFor] = useState<string | null>(null);
  const showAll = showAllFor === dateStr;
  const energyFilter = showAll ? null : energy;
  const visibleTasks = useMemo(() => filterByEnergy(activeTasks, energyFilter), [activeTasks, energyFilter]);
  const hiddenTasks = activeTasks.length - visibleTasks.length;
  const scheduledTasks = useMemo(() => visibleTasks.filter((t) => t.scheduled_time), [visibleTasks]);
  const unscheduledTasks = useMemo(() => visibleTasks.filter((t) => !t.scheduled_time), [visibleTasks]);

  const planByHour = usePlanByHour({
    schemas,
    activeSchema,
    events,
    workLogs,
    scheduledTasks,
    trains,
    currentDayOfWeek,
    isToday,
    overrides,
    hideRoutines: energyFilter?.hide_routines ?? false,
  });

  const streaksWithMilestones = useMemo(() => {
    if (!streaks) return [];
    return streaks
      .map((streak) => ({
        ...streak,
        milestoneMessage: getMilestoneMessage(streak.start_date),
      }))
      .filter((streak) => streak.milestoneMessage !== "");
  }, [streaks, getMilestoneMessage]);

  const handleDragStartCustom = (event: DragStartEvent) => {
    const { active } = event;
    const activeId = String(active.id);

    if (activeId.startsWith("plan-schema-")) {
      const schemaId = activeId.replaceAll("plan-schema-", "");
      let title = "Rutyna";
      for (const hour of Object.keys(planByHour)) {
        const found = planByHour[hour].find((i) => i.id === schemaId);
        if (found) {
          title = found.title;
          break;
        }
      }
      setDraggedSchemaTitle(title);
    } else {
      handleDragStart(event);
    }
  };

  const handleCarryToNextDay = async (schemaId: string) => {
    const slot = Object.keys(planByHour).find((h) =>
      planByHour[h].some((i) => i.type === "schema" && i.id === schemaId)
    );
    const item = planByHour[slot ?? ""]?.find((i) => i.type === "schema" && i.id === schemaId);
    if (!slot || !item) return;
    // Dokładna godzina (z minutami): z wyjątku albo ze schematu; inaczej pełna godzina slotu.
    const entry = activeSchema?.entries[Number(schemaId.replace("schema-", ""))];
    const time = overrides.find((o) => o.schema_id === schemaId)?.new_time || entry?.time || slot;

    let undo: (() => Promise<boolean>) | null = null;
    await confirmMove({
      title: item.title,
      targetLabel: "następny dzień",
      apply: async () => {
        undo = await carryToNextDay(schemaId, item.title, time.slice(0, 5));
        return undo !== null;
      },
      revert: async () => (undo ? undo() : false),
    });
  };

  const handleDragEndCustom = async (event: DragEndEvent) => {
    const { active, over } = event;
    setDraggedSchemaTitle(null);

    const activeId = String(active.id);
    if (activeId.startsWith("plan-schema-")) {
      if (!over) return;
      if (over.id === NEXT_DAY_DROP_ID) {
        await handleCarryToNextDay(activeId.replaceAll("plan-schema-", ""));
        return;
      }
      const schemaId = activeId.replaceAll("plan-schema-", "");

      const timeMatch = /\d{2}:\d{2}/.exec(String(over.id));
      if (!timeMatch) return;

      const newTime = timeMatch[0];

      // Bieżący slot rutyny (klucz „HH:00” w planie) – upuszczenie w tym samym slocie = brak zmiany.
      const currentSlot = Object.keys(planByHour).find((h) =>
        planByHour[h].some((i) => i.type === "schema" && i.id === schemaId)
      );
      if (currentSlot?.slice(0, 2) === newTime.slice(0, 2)) return;
      const title =
        planByHour[currentSlot ?? ""]?.find((i) => i.type === "schema" && i.id === schemaId)?.title ?? "rutynę";

      const previous = overrides.find((o) => o.schema_id === schemaId);
      await confirmMove({
        title,
        targetLabel: newTime,
        apply: () => moveSchema(schemaId, newTime),
        revert: () => restoreSchema(schemaId, previous),
      });
    } else {
      void handleDragEnd(event);
    }
  };

  const handleRemoveFromSchedule = useCallback(
    async (id: string, type?: string) => {
      if (type === "schema" || isRoutineId(id)) {
        await hideSchema(id);
        return;
      }

      const current = tasks.find((t) => String(t.id) === String(id));
      if (current) {
        await editTask({ ...current, scheduled_time: null });
      }
    },
    [hideSchema, tasks, editTask]
  );

  const handleMarkAsDone = useCallback(
    async (id: string) => {
      if (isRoutineId(id)) {
        await hideSchema(id);
      } else {
        await setDoneTask(id);
        void fetchTasks();
      }
    },
    [hideSchema, setDoneTask, fetchTasks]
  );

  const handleAddDraft = (type: "task" | "event") => {
    setDraftForms((prev) => [...prev, { id: crypto.randomUUID(), type }]);
  };

  const handleRemoveDraft = (id: string) => {
    setDraftForms((prev) => prev.filter((f) => f.id !== id));
  };

  const dragPreview = (() => {
    if (draggedTask) {
      return <DraggingTaskItem title={draggedTask.title} />;
    }

    if (draggedEventTitle) {
      return <DraggingEventItem title={draggedEventTitle} />;
    }

    if (draggedSchemaTitle) {
      return <DraggingTaskItem title={draggedSchemaTitle} />;
    }

    return null;
  })();

  return (
    <DndContext
      sensors={sensors}
      accessibility={PLAN_DND_ACCESSIBILITY}
      onDragStart={handleDragStartCustom}
      onDragEnd={handleDragEndCustom}
    >
      <div className="mx-auto w-full space-y-4 sm:space-y-6">
        <DayHeader
          date={date}
          dateStr={dateStr}
          onPrev={handlePrevDay}
          onNext={handleNextDay}
          handleAddDraft={handleAddDraft}
          settings={settings}
          loadingSettings={loadingSettings || fetchingSettings}
        />

        {!fetchingSettings && (
          <>
            {isToday && <DailyBrief today={dateStr} tasks={tasks} events={events} trains={trains} />}

            {draftForms.length > 0 && (
              <div className="multi-draft-container mb-6 space-y-4">
                {draftForms.map((draft, idx) => (
                  <div key={draft.id} className="relative w-full md:w-fit">
                    <div className="absolute -top-2 -left-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-xs font-bold text-white">
                      {idx + 1}
                    </div>
                    {draft.type === "event" ? (
                      <EventForm
                        currentDate={date}
                        selectedDate={date}
                        addAnother={() => handleAddDraft("event")}
                        onEventsChange={() => {
                          void fetchEvents();
                          handleRemoveDraft(draft.id);
                        }}
                        addEvent={addEvent}
                        onCancel={() => handleRemoveDraft(draft.id)}
                        loading={loadingEvents}
                        addMany
                      />
                    ) : (
                      <TaskForm
                        selectedDate={dateStr}
                        addTask={addTask}
                        addAnother={() => handleAddDraft("task")}
                        onTasksChange={() => {
                          void fetchTasks();
                          handleRemoveDraft(draft.id);
                        }}
                        onCancel={() => handleRemoveDraft(draft.id)}
                        loading={loadingTasks}
                        addMany
                      />
                    )}
                  </div>
                ))}
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <button
                    onClick={() => {
                      const forms = document.querySelectorAll(".multi-draft-container form");
                      forms.forEach((form) => {
                        const f = form as HTMLFormElement;
                        if (typeof f.requestSubmit === "function") {
                          f.requestSubmit();
                        } else {
                          f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
                        }
                      });
                    }}
                    type="button"
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-secondary py-3 text-sm font-bold text-white transition-colors hover:bg-secondary-hover"
                  >
                    Dodaj wszystkie {draftForms.length}
                    <SaveAll className="h-5 w-5" />
                  </button>

                  <CancelButton onClick={() => setDraftForms([])} />
                </div>
              </div>
            )}

            <QuickNotes
              date={date}
              dateStr={dateStr}
              addTask={addTask}
              addEvent={addEvent}
              onTaskCreated={() => void fetchTasks()}
              onEventCreated={() => void fetchEvents()}
              loadingEvents={loadingEvents}
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-3 lg:col-span-2">
                {schemaChoiceAvailable && (
                  <DaySchemaSwitcher
                    schemas={schemas}
                    weekday={currentDayOfWeek}
                    choice={schemaChoice}
                    onChange={(v) => void setSchemaChoice(v)}
                    disabled={savingSchemaChoice}
                  />
                )}
                {energy && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line bg-surface px-3 text-sm text-text-secondary">
                    <span>
                      Energia: <strong className="text-text">{energy.label.toLowerCase()}</strong>
                      {hiddenTasks > 0 && ` · ukryte zadania: ${hiddenTasks}`}
                      {energyFilter?.hide_routines && " · rutyny ukryte"}
                    </span>
                    <button
                      type="button"
                      className="ml-auto min-h-11 font-semibold text-primary hover:underline"
                      onClick={() => setShowAllFor(showAll ? null : dateStr)}
                    >
                      {showAll ? "Zastosuj tryb" : "Pokaż wszystko"}
                    </button>
                    <button
                      type="button"
                      className="min-h-11 font-semibold text-text-secondary hover:underline"
                      onClick={() => void updateSettings({ energy_level: null, energy_date: null })}
                    >
                      Wyłącz na dziś
                    </button>
                  </div>
                )}
                <DailyPlan
                  showNextDayDrop={Boolean(draggedSchemaTitle)}
                  planByHour={planByHour}
                  handleMarkAsDone={handleMarkAsDone}
                  handleRemoveFromSchedule={handleRemoveFromSchedule}
                />
              </div>

              <div className="space-y-6 lg:col-span-1">
                <section>
                  <div className="mb-6 flex flex-nowrap items-center justify-between border-b border-line pb-4">
                    <h2 className="section-title flex items-center gap-2">
                      <ListTodo className="h-5 w-5 text-primary" />
                      Zadania
                    </h2>
                    {!showTaskForm && <AddButton onClick={() => setShowTaskForm(true)} />}
                  </div>

                  {showTaskForm && (
                    <div className="mb-6 animate-in fade-in slide-in-from-top-4">
                      <TaskForm
                        selectedDate={dateStr}
                        addTask={addTask}
                        onTasksChange={() => {
                          void fetchTasks();
                          setShowTaskForm(false);
                        }}
                        onCancel={() => setShowTaskForm(false)}
                        loading={loadingTasks}
                      />
                    </div>
                  )}

                  <DayTasks
                    tasks={unscheduledTasks}
                    acceptTask={acceptTask}
                    setDoneTask={setDoneTask}
                    editTask={editTask}
                    deleteTask={deleteTask}
                    fetchingTasks={fetchingTasks && isFirstLoadForDate}
                    loadingTasks={loadingTasks}
                    fetchTasks={fetchTasks}
                    userId={userId}
                    userOptions={userOptions}
                  />
                  <RecurringPreviewList previews={repeatPreviews} />
                </section>

                <section>
                  <div className="mb-6 flex flex-nowrap items-center justify-between border-b border-line pb-4">
                    <h2 className="section-title flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-primary" /> Wydarzenia
                    </h2>
                    {!showEventForm && <AddButton onClick={() => setShowEventForm(true)} />}
                  </div>

                  {showEventForm && (
                    <div className="mb-6 animate-in fade-in slide-in-from-top-4">
                      <EventForm
                        currentDate={date}
                        selectedDate={date}
                        onEventsChange={() => {
                          void fetchEvents();
                          setShowEventForm(false);
                        }}
                        addEvent={addEvent}
                        onCancel={() => setShowEventForm(false)}
                        loading={loadingEvents}
                      />
                    </div>
                  )}

                  <DayEvents
                    events={events}
                    loadingEvents={loadingEvents}
                    fetchingEvents={fetchingEvents && isFirstLoadForDate}
                    onEditEvent={editEvent}
                    onDeleteEvent={deleteEvent}
                    onEventsChange={fetchEvents}
                    userOptions={userOptions}
                    onCancelOccurrence={handleCancelOccurrence}
                    onRestoreOccurrence={handleRestoreOccurrence}
                    isOccurrenceChanged={isOccurrenceChanged}
                  />
                </section>

                {isToday && newsEnabled && <DayNews />}

                {streaksWithMilestones.length > 0 && (
                  <section>
                    <div className="mb-6 flex flex-nowrap items-center justify-between border-b border-line pb-4">
                      <h2 className="section-title flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-primary" /> Postępy
                      </h2>
                    </div>
                    <DayStreaks
                      streaks={streaksWithMilestones}
                      fetchingStreaks={fetchingStreaks && isFirstLoadForDate}
                    />
                  </section>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <DragOverlay
        style={{ touchAction: "none" }}
        dropAnimation={{ sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: "0.5" } } }) }}
      >
        {dragPreview}
      </DragOverlay>
    </DndContext>
  );
}
