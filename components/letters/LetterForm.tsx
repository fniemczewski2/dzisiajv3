// components/letters/LetterForm.tsx

import React, { useState, SyntheticEvent, useMemo } from "react";
import RecipientInput from "@/components/letters/RecipientInput";
import { useLetters } from "@/hooks/db/useLetters";
import { suggestResponseDate, responseTermsFor, termStart } from "@/lib/letterTerms";
import { describeTerm } from "@/lib/legalDeadlines";
import { FormButtons } from "../ui/CommonButtons";
import { getAppDate } from "@/lib/dateUtils";
import {
  LETTER_CATEGORIES,
  type LetterCategory,
  type LetterDetails,
  type LetterDirection,
  type LetterInsert,
} from "@/types/letters";
import LetterDetailsFields, { linesToList } from "./LetterDetailsFields";

interface LetterFormProps {
  onChange: () => void;
  onCancel?: () => void;
  /** Sprawa, do której trafi pismo; bez niej pismo zakłada własną sprawę. */
  caseId?: string;
  /** Kategoria sprawy – w ramach sprawy jest stała, bo wynika z jej sygnatury. */
  caseCategory?: LetterCategory;
  caseCategoryOther?: string | null;
  /** Kod kategorii z sygnatury sprawy – potrzebny przy kategorii „Inne”, gdzie nie ma mapy kodów. */
  caseCategoryCode?: string | null;
  caseRecipient?: string;
}

