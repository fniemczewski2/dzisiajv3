// hooks/db/useLetters.ts

import { NotSignedInError } from "@/lib/errors";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useCrudResource } from "./useCrudResource";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { withoutDeleted } from "@/lib/pendingDeletes";
import { restoreAt } from "@/lib/undo";
import {
  CATEGORY_CODE_MAP,
  type Letter,
  type LetterAttachment,
  type LetterFileKind,
  type LetterInsert,
  type LetterUpdate,
} from "@/types/letters";
import { MAX_LETTER_ATTACHMENTS, MAX_LETTER_PDF_SIZE_MB } from "@/config/limits";
import { archiveEntryPaths, archiveFileName, buildLetterArchive, downloadBlob } from "@/lib/letterArchive";
import { cols } from "@/lib/db/columns";

const MESSAGES = {
  fetchError: "Błąd pobierania pism.",
  added: "Dodano pismo",
  addError: "Błąd dodawania pisma.",
  edited: "Zaktualizowano pismo",
  editError: "Błąd aktualizacji pisma.",
  deleted: "Usunięto pismo",
  deleteError: "Błąd usuwania pisma.",
  confirmDelete: "Czy na pewno chcesz usunąć to pismo wraz z załącznikami?",
};

/** Pola dodatkowe (zgodne z notatkami Obsidiana) z wartościami domyślnymi bazy. */
function letterDetailsRow(payload: LetterInsert) {
  return {
    sent_date: payload.sent_date ?? null,
    response_received_date: payload.response_received_date ?? null,
    term_id: payload.term_id ?? null,
    status: payload.status ?? "wysłane",
    sender: payload.sender ?? null,
    title: payload.title ?? null,
    subtitle: payload.subtitle ?? null,
    case_number: payload.case_number ?? null,
    issue_place: payload.issue_place ?? null,
    channel: payload.channel ?? null,
    enclosures: payload.enclosures ?? [],
    copies_to: payload.copies_to ?? [],
  };
}

/** Każdy plik ma unikalną ścieżkę, więc kilka załączników tej samej sekcji nie nadpisuje się. */
function attachmentPath(userId: string, letterId: string, kind: LetterFileKind): string {
  return `${userId}/${letterId}/${kind}-${crypto.randomUUID()}.pdf`;
}

/** Wiersz załącznika do zapisu w bazie. */
function attachmentRow(userId: string, letterId: string, kind: LetterFileKind, path: string, file: File) {
  return {
    letter_id: letterId,
    user_id: userId,
    kind,
    storage_path: path,
    file_name: file.name.slice(0, 200),
    size_bytes: file.size,
  };
}

/** Powód odrzucenia pliku pisma (tylko PDF w limicie rozmiaru); null – plik poprawny. */
function pdfRejectionReason(file: File): string | null {
  if (file.type !== "application/pdf") return `„${file.name}” nie jest plikiem PDF.`;
  if (file.size > MAX_LETTER_PDF_SIZE_MB * 1024 * 1024)
    return `„${file.name}” jest za duży (limit ${MAX_LETTER_PDF_SIZE_MB} MB).`;
  return null;
}

