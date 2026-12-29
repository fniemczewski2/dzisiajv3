// hooks/useKeepFieldVisible.ts
//
// Zabezpieczenie dla iOS (PWA): przy otwartej klawiaturze WebKit potrafi po wpisaniu znaku przewinąć stronę tak,
// że edytowane pole znika z ekranu. Jeśli po wpisaniu pole jest poza widocznym obszarem, wraca na środek.

import { useEffect } from "react";

/** iOS przewija z opóźnieniem względem zdarzenia `input`, stąd drugie sprawdzenie. */
const CHECK_DELAYS_MS = [50, 300];

export function isOutOfView(rect: Pick<DOMRect, "top" | "bottom">, viewportTop: number, viewportHeight: number) {
  const viewportBottom = viewportTop + viewportHeight;
  return rect.bottom <= viewportTop || rect.top >= viewportBottom;
}

export function useKeepFieldVisible(): void {
  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = [];

    const check = (field: HTMLElement) => {
      if (document.activeElement !== field) return;
      const viewport = globalThis.visualViewport;
      const rect = field.getBoundingClientRect();
      if (isOutOfView(rect, viewport?.offsetTop ?? 0, viewport?.height ?? globalThis.innerHeight))
        field.scrollIntoView({ block: "center", behavior: "auto" });
    };

    const onInput = (event: Event) => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
      timers.forEach(clearTimeout);
      timers = CHECK_DELAYS_MS.map((delay) => setTimeout(() => check(field), delay));
    };

    document.addEventListener("input", onInput);
    return () => {
      document.removeEventListener("input", onInput);
      timers.forEach(clearTimeout);
    };
  }, []);
}
