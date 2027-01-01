// components/letters/LetterList.tsx

import { focusElementId, useFocusTarget } from "@/hooks/useFocusTarget";
import { formatDatePl } from "@/lib/dateUtils";
import RecipientInput from "@/components/letters/RecipientInput";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, ChevronUp, Upload, Eye, Trash2 } from "lucide-react";
import { useLetters } from "@/hooks/db/useLetters";
import {
  EditButton,
  DeleteButton,
  FormButtons,
  CopyButtonSmall,
  DownloadButton,
  IconActionButton,
  SecondaryFullButton,
} from "../ui/CommonButtons";
import NoResultsState from "../ui/NoResultsState";
import FilterChips from "@/components/ui/FilterChips";
import { LETTER_CATEGORIES } from "@/types/letters";
import SearchBar from "../ui/SearchBar";
import { generateLetterBody } from "@/lib/letterTemplates";
import type { Letter, LetterAttachment, LetterDetails, LetterFileKind } from "@/types/letters";
import LetterDetailsFields, { linesToList } from "./LetterDetailsFields";
import LetterForm from "./LetterForm";
import {
  awaitingFirst,
  caseSignatureOf,
  draftPreviewIds,
  groupLettersByCase,
  isAwaitingResponse,
} from "@/lib/letterCases";
import { useSettings } from "@/hooks/db/useSettings";
import LetterCaseHeader from "./LetterCaseHeader";
import { useLetterCases } from "@/hooks/db/useLetterCases";
import { suggestResponseDate, termStart } from "@/lib/letterTerms";
import { MAX_LETTER_ATTACHMENTS } from "@/config/limits";

