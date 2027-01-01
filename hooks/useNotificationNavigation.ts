// hooks/useNotificationNavigation.ts
//
// Kliknięcie powiadomienia, gdy aplikacja jest już otwarta: service worker przesyła adres wpisu, a przejście robi
// router (bez przeładowania strony; `WindowClient.navigate` nie działa we wszystkich przeglądarkach).

import { useEffect } from "react";
import { useRouter } from "next/router";
import { useLatestRef } from "@/hooks/useLatestRef";

export function useNotificationNavigation(): void {
  const routerRef = useLatestRef(useRouter());

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const worker = navigator.serviceWorker;
    const handleMessage = (event: MessageEvent) => {
      const { type, url } = (event.data ?? {}) as { type?: unknown; url?: unknown };
      // Wyłącznie ścieżka w tej aplikacji.
      if (type !== "NOTIFICATION_OPEN" || typeof url !== "string" || !url.startsWith("/") || url.startsWith("//"))
        return;
      // Potwierdzenie – bez niego service worker sam przeładuje okno pod ten adres.
      event.ports[0]?.postMessage("ok");
      void routerRef.current.push(url);
    };
    worker.addEventListener("message", handleMessage);
    return () => worker.removeEventListener("message", handleMessage);
  }, [routerRef]);
}
