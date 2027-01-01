// components/sharing/SharedListControls.tsx
//
// Wspólne elementy oglądania cudzych list: przełącznik „Moja lista / adres osoby”, rezygnacja i kopiowanie do siebie.

import React, { useState } from "react";
import { Check, LogOut, Users } from "lucide-react";
import { AddButton, IconActionButton } from "../ui/CommonButtons";
import SelectSwitcher from "../ui/SelectSwitcher";
import type { SharedPerson } from "@/types/shares";

interface SwitcherProps {
  people: readonly SharedPerson[];
  viewed: SharedPerson | null;
  onView: (ownerId: string) => void;
}

/** Widoczny tylko, gdy ktoś coś udostępnił. */
export function SharedListSwitcher({ people, viewed, onView }: Readonly<SwitcherProps>) {
  if (people.length === 0) return null;
  return (
    <SelectSwitcher
      Icon={Users}
      title="Lista"
      label="Wybierz listę:"
      value={viewed?.id ?? ""}
      onChange={onView}
      options={[
        { value: "", label: "Moja lista" },
        ...people.map((person) => ({ value: person.id, label: person.email })),
      ]}
    />
  );
}

export function LeaveListButton({ onClick }: Readonly<{ onClick: () => void }>) {
  return <IconActionButton Icon={LogOut} title="Zrezygnuj z tej listy" onClick={onClick} />;
}

interface CopyProps {
  name: string;
  /** Ta sama pozycja jest już na liście oglądającego. */
  onMyList: boolean;
  onCopy: () => Promise<unknown>;
}

/** „Dodaj do mojej listy” albo informacja, że pozycja już na niej jest. */
export function CopyToMine({ name, onMyList, onCopy }: Readonly<CopyProps>) {
  const [copying, setCopying] = useState(false);
  if (onMyList) {
    return (
      <span className="flex items-center gap-1 text-xs font-medium text-text-secondary">
        <Check className="h-4 w-4 text-success" aria-hidden="true" />
        Na Twojej liście
      </span>
    );
  }
  const copy = async () => {
    setCopying(true);
    await onCopy();
    setCopying(false);
  };
  return <AddButton small onClick={() => void copy()} disabled={copying} ariaLabel={`Dodaj do mojej listy: ${name}`} />;
}
