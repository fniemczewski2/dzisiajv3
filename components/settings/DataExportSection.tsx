// components/settings/DataExportSection.tsx

import React from "react";
import { Download } from "lucide-react";
import { SecondaryFullButton } from "@/components/ui/CommonButtons";
import SettingsCard from "./SettingsCard";
import { useDataExport } from "@/hooks/useDataExport";

export default function DataExportSection() {
  const { exportData, exporting } = useDataExport();

  return (
    <SettingsCard id="kopia" title="Kopia danych" icon={Download}>
      <p className="text-sm text-text-secondary">
        Pobierz wszystkie swoje dane z aplikacji w jednym pliku JSON. Plik nie zawiera haseł ani tokenów dostępu do
        integracji.
      </p>
      <SecondaryFullButton Icon={Download} onClick={() => void exportData()} disabled={exporting} ariaBusy={exporting}>
        {exporting ? "Przygotowuję kopię…" : "Pobierz"}
      </SecondaryFullButton>
    </SettingsCard>
  );
}
