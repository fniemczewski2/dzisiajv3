// pages/calendar.tsx

import dynamic from "next/dynamic";
import { useCallback, useState, useEffect } from "react";
import MonthView from "@/components/calendar/MonthView";
import SpecialDayList, { useSpecialDays } from "@/components/calendar/BirthdayIndicator";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonCalendar } from "@/components/ui/Skeleton";
import { useEvents } from "@/hooks/db/useEvents";
import { format, parseISO, startOfMonth, endOfMonth } from "date-fns";
import CalendarHeader from "@/components/calendar/CalendarHeader";
import { AddButton, UploadButton } from "@/components/ui/CommonButtons";
import { useQuickAction } from "@/hooks/useQuickAction";
import { useMoods } from "@/hooks/db/useMoods";
import { useSettings } from "@/hooks/db/useSettings";
import { DEFAULT_MOODS } from "@/config/defaults";
import ConnectedCalendars from "@/components/calendar/ConnectedCalendars";
import Seo from "@/components/ui/SEO";
import { useRouter } from "next/router";

const EventForm = dynamic(() => import("../components/calendar/EventForm"), { ssr: false });
const DayView = dynamic(() => import("../components/dashboard/DayView"), { ssr: false });
const EventsBulkImport = dynamic(() => import("../components/calendar/EventsBulkImport"), { ssr: false });

export default function CalendarPage() {
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const rangeStart = format(startOfMonth(currentDate), "yyyy-MM-dd");
  const rangeEnd = format(endOfMonth(currentDate), "yyyy-MM-dd");

  const { events, fetching, addEvent, fetchEvents } = useEvents(rangeStart, rangeEnd);

  const specialDays = useSpecialDays(currentDate);
  const { moods } = useMoods();
  const { settings } = useSettings();
  const moodOptions = settings.mood_options?.length ? settings.mood_options : DEFAULT_MOODS;

  const goToPrevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const goToNextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

  const handleAfterAdd = useCallback(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const handleCancelForm = useCallback(() => setShowForm(false), []);

  useQuickAction({ onActionAdd: () => setShowForm(true) });
  // Powiązanie #Wydarzenie i powiadomienia: `?day=yyyy-MM-dd` otwiera plan tego dnia.
  useEffect(() => {
    const day = router.query.day;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    // `focus` zostaje w adresie – przewinięcie do wydarzenia robi plan dnia.
    const { focus } = router.query;
    const next = { pathname: "/calendar", query: typeof focus === "string" ? { focus } : {} };
    void router.replace(next, undefined, { shallow: true }).then(() => setSelectedDate(parseISO(day)));
  }, [router.query.day, router]);
  useEffect(() => {
    if (router.query.reset === "true") {
      // Wyczyszczenie parametru w adresie, potem powrót do bieżącego miesiąca.
      void router.replace("/calendar", undefined, { shallow: true }).then(() => setSelectedDate(null));
    }
  }, [router.query.reset, router]);

  return (
    <>
      <Seo
        title="Kalendarz"
        description="Planuj wydarzenia, udostępniaj je innym i synchronizuj z Kalendarzem Google oraz Outlookiem. Urodziny i imieniny bliskich widać obok wydarzeń."
        canonical="https://www.dzisiaj.fun/calendar"
      />

      {selectedDate ? (
        <DayView date={selectedDate} onDateChange={setSelectedDate} />
      ) : (
        <>
          <div className="mb-6 flex items-center justify-between gap-2">
            <h1 className="page-title">Kalendarz</h1>
            <div className="flex items-center gap-2">
              {!showImport && <UploadButton small onClick={() => setShowImport(true)} />}
              {!showForm && !selectedDate && <AddButton onClick={() => setShowForm(true)} />}
            </div>
          </div>

          {showImport && (
            <div className="mb-6">
              <EventsBulkImport onImported={handleAfterAdd} onClose={() => setShowImport(false)} />
            </div>
          )}

          {showForm && (
            <div className="mb-6 animate-in fade-in slide-in-from-top-4">
              <EventForm
                addEvent={addEvent}
                currentDate={currentDate}
                selectedDate={selectedDate}
                onEventsChange={handleAfterAdd}
                onCancel={handleCancelForm}
                loading={fetching}
              />
            </div>
          )}

          {!selectedDate && <CalendarHeader currentDate={currentDate} onPrev={goToPrevMonth} onNext={goToNextMonth} />}

          <LoadGate queries={["events", "event-overrides"]} message="Nie udało się pobrać wydarzeń.">
            {fetching ? (
              <SkeletonCalendar />
            ) : (
              <MonthView
                currentDate={currentDate}
                events={events}
                onSelectDate={(date) => setSelectedDate(date)}
                moods={moods}
                moodOptions={moodOptions}
                specialDays={specialDays}
              />
            )}
          </LoadGate>

          <LoadGate queries={["people-dates"]} message="Nie udało się pobrać urodzin i imienin." />

          {specialDays.length > 0 && (
            <section aria-labelledby="special-days-heading" className="card mt-4 max-w-none p-3 md:max-w-none">
              <h2 id="special-days-heading" className="section-title mb-2">
                Święta, urodziny i imieniny
              </h2>
              <SpecialDayList
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                days={specialDays}
                onPick={(day) => setSelectedDate(parseISO(day))}
              />
            </section>
          )}
        </>
      )}
      {!selectedDate && (
        <div className="mt-8 space-y-4">
          <ConnectedCalendars />
        </div>
      )}
    </>
  );
}
