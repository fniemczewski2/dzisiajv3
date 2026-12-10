/** Skrypt widżetu Cloudflare Turnstile (źródło dopuszczone w CSP w next.config.mjs). */
export const TURNSTILE_SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const DESCRIPTION_MAPPINGS = [
  { match: ["BIEDRONKA"], name: "Biedronka" },
  { match: ["LIDL"], name: "Lidl" },
  { match: ["KAUFLAND"], name: "Kaufland" },
  { match: ["AUCHAN"], name: "Auchan" },
  { match: ["CARREFOUR"], name: "Carrefour" },
  { match: ["NETTO"], name: "Netto" },
  { match: ["ALDI"], name: "Aldi" },
  { match: ["DINO"], name: "Dino" },
  { match: ["FAWOR"], name: "Fawor" },
  { match: ["PIEKRANIA"], name: "Piekarnia" },
  { match: ["PIEKRANIA NATURA"], name: "Natura" },
  { match: ["ZABKA", "ŻABKA"], name: "Żabka" },
  { match: ["POLOMARKET"], name: "PoloMarket" },
  { match: ["PKP INTERCITY", "PKP IC"], name: "PKP Intercity" },
  { match: ["KWIACIARNIA"], name: "Kwiaciarnia" },
  { match: ["KOLEJE MAZOWIECKIE"], name: "KM", exactWord: true },
  { match: ["KOLEJE WIELKOPOLSKIE", "KW"], name: "KW", exactWord: true },
  { match: ["POLREGIO", "PRZEWOZY REGIONALNE"], name: "PR", exactWord: true },
  { match: ["REGIOJET"], name: "RegioJet" },
  { match: ["UBER"], name: "Uber" },
  { match: ["BOLT"], name: "Bolt" },
  { match: ["FREENOW", "FREE NOW"], name: "FreeNow" },
  { match: ["JAKDOJADE"], name: "Jakdojade" },
  { match: ["SKYCASH"], name: "SkyCash" },
  { match: ["RYANAIR"], name: "Ryanair" },
  { match: ["WIZZAIR"], name: "WizzAir" },
  { match: ["ORLEN"], name: "Orlen" },
  { match: ["BP"], name: "BP", exactWord: true },
  { match: ["SHELL"], name: "Shell" },
  { match: ["CIRCLE K", "CIRCLEK"], name: "Circle K" },
  { match: ["ROSSMANN"], name: "Rossmann" },
  { match: ["SUPER-PHARM", "SUPERPHARM"], name: "Super-Pharm" },
  { match: ["HEBE"], name: "Hebe" },
  { match: ["MCDONALD", "MC DONALD"], name: "McDonald's" },
  { match: ["KFC"], name: "KFC", exactWord: true },
  { match: ["BURGER KING"], name: "Burger King" },
  { match: ["STARBUCKS"], name: "Starbucks" },
  { match: ["PYSZNE", "PYSZNE.PL"], name: "Pyszne.pl" },
  { match: ["GLOVO"], name: "Glovo" },
  { match: ["WOLT"], name: "Wolt" },
  { match: ["NETFLIX"], name: "Netflix" },
  { match: ["SPOTIFY"], name: "Spotify" },
  { match: ["APPLE.COM", "APPLE COM", "ITUNES"], name: "Apple" },
  { match: ["GOOGLE", "YOUTUBE"], name: "Google" },
  { match: ["STEAM"], name: "Steam" },
  { match: ["PLAYSTATION", "SONY"], name: "Sony" },
  { match: ["XBOX"], name: "Xbox" },
  { match: ["INEA"], name: "Inea" },
  { match: ["ALLEGRO"], name: "Allegro" },
  { match: ["AMAZON"], name: "Amazon" },
  { match: ["ALIEXPRESS"], name: "AliExpress" },
  { match: ["INPOST"], name: "InPost" },
  { match: ["IKEA"], name: "IKEA" },
  { match: ["CASTORAMA"], name: "Castorama" },
  { match: ["LEROY MERLIN"], name: "Leroy Merlin" },
  { match: ["DECATHLON"], name: "Decathlon" },
  { match: ["CCC"], name: "CCC", exactWord: true },
  { match: ["ZARA"], name: "Zara" },
  { match: ["H&M"], name: "H&M" },
  { match: ["ZALANDO"], name: "Zalando" },
  { match: ["VINTED"], name: "Vinted" },
  { match: ["PEPCO"], name: "Pepco" },
  { match: ["EMPIK"], name: "Empik" },
  { match: ["KINO MUZA"], name: "Kino Muza" },
  { match: ["CINEMA CITY"], name: "Cinema City" },
  { match: ["MULTIKINO"], name: "Multikino" },
  { match: ["HELIOS"], name: "Helios" },
  { match: ["NATIONALE-NEDERLANDEN"], name: "NN Ubezpieczenie" },
  { match: ["POZNAN ZARZAD"], name: "ZTM Poznań" },
];

