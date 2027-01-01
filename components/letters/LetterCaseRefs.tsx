// components/letters/LetterCaseRefs.tsx
//
// Formularz sygnatur obcych sprawy (nadanych przez organy), oddzielanych średnikami.

import React, { useId, useState } from "react";
import { FormButtons } from "@/components/ui/CommonButtons";

interface Props {
  caseId: string;
  refs: string[];
  onSave: (caseId: string, refs: string[]) => Promise<void>;
  onClose: () => void;
}

export default function LetterCaseRefs({ caseId, refs, onSave, onClose }: Readonly<Props>) {
  const id = useId();
  const [draft, setDraft] = useState(() => refs.join("; "));

  const submit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next = draft
      .split(";")
      .map((r) => r.trim().slice(0, 100))
      .filter(Boolean);
    await onSave(caseId, [...new Set(next)]);
    onClose();
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="card space-y-3 p-4">
      <div>
        <label htmlFor={id} className="form-label">
          Sygnatury obce (po średniku):
        </label>
        <input id={id} value={draft} onChange={(e) => setDraft(e.target.value)} className="input-field" />
      </div>
      <FormButtons onClickClose={onClose} />
    </form>
  );
}
