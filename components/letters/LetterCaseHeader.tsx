// components/letters/LetterCaseHeader.tsx
//
// Nagłówek sprawy na liście pism: sygnatura, liczba pism, sygnatury obce oraz akcje sprawy
// (kolejne pismo, sygnatury obce, połączenie z inną sprawą).

import React, { useState } from "react";
import { FilePlus2, Hash, Merge } from "lucide-react";
import { IconActionButton } from "@/components/ui/CommonButtons";
import LetterCaseRefs from "./LetterCaseRefs";
import LetterCaseMerge, { type MergeOption } from "./LetterCaseMerge";

interface Props {
  caseId: string;
  signature: string;
  count: number;
  refs: string[];
  mergeOptions: readonly MergeOption[];
  onSaveRefs: (caseId: string, refs: string[]) => Promise<void>;
  onMerge: (otherCaseId: string) => void;
  onAddLetter: () => void;
}

export default function LetterCaseHeader({
  caseId,
  signature,
  count,
  refs,
  mergeOptions,
  onSaveRefs,
  onMerge,
  onAddLetter,
}: Readonly<Props>) {
  const [panel, setPanel] = useState<"refs" | "merge" | null>(null);
  const toggle = (next: "refs" | "merge") => setPanel((current) => (current === next ? null : next));
  const close = () => setPanel(null);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <h2 className="section-title wrap-break-word">Sprawa {signature}</h2>
          <p className="text-sm text-text-secondary">
            Pism w sprawie: {count}
            {refs.length > 0 && ` · Sygnatury obce: ${refs.join("; ")}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          <IconActionButton Icon={FilePlus2} title="Dodaj kolejne pismo w tej sprawie" onClick={onAddLetter} />
          <IconActionButton Icon={Hash} title="Sygnatury obce" onClick={() => toggle("refs")} />
          {mergeOptions.length > 0 && (
            <IconActionButton Icon={Merge} title="Połącz z inną sprawą" onClick={() => toggle("merge")} />
          )}
        </div>
      </div>
      {panel === "refs" && <LetterCaseRefs caseId={caseId} refs={refs} onSave={onSaveRefs} onClose={close} />}
      {panel === "merge" && <LetterCaseMerge options={mergeOptions} onMerge={onMerge} onClose={close} />}
    </div>
  );
}
