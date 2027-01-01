// hooks/db/useLetterCases.ts
//
// Sprawy z rejestru pism: odczyt, łączenie i zapis sygnatur obcych (po nich synchronizacja z Gmailem
// rozpoznaje sprawę).

import { useCallback } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useQueryState } from "@/hooks/useQueryState";
import { useRetry } from "@/hooks/useRetry";
import { cols } from "@/lib/db/columns";
import type { LetterCase } from "@/types/letters";

const NO_CASES: LetterCase[] = [];

export function useLetterCases() {
  const { user, supabase } = useAuth();
  const userId = user?.id;
  const { toast } = useToast();
  const retry = useRetry();

  const { data, setData, refetch } = useQueryState<LetterCase[]>({
    queryKey: ["letter-cases", userId ?? null],
    enabled: Boolean(userId),
    initial: NO_CASES,
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("letter_cases").select(cols("letter_cases"));
      if (error) throw error;
      return (rows ?? []) as unknown as LetterCase[];
    },
  });

  const saveExternalRefs = useCallback(
    async (caseId: string, refs: string[]) => {
      const previous = data;
      setData((list) => list.map((c) => (c.id === caseId ? { ...c, external_refs: refs } : c)));
      try {
        await retry(async () => {
          const { error } = await supabase.from("letter_cases").update({ external_refs: refs }).eq("id", caseId);
          if (error) throw error;
        });
        toast.success("Zapisano sygnatury sprawy");
      } catch (error) {
        setData(() => previous);
        toast.error("Nie udało się zapisać sygnatur.", { cause: error });
      }
    },
    [data, setData, retry, supabase, toast]
  );

  /** Łączy dwie sprawy po potwierdzeniu; zwraca true, gdy pisma zostały przeniesione. */
  const mergeCases = useCallback(
    async (first: LetterCase, second: LetterCase): Promise<boolean> => {
      const [target, source] = [first, second].sort(
        (a, b) => a.sequence_year - b.sequence_year || a.sequence_number - b.sequence_number
      );
      const confirmed = await toast.confirm(
        `Połączyć sprawę ${source.signature} ze sprawą ${target.signature}? Pisma otrzymają sygnaturę ${target.signature}. Nie można tego cofnąć.`,
        { confirmLabel: "Połącz" }
      );
      if (!confirmed) return false;
      try {
        const { error } = await supabase.rpc("merge_letter_cases", { p_first: first.id, p_second: second.id });
        if (error) throw error;
        toast.success(`Połączono w sprawę ${target.signature}`);
        await refetch();
        return true;
      } catch (error) {
        toast.error("Nie udało się połączyć spraw.", { cause: error });
        return false;
      }
    },
    [supabase, toast, refetch]
  );

  return { cases: data, saveExternalRefs, mergeCases, fetchCases: refetch };
}
