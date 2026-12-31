// components/dashboard/TrainPlanItem.tsx

import { formatDatePl } from "@/lib/dateUtils";
import { describeFinalPunctuality, describeTrainPunctuality, type TrainPunctualityKind } from "@/lib/trainPunctuality";
import { useNow } from "@/hooks/useNow";
import { TRAIN_STATUS_REFRESH_MS, TRAIN_PLAN_TICK_MS } from "@/config/timing";
import React, { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, TrainFront } from "lucide-react";
import TicketQrModal from "../transport/TicketQrModal";
import { useTrainPlanStatus } from "@/hooks/db/useTrains";
import type { TrackedTrain } from "@/types/transport";
import { actionButton } from "../ui/CommonButtons";
import {
  cleanValue,
  expectedDeparture,
  formatHm,
  isStatusRelevant,
  plannedDeparture,
  trainTimePhase,
} from "@/lib/trainPlan";

function Detail({ label, value }: Readonly<{ label: string; value: string | null }>) {
  return (
    <div className="flex- 1 flex min-w-0 items-end justify-center">
      <span className="text-xs text-text-muted">{label}:&nbsp;</span>
      <span className={`truncate text-sm font-bold tabular-nums ${value ? "text-text" : "text-text-muted"}`}>
        {value ?? "-"}
      </span>
    </div>
  );
}

const BADGE_CLASS: Record<TrainPunctualityKind, string> = {
  cancelled: "bg-danger-solid text-white",
  delayed: "bg-warning-solid text-white",
  onTime: "bg-success-solid text-white",
  noData: "bg-input text-white",
  notTracked: "bg-input text-white",
};

function TimeValue({
  planned,
  expected,
  delayed,
  fallback,
}: Readonly<{
  planned: Date | null | undefined;
  expected: Date | null | undefined;
  delayed: boolean;
  fallback: string;
}>) {
  if (!planned) return <>{fallback}</>;
  if (delayed && expected) {
    return <span className="text-warning">{formatHm(expected)}</span>;
  }
  return <>{formatHm(planned)}</>;
}

/** Ruch palca, powyżej którego traktujemy gest jako przewijanie lub przeciąganie, a nie kliknięcie (px). */
const CLICK_SLOP_PX = 8;

export const TrainPlanItem = React.memo(({ train }: Readonly<{ train: TrackedTrain }>) => {
  const now = useNow(TRAIN_PLAN_TICK_MS);
  const [showQr, setShowQr] = useState(false);
  // Kafelek leży w elemencie przeciąganym (hooks/useDashboardDnd.ts): po przeciągnięciu przeglądarka
  // i tak wysyła click, więc porównujemy punkt wciśnięcia z punktem puszczenia.
  const pressPoint = useRef<{ x: number; y: number } | null>(null);

  const relevant = isStatusRelevant(train, now);
  const { delay, platform, status, loading, hide, stop, matchedByDeparture } = useTrainPlanStatus(train, {
    enabled: relevant,
    refreshMs: relevant ? TRAIN_STATUS_REFRESH_MS : 0,
  });

  const isArrival = stop.phase === "arrival";
  const planned = isArrival ? stop.planned : (stop.planned ?? plannedDeparture(train));
  const statusLower = status.toLowerCase();
  const cancelled = statusLower.includes("odwołany");
  const inTransit = statusLower.includes("w trasie");
  const arrived = hide;
  const delayed = !cancelled && delay > 0;
  const expected = isArrival ? stop.expected : (stop.expected ?? expectedDeparture(train, delay));
  const platformValue = cleanValue(platform);
  const title = train.trainName ? train.trainName : train.trainNumber || "Pociąg";
  const timeLabel = isArrival ? `Przyjazd do: ${stop.station}` : `Odjazd z: ${stop.station}`;

  // Przejazd odbyty: pokazujemy zapisane opóźnienie przyjazdu zamiast odpytywać PKP PLK.
  // Dane z przejazdu nie znikają po zamknięciu okna ani po przeładowaniu strony.
  const finished = trainTimePhase(train, now) === "past" || arrived;
  const punctuality =
    (finished ? describeFinalPunctuality(train) : null) ??
    describeTrainPunctuality({
      status: loading ? "" : status,
      delay,
      tracked: relevant || inTransit || arrived,
      finished,
    });
  const badge = { text: punctuality.label, cls: BADGE_CLASS[punctuality.kind] };
  const qrPayload = train.qrPayload ?? null;

  const openQr = (event: React.MouseEvent) => {
    if (!qrPayload) return;
    const start = pressPoint.current;
    pressPoint.current = null;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP_PX) return;
    setShowQr(true);
  };

  return (
    <div className={"group relative mb-2 rounded-lg border border-line bg-surface p-2 text-text transition-colors"}>
      {/* Kliknięcie kafelka pokazuje kod QR biletu. Warstwa, a nie przycisk obejmujący całą treść:
          wewnątrz kafelka jest odnośnik do „Pociągów”, a zagnieżdżanie elementów klikalnych jest niepoprawne. */}
      {qrPayload && (
        <button
          type="button"
          className="absolute inset-0 z-0 cursor-pointer rounded-lg"
          aria-label={`Pokaż kod biletu dla pociągu ${train.trainNumber}`}
          onPointerDown={(e) => {
            pressPoint.current = { x: e.clientX, y: e.clientY };
          }}
          onClick={openQr}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-none relative z-10 min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-sm leading-tight font-bold">
            {title}
            {/* Numer z biletu nie istnieje w rozkładzie PLK – pociąg dopasowano po stacji i godzinie. */}
            {matchedByDeparture && train.trainNumber && (
              <span
                className="text-danger"
                title="Numeru z biletu nie ma w rozkładzie PKP PLK – dopasowano po stacji i godzinie odjazdu."
              >
                {train.trainNumber}
              </span>
            )}
          </p>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-text-secondary">
            <span className="truncate">{train.from || "?"}</span>
            <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{train.to || "?"}</span>
          </p>
        </div>
        <div className="relative z-10 flex shrink-0 items-center gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
          {loading && relevant && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-text-muted" aria-label="Aktualizacja statusu" />
          )}
          <span className={`rounded-lg px-2 py-0.5 text-xs font-bold ${badge.cls}`} aria-live="polite">
            {badge.text}
          </span>
          <Link href="/trains" title="Pokaż w pociągach" className={actionButton({ color: "info" })}>
            <TrainFront className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="flex justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col" title={timeLabel}>
          <span className="sr-only">{timeLabel}</span>
          <span className="text-sm font-bold tabular-nums">
            <TimeValue
              planned={planned}
              expected={expected}
              delayed={delayed}
              fallback={(!isArrival && train.departureTime) || "-"}
            />
          </span>
        </div>

        <Detail label="Peron" value={platformValue} />
        <Detail label="Miejsce" value={train.wagon && train.seat ? `${train.wagon}\u00A0|\u00A0${train.seat}` : null} />
      </div>

      {qrPayload && (
        <TicketQrModal
          open={showQr}
          onClose={() => setShowQr(false)}
          payload={qrPayload}
          format={train.qrFormat}
          title={`${train.trainNumber} · ${formatDatePl(train.date)}`}
        />
      )}
    </div>
  );
});
TrainPlanItem.displayName = "TrainPlanItem";