export const BOILERPLATE_REGEXES = [
  /ZAKUP PRZY UŻYCIU KARTY - INTERNET/gi,
  /ZAKUP PRZY UŻYCIU KARTY W KRAJU/gi,
  /ZAKUP PRZY UŻYCIU KARTY ZA GRANICĄ/gi,
  /ZAKUP PRZY UŻYCIU KARTY/gi,
  /TRANSAKCJA KARTĄ/gi,
  /TRANSAKCJA ZBLIŻENIOWA/gi,
  /PŁATNOŚĆ KARTĄ/gi,
  /OPERACJA BLIK/gi,
  /DATA TRANSAKCJI:/gi,
  /DATA KSIĘGOWANIA:/gi,
  /KARTA:/gi,
  /PRZELEW WEWNĘTRZNY PRZYCHODZĄCY/gi,
  /PRZELEW ŚRODKÓW/gi,
  /\d{2}\.\d{2}\.\d{4}/g,
  /\d{2}-\d{3}\s+[a-zęóąśłżźćń]+/gi,
  /\d{26}/g,
];

/**
 * Kategoria wydatków poniesionych za kogoś. Transakcja z tą kategorią jest zapisywana jako wpływ
 * (zwrot powiększy stan konta), a pole „od kogo” trafia do transactions.refund_from.
 */
export const REFUND_CATEGORY = "Do zwrotu";

/**
 * Wersja zgody na przetwarzanie danych żywieniowych (art. 9 ust. 2 lit. a RODO).
 * Zmiana zakresu przetwarzania = podniesienie wersji; użytkownik zostanie poproszony o zgodę ponownie.
 */
/** Ile pełnych godzin powiadomień może wybrać użytkownik dla jednego typu. */
export const MAX_NOTIF_HOURS = 5;

export const NUTRITION_CONSENT_VERSION = "2026-11-27";

/** Ile miesięcy trzymamy wpisy dziennika posiłków (deklaracja w polityce prywatności i DPIA). */
export const MEAL_RETENTION_MONTHS = 24;

/** Domyślna kategoria wydatków cyklicznych. */
export const FIXED_FEES_CATEGORY = "Opłaty stałe";

export const REQUIRED_CATEGORIES = [
  REFUND_CATEGORY,
  FIXED_FEES_CATEGORY,
  "Rozrywka",
  "Odzież",
  "Jedzenie",
  "Elektronika",
  "Gastronomia",
  "Podróże",
  "Wakacje",
  "Inne",
];

/**
 * Platformy spoza polskiego katalogu TMDB, których dostępność i tak sprawdzamy.
 * TMDB podaje dostępność osobno dla każdego kraju, więc dla takiej platformy trzeba wskazać,
 * w którym katalogu jej szukać.
 */
export const EXTRA_WATCH_PROVIDERS: ReadonlyArray<{ name: string; regions: readonly string[] }> = [
  // Cinobo – kino artystyczne, katalog grecki i cypryjski.
  { name: "Cinobo", regions: ["GR", "CY"] },
];

export const HEART_RATE_LIMITS = [60, 100];

/**
 * Rozpoznawanie paragonów w przeglądarce (tesseract.js). Pliki silnika i modelu ładują się z jsDelivr
 * (źródło dopuszczone w CSP w next.config.mjs); wersje są przypięte. Model angielski czyta cyfry dokładniej niż
 * polski (na próbkach paragonów 98% zgodnych pozycji wobec 84%), więc nazwy wracają bez polskich znaków.
 */
export const PRICE_OCR = {
  cdnOrigin: "https://cdn.jsdelivr.net",
  workerPath: "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js",
  corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0",
  // Model „fast” z repozytorium tesseract-ocr (tag 4.1.0, plik nieskompresowany, 4 MB). Modele z pakietu
  // @tesseract.js-data/eng gubiły wiersze paragonów, a „best” nie działa w silniku WASM.
  langPath: "https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0",
  language: "eng",
  /** Skala renderowania stron PDF (72 dpi × skala); 4 daje ok. 290 dpi. */
  pdfScale: 4,
} as const;
