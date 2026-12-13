// hooks/db/useYearCounts.ts
//
// Liczby wpisów w roku dla modułów bez własnej sekcji podsumowania (lib/yearSummary/counts.ts).
// Jedno zapytanie zliczające na moduł, bez przesyłania wierszy, i tylko dla modułów włączonych.

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { YEAR_COUNT_SOURCES, yearBounds, type YearCountSource } from "@/lib/yearSummary/counts";

export interface YearCount {
  source: YearCountSource;
  count: number;
}

const NO_COUNTS: YearCount[] = [];

export function useYearCounts(year: number, isEnabled: (path: string) => boolean) {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const sources = YEAR_COUNT_SOURCES.filter((s) => isEnabled(s.module));
  const keys = sources.map((s) => s.key).join(",");

  const query = useQuery({
    queryKey: ["year-counts", userId ?? null, year, keys],
    enabled: Boolean(userId) && sources.length > 0,
    queryFn: async ({ signal }): Promise<YearCount[]> => {
      const uid = userId as string;
      const results = await Promise.all(
        sources.map(async (source) => {
          const { from, to } = yearBounds(year, source.timestamp);
          const { count, error } = await supabase
            .from(source.table)
            .select("id", { count: "exact", head: true })
            .eq("user_id", uid)
            .gte(source.dateColumn, from)
            .lte(source.dateColumn, to)
            .abortSignal(signal);
          if (error) throw error;
          return { source, count: count ?? 0 };
        })
      );
      return results;
    },
  });

  return { counts: query.data ?? NO_COUNTS, loading: query.isLoading };
}
