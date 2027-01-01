// components/settings/LetterForwardingSection.tsx
//
// Adres do dosyłania pism do sprawy (s-<token>@…). Sprawę wskazuje sygnatura w temacie albo sygnatura obca;
// PDF-y i treść trafiają jako odpowiedź do ostatniego pisma tej sprawy. Adres jest pokazywany jednorazowo
// po utworzeniu (w bazie tylko skrót tokenu). Lista dozwolonych nadawców ogranicza, kto może dopisywać
// pliki do rejestru korespondencji – pusta lista dopuszcza każdego.

import { useSettings } from "@/hooks/db/useSettings";
import { formatDatePl } from "@/lib/dateUtils";
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Gavel, Plus, Trash2 } from "lucide-react";
import SettingsCard from "./SettingsCard";
import { createMailClient, type ForwardingAddress } from "@/lib/mail/client";
import { useToast } from "@/providers/ToastProvider";
import { normalizeSenderList, MAX_ALLOWED_SENDERS } from "@/lib/letterCases";
import {
  CopyButtonSmall,
  IconActionButton,
  SaveButton,
  SecondaryFullButton,
  ToggleSwitch,
} from "@/components/ui/CommonButtons";

const mail = createMailClient();
const NO_ADDRESSES: ForwardingAddress[] = [];
const fmtDate = (iso: string) => formatDatePl(new Date(iso));

function SenderList({ address, onSaved }: Readonly<{ address: ForwardingAddress; onSaved: () => void }>) {
  const { toast } = useToast();
  const saved = (address.allowed_senders ?? []).join("\n");
  const [text, setText] = useState(saved);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const senders = await mail.setForwardingSenders(address.id, normalizeSenderList(text.split("\n")));
      setText(senders.join("\n"));
      toast.success(senders.length === 0 ? "Adres przyjmuje pocztę od każdego" : "Zapisano listę nadawców");
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nie udało się zapisać listy.", { cause: err });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor={`senders-${address.id}`} className="form-label">
        Dozwoleni nadawcy (jeden na wiersz, adres lub domena):
      </label>
      <textarea
        id={`senders-${address.id}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        className="input-field font-mono text-sm"
        placeholder={"um.poznan.pl\nsekretariat@gov.pl"}
        disabled={busy}
        aria-describedby={`senders-hint-${address.id}`}
      />
      <p id={`senders-hint-${address.id}`} className="text-xs text-text-secondary">
        {text.trim().length === 0
          ? "Pusta lista: pliki do sprawy dopisze każdy, kto zna adres i sygnaturę."
          : `Do ${MAX_ALLOWED_SENDERS} wpisów. Wpis bez znaku „@” obejmuje całą domenę razem z poddomenami.`}
      </p>
      <SaveButton
        onClick={() => void save()}
        disabled={busy || text === saved}
        loading={busy}
        ariaLabel="Zapisz nadawców"
      />
    </div>
  );
}

export default function LetterForwardingSection() {
  const { toast } = useToast();
  const { settings, updateSettings } = useSettings();
  const [created, setCreated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data: addresses = NO_ADDRESSES, refetch } = useQuery({
    queryKey: ["letter-forwarding"],
    queryFn: () => mail.listForwarding("letters"),
  });
  const active = addresses.filter((a) => a.revoked_at === null);
  const load = async () => {
    await refetch();
  };

  const create = async () => {
    setBusy(true);
    try {
      const out = await mail.createForwarding("Pisma", "letters");
      setCreated(out.address);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nie udało się utworzyć adresu.", { cause: err });
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    const ok = await toast.confirm("Odwołać adres? Maile wysłane na niego wrócą do nadawcy.", {
      confirmLabel: "Odwołaj",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await mail.revokeForwarding(id);
      setCreated(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nie udało się odwołać adresu.", { cause: err });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsCard id="pisma-poczta" title="Pisma z poczty" icon={Gavel}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-sm font-medium text-text">Oczekujące na odpowiedź na górze listy</span>
        <ToggleSwitch
          id="letters_awaiting_first"
          label="Oczekujące na odpowiedź na górze listy"
          checked={settings.letters_awaiting_first === true}
          onChange={(v) => void updateSettings({ letters_awaiting_first: v })}
        />
      </div>
      <p className="text-sm text-text-secondary">
        Przekaż wiadomość na adres poniżej, wpisując w temacie sygnaturę sprawy (np. 1.12.2026.U). Bez niej sprawę
        rozpoznaje sygnatura obca zapisana w karcie sprawy. Załączone PDF-y i treść wiadomości trafią jako odpowiedź do
        ostatniego pisma w tej sprawie, a kopia wiadomości do Poczty.
      </p>
      {created && (
        <div className="flex items-center gap-2 rounded-lg border border-warning-line bg-warning-soft p-3">
          <p className="flex-1 text-sm break-all text-text">
            Adres (pokazany jednorazowo): <strong>{created}</strong>
          </p>
          <CopyButtonSmall text={created} label="adres" />
        </div>
      )}
      {active.length > 0 && (
        <ul className="space-y-4">
          {active.map((a) => (
            <li key={a.id} className="space-y-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
              <div className="flex items-center gap-2 text-sm text-text-secondary">
                <span className="flex-1">Adres aktywny od {fmtDate(a.created_at)}.</span>
                <IconActionButton
                  Icon={Trash2}
                  title="Odwołaj adres pism"
                  variant="danger"
                  onClick={() => void revoke(a.id)}
                  disabled={busy}
                />
              </div>
              {/* Klucz z zapisanej listy: po zapisie komponent startuje od nowa, bez synchronizacji w efekcie. */}
              <SenderList
                key={`${a.id}:${(a.allowed_senders ?? []).join(",")}`}
                address={a}
                onSaved={() => void load()}
              />
            </li>
          ))}
        </ul>
      )}
      <SecondaryFullButton Icon={Plus} onClick={() => void create()} disabled={busy} ariaBusy={busy}>
        {active.length > 0 ? "Utwórz nowy adres" : "Utwórz adres"}
      </SecondaryFullButton>
    </SettingsCard>
  );
}
