// components/settings/CalendarFeedSection.tsx
//
// Prywatny adres kanału kalendarza (.ics, WebCal): zadania z terminem, wydarzenia i rutyny planu dnia do subskrypcji
// w Kalendarzu Apple, Thunderbirdzie i innych. Adres zawiera token – pokazywany jednorazowo; nowy token unieważnia
// poprzedni adres.

import React, { useCallback, useState } from "react";
import { Calendar, Plus, Trash2 } from "lucide-react";
import SettingsCard from "./SettingsCard";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useQueryState } from "@/hooks/useQueryState";
import { CopyButtonSmall, SecondaryFullButton } from "@/components/ui/CommonButtons";

interface FeedStatus {
  created_at: string;
  last_used_at: string | null;
}

const fmt = (iso: string) => new Date(iso).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" });

export default function CalendarFeedSection() {
  const { user, supabase } = useAuth();
  const { toast } = useToast();
  const [feedUrl, setFeedUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const queryStatus = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<FeedStatus | null> => {
      const { data, error } = await supabase
        .from("calendar_feed_tokens")
        .select("created_at, last_used_at")
        .eq("user_id", user?.id as string)
        .abortSignal(signal)
        .maybeSingle<FeedStatus>();
      if (error) throw error;
      return data ?? null;
    },
    [user, supabase]
  );
  const {
    data: status,
    setData: setStatus,
    refetch,
  } = useQueryState<FeedStatus | null>({
    queryKey: ["calendar-feed-token", user?.id ?? null],
    queryFn: queryStatus,
    initial: null,
    enabled: Boolean(user),
  });

  const generate = async () => {
    if (status) {
      const ok = await toast.confirm(
        "Nowy adres unieważni obecny – subskrypcje trzeba będzie dodać ponownie. Kontynuować?",
        {
          confirmLabel: "Utwórz nowy",
        }
      );
      if (!ok) return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/calendar/feed-token", { method: "POST" });
      const body = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !body.token) throw new Error(body.error ?? "Nie udało się utworzyć adresu.");
      setFeedUrl(`${globalThis.location.host}/api/calendar/feed/${body.token}.ics`);
      await refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nie udało się utworzyć adresu.", { cause: err });
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    const ok = await toast.confirm("Wyłączyć kanał? Subskrypcje przestaną się odświeżać.", { confirmLabel: "Wyłącz" });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch("/api/calendar/feed-token", { method: "DELETE" });
      if (!res.ok) throw new Error("Nie udało się wyłączyć kanału.");
      setFeedUrl(null);
      setStatus(null);
      toast.success("Kanał wyłączony.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nie udało się wyłączyć kanału.", { cause: err });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsCard id="webcal" title="Kanał kalendarza" icon={Calendar}>
      {status && !feedUrl && (
        <p className="mb-3 text-xs text-text-secondary">
          Kanał aktywny od {fmt(status.created_at)}
          {status.last_used_at ? `, ostatnio pobrany ${fmt(status.last_used_at)}` : ", jeszcze niepobrany"}.
        </p>
      )}
      {feedUrl && (
        <div className="mb-4 space-y-2 rounded-lg border border-warning-line bg-warning-soft p-3">
          <p className="text-xs font-semibold text-warning">Zapisz adres teraz, nie pokażemy go ponownie.</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 font-mono text-xs break-all">{`webcal://${feedUrl}`}</code>
            <CopyButtonSmall text={`webcal://${feedUrl}`} label="adres kanału" />
          </div>
          <a
            href={`webcal://${feedUrl}`}
            className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-2"
          >
            Dodaj do kalendarza na tym urządzeniu
          </a>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <SecondaryFullButton Icon={Plus} onClick={() => void generate()} disabled={busy} ariaBusy={busy}>
          {status ? "Utwórz nowy adres" : "Utwórz adres"}
        </SecondaryFullButton>
        {status && (
          <SecondaryFullButton Icon={Trash2} variant="danger" onClick={() => void revoke()} disabled={busy}>
            Wyłącz kanał
          </SecondaryFullButton>
        )}
      </div>
    </SettingsCard>
  );
}
