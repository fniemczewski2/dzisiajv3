// components/people/PersonCard.tsx

import { formatDatePl } from "@/lib/dateUtils";
import { focusElementId } from "@/hooks/useFocusTarget";
import { buildVCard } from "@/lib/vcard";
import React, { useState } from "react";
import { Phone, Mail, Clock, ChevronDown, ChevronUp, Cake, Gift } from "lucide-react";
import QrCode from "@/components/ui/QrCode";
import { Person } from "@/types/people";
import { CONTACT_PRIORITY_LABELS } from "@/shared/contacts";
import { EditButton, DeleteButton, ShareButton, CloseButton, ConfirmButton } from "../ui/CommonButtons";
import Modal from "../ui/Modal";

interface PersonCardProps {
  person: Person;
  onEdit: () => void;
  onDelete: () => void;
  onLogContact: () => void;
}

export const PersonCard = ({ person, onEdit, onDelete, onLogContact }: PersonCardProps) => {
  const [showQR, setShowQR] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const priorityLabel = CONTACT_PRIORITY_LABELS[person.priority] ?? "";

  const getVCardData = () =>
    buildVCard({
      fullName: [person.first_name, person.last_name].filter(Boolean).join(" "),
      familyName: person.last_name ?? "",
      givenName: person.first_name ?? "",
      phones: (person.phones ?? []).map((number) => ({ type: "CELL", number })),
      emails: (person.emails ?? []).map((email) => ({ type: "HOME", email })),
    });

  return (
    <>
      <div id={focusElementId(person.id)} className="card relative flex flex-col p-4 transition-all">
        <div className="flex items-start justify-between gap-2 select-none">
          <div className="flex min-w-0 flex-col">
            <h2 className="section-title">
              {person.first_name} {person.last_name}
            </h2>
            {isExpanded && person.relationship && <p className="text-sm text-primary">{person.relationship}</p>}
            {/* Priorytet widoczny bez rozwijania – decyduje o częstotliwości przypomnień. */}
            <p className="text-sm text-text-secondary">
              Priorytet {person.priority}
              {priorityLabel ? `, ${priorityLabel}` : ""}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {/* „Kontakt” bez rozwijania karty – to najczęstsza akcja na liście osób. */}
            <ConfirmButton onClick={onLogContact} label="Kontakt" />
            <button
              className="flex h-11 w-11 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface hover:text-text"
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? "Zwiń szczegóły osoby" : "Pokaż szczegóły osoby"}
            >
              {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="flex animate-in flex-col gap-3 border-t border-line pt-4 duration-200 fade-in slide-in-from-top-2">
            <div className="flex items-start justify-between">
              {person.last_contact_date && person.priority > 0 && person.priority < 5 && (
                <span className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-info" />
                  {new Date(person.last_contact_date).toLocaleString("pl-PL", {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {person.phones?.map((phone, _i) => (
                <a
                  key={phone}
                  href={`tel:${phone}`}
                  className="flex items-center gap-2 text-sm text-info hover:underline"
                >
                  <Phone className="h-4 w-4" /> {phone}
                </a>
              ))}
              {person.emails?.map((email, _i) => (
                <a
                  key={email}
                  href={`mailto:${email}`}
                  className="flex max-w-full items-center gap-2 text-sm text-info hover:underline"
                >
                  <Mail className="h-4 w-4 shrink-0" />
                  <span className="truncate">{email}</span>
                </a>
              ))}
            </div>

            {person.birthday && (
              <div className="flex items-center gap-2 text-sm text-text-secondary">
                <Cake className="h-4 w-4 text-deco-violet" />
                {formatDatePl(person.birthday)}
              </div>
            )}

            {person.nameday && (
              <div className="flex items-center gap-2 text-sm text-text-secondary">
                <Gift className="h-4 w-4 text-deco-violet" />
                {formatDatePl(person.nameday)}
              </div>
            )}

            {person.notes && (
              <p className="rounded bg-surface p-1.5 text-sm text-text-secondary italic sm:p-2">{person.notes}</p>
            )}
            <div className="mt-2 flex gap-1 border-t border-line pt-2">
              <ShareButton onClick={() => setShowQR(true)} />
              <EditButton onClick={onEdit} />
              <DeleteButton onClick={onDelete} />
            </div>
          </div>
        )}
      </div>

      <Modal open={showQR} onClose={() => setShowQR(false)} labelledBy="person-qr-modal-title">
        <div className="flex w-full max-w-sm flex-col items-center gap-6 rounded-card border border-line bg-surface p-6 shadow-xl">
          <h3 id="person-qr-modal-title" className="text-center text-lg font-bold text-text">
            Zeskanuj kod
          </h3>

          <div className="rounded-xl bg-on-solid p-4">
            <QrCode value={getVCardData()} size={220} />
          </div>

          <CloseButton onClick={() => setShowQR(false)} />
        </div>
      </Modal>
    </>
  );
};
