// hooks/useFocusTarget.ts
//
// Otwarcie wpisu z adresu `?focus=<id>` (powiązania @/!/$, powiadomienia): po wczytaniu listy przewija do elementu
// `id="item-<id>"`, ustawia na nim fokus i na chwilę wyróżnia. Parametr jest usuwany z adresu, żeby odświeżenie
// strony nie powtarzało przewinięcia. Gdy wpisu nie ma w bieżącym widoku – komunikat.

import { useEffect } from "react";
import { useRouter } from "next/router";
import { useToast } from "@/providers/ToastProvider";
import { FOCUS_HIGHLIGHT_MS, FOCUS_RETRY_MS, FOCUS_WAIT_MS } from "@/config/timing";

export function focusElementId(id: string): string {
  return `item-${id}`;
}

/**
 * Przewija do wpisu `id="item-<id>"`, ustawia na nim fokus i wyróżnia go na chwilę.
 * Zwraca false, gdy elementu nie ma w bieżącym widoku – wtedy wywołujący decyduje, co dalej.
 */
export function focusItemElement(id: string): boolean {
  // Wystąpienie serii ma id „<id>_<dzień>”, a powiadomienie i powiązanie wskazują samą serię.
  const el =
    document.getElementById(focusElementId(id)) ??
    document.querySelector<HTMLElement>(`[id^="${focusElementId(id)}_"]`);
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
  el.classList.add("focus-highlight");
  globalThis.setTimeout(() => el.classList.remove("focus-highlight"), FOCUS_HIGHLIGHT_MS);
  return true;
}

/** `ready` – lista wczytana (element może już istnieć w DOM). */
export function useFocusTarget(ready: boolean): string | null {
  const router = useRouter();
  const { toast } = useToast();
  const raw = router.query.focus;
  const focus = typeof raw === "string" && /^[\w-]{1,80}$/.test(raw) ? raw : null;

  useEffect(() => {
    if (!focus || !ready) return;

    // Lista bywa gotowa dopiero po dociągnięciu danych i kolejnym renderze, więc zamiast od razu
    // zgłaszać brak wpisu próbujemy przez FOCUS_WAIT_MS. Dopiero potem komunikat.
    let cancelled = false;
    let timer: ReturnType<typeof globalThis.setTimeout> | undefined;
    const deadline = Date.now() + FOCUS_WAIT_MS;

    // Parametr usuwamy dopiero po znalezieniu wpisu albo upływie czasu: wcześniejsza zmiana adresu
    // przerywałaby ponawianie, gdy lista jeszcze się wczytuje.
    const clearParam = () => {
      const { focus: _omit, ...rest } = router.query;
      void router.replace({ pathname: router.pathname, query: rest }, undefined, { shallow: true, scroll: false });
    };

    const attempt = () => {
      if (cancelled) return;
      if (focusItemElement(focus)) {
        clearParam();
        return;
      }
      if (Date.now() >= deadline) {
        toast.info("Wpis nie jest widoczny w tym widoku (sprawdź filtry).");
        clearParam();
        return;
      }
      timer = globalThis.setTimeout(attempt, FOCUS_RETRY_MS);
    };
    attempt();

    return () => {
      cancelled = true;
      if (timer !== undefined) globalThis.clearTimeout(timer);
    };
  }, [focus, ready, router, toast]);

  return focus;
}
