// pages/trains.tsx

import { PAST_TRAINS_PAGE_SIZE } from "@/config/limits";
import React, { useState } from "react";
import Seo from "@/components/ui/SEO";
import NoResultsState from "@/components/ui/NoResultsState";
import { SkeletonTrainCard } from "@/components/ui/Skeleton";
import { AddButton } from "@/components/ui/CommonButtons";
import { useTrains } from "@/hooks/db/useTrains";
import AddTrainForm from "@/components/transport/AddTrainWidget";
import { TrackedTrainCard } from "@/components/transport/TrackedTrainCard";
import StationBoardWidget from "@/components/transport/StationBoard";
import type { TrackedTrain } from "@/types/transport";

/** Ile odbytych podróży pokazujemy naraz. */

export default function TrainsPage() {
  const [expanded, setExpanded] = useState(false);
  const { currentTrains, upcomingTrains, pastTrains, addTrain, deleteTrain, updateTrain, fetching } = useTrains();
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
            {!expanded && <AddButton onClick={() => setExpanded(true)} />}
          </div>
          <AddTrainForm onTrainAdded={addTrain} expanded={expanded} setExpanded={setExpanded} />
          <div className="mt-4 grid min-w-0 items-start gap-6 md:grid-cols-2">
            <div className="min-w-0 space-y-4">{trainsContent}</div>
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
              <p className="mb-3 text-sm text-text-secondary">Ostatnie 12 miesięcy, od najnowszych.</p>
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
