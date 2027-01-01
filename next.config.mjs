// next.config.mjs

import { readFileSync } from "node:fs";
import { THEME_PROVIDER_PROPS } from "./config/theme.mjs";
import { themeScriptHash } from "./lib/themeScriptHash.mjs";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

function getSupabaseHostname() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "").hostname;
  } catch {
    return null;
  }
}

const supabaseHostname = getSupabaseHostname();

const supabaseOrigins = supabaseHostname ? [`https://${supabaseHostname}`, `wss://${supabaseHostname}`] : [];
const isDev = process.env.NODE_ENV !== "production";

// Cloudflare Turnstile (publiczne formularze ankiet): skrypt, ramka z wyzwaniem i weryfikacja.
const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

// Rozpoznawanie paragonów w przeglądarce (tesseract.js, Ustawienia → Ceny produktów): silnik i model ładują się
// z jsDelivr (wersje przypięte w config/constants.ts), a kompilacja WebAssembly wymaga 'wasm-unsafe-eval'.
const OCR_CDN_ORIGIN = "https://cdn.jsdelivr.net";

const csp = [
  "default-src 'self'",
  // Produkcja: tylko własne pliki i skrypt motywu (skrót). Tryb dev potrzebuje inline i eval (HMR).
  isDev
    ? `script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' ${TURNSTILE_ORIGIN} ${OCR_CDN_ORIGIN}`
    : `script-src 'self' 'wasm-unsafe-eval' ${themeScriptHash(THEME_PROVIDER_PROPS)} ${TURNSTILE_ORIGIN} ${OCR_CDN_ORIGIN}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://image.tmdb.org ${supabaseOrigins[0] ?? ""}`.trim(),
  "font-src 'self' data:",
  [
    "connect-src 'self'",
    ...supabaseOrigins,
    "https://api.open-meteo.com",
    "https://air-quality-api.open-meteo.com",
    "https://api.nbp.pl",
    TURNSTILE_ORIGIN,
    OCR_CDN_ORIGIN,
    ...(isDev ? ["ws:"] : []),
  ].join(" "),
  `frame-src ${TURNSTILE_ORIGIN}`,
  "media-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com https://login.microsoftonline.com https://slack.com",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// CSP jest egzekwowane. CSP_REPORT_ONLY=1 przełącza na tryb raportowania
// (np. na czas diagnozy po dodaniu nowej usługi zewnętrznej).
// W produkcji script-src nie ma 'unsafe-inline': jedyny skrypt w treści strony
// (motyw z next-themes) jest dopuszczony skrótem SHA-256 liczonym przy buildzie.
// Bloki JSON (__NEXT_DATA__, JSON-LD) nie są wykonywane, więc CSP ich nie dotyczy.
// Build produkcyjny używa webpacka (`next build --webpack`): Turbopack wstawia na
// każdej stronie własny skrypt startowy o treści zależnej od builda, którego
// nie da się dopuścić stałym skrótem. scripts/check-inline-scripts.mjs po
// buildzie przerywa wdrożenie, jeśli pojawi się skrypt bez skrótu.
/**
 * Pliki wykonawcze czytnika PDF. pdfjs ładuje worker (pdf.worker.mjs) ścieżką z dysku, więc musi trafić
 * do bundla funkcji – inaczej odczyt kończy się „Setting up fake worker failed: Cannot find module …”.
 * pdfjs-dist bywa zagnieżdżone w node_modules/pdf-parse (zależnie od sposobu instalacji), stąd oba warianty ścieżek.
 */
const PDF_RUNTIME_FILES = [
  "./node_modules/pdf-parse/dist/**/*",
  "./node_modules/pdf-parse/node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
  "./node_modules/pdf-parse/node_modules/pdfjs-dist/legacy/build/pdf.mjs",
  "./node_modules/pdf-parse/node_modules/pdfjs-dist/standard_fonts/**/*",
  "./node_modules/pdf-parse/node_modules/pdfjs-dist/cmaps/**/*",
  "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
  "./node_modules/pdfjs-dist/legacy/build/pdf.mjs",
  "./node_modules/pdfjs-dist/standard_fonts/**/*",
  "./node_modules/pdfjs-dist/cmaps/**/*",
  "./node_modules/@napi-rs/canvas/**/*",
  "./node_modules/@napi-rs/canvas-linux-x64-gnu/**/*",
];

const cspHeaderName =
  process.env.CSP_REPORT_ONLY === "1" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: version,
    NEXT_PUBLIC_COMMIT_SHA: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7),
    NEXT_PUBLIC_BUILD_DATE: new Date().toISOString(),
  },
  reactStrictMode: true,
  serverExternalPackages: ["pdf-parse", "@napi-rs/canvas", "pdfmake"],
  outputFileTracingIncludes: {
    // Obie trasy czytają PDF (lib/server/ticketPdf.ts): ręczne wgranie biletu i poczta z biletami.
    "/api/transport/parse-ticket": PDF_RUNTIME_FILES,
    "/api/mail/inbound": PDF_RUNTIME_FILES,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
      ...(supabaseHostname
        ? [
            {
              protocol: "https",
              hostname: supabaseHostname,
              pathname: "/storage/v1/object/public/**",
            },
          ]
        : []),
    ],
  },
  headers() {
    return Promise.resolve([
      {
        source: "/((?!_next/static|_next/image|favicon.ico).*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), payment=(), usb=(), browsing-topics=(), geolocation=(self)",
          },
          {
            key: cspHeaderName,
            value: csp,
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          // HSTS tylko w produkcji – na http://localhost nie ma zastosowania.
          ...(isDev
            ? []
            : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
        ],
      },
    ]);
  },
};

export default nextConfig;
