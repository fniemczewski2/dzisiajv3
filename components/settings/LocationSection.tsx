// components/settings/LocationSection.tsx

import React, { useState } from "react";
import { MapPin } from "lucide-react";
import { SecondaryFullButton } from "../ui/CommonButtons";
import SettingsCard, { DetailsToggle } from "./SettingsCard";

interface LocationSectionProps {
  onRequestLocation: () => void;
  locationStatus: string | null;
}

export default function LocationSection({ onRequestLocation, locationStatus }: Readonly<LocationSectionProps>) {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <SettingsCard
      title="Lokalizacja"
      icon={MapPin}
      actions={<DetailsToggle open={showDetails} onToggle={() => setShowDetails(!showDetails)} />}
    >
      {showDetails && (
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="flex flex-col justify-between gap-2 text-xs sm:flex-row sm:items-center sm:text-sm">
            <span className="font-semibold text-text-secondary">Aktualne współrzędne:</span>
            <span className="card px-2.5 py-1 font-mono font-medium text-text">{locationStatus || "Brak danych"}</span>
          </div>
        </div>
      )}

      <SecondaryFullButton onClick={() => onRequestLocation()} Icon={MapPin}>
        Pobierz lokalizację
      </SecondaryFullButton>
    </SettingsCard>
  );
}
