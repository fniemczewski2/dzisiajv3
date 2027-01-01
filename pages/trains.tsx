// pages/trains.tsx

import { useFocusTarget } from "@/hooks/useFocusTarget";
import { useTicketUpload, type ParsedTicket } from "@/lib/trainTicketUtils";
import { PAST_TRAINS_PAGE_SIZE } from "@/config/limits";
import React, { useRef, useState } from "react";
import Seo from "@/components/ui/SEO";
import NoResultsState from "@/components/ui/NoResultsState";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonTrainCard } from "@/components/ui/Skeleton";
import { AddButton, UploadButton } from "@/components/ui/CommonButtons";
import { useTrains } from "@/hooks/db/useTrains";
import AddTrainForm from "@/components/transport/AddTrainWidget";
import { TrackedTrainCard } from "@/components/transport/TrackedTrainCard";
import StationBoardWidget from "@/components/transport/StationBoard";
import type { TrackedTrain } from "@/types/transport";

export default function TrainsPage() {
  const [expanded, setExpanded] = useState(false);
  const { currentTrains, upcomingTrains, pastTrains, addTrain, deleteTrain, updateTrain, fetching } = useTrains();
  const [ticket, setTicket] = useState<ParsedTicket | null>(null);
  const [ticketKey, setTicketKey] = useState(0);
  const ticketInputRef = useRef<HTMLInputElement>(null);
  const { handleFileUpload, loading: readingTicket } = useTicketUpload((parsed) => {
    setTicket(parsed);
    setTicketKey((key) => key + 1);
    setExpanded(true);
  });
  const toggleForm = (open: boolean) => {
    setExpanded(open);
    if (open) return;
    setTicket(null);
    setTicketKey((key) => key + 1);
  };
  const [editingId, setEditingId] = useState<string | null>(null);

  const toInput = (t: TrackedTrain) => ({
    trainNumber: t.trainNumber,
    trainName: t.trainName,
    date: t.date,
    departureTime: t.departureTime,
    from: t.from,
    to: t.to,
    wagon: t.wagon,
    seat: t.seat,
    // Zapis z formularza nadpisuje wiersz, więc kod biletu musi wrócić razem z resztą pól.
    qrPayload: t.qrPayload ?? null,
    qrFormat: t.qrFormat ?? null,
  });

  const renderTrain = (train: TrackedTrain, upcoming: boolean) =>
    editingId === train.id ? (
      <AddTrainForm
        key={train.id}
        idPrefix={`edit-${train.id}-`}
        initial={toInput(train)}
        expanded
        setExpanded={(open) => !open && setEditingId(null)}
        onTrainAdded={(data) => {
          void updateTrain(train.id, data).then((ok) => ok && setEditingId(null));
        }}
      />
    ) : (
      <TrackedTrainCard
        key={train.id}
        train={train}
        onDelete={deleteTrain}
        onEdit={setEditingId}
        onConfirm={confirmHandler(train)}
        upcoming={upcoming}
      />
    );
  /**
   * Zamknięcie komunikatu „Dodano automatycznie” = zatwierdzenie wpisu z poczty bez zmian.
   * Także dla odbytych podróży: wpis z poczty zostaje z tym komunikatem również po przejeździe,
   * a bez tej obsługi krzyżyk na liście odbytych nic nie robił.
   */
  const confirmHandler = (train: TrackedTrain) =>
    train.needsReview ? (id: string) => void updateTrain(id, toInput(train)) : undefined;

  useFocusTarget(!fetching);
  const [pastLimit, setPastLimit] = useState(PAST_TRAINS_PAGE_SIZE);

  let trainsContent;
  if (fetching) {
    trainsContent = (
      <>
        <SkeletonTrainCard />
        <SkeletonTrainCard />
      </>
    );
  } else if (currentTrains.length === 0 && upcomingTrains.length === 0) {
    trainsContent = <NoResultsState text="zaplanowanych podróży kolejowych" />;
  } else {
    // Bieżące (status z PKP PLK na żywo), potem nadchodzące (status od 3 h przed odjazdem).
    trainsContent = (
      <>
        {currentTrains.map((train) => renderTrain(train, false))}
        {upcomingTrains.map((train) => renderTrain(train, true))}
      </>
    );
  }

  return (
    <>
      <Seo
        title="Pociągi"
        description="Śledź pociągi PKP z opóźnieniem na żywo, dodawaj je z biletu PDF i sprawdzaj tablice odjazdów wybranych stacji."
        canonical="https://www.dzisiaj.fun/trains"
      />
      <div className="mb-4 flex items-center">
        <h1 className="page-title">Pociągi</h1>
      </div>

      <div className="space-y-6">
        <section className="min-w-0" aria-labelledby="your-trains-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="your-trains-heading" className="section-title">
              Twoje pociągi
            </h2>
            <div className="flex items-center gap-2">
              <UploadButton
                small
                busy={readingTicket}
                ariaLabel="Dodaj z biletu PDF"
                onClick={() => ticketInputRef.current?.click()}
              />
              <input
                ref={ticketInputRef}
                type="file"
                accept="application/pdf"
                aria-label="Bilet PDF"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              {!expanded && <AddButton onClick={() => setExpanded(true)} />}
            </div>
          </div>
          {/* Nowy klucz po wczytaniu biletu: formularz zaczyna od danych z pliku. */}
          <AddTrainForm
            key={ticketKey}
            initial={ticket?.data}
            missingFromTicket={ticket?.missing}
            onTrainAdded={addTrain}
            expanded={expanded}
            setExpanded={toggleForm}
          />
          <div className="mt-4 grid min-w-0 items-start gap-6 md:grid-cols-2">
            <div className="min-w-0 space-y-4">
              <LoadGate queries={["trains"]} message="Nie udało się pobrać pociągów.">
                {trainsContent}
              </LoadGate>
            </div>
          </div>
        </section>

        {!fetching && pastTrains.length > 0 && (
          <section className="min-w-0" aria-labelledby="past-trains-heading">
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-lg font-semibold">
                <h2 id="past-trains-heading" className="inline">
                  Odbyte podróże ({pastTrains.length})
                </h2>
              </summary>
              <div className="grid min-w-0 items-start gap-4 md:grid-cols-2">
                {pastTrains.slice(0, pastLimit).map((train) => (
                  <TrackedTrainCard
                    key={train.id}
                    train={train}
                    onDelete={deleteTrain}
                    onConfirm={confirmHandler(train)}
                    historical
                  />
                ))}
              </div>
              {pastTrains.length > pastLimit && (
                <button
                  type="button"
                  onClick={() => setPastLimit((n) => n + PAST_TRAINS_PAGE_SIZE)}
                  className="mt-4 min-h-11 w-full rounded-lg border border-line-strong text-sm font-medium text-text hover:bg-surface"
                >
                  Pokaż więcej ({pastTrains.length - pastLimit})
                </button>
              )}
            </details>
          </section>
        )}

        <StationBoardWidget onTrainAdded={addTrain} />
      </div>
    </>
  );
}
