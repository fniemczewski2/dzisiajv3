// pages/_app.tsx

import { QueryProvider } from "@/providers/QueryProvider";
import { THEME_PROVIDER_PROPS } from "@/config/theme.mjs";
import { checkForServiceWorkerUpdate, registerServiceWorker } from "@/lib/serviceWorker";
import OfflineSync from "@/components/OfflineSync";
import TaskRollover from "@/components/TaskRollover";
import MentionAutocomplete from "@/components/ui/MentionAutocomplete";
import { SettingsProvider } from "@/providers/SettingsProvider";
import { useEffect } from "react";
import { type AppProps } from "next/app";
import Head from "next/head";
import { AuthProvider } from "@/providers/AuthProvider";
import { ToastProvider } from "@/providers/ToastProvider";
import "@/lib/fonts";
import "../styles/globals.css";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import { installGlobalErrorHandlers } from "@/lib/errorReport";
import { ThemeProvider } from "next-themes";
import CookieBanner from "@/components/CookieBanner";
import Layout from "@/components/ui/Layout";

export default function MyApp({ Component, pageProps }: Readonly<AppProps>) {
  useEffect(() => {
    void registerServiceWorker().then((registration) => {
      if (registration) void checkForServiceWorkerUpdate(registration);
    });
  }, []);

  // Błędy spoza React (zdarzenia, timery, promisy bez catch) trafiają do tabeli errors.
  useEffect(() => installGlobalErrorHandlers(), []);

  return (
    <ThemeProvider {...THEME_PROVIDER_PROPS}>
      {/* viewport-fit=cover: bez niego env(safe-area-inset-*) zwraca 0 i dolna nawigacja
          wchodzi pod pasek gestów na iPhone'ach z wcięciem. Viewport musi być w _app,
          nie w _document (Next.js zgłasza wtedy ostrzeżenie). */}
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      <ErrorBoundary>
        <QueryProvider>
          <AuthProvider>
            <ToastProvider>
              <SettingsProvider>
                <OfflineSync />
                <TaskRollover />
                <MentionAutocomplete />
                <div className="contents">
                  <Layout>
                    <Component {...pageProps} />
                    <CookieBanner />
                  </Layout>
                </div>
              </SettingsProvider>
            </ToastProvider>
          </AuthProvider>
        </QueryProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
