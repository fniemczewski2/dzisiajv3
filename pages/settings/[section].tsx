// pages/settings/[section].tsx
//
// Podstrona jednej sekcji Ustawień (spis: config/settingsSections.ts); nieznany adres wraca na listę.

import React, { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { ChevronLeft } from "lucide-react";
import { SETTINGS_PAGES } from "@/config/settingsSections";
import { DEFAULT_SETTINGS } from "@/config/defaults";
import { SkeletonSettings } from "@/components/ui/Skeleton";
import Seo from "@/components/ui/SEO";
import { useSettings } from "@/hooks/db/useSettings";
import type { SaveSettingsOptions } from "@/providers/SettingsProvider";
import { useAuth } from "@/providers/AuthProvider";
import type { Settings } from "@/types/settings";
import { SettingsPageTitle } from "@/components/settings/SettingsCard";
import SettingsForm from "@/components/settings/SettingsForm";
import LocationSection from "@/components/settings/LocationSection";
import UserSection from "@/components/settings/UserSection";
import PushNotificationManager from "@/components/settings/PushNotificationManager";
import ReportTemplatePanel from "@/components/reports/ReportTemplatePanel";
import SlackListsSection from "@/components/settings/SlackListsSection";
import DataExportSection from "@/components/settings/DataExportSection";
import ShortcutTokenSection from "@/components/settings/ShortcutTokenSection";
import CalendarFeedSection from "@/components/settings/CalendarFeedSection";
import TicketForwardingSection from "@/components/settings/TicketForwardingSection";
import LetterForwardingSection from "@/components/settings/LetterForwardingSection";
import ListSharingSection from "@/components/settings/ListSharingSection";
import HealthConsentSection from "@/components/settings/HealthConsentSection";
import ObsidianSection from "@/components/settings/ObsidianSection";
import ProductPricesSection from "@/components/settings/ProductPricesSection";

export default function SettingsSectionPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { settings, fetching, locationStatus, updateSettings, requestGeolocation, handleSignOut } = useSettings();
  const id = typeof router.query.section === "string" ? router.query.section : "";
  const page = SETTINGS_PAGES.find((item) => item.id === id);

  useEffect(() => {
    if (router.isReady && !page) void router.replace("/settings");
  }, [router, page]);

  if (!page) return null;

  const savePartial = async (patch: Partial<Settings>, options?: SaveSettingsOptions) => {
    const { error } = await updateSettings(patch, options);
    return !error;
  };
  const form = (
    <SettingsForm section={id} settings={settings} defaults={DEFAULT_SETTINGS} onSavePartial={savePartial} />
  );

  // Pozostałe identyfikatory to sekcje formularza (SettingsForm).
  const panels: Record<string, ReactNode> = {
    powiadomienia: <PushNotificationManager userId={user?.id} />,
    zdrowie: (
      <>
        {form}
        <HealthConsentSection />
      </>
    ),
    udostepnianie: (
      <>
        {form}
        <ListSharingSection />
      </>
    ),
    ceny: <ProductPricesSection />,
    raporty: <ReportTemplatePanel />,
    obsidian: <ObsidianSection />,
    slack: <SlackListsSection />,
    api: <ShortcutTokenSection />,
    webcal: <CalendarFeedSection />,
    bilety: <TicketForwardingSection />,
    "pisma-poczta": <LetterForwardingSection />,
    konto: <UserSection email={user?.email} onSignOut={handleSignOut} />,
    lokalizacja: <LocationSection onRequestLocation={requestGeolocation} locationStatus={locationStatus} />,
    kopia: <DataExportSection />,
  };
  const Icon = page.icon;

  return (
    <>
      <Seo title={`${page.title} | Ustawienia`} description={page.description} noindex={true} />
      <div className="mx-auto w-full max-w-3xl">
        <Link
          href="/settings"
          className="mb-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-text-secondary hover:text-text"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" /> Ustawienia
        </Link>
        <h1 className="page-title mb-4 flex items-center gap-2">
          <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
          {page.title}
        </h1>
        <SettingsPageTitle.Provider value={page.title}>
          {fetching ? <SkeletonSettings /> : (panels[id] ?? form)}
        </SettingsPageTitle.Provider>
      </div>
    </>
  );
}
