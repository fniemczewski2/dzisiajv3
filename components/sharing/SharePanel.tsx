// components/sharing/SharePanel.tsx
//
// Komu udostępniam listę, folder lub wpis: wybór zaufanej osoby i odebranie dostępu. Odbiorca treść tylko ogląda.

import React, { useId, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useSettings } from "@/hooks/db/useSettings";
import { shareCovers } from "@/lib/shares";
import { AddButton, DeleteButton, IconActionButton } from "../ui/CommonButtons";
import type { ContentShare, OwnSharing, ShareSubject } from "@/types/shares";

interface Props extends OwnSharing {
  title: string;
  /** Co widzi odbiorca. */
  description: string;
  /** Do wyboru: cała lista, foldery albo jeden wpis (wtedy bez pola wyboru). */
  subjects: readonly ShareSubject[];
  /** Nazwa zakresu przy osobie na liście; null – zbędna (moduł ma tylko całą listę). */
  describeShare?: (share: ContentShare) => string | null;
  /** Brak: panel w Ustawieniach (stale widoczny, w karcie z własnym nagłówkiem). */
  onClose?: () => void;
  className?: string;
}

export default function SharePanel({
  title,
  description,
  subjects,
  outgoing,
  onShare,
  onRemove,
  describeShare,
  onClose,
  className = "form-card mb-6 max-w-md",
}: Readonly<Props>) {
  const id = useId();
  const { settings } = useSettings();
  const [email, setEmail] = useState("");
  const [subjectIndex, setSubjectIndex] = useState(0);
  const [saving, setSaving] = useState(false);

  const subject = subjects[subjectIndex] ?? subjects[0];
  const trusted = settings?.users ?? [];
  const covered = new Set(outgoing.filter((s) => shareCovers(s, subject)).map((s) => s.email.toLowerCase()));
  const people = trusted.filter((user) => !covered.has(user.trim().toLowerCase()));
  const chosen = people.includes(email) ? email : "";

  const share = async () => {
    if (!chosen) return;
    setSaving(true);
    if (await onShare(chosen, subject)) setEmail("");
    setSaving(false);
  };

  return (
    <section aria-labelledby={`${id}-h`} className={className}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={`${id}-h`} className="section-title">
          {title}
        </h2>
        {onClose && <IconActionButton Icon={X} title="Zamknij udostępnianie" onClick={onClose} />}
      </div>
      <p className="text-sm text-text-secondary">{description}</p>

      {outgoing.length > 0 && (
        <ul className="divide-y divide-line">
          {outgoing.map((s) => {
            const scope = describeShare?.(s);
            return (
              <li key={s.id} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 text-sm break-words text-text">
                  {s.email}
                  {scope && <span className="block text-xs text-text-secondary">{scope}</span>}
                </span>
                <DeleteButton
                  small
                  onClick={() => onRemove(s)}
                  ariaLabel={`Odbierz dostęp: ${s.email}${scope ? `, ${scope}` : ""}`}
                />
              </li>
            );
          })}
        </ul>
      )}

      {subjects.length > 1 && (
        <div>
          <label htmlFor={`${id}-subject`} className="form-label">
            Co udostępnić:
          </label>
          <select
            id={`${id}-subject`}
            value={subjectIndex}
            onChange={(e) => setSubjectIndex(Number(e.target.value))}
            className="input-field"
            disabled={saving}
          >
            {subjects.map((option, index) => (
              <option key={`${option.scope}:${option.target}`} value={index}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {people.length > 0 ? (
        <div>
          <label htmlFor={`${id}-person`} className="form-label">
            Udostępnij osobie:
          </label>
          <div className="flex items-center gap-2">
            <select
              id={`${id}-person`}
              value={chosen}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field min-w-0 flex-1"
              disabled={saving}
            >
              <option value="">Wybierz osobę</option>
              {people.map((user) => (
                <option key={user} value={user}>
                  {user}
                </option>
              ))}
            </select>
            <AddButton small onClick={() => void share()} disabled={saving || !chosen} ariaLabel="Udostępnij" />
          </div>
        </div>
      ) : (
        <p className="text-sm text-text-secondary">
          {trusted.length > 0 ? "Wszystkie zaufane osoby mają już dostęp. Kolejne dodasz " : "Osoby dodasz "}
          {onClose ? (
            <>
              w{" "}
              <Link href="/settings/udostepnianie" className="text-primary underline">
                ustawieniach udostępniania
              </Link>
            </>
          ) : (
            "wyżej, w zaufanych osobach"
          )}
          . Ta osoba też musi mieć Twój adres na swojej liście.
        </p>
      )}
    </section>
  );
}
