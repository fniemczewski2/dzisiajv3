// components/transport/TrackedTrainCard.tsx

import { focusElementId } from "@/hooks/useFocusTarget";
import { formatDatePl } from "@/lib/dateUtils";
import { describeFinalPunctuality, describeTrainPunctuality, type TrainPunctualityKind } from "@/lib/trainPunctuality";
import React, { useState } from "react";
import { MapPin, Loader2, AlertTriangle, Clock, TrainFront, History, ScanLine } from "lucide-react";
import { useTrainStatus } from "@/hooks/db/useTrains";
import { CloseButton, DeleteButton, EditButton, ShowQrButton } from "../ui/CommonButtons";
import TicketQrModal from "./TicketQrModal";

interface TrackedTrainProps {
  train: {
    id: string;
    trainNumber: string;
    trainName: string;
    from: string;
    to: string;
    departureTime: string;
    date: string;
    wagon: string;
    seat: string;
    plannedArrival?: string | null;
    needsReview?: boolean;
    /** Treść kodu z biletu (user_trains.qr_payload) i jego format (qr_format). */
    qrPayload?: string | null;
    qrFormat?: "aztec" | "qrcode" | null;
    /** Wynik zapisany po przyjeździe (user_trains.final_*). */
    finalDelay?: number | null;
    finalStatus?: string | null;
    finalRecordedAt?: string | null;
  };
  onDelete: (id: string) => void;
  /** Wpis z poczty: zatwierdzenie bez zmian. */
  onConfirm?: (id: string) => void;
  /** Otwarcie formularza poprawki. */
  onEdit?: (id: string) => void;
  /** Odbyta podróż: bez zapytań o status do PKP PLK, z datą przejazdu. */
  historical?: boolean;
  /** Nadchodząca podróż (przed oknem odpytywania): bez zapytań do PKP PLK. */
  upcoming?: boolean;
}

