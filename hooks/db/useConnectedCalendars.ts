// hooks/db/useConnectedCalendars.ts

import { useQueryState } from "@/hooks/useQueryState";
import { NotSignedInError } from "@/lib/errors";
import { useState, useCallback } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useRetry } from "@/hooks/useRetry";
import { isAbortError } from "@/lib/abortUtils";
import { ConnectedAccount, ExternalCalendar } from "@/types/events";

type Provider = "google" | "outlook";

export async function fetchProviderCalendars(
  provider: Provider,
  fetchedAccounts: ConnectedAccount[],
  accessToken: string,
  signal: AbortSignal,
  withRetry: ReturnType<typeof useRetry>,
  toast: ReturnType<typeof useToast>["toast"]
): Promise<ExternalCalendar[]> {
  const primaryAccount =
    fetchedAccounts.find((acc) => acc.provider === provider && acc.google_calendar_id === "@account_connection") ||
    fetchedAccounts.find((acc) => acc.provider === provider);
  if (!primaryAccount) return [];

  const endpoint = provider === "google" ? "/api/google-calendar" : "/api/outlook-calendar";
  const errorMessage = provider === "google" ? "Błąd kalendarzy Google." : "Błąd kalendarzy Outlook.";

  try {
    const res = await withRetry(
      () =>
        fetch(`${endpoint}?action=list-calendars`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal,
        }),
      signal
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!data.calendars) return [];

    // Serwer przypisuje każdy kalendarz do konta, z którego go pobrał
    // (primaryAccountId). Wcześniej nadpisywaliśmy to pierwszym kontem danego
    // dostawcy, więc przy dwóch kontach Google wszystkie kalendarze trafiały
    // pod pierwsze, a włączenie kalendarza drugiego konta zapisywało go
    // z adresem pierwszego (i import szedł złym tokenem).
    return data.calendars.map((cal: ExternalCalendar) => {
      const owner = fetchedAccounts.find((acc) => acc.id === cal.primaryAccountId) ?? primaryAccount;
      const dbMatch = fetchedAccounts.find(
        (acc) =>
          acc.provider === provider && acc.account_email === owner.account_email && acc.google_calendar_id === cal.id
      );
      return {
        id: cal.id,
        summary: cal.summary,
        primary: cal.primary,
        accountId: dbMatch ? dbMatch.id : undefined,
        primaryAccountId: owner.id,
        category: dbMatch?.category ?? null,
        availabilityOnly: dbMatch?.availability_only ?? false,
      };
    });
  } catch (err) {
    if (isAbortError(err)) throw err;
    toast.error(errorMessage, { cause: err });
    return [];
  }
}

interface CalendarsState {
  accounts: ConnectedAccount[];
  calendars: ExternalCalendar[];
  selected: string[];
}

const NO_CALENDARS: CalendarsState = { accounts: [], calendars: [], selected: [] };

