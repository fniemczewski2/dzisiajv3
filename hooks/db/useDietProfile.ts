// hooks/db/useDietProfile.ts
//
// Profil żywieniowy jest szyfrowany po stronie serwera, więc nie sięgamy do tabeli bezpośrednio –
// cały dostęp idzie przez /api/nutrition/profile (GET/PUT/DELETE).

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import type { NutritionProfile } from "@/lib/nutrition/nutrients";
import { NUTRITION_CONSENT_VERSION } from "@/config/constants";

export interface DietProfile extends NutritionProfile {
  exclusions: string[];
}

export function useDietProfile() {
  const { supabase } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState<DietProfile | null>(null);
  /** Wersja zgody zapisana dla tego konta; null = zgody nie ma albo została cofnięta. */
  const [consentVersion, setConsentVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  /** Nagłówek z tokenem sesji – endpoint sprawdza użytkownika, a nie ciasteczko. */
  const authHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session ? { Authorization: `Bearer ${session.access_token}` } : {};
  }, [supabase]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/nutrition/profile", { headers: await authHeaders() });
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as { profile: DietProfile | null; consentVersion?: string | null };
      setProfile(data.profile);
      setConsentVersion(data.consentVersion ?? null);
    } catch {
      toast.error("Nie udało się wczytać profilu żywieniowego.");
    } finally {
      setLoading(false);
    }
  }, [authHeaders, toast]);

  // Pierwsze pobranie po zamontowaniu; `ref` zamiast stanu, żeby efekt nie wywoływał renderu.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void load();
  }, [load]);

  const saveProfile = useCallback(
    async (next: DietProfile): Promise<boolean> => {
      setSaving(true);
      try {
        const response = await fetch("/api/nutrition/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...(await authHeaders()) },
          // Zgoda jest warunkiem przyjęcia danych – wysyłamy ją z każdym zapisem profilu.
          body: JSON.stringify({ ...next, consentVersion: NUTRITION_CONSENT_VERSION }),
        });
        if (!response.ok) throw new Error(String(response.status));
        setProfile(((await response.json()) as { profile: DietProfile }).profile);
        setConsentVersion(NUTRITION_CONSENT_VERSION);
        toast.success("Zapisano profil żywieniowy.");
        return true;
      } catch {
        toast.error("Nie udało się zapisać profilu.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [authHeaders, toast]
  );

  const deleteProfile = useCallback(async (): Promise<void> => {
    setSaving(true);
    try {
      await fetch("/api/nutrition/profile", { method: "DELETE", headers: await authHeaders() });
      setProfile(null);
      setConsentVersion(null);
      toast.success("Usunięto profil i cofnięto zgodę.");
    } catch {
      toast.error("Nie udało się usunąć profilu.");
    } finally {
      setSaving(false);
    }
  }, [authHeaders, toast]);

  return {
    profile,
    /** Zgoda aktualna: zapisana wersja zgadza się z obowiązującą. */
    hasConsent: consentVersion === NUTRITION_CONSENT_VERSION,
    loading,
    saving,
    saveProfile,
    deleteProfile,
    reload: load,
  };
}