export const TrackedTrainCard = ({
  train,
  onDelete,
  onConfirm,
  onEdit,
  historical = false,
  upcoming = false,
}: TrackedTrainProps) => {
  // Odbyte i nadchodzące: bez zapytań do PKP PLK (useTrainStatus pilnuje też okna czasowego).
  const [showQr, setShowQr] = useState(false);
  const { delay, platform, status, loading, hide, matchedByDeparture } = useTrainStatus(train, {
    enabled: !historical && !upcoming,
  });
  // Pociąg już dojechał (PKP PLK nie podaje dalszych zdarzeń): zostaje na liście z tym statusem
  // do końca okna (3 h po przyjeździe), potem trafia do „odbytych”.
  const arrived = hide && !historical && !upcoming;
  const isRateLimited = status === "Zbyt wiele zapytań";
  let platformLabel = "Brak peronu";
  if (historical) platformLabel = `Odjazd ${train.date.split("-").reverse().join(".")}`;
  else if (platform && platform !== "-") platformLabel = `Peron ${platform}`;
  const isDepartedFromStart = status?.toLowerCase().includes("w trasie");

  const renderStatusBanner = () => {
    if (upcoming) {
      return (
        <div className="absolute top-0 left-0 flex w-full items-center justify-center gap-1.5 bg-surface py-1.5 text-center text-xs font-bold text-text-secondary">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Nadchodzący
        </div>
      );
    }

    // Odbyty przejazd ma zapisany wynik (user_trains.final_*) – pokazujemy go obok daty.
    const final = describeFinalPunctuality(train);

    if (historical) {
      return (
        <div className="absolute top-0 left-0 flex w-full items-center justify-center gap-1.5 bg-surface py-1.5 text-center text-xs font-bold text-text-secondary">
          <History className="h-3 w-3" aria-hidden="true" />
          Odbyta
          {final && <span className="text-text">· przyjazd {final.label}</span>}
        </div>
      );
    }

    if (loading) {
      return (
        <div className="absolute top-0 left-0 flex w-full items-center justify-center gap-2 bg-surface py-1.5 text-center text-xs font-bold text-text-muted">
          <Loader2 className="h-3 w-3 animate-spin" /> Aktualizacja...
        </div>
      );
    }

    if (arrived) {
      return (
        <div className="absolute top-0 left-0 flex w-full items-center justify-center gap-1.5 bg-surface py-1.5 text-center text-xs font-bold text-text-secondary">
          <MapPin className="h-3 w-3" aria-hidden="true" /> Dojechał
          {final && <span className="text-text">· {final.label}</span>}
        </div>
      );
    }

    if (isRateLimited) {
      return (
        <div className="absolute top-0 left-0 w-full bg-warning-solid py-1.5 text-center text-xs font-bold text-white">
          Limit zapytań osiągnięty.
        </div>
      );
    }

    const punctuality = final ?? describeTrainPunctuality({ status, delay });
    const tone: Record<TrainPunctualityKind, string> = {
      cancelled: "animate-pulse bg-danger-solid",
      delayed: "bg-warning-solid",
      onTime: isDepartedFromStart ? "bg-deco-violet-solid" : "bg-success-solid",
      noData: "bg-input",
      notTracked: "bg-input",
    };
    const Icon = {
      cancelled: AlertTriangle,
      delayed: Clock,
      onTime: isDepartedFromStart ? TrainFront : Clock,
      noData: Clock,
      notTracked: Clock,
    }[punctuality.kind];
    return (
      <div
        className={`absolute top-0 left-0 flex w-full items-center justify-center gap-1 py-1.5 text-center text-xs font-bold text-white ${tone[punctuality.kind]}`}
        aria-live="polite"
      >
        <Icon className="h-3 w-3" aria-hidden="true" /> {punctuality.label}
      </div>
    );
  };

  return (
    <div id={focusElementId(train.id)} className="card relative w-full overflow-hidden p-4 pt-10 transition-all">
      {renderStatusBanner()}
      <div className="mb-4 flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-2xl leading-none font-bold text-text">{train.departureTime}</p>
          <div className="mt-1 inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-xs font-medium">
            <MapPin className="h-3 w-3 text-text-muted" />
            {platformLabel}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <h3
              className={`text-lg leading-tight font-bold ${matchedByDeparture ? "text-danger" : "text-text"}`}
              title={
                matchedByDeparture
                  ? "Numeru z biletu nie ma w rozkładzie PKP PLK – pociąg dopasowano po stacji i godzinie odjazdu."
                  : undefined
              }
            >
              {train.trainNumber}
            </h3>
            {train.trainName && <p className="text-xs font-medium text-text-muted">{train.trainName}</p>}
          </div>
        </div>

        <div className="ml-2 flex w-min gap-1">
          {/* Kod QR odtwarzany z treści zapisanej przy imporcie biletu – do okazania przy kontroli. */}
          {train.qrPayload && (
            <ShowQrButton
              onClick={() => setShowQr(true)}
              ariaLabel={`Pokaż kod biletu dla pociągu ${train.trainNumber}`}
            />
          )}
          {onEdit && <EditButton onClick={() => onEdit(train.id)} ariaLabel={`Popraw pociąg ${train.trainNumber}`} />}
          <DeleteButton onClick={() => onDelete(train.id)} ariaLabel={`Usuń pociąg ${train.trainNumber}`} />
        </div>
      </div>

      {train.needsReview && (
        <div className="mb-4 flex flex-col gap-2 rounded-xl border border-info-line bg-info-soft p-3 text-sm text-info sm:flex-row sm:items-center">
          <ScanLine aria-hidden="true" className="h-5 w-5 shrink-0" />
          <p className="w-full">Dodano automatycznie.</p>
          <CloseButton small onClick={() => onConfirm?.(train.id)} />
        </div>
      )}

      <div className="mb-4 flex items-center justify-between px-1 text-sm text-text">
        <span className="max-w-[40%] truncate font-medium" title={train.from}>
          {train.from}
        </span>
        <div className="relative mx-3 flex-1 border-t-2 border-dashed border-line">
          <div className="absolute -top-1.25 right-0 h-2 w-2 rounded-full bg-primary"></div>
        </div>
        <span className="max-w-[40%] truncate text-right font-medium" title={train.to}>
          {train.to}
        </span>
      </div>

      {train.wagon && train.seat && (
        <div className="mt-2 flex gap-2 border-t border-line pt-3">
          <div className="flex-1 rounded-lg border border-line bg-surface p-2 text-center">
            <p className="text-xs font-semibold text-text-muted">Wagon</p>
            <p className="text-lg font-bold text-text">{train.wagon}</p>
          </div>
          <div className="flex-1 rounded-lg border border-line bg-surface p-2 text-center">
            <p className="text-xs font-semibold text-text-muted">Miejsce</p>
            <p className="text-lg font-bold text-text">{train.seat}</p>
          </div>
        </div>
      )}

      {train.qrPayload && (
        <TicketQrModal
          open={showQr}
          onClose={() => setShowQr(false)}
          payload={train.qrPayload}
          format={train.qrFormat}
          title={`${train.trainNumber} · ${formatDatePl(train.date)}`}
        />
      )}
    </div>
  );
};
