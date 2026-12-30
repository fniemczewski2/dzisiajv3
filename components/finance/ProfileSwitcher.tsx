// components/finance/ProfileSwitcher.tsx
//
// Wybór profilu finansowego (konto osobiste, firmowe, wspólne…) – lista rozwijana jak przełącznik
// schematu dnia. „Wszystkie” pokazuje dane ze wszystkich profili; pozycje bez profilu widać tylko tam.

import React, { useId } from "react";
import { WalletCards } from "lucide-react";
import type { FinanceProfile } from "@/types/finance";

interface Props {
  profiles: readonly FinanceProfile[];
  value: string | null;
  onChange: (id: string | null) => void;
}

export default function ProfileSwitcher({ profiles, value, onChange }: Readonly<Props>) {
  const id = useId();
  if (profiles.length === 0) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="section-title flex items-center gap-2">
        <WalletCards className="h-5 w-5 text-primary" aria-hidden="true" />
        Profil
      </h2>
      <label htmlFor={id} className="sr-only">
        Wybierz profil finansowy:
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="input-field w-auto min-w-48 flex-1 sm:flex-none"
      >
        <option value="">Wszystkie</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );
}
