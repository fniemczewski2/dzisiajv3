// hooks/db/useLastCsvImport.ts
//
// Data ostatniego importu wyciągu (transakcje z source = "csv"). Jedno zapytanie o najnowszy wiersz,
// bez pobierania transakcji – lista i tak jest ograniczona do bieżącego miesiąca, a import mógł być dawniej.

import { useAuth } from "@/providers/AuthProvider";
import { useQueryState } from "@/hooks/useQueryState";

const NONE: string | null = null;

export function useLastCsvImport(): { lastImportAt: string | null; refetchLastImport: () => Promise<string | null> } {
  const { supabase, user } = useAuth();
  const userId = user?.id;

  const { data, refetch } = useQueryState<string | null>({
    queryKey: ["last-csv-import", userId ?? null],
    enabled: Boolean(userId),
    initial: NONE,
    queryFn: async ({ signal }) => {
      const { data: rows, error } = await supabase
        .from("transactions")
        .select("created_at")
        .eq("user_id", userId as string)
        .eq("source", "csv")
        .order("created_at", { ascending: false })
        .limit(1)
        .abortSignal(signal);
      if (error) throw error;
      return (rows?.[0]?.created_at as string | undefined) ?? null;
    },
  });

  return { lastImportAt: data, refetchLastImport: refetch };
}
