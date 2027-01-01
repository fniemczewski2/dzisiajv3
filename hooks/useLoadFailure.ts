// hooks/useLoadFailure.ts
//
// Nieudane pobranie danych widoku: zapytanie zakończyło się błędem i nie ma nawet kopii w pamięci.
// Bez tego pusta lista wyglądałaby jak brak wpisów. Dane z pamięci (także z IndexedDB) nie są awarią.

import { useCallback, useContext, useSyncExternalStore } from "react";
import { notifyManager, QueryClientContext, type Query, type QueryClient } from "@tanstack/react-query";

/** Nazwa zapytania: tabela przy useCrudResource, inaczej pierwszy człon klucza. */
const queryName = (query: Query) => String(query.queryKey[0] === "crud" ? query.queryKey[1] : query.queryKey[0]);

const failedQueries = (client: QueryClient | undefined, names: readonly string[]): Query[] =>
  client
    ?.getQueryCache()
    .getAll()
    .filter(
      (q) => q.state.status === "error" && q.state.data === undefined && names.includes(queryName(q)) && q.isActive()
    ) ?? [];

export function useLoadFailure(names: readonly string[]) {
  const client = useContext(QueryClientContext);
  const subscribe = useCallback(
    (onChange: () => void) =>
      client ? client.getQueryCache().subscribe(notifyManager.batchCalls(onChange)) : () => undefined,
    [client]
  );
  const snapshot = () =>
    failedQueries(client, names)
      .map((q) => q.queryHash)
      .join("|");
  const failed = useSyncExternalStore(subscribe, snapshot, () => "") !== "";

  const retry = () => {
    for (const query of failedQueries(client, names)) {
      void client?.refetchQueries({ queryKey: query.queryKey, exact: true });
    }
  };
  return { failed, cause: failed ? failedQueries(client, names)[0]?.state.error : undefined, retry };
}
