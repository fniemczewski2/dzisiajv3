// hooks/db/useDietProfile.ts
//
// Profil żywieniowy jest szyfrowany po stronie serwera, więc nie sięgamy do tabeli bezpośrednio –
// cały dostęp idzie przez /api/nutrition/profile (GET/PUT/DELETE).

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import type { NutritionProfile } from "@/lib/nutrition/nutrients";

export interface DietProfile extends NutritionProfile {
  exclusions: string[];
}

export function useDietProfile() {
  const { supabase } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState<DietProfile | null>(null);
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
      const data = (await response.json()) as { profile: DietProfile | null };
      setProfile(data.profile);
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
          body: JSON.stringify(next),
        });
        if (!response.ok) throw new Error(String(response.status));
        setProfile(((await response.json()) as { profile: DietProfile }).profile);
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
      toast.success("Usunięto profil żywieniowy.");
    } catch {
      toast.error("Nie udało się usunąć profilu.");
    } finally {
      setSaving(false);
    }
  }, [authHeaders, toast]);

  return { profile, loading, saving, saveProfile, deleteProfile, reload: load };
}