export function useConnectedCalendars(expanded: boolean) {
  const { user, supabase } = useAuth();
  const { toast } = useToast();
  const withRetry = useRetry();
  const [loading, setLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Konta zawsze; listy kalendarzy u dostawców – dopiero po rozwinięciu sekcji.
  const queryCalendars = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<CalendarsState> => {
      if (!user) throw new NotSignedInError();
      try {
        const { data: accountsData, error } = await withRetry(
          () =>
            supabase
              .from("connected_calendars")
              .select(
                "id, provider, account_email, google_calendar_id, calendar_name, category, expires_at, sync_error, availability_only"
              )
              .eq("user_id", user.id)
              .abortSignal(signal),
          signal
        );
        if (error) throw error;

        const accounts = accountsData as ConnectedAccount[];
        if (!expanded || accounts.length === 0) return { accounts, calendars: [], selected: [] };

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) return { accounts, calendars: [], selected: [] };

        const googleCals = await fetchProviderCalendars(
          "google",
          accounts,
          session.access_token,
          signal,
          withRetry,
          toast
        );
        const outlookCals = await fetchProviderCalendars(
          "outlook",
          accounts,
          session.access_token,
          signal,
          withRetry,
          toast
        );
        const calendars = [...googleCals, ...outlookCals];
        const selected = calendars
          .filter((c: ExternalCalendar) => c.accountId)
          .map((c: ExternalCalendar) => `${c.primaryAccountId}:::${c.id}`);
        return { accounts, calendars, selected };
      } catch (err) {
        if (!isAbortError(err)) toast.error("Błąd podczas pobierania kalendarzy.", { cause: err });
        throw err;
      }
    },
    [user, supabase, toast, withRetry, expanded]
  );
  const {
    data: { accounts, calendars, selected: selectedCalendars },
    setData,
    fetching,
    refetch: fetchAccountsAndCalendars,
  } = useQueryState<CalendarsState>({
    queryKey: ["connected-calendars", user?.id ?? null, expanded],
    queryFn: queryCalendars,
    initial: NO_CALENDARS,
    enabled: Boolean(user),
  });
  const setSelectedCalendars = useCallback(
    (updater: string[] | ((prev: string[]) => string[])) =>
      setData((prev) => ({ ...prev, selected: typeof updater === "function" ? updater(prev.selected) : updater })),
    [setData]
  );

  const handleToggleCalendar = useCallback(
    async (primaryAccountForEmail: ConnectedAccount, cal: ExternalCalendar, isCurrentlyOn: boolean) => {
      if (!user) {
        throw new NotSignedInError();
      }
      const key = `${primaryAccountForEmail.id}:::${cal.id}`;
      setTogglingId(cal.id);
      const previousSelected = selectedCalendars;
      setSelectedCalendars((prev) => (isCurrentlyOn ? prev.filter((id) => id !== key) : [...prev, key]));

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Brak sesji");

        const baseApiUrl =
          primaryAccountForEmail.provider === "google" ? "/api/google-calendar" : "/api/outlook-calendar";

        if (isCurrentlyOn) {
          if (cal.accountId) {
            await withRetry(() =>
              fetch(`${baseApiUrl}?action=disconnect&subCalendarId=${cal.accountId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${session.access_token}` },
              })
            );
          }
          toast.success(`Odłączono kalendarz: ${cal.summary}`);
          globalThis.dispatchEvent(new Event("refreshEvents"));
        } else {
          const { data: newAcc, error: insertErr } = await withRetry(() =>
            supabase
              .from("connected_calendars")
              .insert({
                user_id: user.id,
                provider: primaryAccountForEmail.provider,
                account_email: primaryAccountForEmail.account_email,
                google_calendar_id: cal.id,
                calendar_name: cal.summary,
              })
              .select("id")
              .single()
          );

          if (insertErr) throw insertErr;

          await withRetry(() =>
            fetch(`${baseApiUrl}?action=import`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({ calendarId: cal.id, accountId: newAcc.id }),
            })
          );

          toast.success(`Zsynchronizowano kalendarz: ${cal.summary}.`);
          globalThis.dispatchEvent(new Event("refreshEvents"));
        }

        await fetchAccountsAndCalendars();
      } catch {
        setSelectedCalendars(previousSelected);
        toast.error(`Wystąpił błąd ${isCurrentlyOn ? "odłączania" : "łączenia"} kalendarza zewnętrznego.`);
      } finally {
        setTogglingId(null);
      }
    },
    [user, supabase, selectedCalendars, fetchAccountsAndCalendars, toast, withRetry, setSelectedCalendars]
  );

  /**
   * Kategoria kalendarza zewnętrznego: zapisujemy ją przy kalendarzu (kolejne importy
   * nadają ją nowym wydarzeniom) i od razu przy wydarzeniach już zaimportowanych,
   * żeby kolor w kalendarzu zmienił się bez czekania na synchronizację.
   */
  const handleSetCalendarCategory = useCallback(
    async (subCalendarId: string, category: string | null) => {
      if (!user) {
        throw new NotSignedInError();
      }
      const previous = calendars;
      setData((prev) => ({
        ...prev,
        calendars: prev.calendars.map((c) => (c.accountId === subCalendarId ? { ...c, category } : c)),
      }));

      try {
        const { error } = await withRetry(() =>
          supabase
            .from("connected_calendars")
            .update({ category })
            .eq("id", subCalendarId)
            .eq("user_id", user.id)
            .select("id")
            .single()
        );
        if (error) throw error;

        const { error: eventsError } = await withRetry(() =>
          supabase.from("events").update({ category }).eq("calendar_id", subCalendarId).eq("user_id", user.id)
        );
        if (eventsError) throw eventsError;

        toast.success(category ? `Kategoria kalendarza: ${category}.` : "Kalendarz bez kategorii.");
        globalThis.dispatchEvent(new Event("refreshEvents"));
      } catch {
        setData((prev) => ({ ...prev, calendars: previous }));
        toast.error("Nie udało się zapisać kategorii kalendarza.");
      }
    },
    [user, supabase, calendars, setData, toast, withRetry]
  );

  /**
   * Kalendarz niedostępności: jego wydarzenia nie trafiają do aplikacji, a zamiast tego wysyłamy
   * do niego wpisy „Nieobecność”. Przy włączeniu usuwamy wcześniej zaimportowane wydarzenia –
   * inaczej zostałyby w kalendarzu aplikacji na stałe (import ich już nie odświeży).
   */
  const handleSetAvailabilityOnly = useCallback(
    async (subCalendarId: string, availabilityOnly: boolean) => {
      if (!user) {
        throw new NotSignedInError();
      }
      const previous = calendars;
      setData((prev) => ({
        ...prev,
        calendars: prev.calendars.map((c) => (c.accountId === subCalendarId ? { ...c, availabilityOnly } : c)),
      }));

      try {
        const { error } = await withRetry(() =>
          supabase
            .from("connected_calendars")
            .update({ availability_only: availabilityOnly })
            .eq("id", subCalendarId)
            .eq("user_id", user.id)
            .select("id")
            .single()
        );
        if (error) throw error;

        if (availabilityOnly) {
          const { error: eventsError } = await withRetry(() =>
            supabase
              .from("events")
              .delete()
              .eq("calendar_id", subCalendarId)
              .eq("user_id", user.id)
              .not("google_event_id", "is", null)
          );
          if (eventsError) throw eventsError;
        }

        toast.success(
          availabilityOnly
            ? "Kalendarz niedostępności: wydarzenia z niego są ukryte, trafią do niego wpisy „Nieobecność”."
            : "Kalendarz wrócił do zwykłej synchronizacji."
        );
        globalThis.dispatchEvent(new Event("refreshEvents"));
      } catch {
        setData((prev) => ({ ...prev, calendars: previous }));
        toast.error("Nie udało się zmienić ustawienia kalendarza.");
      }
    },
    [user, supabase, calendars, setData, toast, withRetry]
  );

  const handleDisconnect = useCallback(
    async (id: string, email: string, provider: "google" | "outlook") => {
      if (!user) {
        throw new NotSignedInError();
      }
      const ok = await toast.confirm(`Czy chcesz odłączyć konto ${email} i usunąć zaimportowane wydarzenia?`);
      if (!ok) return;

      setLoading(true);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) {
          toast.error("Zaloguj się ponownie.");
          return;
        }

        const baseApiUrl = provider === "google" ? "/api/google-calendar" : "/api/outlook-calendar";
        const res = await withRetry(() =>
          fetch(`${baseApiUrl}?action=disconnect&email=${encodeURIComponent(email)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${session.access_token}` },
          })
        );

        if (!res.ok) throw new Error("Błąd serwera");

        toast.success(`Odłączono konto ${email} i usunięto wydarzenia.`);
        setSelectedCalendars((prev) => prev.filter((key) => !key.startsWith(`${id}:::`)));
        globalThis.dispatchEvent(new Event("refreshEvents"));

        await fetchAccountsAndCalendars();
      } catch {
        toast.error("Błąd podczas odłączania konta.");
      } finally {
        setLoading(false);
      }
    },
    [user, supabase, fetchAccountsAndCalendars, toast, withRetry, setSelectedCalendars]
  );

  const handleConnectGoogle = useCallback(async () => {
    if (!user) {
      throw new NotSignedInError();
    }
    setLoading(true);
    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        toast.error("Zaloguj się ponownie.");
        return;
      }
      const res = await withRetry(() =>
        fetch("/api/google-calendar?action=auth-url", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
      );
      if (!res.ok) throw new Error(`Błąd HTTP`);
      const data = await res.json();
      if (data.url) globalThis.location.href = data.url;
    } catch {
      toast.error("Błąd logowania Google.");
    } finally {
      setLoading(false);
    }
  }, [user, supabase, toast, withRetry]);

  const handleConnectOutlook = useCallback(async () => {
    if (!user) {
      throw new NotSignedInError();
    }
    setLoading(true);
    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        toast.error("Zaloguj się ponownie.");
        return;
      }

      const res = await withRetry(() =>
        fetch("/api/outlook-calendar?action=auth-url", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
      );

      if (!res.ok) throw new Error("Błąd HTTP");
      const data = await res.json();

      if (data.url) globalThis.location.href = data.url;
    } catch {
      toast.error("Błąd logowania Outlook.");
    } finally {
      setLoading(false);
    }
  }, [user, supabase, toast, withRetry]);

  return {
    accounts,
    calendars,
    selectedCalendars,
    loading,
    fetching,
    togglingId,
    handleToggleCalendar,
    handleSetCalendarCategory,
    handleSetAvailabilityOnly,
    handleDisconnect,
    handleConnectGoogle,
    handleConnectOutlook,
  };
}
