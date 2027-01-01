// components/letters/LetterCaseMerge.tsx
//
// Panel łączenia sprawy z inną: wybór z listy i potwierdzenie. Zostaje wcześniejsza sygnatura (funkcja SQL).

import React, { useId } from "react";
import { CloseButton } from "@/components/ui/CommonButtons";

export interface MergeOption {
  caseId: string;
  label: string;
}

interface Props {
  options: readonly MergeOption[];
  onMerge: (otherCaseId: string) => void;
  onClose: () => void;
}

export default function LetterCaseMerge({ options, onMerge, onClose }: Readonly<Props>) {
  const id = useId();

  return (
    <div className="card space-y-3 p-4">
      <div>
        <label htmlFor={id} className="form-label">
          Połącz ze sprawą:
        </label>
        <select
          id={id}
          className="input-field"
          defaultValue=""
          onChange={(e) => {
            onClose();
            onMerge(e.target.value);
          }}
        >
          <option value="" disabled>
            Wybierz sprawę
          </option>
          {options.map((o) => (
            <option key={o.caseId} value={o.caseId}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex justify-end">
        <CloseButton onClick={onClose} />
      </div>
    </div>
  );
}
