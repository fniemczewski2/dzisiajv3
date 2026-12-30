// pages/settings.tsx
//
// Lista sekcji Ustawień; każda sekcja ma własną podstronę (pages/settings/[section].tsx).

import { DEFAULT_SETTINGS } from "@/config/defaults";
import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { ChevronRight, Info, RotateCcw } from "lucide-react";
import InstallButton from "@/components/settings/InstallButton";
import VersionInfo from "@/components/settings/Version";
import LoveButton from "@/components/settings/LoveButton";
import { SecondaryFullButton } from "@/components/ui/CommonButtons";
import { useSettings } from "@/hooks/db/useSettings";
import { useToast } from "@/providers/ToastProvider";
import Seo from "@/components/ui/SEO";
import { legacySettingsHref, SETTINGS_GROUPS } from "@/config/settingsSections";

export default function SettingsPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { loading, updateSettings } = useSettings();

  useEffect(() => {
    const href = legacySettingsHref(globalThis.location.hash);
    if (href) void router.replace(href);
  }, [router]);

  const handleRestoreDefaults = async () => {
    const ok = await toast.confirm(
      "Przywrócić domyślne ustawienia we wszystkich sekcjach? Zmiany zostaną od razu zapisane.",
      { confirmLabel: "Przywróć", cancelLabel: "Anuluj" }
    );
    if (!ok) return;
    const { error } = await updateSettings(DEFAULT_SETTINGS);
    if (!error) toast.success("Przywrócono domyślne ustawienia!");
  };

  return (
    <>
      <Seo
        title="Ustawienia"
        description="Dostosuj działanie aplikacji Dzisiaj.Fun: preferencje, powiadomienia, integrację ze Slackiem i Skrótami Siri oraz eksport danych."
        canonical="https://www.dzisiaj.fun/settings"
        noindex={true}
      />
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="page-title">
            Ustawienia&nbsp;
            <LoveButton />
          </h1>
          <InstallButton />
        </div>

        {SETTINGS_GROUPS.map((group) => (
          <nav key={group.title} aria-label={group.title} className="mb-6">
            <h2 className="section-title mb-2">{group.title}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-card">
              {group.pages.map(({ id, title, description, icon: Icon }) => (
                <li key={id}>
                  <Link
                    href={`/settings/${id}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface"
                  >
                    <span className="shrink-0 rounded-xl border border-line bg-surface p-2 text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-text">{title}</span>
                      <span className="block text-sm text-text-muted">{description}</span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="mb-6 flex flex-col gap-2 sm:flex-row">
          <SecondaryFullButton Icon={Info} onClick={() => void router.push("/guide")}>
            Instrukcja
          </SecondaryFullButton>
          <SecondaryFullButton Icon={RotateCcw} onClick={() => void handleRestoreDefaults()} disabled={loading}>
            Przywróć ustawienia domyślne
          </SecondaryFullButton>
        </div>

        <VersionInfo />
      </div>
    </>
  );
}