export default function LetterForm({
  onChange,
  onCancel,
  caseId,
  caseCategory,
  caseCategoryOther,
  caseCategoryCode,
  caseRecipient,
}: Readonly<LetterFormProps>) {
  const { letters, addLetter, loading } = useLetters();

  const today = useMemo(() => getAppDate(), []);
  const inCase = caseId !== undefined;

  const [category, setCategory] = useState<LetterCategory>(caseCategory ?? "UDIP");
  const [categoryOther, setCategoryOther] = useState(caseCategoryOther ?? "");
  const [categoryCode, setCategoryCode] = useState(caseCategoryCode ?? "");
  const [direction, setDirection] = useState<LetterDirection>("out");
  const incoming = direction === "in";
  const startDate = today;
  const [issueDate, setIssueDate] = useState(startDate);
  const [responseDate, setResponseDate] = useState<string>(
    () => suggestResponseDate(caseCategory ?? "UDIP", startDate) ?? ""
  );
  const [responseDateTouched, setResponseDateTouched] = useState(false);
  const [termId, setTermId] = useState<string | undefined>(undefined);
  const [recipient, setRecipient] = useState(caseRecipient ?? "");
  const [description, setDescription] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [incidentDate, setIncidentDate] = useState("");
  const [incidentPlace, setIncidentPlace] = useState("");
  const [details, setDetails] = useState<LetterDetails>({ status: "wysłane" });

  const isTrafficViolation = category === "Wykroczenie drogowe";
  const isOtherCategory = category === "Inne";

  const terms = responseTermsFor(category);
  const activeTerm = terms.find((t) => t.id === termId) ?? terms[0];

  const start = termStart(issueDate, details.sent_date);

  const applyCategory = (next: LetterCategory) => {
    setCategory(next);
    setTermId(undefined);
    if (!responseDateTouched) {
      setResponseDate(suggestResponseDate(next, start) ?? "");
    }
  };

  const applyIssueDate = (next: string) => {
    setIssueDate(next);
    if (!responseDateTouched) {
      setResponseDate(suggestResponseDate(category, termStart(next, details.sent_date), termId) ?? "");
    }
  };

  const applyTerm = (next: string) => {
    setTermId(next);
    setResponseDateTouched(false);
    setResponseDate(suggestResponseDate(category, start, next) ?? "");
  };

  const applyDetails = (patch: Partial<LetterDetails>) => {
    setDetails((prev) => ({ ...prev, ...patch }));
    if ("sent_date" in patch && !responseDateTouched) {
      setResponseDate(suggestResponseDate(category, termStart(issueDate, patch.sent_date), termId) ?? "");
    }
  };

  const resetForm = () => {
    setCategory(caseCategory ?? "UDIP");
    setCategoryOther(caseCategoryOther ?? "");
    setCategoryCode(caseCategoryCode ?? "");
    setIssueDate(today);
    setResponseDate(suggestResponseDate(caseCategory ?? "UDIP", today) ?? "");
    setResponseDateTouched(false);
    setTermId(undefined);
    setRecipient(caseRecipient ?? "");
    setDescription("");
    setLicensePlate("");
    setIncidentDate("");
    setIncidentPlace("");
    setDetails({ status: "wysłane" });
    setDirection("out");
  };

  const canSave =
    recipient.trim().length > 0 &&
    issueDate.length > 0 &&
    (!isOtherCategory || (categoryOther.trim().length > 0 && categoryCode.trim().length > 0));

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSave) return;

    const payload: LetterInsert = {
      case_id: caseId ?? null,
      category,
      category_other: isOtherCategory ? categoryOther.trim() : null,
      category_code: isOtherCategory ? categoryCode.trim().toUpperCase() : undefined,
      issue_date: issueDate,
      direction,
      response_date: incoming ? null : responseDate || null,
      recipient: recipient.trim(),
      description: description.trim(),
      license_plate_number: isTrafficViolation ? licensePlate.trim() || null : null,
      incident_date: incidentDate || null,
      incident_place: incidentPlace.trim() || null,
      ...details,
      // Pismo złożone bez daty złożenia: termin biegł od daty pisma (dotychczasowe znaczenie pola).
      sent_date: details.sent_date || (details.status === "szkic" ? null : issueDate),
      status: incoming ? "odpowiedź" : details.status,
      // Przy piśmie przychodzącym pole „Adresat” przechowuje drugą stronę korespondencji.
      sender: incoming ? recipient.trim() : (details.sender ?? null),
      term_id: termId ?? null,
      enclosures: linesToList((details.enclosures ?? []).join("\n")),
      copies_to: linesToList((details.copies_to ?? []).join("\n")),
    };

    if (!(await addLetter(payload))) return;
    resetForm();
    onChange();
    onCancel?.();
  };

  return (
    <form onSubmit={handleSubmit} className="form-card max-w-2xl">
      {inCase ? (
        <p className="text-xs text-text-secondary">Pismo w sprawie {category === "Inne" ? categoryOther : category}</p>
      ) : (
        <div>
          <label htmlFor="lf-category" className="form-label">
            Kategoria:
          </label>
          <select
            id="lf-category"
            value={category}
            onChange={(e) => applyCategory(e.target.value as LetterCategory)}
            className="input-field"
            disabled={loading}
          >
            {LETTER_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {isOtherCategory && !inCase && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label htmlFor="lf-cat-other" className="form-label">
              Nazwa kategorii:
            </label>
            <input
              id="lf-cat-other"
              value={categoryOther}
              onChange={(e) => setCategoryOther(e.target.value)}
              className="input-field"
              placeholder="np. Odwołanie"
              disabled={loading}
              required
            />
          </div>
          <div>
            <label htmlFor="lf-cat-code" className="form-label">
              Kod (do sygnatury):
            </label>
            <input
              id="lf-cat-code"
              value={categoryCode}
              onChange={(e) => setCategoryCode(e.target.value.toUpperCase().slice(0, 3))}
              className="input-field uppercase sm:w-24"
              placeholder="np. OD"
              maxLength={3}
              disabled={loading}
              required
            />
          </div>
        </div>
      )}

      <div>
        <label htmlFor="lf-direction" className="form-label">
          Kierunek:
        </label>
        <select
          id="lf-direction"
          value={direction}
          onChange={(e) => setDirection(e.target.value as LetterDirection)}
          className="input-field"
          disabled={loading}
        >
          <option value="out">Wychodzące</option>
          <option value="in">Przychodzące</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="lf-issue-date" className="form-label">
            Data pisma:
          </label>
          <input
            id="lf-issue-date"
            type="date"
            value={issueDate}
            onChange={(e) => applyIssueDate(e.target.value)}
            className="input-field w-full"
            disabled={loading}
            required
          />
        </div>
        <div>
          <label htmlFor="lf-response-date" className="form-label">
            Termin odpowiedzi{!isOtherCategory && !responseDateTouched && " (sugerowany)"}:
          </label>
          <input
            id="lf-response-date"
            type="date"
            value={responseDate}
            onChange={(e) => {
              setResponseDate(e.target.value);
              setResponseDateTouched(true);
            }}
            className="input-field w-full"
            disabled={loading}
            aria-describedby={activeTerm ? "lf-term-basis" : undefined}
          />
        </div>
      </div>

      {terms.length > 1 && (
        <div>
          <label htmlFor="lf-term" className="form-label">
            Wariant terminu:
          </label>
          <select
            id="lf-term"
            value={activeTerm?.id ?? ""}
            onChange={(e) => applyTerm(e.target.value)}
            className="input-field"
            disabled={loading}
          >
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {describeTerm(t.count, t.unit)} – {t.basis}
              </option>
            ))}
          </select>
        </div>
      )}

      {activeTerm && (
        <p id="lf-term-basis" className="text-xs text-text-secondary">
          {describeTerm(activeTerm.count, activeTerm.unit)}, {activeTerm.basis}. Liczone od dnia złożenia pisma
          (doręczenia organowi), bez tego dnia; koniec w sobotę lub dzień ustawowo wolny przesuwa się na następny dzień
          roboczy (art. 57 KPA). Bez daty złożenia termin liczy się od daty pisma.
        </p>
      )}

      <div>
        <label htmlFor="lf-recipient" className="form-label">
          {incoming ? "Nadawca" : "Adresat"}:
        </label>
        <RecipientInput
          letters={letters}
          id="lf-recipient"
          value={recipient}
          onChange={setRecipient}
          placeholder="np. Urząd Miasta w Warszawie"
          disabled={loading}
          required
        />
      </div>

      <div>
        <label htmlFor="lf-description" className="form-label">
          Opis:
        </label>
        <textarea
          id="lf-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="input-field"
          rows={4}
          placeholder="Czego dotyczy pismo..."
          disabled={loading}
        />
      </div>

      {isTrafficViolation && (
        <div>
          <label htmlFor="lf-plate" className="form-label">
            Numer rejestracyjny:
          </label>
          <input
            id="lf-plate"
            value={licensePlate}
            onChange={(e) => setLicensePlate(e.target.value.toUpperCase())}
            className="input-field uppercase"
            placeholder="np. WA 12345"
            disabled={loading}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="lf-incident-date" className="form-label">
            Data zdarzenia (opcjonalnie):
          </label>
          <input
            id="lf-incident-date"
            type="date"
            value={incidentDate}
            onChange={(e) => setIncidentDate(e.target.value)}
            className="input-field w-full"
            disabled={loading}
          />
        </div>
        <div>
          <label htmlFor="lf-incident-place" className="form-label">
            Miejsce zdarzenia (opcjonalnie):
          </label>
          <input
            id="lf-incident-place"
            value={incidentPlace}
            onChange={(e) => setIncidentPlace(e.target.value)}
            className="input-field"
            placeholder="np. ul. Polna, Warszawa"
            disabled={loading}
          />
        </div>
      </div>

      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-semibold text-text-secondary">
          Status, złożenie, tytuł, załączniki (pola wspólne z Obsidianem)
        </summary>
        <div className="pt-3">
          <LetterDetailsFields idPrefix="lf" value={details} onChange={applyDetails} disabled={loading} />
        </div>
      </details>

      <FormButtons onClickClose={() => onCancel?.()} loading={loading} />
    </form>
  );
}
