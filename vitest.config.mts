// vitest.config.ts

import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Tworzenie jsdom to najdroższa część przebiegu (jedno środowisko na plik), a większość testów
// to czysta logika. Stąd dwa projekty: „node” dla logiki i „dom” dla komponentów i hooków.
// Pliki .test.ts, które mimo wszystko sięgają do `document`/`window`, są wypisane niżej.
const DOM_TS_TESTS = [
  "__tests__/hooks/useSharedListNotifier.test.ts",
  "__tests__/lib/letterArchive.test.ts",
  "__tests__/lib/errorReport.test.ts",
  "__tests__/lib/locationUtils.test.ts",
  "__tests__/lib/globalErrorHandlers.test.ts",
  "__tests__/lib/mail/emailHtml.test.ts",
  "__tests__/lib/offlineQueue.test.ts",
  "__tests__/lib/server/useSlackListOptions.test.ts",
];

const EXCLUDE = ["**/node_modules/**", ".next/**", "e2e/**", "docs/**"];

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    css: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["lib/**", "hooks/**", "components/**", "pages/**", "providers/**", "config/**", "proxy.ts"],
      exclude: ["**/*.d.ts", "**/*.config.*"],
    },
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          globals: true,
          setupFiles: ["./vitest.setup.ts"],
          // Czysta logika: biblioteki, konfiguracja, endpointy API, style, schemat bazy.
          include: [
            "__tests__/lib/**/*.test.ts",
            "__tests__/config/**/*.test.ts",
            "__tests__/pages/api/**/*.test.ts",
            "__tests__/styles/**/*.test.ts",
            "__tests__/supabase/**/*.test.ts",
          ],
          // „**/” – także zagnieżdżone node_modules (np. docs/mail-gateway po npm install) i projekty w docs/.
          exclude: [...EXCLUDE, ...DOM_TS_TESTS],
        },
        resolve: { tsconfigPaths: true },
      },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          globals: true,
          css: true,
          setupFiles: ["./vitest.setup.ts"],
          // Reszta (komponenty, hooki z renderHook, strony, a11y) potrzebuje DOM.
          include: [
            "__tests__/**/*.test.tsx",
            "__tests__/hooks/**/*.test.ts",
            "__tests__/a11y/**/*.test.ts",
            ...DOM_TS_TESTS,
          ],
          exclude: EXCLUDE,
        },
        resolve: { tsconfigPaths: true },
      },
    ],
  },
  resolve: {
    tsconfigPaths: true,
  },
});
