// components/letters/RecipientInput.tsx
//
// Pole adresata/nadawcy z podpowiedziami z pism już zapisanych w rejestrze.

import React, { useMemo } from "react";
import SuggestInput from "@/components/ui/SuggestInput";
import { matchRecipients, usedRecipients } from "@/lib/letterRecipients";

interface Props extends Omit<React.ComponentProps<typeof SuggestInput>, "matches" | "renderHint"> {
  letters: readonly { recipient: string }[];
}

export default function RecipientInput({ letters, value, ...props }: Readonly<Props>) {
  const used = useMemo(() => usedRecipients(letters), [letters]);
  const matches = useMemo(() => matchRecipients(used, value), [used, value]);
  return <SuggestInput {...props} value={value} matches={matches} />;
}
