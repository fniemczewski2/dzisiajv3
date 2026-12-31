// hooks/useResponsive.ts
//
// Czy ekran jest węższy niż `breakpoint` (domyślnie telefon). Przy hydratacji zwraca wartość z serwera (false),
// a dopiero potem prawdziwą – odczyt szerokości w pierwszym renderze dawał inny HTML niż na serwerze.

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

export function useResponsive(breakpoint: number = 768) {
  return useSyncExternalStore(
    subscribe,
    () => window.innerWidth < breakpoint,
    () => false
  );
}
