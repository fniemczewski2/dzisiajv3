// components/letters/TrackedMessages.tsx
//
// Wysłane wiadomości z pikselem śledzącym: czy i kiedy obrazek został pobrany. Wpis powstaje przy wysyłce
// pisma z zaznaczoną opcją śledzenia (components/letters/LetterSendDialog.tsx). Usunięcie wpisu zatrzymuje
// liczenie – piksel w wysłanej wiadomości przestaje cokolwiek zapisywać.

import React from "react";
import { MailCheck, MailX, Trash2 } from "lucide-react";
import { useMailPixels } from "@/hooks/db/useMailPixels";
import { SkeletonList } from "@/components/ui/Skeleton";

const stamp = (value: string) => new Date(value).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" });

export default function TrackedMessages() {
  const { pixels, fetching, removePixel } = useMailPixels();

  if (fetching) return <SkeletonList count={2} variant="row" />;
  if (pixels.length === 0) return null;

  return (
    <section className="card mb-6 p-4 sm:p-5">
      <h2 className="section-title mb-1">Śledzone wiadomości</h2>
      <p className="mb-3 text-xs text-text-secondary">
        Licznik pokazuje pobrania obrazka, nie przeczytania. Część klientów poczty blokuje obrazy, a inne pobierają je z
        wyprzedzeniem.
      </p>
      <ul className="divide-y divide-line">
        {pixels.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2">
            {p.opens > 0 ? (
              <MailCheck className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <MailX className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text">{p.subject}</p>
              <p className="truncate text-xs text-text-secondary">
                {p.recipient}, wysłano {stamp(p.created_at)}
              </p>
              <p className="text-xs text-text-secondary tabular-nums">
                {p.opens > 0 && p.first_open_at
                  ? `Otwarć: ${p.opens}, pierwsze ${stamp(p.first_open_at)}`
                  : "Brak otwarć"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void removePixel(p.id)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-danger"
              aria-label={`Usuń śledzenie wiadomości ${p.subject}`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
