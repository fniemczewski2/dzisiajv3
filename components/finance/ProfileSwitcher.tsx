// components/finance/ProfileSwitcher.tsx
//
// Wybór profilu finansowego (konto osobiste, firmowe, wspólne…) – lista rozwijana jak przełącznik
// schematu dnia. „Wszystkie” pokazuje dane ze wszystkich profili; pozycje bez profilu widać tylko tam.

import React from "react";
import { WalletCards } from "lucide-react";
import type { FinanceProfile } from "@/types/finance";
import SelectSwitcher from "../ui/SelectSwitcher";

interface Props {
  profiles: readonly FinanceProfile[];
  value: string | null;
  onChange: (id: string | null) => void;
}

export default function ProfileSwitcher({ profiles, value, onChange }: Readonly<Props>) {
  if (profiles.length === 0) return null;
  return (
    <SelectSwitcher
      Icon={WalletCards}
      title="Profil"
      label="Wybierz profil finansowy:"
      value={value ?? ""}
      onChange={(id) => onChange(id || null)}
      options={[{ value: "", label: "Wszystkie" }, ...profiles.map((p) => ({ value: p.id, label: p.name }))]}
    />
  );
}
