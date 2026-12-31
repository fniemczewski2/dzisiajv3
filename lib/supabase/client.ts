// lib/supabase/client.ts

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/config/env";

let browserClient: SupabaseClient | null = null;

/** Usunięcie wysyłane przy zamykaniu aplikacji nie jest przerywane razem ze stroną (keepalive). */
const fetchSurvivingClose: typeof fetch = (input, init) =>
  fetch(
    input,
    init?.method === "DELETE" && document.visibilityState === "hidden" ? { ...init, keepalive: true } : init
  );

/**
 * Jeden klient przeglądarkowy na kartę. Kolejne wywołania zwracają ten sam
 * obiekt – kilka instancji GoTrue rywalizowałoby o odświeżanie sesji.
 * W komponentach używaj `useAuth().supabase`.
 */
export function createClient(): SupabaseClient {
  browserClient ??= createBrowserClient(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey, {
    cookieOptions: publicEnv.sessionCookieOptions,
    global: { fetch: fetchSurvivingClose },
  });
  return browserClient;
}