interface LetterListProps {
  refreshToken?: number;
}
export function AttachmentSlot({
  label,
  kind,
  letterId,
  attachments,
}: Readonly<{
  label: string;
  kind: LetterFileKind;
  letterId: string;
  attachments: LetterAttachment[];
}>) {
  const { addLetterAttachments, removeLetterAttachment, getLetterFileUrl } = useLetters();
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const full = attachments.length >= MAX_LETTER_ATTACHMENTS;

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setBusy(true);
    try {
      await addLetterAttachments(letterId, kind, files);
    } finally {
      setBusy(false);
    }
  };

  const handleView = async (path: string) => {
    // Kartę otwieramy przed pobraniem linku, bez noopener – inaczej window.open zwróci null.
    const preview = window.open("", "_blank");
    if (preview) preview.opener = null;
    setBusy(true);
    try {
      const url = await getLetterFileUrl(path);
      if (url && preview) {
        preview.location.href = url;
      } else {
        preview?.close();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (attachment: LetterAttachment) => {
    setBusy(true);
    try {
      await removeLetterAttachment(attachment);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-bold text-text-muted">
        {label}:{" "}
        <span>
          {attachments.length > MAX_LETTER_ATTACHMENTS
            ? attachments.length
            : `${attachments.length}/${MAX_LETTER_ATTACHMENTS}`}
        </span>
      </p>

      {attachments.length > 0 && (
        <ul className="space-y-1">
          {attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-1 rounded-lg border border-line bg-surface pl-3">
              <span className="min-w-0 flex-1 truncate text-sm text-text" title={a.file_name}>
                {a.file_name}
              </span>
              <IconActionButton
                Icon={Eye}
                title={`Podgląd: ${a.file_name}`}
                onClick={() => void handleView(a.storage_path)}
                disabled={busy}
              />
              <IconActionButton
                Icon={Trash2}
                variant="danger"
                title={`Usuń załącznik: ${a.file_name}`}
                onClick={() => void handleRemove(a)}
                disabled={busy}
              />
            </li>
          ))}
        </ul>
      )}

      {full ? (
        <p className="text-xs text-text-muted">Osiągnięto limit {MAX_LETTER_ATTACHMENTS} plików.</p>
      ) : (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="hidden"
            onChange={handleFiles}
          />
          <SecondaryFullButton Icon={Upload} onClick={() => inputRef.current?.click()} disabled={busy}>
            Dodaj PDF
          </SecondaryFullButton>
        </>
      )}
    </div>
  );
}

export default function LetterList({ refreshToken }: Readonly<LetterListProps>) {
  const { letters, editLetter, deleteLetter, fetchLetters, loading, getAttachments, downloadLetterArchive } =
    useLetters();
  const awaitingOnTop = useSettings().settings.letters_awaiting_first === true;
  const [qText, setQText] = useState("");
  const [category, setCategory] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edited, setEdited] = useState<Letter | null>(null);
  const [addToCaseId, setAddToCaseId] = useState<string | null>(null);
  const { cases, saveExternalRefs, mergeCases, fetchCases } = useLetterCases();

  // Pismo z powiadomienia (`?focus=<id>`): rozwinięte i niezasłonięte filtrami.
  const focus = useFocusTarget(letters.length > 0);
  const [shownFocus, setShownFocus] = useState<string | null>(null);
  if (focus && focus !== shownFocus) {
    setShownFocus(focus);
    setOpenId(focus);
    setQText("");
    setCategory("");
  }

  useEffect(() => {
    if (refreshToken === undefined) return;
    void fetchLetters();
    void fetchCases();
  }, [refreshToken, fetchLetters, fetchCases]);

  const filtered = useMemo(() => {
    const t = qText.trim().toLowerCase();
    if (!t) return letters;
    return letters.filter(
      (l) =>
        l.signature.toLowerCase().includes(t) ||
        l.recipient.toLowerCase().includes(t) ||
        l.description.toLowerCase().includes(t) ||
        cases.some((c) => c.id === l.case_id && c.external_refs?.some((r) => r.toLowerCase().includes(t))) ||
        (l.category_other ?? "").toLowerCase().includes(t)
    );
  }, [letters, qText, cases]);

  // Rodzaj sprawy = kategoria jej pierwszego pisma; liczniki to sprawy pasujące do wyszukiwania.
  const searched = useMemo(() => groupLettersByCase(filtered), [filtered]);
  const categoryOptions = useMemo(() => {
    const present = new Set(groupLettersByCase(letters).map((g) => g.letters[0].category));
    return LETTER_CATEGORIES.filter((c) => present.has(c)).map((c) => ({
      value: c,
      label: c,
      count: searched.filter((g) => g.letters[0].category === c).length,
    }));
  }, [letters, searched]);
  const groups = useMemo(() => {
    const ofCategory = category ? searched.filter((g) => g.letters[0].category === category) : searched;
    return awaitingOnTop ? awaitingFirst(ofCategory) : ofCategory;
  }, [searched, category, awaitingOnTop]);
  // Liczone z całego rejestru, żeby wyszukiwanie nie przenosiło przykładu na inne pismo.
  const draftIds = useMemo(
    () =>
      draftPreviewIds(
        groupLettersByCase(letters),
        (id) => getAttachments(id, "letter").length + getAttachments(id, "response").length > 0
      ),
    [letters, getAttachments]
  );

  const handleMerge = async (caseId: string, otherCaseId: string) => {
    const first = cases.find((c) => c.id === caseId);
    const second = cases.find((c) => c.id === otherCaseId);
    if (first && second && (await mergeCases(first, second))) await fetchLetters();
  };

  const toggleOpen = (id: string) => setOpenId((prev) => (prev === id ? null : id));

  const handleEdit = (letter: Letter) => {
    setEditingId(letter.id);
    setEdited({ ...letter });
    setOpenId(letter.id);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEdited(null);
  };

  const handleSaveEdit = async () => {
    if (!edited) return;
    const saved = await editLetter(edited.id, {
      issue_date: edited.issue_date,
      response_date: edited.response_date,
      recipient: edited.recipient,
      description: edited.description,
      license_plate_number: edited.license_plate_number,
      incident_date: edited.incident_date,
      incident_place: edited.incident_place,
      status: edited.status,
      sent_date: edited.sent_date,
      response_received_date: edited.response_received_date,
      term_id: edited.term_id,
      sender: edited.sender,
      title: edited.title,
      subtitle: edited.subtitle,
      case_number: edited.case_number,
      issue_place: edited.issue_place,
      channel: edited.channel,
      enclosures: linesToList((edited.enclosures ?? []).join("\n")),
      copies_to: linesToList((edited.copies_to ?? []).join("\n")),
    });
    if (!saved) return;
    setEditingId(null);
    setEdited(null);
  };

  return (
    <div>
      <FilterChips
        legend="Filtruj po rodzaju sprawy"
        options={categoryOptions}
        total={searched.length}
        value={category}
        onChange={setCategory}
      />

      <SearchBar value={qText} onChange={setQText} placeholder="Szukaj w pismach…" className="mb-6" />

      <ul className="w-full space-y-6">
        {groups.map((group) => (
          <li key={group.key} className="space-y-3">
            {group.caseId && (
              <LetterCaseHeader
                caseId={group.caseId}
                signature={caseSignatureOf(group.letters[0].signature)}
                count={group.letters.length}
                refs={cases.find((c) => c.id === group.caseId)?.external_refs ?? []}
                mergeOptions={cases
                  .filter((c) => c.id !== group.caseId)
                  .map((c) => ({ caseId: c.id, label: `${c.signature} – ${c.recipient}` }))}
                onSaveRefs={saveExternalRefs}
                onMerge={(otherId) => void handleMerge(group.caseId!, otherId)}
                onAddLetter={() => setAddToCaseId(group.caseId)}
              />
            )}
            <ul className="space-y-3">{group.letters.map((l) => renderLetter(l))}</ul>
            {addToCaseId !== null && addToCaseId === group.caseId && (
              <LetterForm
                caseId={group.caseId ?? undefined}
                caseCategory={group.letters[0].category}
                caseCategoryOther={group.letters[0].category_other}
                caseCategoryCode={group.letters[0].category_code}
                caseRecipient={group.recipient}
                onCancel={() => setAddToCaseId(null)}
                onChange={() => {
                  setAddToCaseId(null);
                  void fetchLetters();
                }}
              />
            )}
          </li>
        ))}
        {groups.length === 0 && (
          <li>
            <NoResultsState text="pism" isSearch={qText.trim().length > 0 || category !== ""} />
          </li>
        )}
      </ul>
    </div>
  );

  function renderLetter(l: Letter) {
    const open = openId === l.id;
    const isEditing = editingId === l.id;
    const editPrefix = `edit-letter-${l.id}`;
    const incoming = l.direction === "in";
    const letterBody = open && draftIds.has(l.id) ? generateLetterBody(l) : "";
    const files = [...getAttachments(l.id, "letter"), ...getAttachments(l.id, "response")];
    const hasAttachments = files.length > 0;

    if (isEditing && edited) {
      const isTrafficViolation = edited.category === "Wykroczenie drogowe";
      return (
        <li
          key={l.id}
          data-form
          className="animate-in rounded-card border border-primary bg-card p-5 shadow-lg fade-in dark:border-primary"
        >
          <div className="space-y-4">
            <p className="text-xs font-bold text-text-muted">Sygnatura {edited.signature}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`${editPrefix}-issue`} className="form-label">
                  Data pisma:
                </label>
                <input
                  id={`${editPrefix}-issue`}
                  type="date"
                  value={edited.issue_date}
                  onChange={(e) => setEdited({ ...edited, issue_date: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor={`${editPrefix}-response`} className="form-label">
                  Termin odpowiedzi:
                </label>
                <input
                  id={`${editPrefix}-response`}
                  type="date"
                  value={edited.response_date ?? ""}
                  onChange={(e) => setEdited({ ...edited, response_date: e.target.value || null })}
                  className="input-field"
                />
              </div>
            </div>
            <div>
              <label htmlFor={`${editPrefix}-recipient`} className="form-label">
                Adresat:
              </label>
              <RecipientInput
                letters={letters}
                id={`${editPrefix}-recipient`}
                value={edited.recipient}
                onChange={(recipient) => setEdited({ ...edited, recipient })}
              />
            </div>
            <div>
              <label htmlFor={`${editPrefix}-description`} className="form-label">
                Opis:
              </label>
              <textarea
                id={`${editPrefix}-description`}
                value={edited.description}
                onChange={(e) => setEdited({ ...edited, description: e.target.value })}
                className="input-field"
                rows={4}
              />
            </div>
            {isTrafficViolation && (
              <div>
                <label htmlFor={`${editPrefix}-plate`} className="form-label">
                  Numer rejestracyjny:
                </label>
                <input
                  id={`${editPrefix}-plate`}
                  value={edited.license_plate_number ?? ""}
                  onChange={(e) => setEdited({ ...edited, license_plate_number: e.target.value.toUpperCase() })}
                  className="input-field uppercase"
                />
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`${editPrefix}-incident-date`} className="form-label">
                  Data zdarzenia:
                </label>
                <input
                  id={`${editPrefix}-incident-date`}
                  type="date"
                  value={edited.incident_date ?? ""}
                  onChange={(e) => setEdited({ ...edited, incident_date: e.target.value || null })}
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor={`${editPrefix}-incident-place`} className="form-label">
                  Miejsce zdarzenia:
                </label>
                <input
                  id={`${editPrefix}-incident-place`}
                  value={edited.incident_place ?? ""}
                  onChange={(e) => setEdited({ ...edited, incident_place: e.target.value || null })}
                  className="input-field"
                />
              </div>
            </div>
            <LetterDetailsFields
              idPrefix={editPrefix}
              value={edited}
              onChange={(patch: Partial<LetterDetails>) => setEdited({ ...edited, ...patch } as Letter)}
            />
            {edited.category !== "Inne" && (
              <button
                type="button"
                className="text-xs font-semibold text-primary hover:underline"
                onClick={() =>
                  setEdited({
                    ...edited,
                    response_date:
                      suggestResponseDate(
                        edited.category,
                        termStart(edited.issue_date, edited.sent_date),
                        edited.term_id ?? undefined
                      ) ?? edited.response_date,
                  })
                }
              >
                Przelicz termin od daty złożenia (art. 57 KPA)
              </button>
            )}
            <FormButtons onClickSave={handleSaveEdit} onClickClose={handleCancelEdit} loading={loading} />
          </div>
        </li>
      );
    }

    return (
      <li
        key={l.id}
        id={focusElementId(l.id)}
        className={`card overflow-hidden ${isAwaitingResponse(l) ? "border-warning-line" : ""}`}
      >
        <div className="flex items-start justify-between gap-2 p-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-1">
              <h3 className="text-lg leading-tight font-bold wrap-break-word text-text">{l.signature}</h3>
              <CopyButtonSmall text={l.signature} label="sygnaturę" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAwaitingResponse(l) && (
                <span className="rounded-full border border-warning-line bg-warning-soft px-2.5 py-1 text-sm font-medium text-warning">
                  Czeka na odpowiedź do {formatDatePl(l.response_date!)}
                </span>
              )}
              <span className="rounded-full border border-line px-2.5 py-1 text-sm font-medium text-text-secondary">
                {l.category === "Inne" ? l.category_other : l.category}
              </span>
            </div>
            <p className="text-sm wrap-break-word text-text-secondary">
              {l.direction === "in" ? "Przychodzące" : "Wychodzące"}, {formatDatePl(l.issue_date)} · {l.recipient}
            </p>
          </div>
          <IconActionButton
            Icon={open ? ChevronUp : ChevronDown}
            title={open ? "Zwiń" : "Rozwiń"}
            onClick={() => toggleOpen(l.id)}
          />
        </div>

        {open && (
          <div className="space-y-4 border-t border-line bg-card px-4 pt-1 pb-4">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3 text-sm">
              <div>
                <dt className="text-xs font-bold text-text-muted">Status</dt>
                <dd className="text-text">{l.status}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold text-text-muted">Data pisma</dt>
                <dd className="text-text">
                  {l.issue_place ? `${l.issue_place}, ` : ""}
                  {formatDatePl(l.issue_date)}
                </dd>
              </div>
              {l.sent_date && (
                <div>
                  <dt className="text-xs font-bold text-text-muted">Złożono</dt>
                  <dd className="text-text">
                    {formatDatePl(l.sent_date)}
                    {l.channel ? ` (${l.channel})` : ""}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs font-bold text-text-muted">Termin odpowiedzi</dt>
                <dd className="text-text">{l.response_date ? formatDatePl(l.response_date) : "-"}</dd>
              </div>
              {l.response_received_date && (
                <div>
                  <dt className="text-xs font-bold text-text-muted">Odpowiedź otrzymana</dt>
                  <dd className="text-text">{formatDatePl(l.response_received_date)}</dd>
                </div>
              )}
              {l.case_number && (
                <div>
                  <dt className="text-xs font-bold text-text-muted">Znak sprawy</dt>
                  <dd className="text-text">{l.case_number}</dd>
                </div>
              )}
              {l.sender && (
                <div>
                  <dt className="text-xs font-bold text-text-muted">Nadawca</dt>
                  <dd className="text-text">{l.sender}</dd>
                </div>
              )}
              {(l.title || l.subtitle) && (
                <div className="col-span-2">
                  <dt className="text-xs font-bold text-text-muted">Tytuł</dt>
                  <dd className="text-text">{[l.title, l.subtitle].filter(Boolean).join(" ")}</dd>
                </div>
              )}
              {(l.enclosures ?? []).length > 0 && (
                <div className="col-span-2">
                  <dt className="text-xs font-bold text-text-muted">Załączniki</dt>
                  <dd className="text-text">{(l.enclosures ?? []).join("; ")}</dd>
                </div>
              )}
              {(l.copies_to ?? []).length > 0 && (
                <div className="col-span-2">
                  <dt className="text-xs font-bold text-text-muted">Do wiadomości</dt>
                  <dd className="text-text">{(l.copies_to ?? []).join("; ")}</dd>
                </div>
              )}
              {l.license_plate_number && (
                <div>
                  <dt className="text-xs font-bold text-text-muted">Nr rejestracyjny</dt>
                  <dd className="font-mono text-text">{l.license_plate_number}</dd>
                </div>
              )}
              {l.incident_date && (
                <div>
                  <dt className="text-xs font-bold text-text-muted">Data zdarzenia</dt>
                  <dd className="text-text">{formatDatePl(l.incident_date)}</dd>
                </div>
              )}
              {l.incident_place && (
                <div className="col-span-2">
                  <dt className="text-xs font-bold text-text-muted">Miejsce zdarzenia</dt>
                  <dd className="text-text">{l.incident_place}</dd>
                </div>
              )}
            </dl>

            {l.description && (
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-text-secondary">{l.description}</p>
            )}

            {letterBody && (
              <div className="space-y-2 rounded-lg border border-line bg-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text-muted">Treść (przykład)</span>
                  <CopyButtonSmall text={letterBody} label="treść pisma" />
                </div>
                <pre className="font-sans text-xs leading-relaxed whitespace-pre-wrap text-text-secondary">
                  {letterBody}
                </pre>
              </div>
            )}

            <div className="border-t border-line pt-3">
              <AttachmentSlot
                label="Załączniki"
                kind={incoming ? "response" : "letter"}
                letterId={l.id}
                attachments={files}
              />
            </div>

            <div className="flex w-full justify-end gap-1.5 pt-2">
              {hasAttachments && <DownloadButton onClick={() => void downloadLetterArchive(l)} fileFormat=".zip" />}
              <EditButton onClick={() => handleEdit(l)} />
              <DeleteButton onClick={() => void deleteLetter(l.id)} />
            </div>
          </div>
        )}
      </li>
    );
  }
}