export function useLetters() {
  const { user, supabase } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const deleteWithUndo = useUndoableDelete();

  const crud = useCrudResource<Letter, LetterInsert>({
    table: "letters",
    order: { column: "issue_date", ascending: false },
    insertPosition: "start",
    applyServerRowOnEdit: true,
    prepareInsert: (payload, userId) => ({
      user_id: userId,
      category: payload.category,
      category_other: payload.category === "Inne" ? (payload.category_other ?? null) : null,
      category_code: payload.category === "Inne" ? payload.category_code : null,
      issue_date: payload.issue_date,
      response_date: payload.response_date ?? null,
      recipient: payload.recipient,
      description: payload.description,
      license_plate_number: payload.category === "Wykroczenie drogowe" ? (payload.license_plate_number ?? null) : null,
      incident_date: payload.incident_date ?? null,
      incident_place: payload.incident_place ?? null,
      ...letterDetailsRow(payload),
      case_id: payload.case_id ?? null,
      direction: payload.direction ?? "out",
    }),
    buildOptimistic: (payload, tempId, uId) => {
      const code = payload.category === "Inne" ? (payload.category_code ?? "?") : CATEGORY_CODE_MAP[payload.category];
      const d = new Date(`${payload.issue_date}T00:00:00`);
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = String(d.getFullYear());
      return {
        id: tempId,
        user_id: uId,
        category: payload.category,
        category_other: payload.category === "Inne" ? (payload.category_other ?? null) : null,
        category_code: code,
        sequence_number: 0,
        sequence_year: d.getFullYear(),
        signature: `….${mm}.${yyyy}.${code}`,
        issue_date: payload.issue_date,
        response_date: payload.response_date ?? null,
        recipient: payload.recipient,
        description: payload.description,
        license_plate_number:
          payload.category === "Wykroczenie drogowe" ? (payload.license_plate_number ?? null) : null,
        incident_date: payload.incident_date ?? null,
        incident_place: payload.incident_place ?? null,
        ...letterDetailsRow(payload),
        // Sprawę i numer pisma w sprawie nadaje baza (trigger compute_letter_signature).
        direction: payload.direction ?? "out",
        case_id: payload.case_id ?? null,
        case_item_number: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    },
    describeItem: (letter) => [letter.signature, letter.title].filter(Boolean).join(" "),
    deleteNote: "Załączniki też zostaną usunięte.",
    messages: MESSAGES,
  });

  const { refetch } = crud;
  const [attachments, setAttachments] = useState<LetterAttachment[]>([]);
  const letterKey = crud.items.map((l) => l.id).join(",");

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase
        .from("letter_attachments")
        .select(cols("letter_attachments"))
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      if (cancelled) return;
      if (error) {
        console.error("[useLetters] pobieranie załączników:", error.message);
        toast.error("Nie udało się pobrać załączników.");
        return;
      }
      setAttachments(withoutDeleted((data ?? []) as LetterAttachment[]));
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, letterKey, supabase, toast]);

  const getAttachments = useCallback(
    (letterId: string, kind: LetterFileKind) => attachments.filter((a) => a.letter_id === letterId && a.kind === kind),
    [attachments]
  );

  const editLetter = useCallback((id: string, updates: LetterUpdate) => crud.patch(id, updates), [crud]);

  const deleteLetter = useCallback(
    async (id: string): Promise<void> => {
      // Ścieżki czytamy z bazy, nie ze stanu: stan może być niepełny (np. przed zakończeniem wczytywania).
      // Wiersze załączników znikają kaskadowo razem z pismem, pliki w Storage trzeba usunąć jawnie.
      const { data: rows, error: rowsError } = await supabase
        .from("letter_attachments")
        .select("storage_path")
        .eq("letter_id", id);
      if (rowsError) {
        console.error("[useLetters] odczyt załączników przed usunięciem:", rowsError.message);
        toast.error("Nie udało się odczytać załączników. Pismo nie zostało usunięte.");
        return;
      }
      const paths = (rows ?? []).map((r) => r.storage_path as string);

      // Pliki dopiero po usunięciu wiersza z bazy: do tego czasu działa „Cofnij”.
      await crud.remove(id, { bucket: "letters", paths });
    },
    [crud, supabase, toast]
  );

  /** Dodaje pliki PDF do sekcji pisma lub odpowiedzi, nie przekraczając limitu. Zwraca liczbę dodanych. */
  const addLetterAttachments = useCallback(
    async (letterId: string, kind: LetterFileKind, files: File[]): Promise<number> => {
      if (!userId) throw new NotSignedInError();

      const current = attachments.filter((a) => a.letter_id === letterId && a.kind === kind).length;
      const room = MAX_LETTER_ATTACHMENTS - current;
      if (room <= 0) {
        toast.error(`Osiągnięto limit ${MAX_LETTER_ATTACHMENTS} plików w tej sekcji.`);
        return 0;
      }

      /** Jeden plik: wysyłka do Storage i wiersz w bazie. Zwraca wiersz albo null z komunikatem. */
      const uploadOne = async (file: File): Promise<LetterAttachment | null> => {
        const rejected = pdfRejectionReason(file);
        if (rejected) {
          toast.error(rejected);
          return null;
        }
        const path = attachmentPath(userId, letterId, kind);
        const { error: uploadError } = await supabase.storage
          .from("letters")
          .upload(path, file, { contentType: "application/pdf" });
        if (uploadError) {
          console.error("[useLetters] upload do bucketu 'letters' nie powiódł się:", uploadError.message);
          toast.error(`Błąd przesyłania pliku „${file.name}”.`);
          return null;
        }
        const { data, error } = await supabase
          .from("letter_attachments")
          .insert(attachmentRow(userId, letterId, kind, path, file))
          .select(cols("letter_attachments"))
          .single();
        if (error || !data) {
          console.error("[useLetters] zapis załącznika w bazie nie powiódł się:", error?.message);
          await supabase.storage.from("letters").remove([path]);
          toast.error(`Plik „${file.name}” nie został zapisany.`);
          return null;
        }
        return data as LetterAttachment;
      };

      let added = 0;
      for (const file of files) {
        if (added >= room) {
          toast.error(`Dodano ${added} z ${files.length} plików. Limit to ${MAX_LETTER_ATTACHMENTS} plików w sekcji.`);
          break;
        }
        const row = await uploadOne(file);
        if (!row) continue;
        setAttachments((prev) => [...prev, row]);
        added++;
      }

      if (added > 0) toast.success(added === 1 ? "Dodano załącznik" : `Dodano załączniki: ${added}`);
      // Plik odpowiedzi zmienia status pisma w bazie (trigger letter_attachments_mark_answered).
      if (added > 0 && kind === "response") await refetch();
      return added;
    },
    [userId, attachments, supabase, toast, refetch]
  );

  const removeLetterAttachment = useCallback(
    async (attachment: LetterAttachment): Promise<void> => {
      const index = attachments.findIndex((a) => a.id === attachment.id);
      await deleteWithUndo({
        key: attachment.id,
        question: `Usunąć załącznik „${attachment.file_name}”?`,
        done: "Usunięto załącznik",
        failed: "Błąd usuwania załącznika.",
        hide: () => setAttachments((prev) => prev.filter((a) => a.id !== attachment.id)),
        restore: () => setAttachments((prev) => restoreAt(prev, index, attachment, (a) => a.id === attachment.id)),
        job: {
          kind: "row",
          table: "letter_attachments",
          match: { id: attachment.id },
          files: { bucket: "letters", paths: [attachment.storage_path] },
        },
      });
    },
    [attachments, deleteWithUndo]
  );

  /** Pobiera wszystkie pliki (pismo i odpowiedź) do jednego archiwum ZIP. Przy błędzie nic nie pobiera. */
  const downloadLetterArchive = useCallback(
    async (letter: Letter): Promise<void> => {
      const sources = [...getAttachments(letter.id, "letter"), ...getAttachments(letter.id, "response")];
      if (sources.length === 0) {
        toast.error("Brak plików do pobrania.");
        return;
      }
      const paths = archiveEntryPaths(sources.map((a) => ({ kind: a.kind, file_name: a.file_name })));
      try {
        const files = await Promise.all(
          sources.map(async (a, i) => {
            const { data, error } = await supabase.storage.from("letters").createSignedUrl(a.storage_path, 300);
            if (error || !data) throw new Error(`Nie udało się przygotować pliku „${a.file_name}”.`);
            const res = await fetch(data.signedUrl);
            if (!res.ok) throw new Error(`Nie udało się pobrać pliku „${a.file_name}”.`);
            return { path: paths[i], data: new Uint8Array(await res.arrayBuffer()) };
          })
        );
        const zip = buildLetterArchive(letter.signature, files);
        downloadBlob(new Blob([new Uint8Array(zip)], { type: "application/zip" }), archiveFileName(letter.signature));
      } catch (err) {
        console.error("[useLetters] archiwum pisma:", err);
        toast.error(err instanceof Error ? err.message : "Nie udało się przygotować archiwum.");
      }
    },
    [getAttachments, supabase, toast]
  );

  const getLetterFileUrl = useCallback(
    async (path: string): Promise<string | null> => {
      const { data, error } = await supabase.storage.from("letters").createSignedUrl(path, 300);
      if (error || !data) {
        toast.error("Błąd generowania linku do pliku.");
        return null;
      }
      return data.signedUrl;
    },
    [supabase, toast]
  );

  return {
    letters: crud.items,
    loading: crud.loading,
    fetching: crud.fetching,
    fetchLetters: crud.refetch,
    addLetter: crud.add,
    editLetter,
    deleteLetter,
    getAttachments,
    addLetterAttachments,
    removeLetterAttachment,
    getLetterFileUrl,
    downloadLetterArchive,
  };
}
