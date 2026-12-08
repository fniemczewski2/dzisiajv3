// hooks/useIncrementalList.ts
//
// Okienkowanie list o zmiennej wysokości elementu (siatka kart, układ kolumnowy):
// na starcie renderujemy jedną porcję, kolejne dochodzą dopiero wtedy, gdy strażnik
// na końcu listy zbliża się do widocznego obszaru (IntersectionObserver, bez nasłuchu scroll).
// Zmiana filtra nie zeruje licznika – nowa lista pokazuje tyle elementów, ile już było
// wyrenderowanych, więc nie ma ani skoku przewijania, ani ryzyka pętli przy niememoizowanej tablicy.
//
// Dla list o stałej wysokości wiersza właściwe byłoby pełne okienkowanie (usuwanie
// elementów powyżej widoku). Tutaj elementy mają różną wysokość i układ wielokolumnowy,
// więc usuwanie górnych wierszy przestawiałoby pozycję przewijania.

import { useCallback, useEffect, useRef, useState } from "react";
import { LIST_RENDER_PAGE_SIZE } from "@/config/limits";

interface IncrementalList<T> {
  /** Elementy do wyrenderowania teraz. */
  visible: T[];
  /** Czy zostały elementy poza porcją. */
  hasMore: boolean;
  /** Element-strażnik na końcu listy: dopięcie go dociąga kolejną porcję. */
  sentinelRef: (node: HTMLElement | null) => void;
}

export function useIncrementalList<T>(
  items: readonly T[],
  pageSize: number = LIST_RENDER_PAGE_SIZE
): IncrementalList<T> {
  const [limit, setLimit] = useState(pageSize);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const showMore = useCallback(() => {
    setLimit((current) => current + pageSize);
  }, [pageSize]);

  const sentinelRef = useCallback(
    (node: HTMLElement | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (!node || typeof IntersectionObserver === "undefined") return;

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) showMore();
        },
        // Porcja dochodzi, zanim koniec listy pojawi się na ekranie.
        { rootMargin: "600px 0px" }
      );
      observer.observe(node);
      observerRef.current = observer;
    },
    [showMore]
  );

  useEffect(() => () => observerRef.current?.disconnect(), []);

  const visible = limit >= items.length ? (items as T[]) : items.slice(0, limit);
  return { visible, hasMore: limit < items.length, sentinelRef };
}
