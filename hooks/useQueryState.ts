// hooks/useQueryState.ts
//
// Dane z bazy przez TanStack Query z możliwością lokalnych (optymistycznych)
// zmian: `setData` zapisuje wprost do pamięci zapytania, więc wszystkie
// komponenty z tym samym kluczem widzą zmianę od razu. Zastępuje wzorzec
// useState + pobieranie w useEffect.

import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { withoutDeleted } from "@/lib/pendingDeletes";

export type DataUpdater<T> = T | ((prev: T) => T);

interface Options<T> {
  /** Uwaga: `initial` powinno być stałą (np. pustą tablicą zdefiniowaną poza komponentem). */
  queryKey: QueryKey;
  queryFn: (context: { signal: AbortSignal }) => Promise<T>;
  /** Wartość, gdy danych jeszcze nie ma (lub zapytanie jest wyłączone). */
  initial: T;
  enabled?: boolean;
}

export function useQueryState<T>({ queryKey, queryFn, initial, enabled = true }: Options<T>) {
  const queryClient = useQueryClient();
  const keyHash = JSON.stringify(queryKey);
  // Stabilna tożsamość klucza między renderami (tablice są tworzone na nowo).
  const stableKey = useMemo(() => JSON.parse(keyHash) as QueryKey, [keyHash]);

  const query = useQuery({
    queryKey: stableKey,
    queryFn: async ({ signal }) => {
      const result = await queryFn({ signal });
      // Wiersz czekający na usunięcie („Cofnij”) jest jeszcze w bazie – nie wraca na ekran.
      return Array.isArray(result) ? (withoutDeleted(result) as T) : result;
    },
    enabled,
  });

  const setData = useCallback(
    (updater: DataUpdater<T>) => {
      queryClient.setQueryData<T>(stableKey, (prev) =>
        typeof updater === "function" ? (updater as (p: T) => T)(prev ?? initial) : updater
      );
    },
    [queryClient, stableKey, initial]
  );

  // `query.refetch` jest stałe dla obserwatora – funkcja nie zmienia tożsamości między renderami,
  // więc efekty zależne od niej nie podpinają nasłuchów od nowa.
  const queryRefetch = query.refetch;
  const refetch = useCallback(async () => {
    const result = await queryRefetch();
    return result.data ?? initial;
  }, [queryRefetch, initial]);

  return {
    data: query.data ?? initial,
    setData,
    /** Pierwsze wczytanie (skeleton). */
    fetching: enabled && query.isPending,
    /** Dane są w pamięci (z bazy albo z IndexedDB); false – `data` to wartość początkowa. */
    loaded: query.data !== undefined,
    /** Kiedy dane przyszły z bazy lub zmieniły się lokalnie (ms); 0 – jeszcze ich nie ma. */
    updatedAt: query.dataUpdatedAt,
    error: query.error,
    refetch,
  };
}
