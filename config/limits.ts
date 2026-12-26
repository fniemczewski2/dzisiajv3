// config/limits.ts
//
// Limity danych i interfejsu widoczne dla użytkownika (ile czegoś można mieć,
// jak duży może być plik, ile pozycji pokazać). Limity zapytań, timeouty
// serwera i paginacja – config/server.ts; czasy po stronie klienta –
// config/timing.ts; wartości domyślne – config/defaults.ts.
//
// Limity, które musi pilnować baza (triggery), są oznaczone „[baza]” – zmiana
// tutaj wymaga zmiany funkcji w Supabase.

// --- Listy i kolekcje -------------------------------------------------------
export const MAX_SHOPPING_LISTS = 5;
export const MAX_FAVORITE_STOPS = 10;
export const MAX_TRUSTED_USERS = 10;
/** Własne nastroje (moduł nastroju). */
export const MAX_MOODS = 10;
/** Kategorie budżetu na rok. */
export const MAX_CATEGORIES = 20;
export const MAX_RECIPE_PRODUCTS = 100;
/** Własne nawyki dzienne. */
export const MAX_HABITS = 8;
/** [baza] Wizytówki na konto. */
export const MAX_VCARD_PROFILES = 5;

// --- Wyszukiwanie -----------------------------------------------------------
export const MAX_SEARCH_HISTORY = 5;
export const MAX_SEARCH_SUGGESTIONS = 5;
export const TRANSPORT_SUGGESTIONS_LIMIT = 10;
/** Maksymalnie tyle przystanków pobieramy przy wyszukiwaniu po nazwie. */
export const TRANSPORT_STOP_SEARCH_LIMIT = 300;
/** Liczba odjazdów z jednego przystanku. */
export const TRANSPORT_DEPARTURES_LIMIT = 30;
/** Tablice odjazdów PKP obserwowane jednocześnie. */
export const MAX_TRACKED_STATIONS = 3;

// --- Pliki ------------------------------------------------------------------
export const MAX_LETTER_PDF_SIZE_MB = 10;
/** Liczba plików PDF w jednej sekcji pisma (osobno: pismo i odpowiedź). */
export const MAX_LETTER_ATTACHMENTS = 5;
export const TICKET_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const TICKET_ALLOWED_MIME = "application/pdf";
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const REPORT_TEMPLATE_MAX_FONT_BYTES = 2 * 1024 * 1024;
export const REPORT_TEMPLATE_MAX_LOGO_BYTES = 5 * 1024 * 1024;

// --- Teksty -----------------------------------------------------------------
export const MAX_TITLE_LENGTH = 200;
export const MAX_PLACE_LENGTH = 200;
/** [baza] Długość jednej szybkiej notatki. */
export const MAX_QUICK_NOTE_LENGTH = 500;
/** Ile punktów można dodać jednym zapisem (np. ze Skrótów Siri). */
export const MAX_QUICK_NOTES_PER_SUBMIT = 20;
/** Notatka dłuższa niż to jest pokazywana jako zwykły tekst, bez formatowania. */
export const NOTE_FORMATTING_MAX_LENGTH = 5000;

// --- Ankiety terminów -------------------------------------------------------
export const MAX_RESPONDENT_NAME_LENGTH = 100;
export const MAX_SLOTS_PER_RESPONSE = 500;
export const MAX_SLOTS_PER_FINALIZE = 20;

// --- Kalendarz i zadania ----------------------------------------------------
/** Najdłuższe wydarzenie z importu zbiorczego. */
export const MAX_EVENT_SPAN_DAYS = 31;
/** Najdłuższy zjazd rozpoznawany w harmonogramie uczelni. */
export const MAX_STUDY_SESSION_SPAN_DAYS = 4;
/** Górna granica wystąpień jednego zadania cyklicznego w podglądzie. */
export const MAX_TASK_OCCURRENCES = 62;
/** Kolizje terminów wymieniane z nazwy (reszta jako „i N innych”). */
export const MAX_LISTED_CONFLICTS = 4;
/** Dni wstecz brane pod uwagę przy liczeniu serii korzystania z aplikacji. */
export const APP_STREAK_LOOKBACK_DAYS = 400;

// --- Finanse ----------------------------------------------------------------
/** Miesiące historii w podsumowaniu finansów. */
export const FINANCE_HISTORY_MONTHS = 12;

// --- Paginacja w interfejsie --------------------------------------------------
export const NEWS_PAGE_SIZE = 30;
export const PAST_TRAINS_PAGE_SIZE = 10;

// --- Protokoły (PDF) --------------------------------------------------------
/** Maksymalna wysokość logo w nagłówku PDF (pt). */
export const REPORT_LOGO_MAX_HEIGHT = 150;

/** Maksymalnie tyle zgłoszeń na jedno ładowanie strony (serwer dodatkowo ma limit na konto). */
// Przeniesione z lib/errorReport.ts.
export const MAX_REPORTS_PER_PAGE = 10;

// Przeniesione z lib/habits.ts.
export const MAX_HABIT_LABEL = 24;

/** Po tylu odrzuceniach przez bazę wpis jest usuwany i zgłaszany jako utracony. */
// Przeniesione z lib/offlineQueue.ts.
export const MAX_QUEUE_ATTEMPTS = 3;

// Przeniesione z lib/reportTemplate.ts.
export const MAX_REPORT_TEMPLATES = 5;

// Przeniesione z lib/reportTemplate.ts.
export const MAX_TEMPLATE_NAME = 40;

// Przeniesione z lib/sanitize.ts.
export const MAX_EMAIL_LENGTH = 254;

// Przeniesione z lib/taskCategories.ts.
export const MAX_TASK_CATEGORIES = 20;

// Przeniesione z lib/taskCategories.ts.
export const MAX_TASK_CATEGORY_LENGTH = 30;

// Przeniesione z lib/taskReminders.ts.
export const MAX_TASK_REMINDERS = 5;

// Przeniesione z types/finance.ts.
export const MAX_FINANCE_PROFILES = 5;

// --- Przepisy ---------------------------------------------------------------
// Przeniesione z lib/recipeUtils.ts.
export const RECIPE_NAME_MIN_LENGTH = 2;
export const RECIPE_NAME_MAX_LENGTH = 200;
export const RECIPE_PRODUCT_MAX_LENGTH = 80;
export const RECIPE_DESCRIPTION_MAX_LENGTH = 10000;

// --- Obsidian (wtyczka „Zeszyt”) --------------------------------------------
// Przeniesione z lib/obsidianTasks.ts.
/** Zadania przyjmowane w jednym żądaniu z wtyczki. */
export const MAX_OBSIDIAN_TASKS_PER_SUBMIT = 30;
export const MAX_OBSIDIAN_TASK_TITLE = 200;
/** Priorytet zadania bez znacznika priorytetu w notatce. */
export const DEFAULT_OBSIDIAN_TASK_PRIORITY = 3;
// Przeniesione z lib/obsidianLetters.ts.
export const MAX_OBSIDIAN_LETTER_RECIPIENT = 500;
export const MAX_OBSIDIAN_LETTER_DESCRIPTION = 20000;
/** Nazwa kategorii „Inne” wpisana ręcznie w notatce. */
export const MAX_OBSIDIAN_CATEGORY_OTHER = 100;
/** Pozycje jednej listy (załączniki, odbiorcy) i długość pojedynczej pozycji. */
export const MAX_OBSIDIAN_LIST_ITEMS = 30;
export const MAX_OBSIDIAN_LIST_ITEM = 300;

// --- Skróty iOS -------------------------------------------------------------
// Przeniesione z lib/financeShortcut.ts.
/** Górna granica kwoty z automatyzacji Apple Pay – wyżej to błąd parsowania, nie zakup. */
export const MAX_SHORTCUT_AMOUNT = 100_000;
export const MAX_SHORTCUT_MERCHANT_LENGTH = 120;

// --- Poczta -----------------------------------------------------------------
/** Konta Gmail/Outlook na użytkownika. */
export const MAX_MAIL_ACCOUNTS = 5;
/** Aktywne adresy przekierowania na użytkownika. */
export const MAX_FORWARDING_ADDRESSES = 5;
/**
 * [baza] Czas przechowywania przekierowanych wiadomości. Aplikacja ustawia expires_at z tej wartości;
 * domyślna wartość kolumny w supabase/sql/2026-10-26_mail_inbox.sql musi być zgodna.
 */
export const MAIL_INBOX_RETENTION_HOURS = 72;
export const MAX_MAIL_REPLY_LENGTH = 10_000;
export const MAX_MAIL_SEARCH_LENGTH = 200;
/** Wiadomości na liście konta. */
export const MAIL_LIST_SIZE = 20;
/** Przekierowane wiadomości na jednej stronie. */
export const MAIL_INBOX_PAGE_SIZE = 50;
/** Minimalna wysokość ramki z treścią HTML (px). */
export const MAIL_FRAME_MIN_HEIGHT = 120;

// --- Zdrowie (Skróty iOS) ----------------------------------------------------
/** Treningi w jednym wysłaniu ze Skrótu. */
export const MAX_HEALTH_WORKOUTS_PER_SUBMIT = 20;
/** Pomiary tętna w jednym wysłaniu (Apple Watch zapisuje kilkaset pomiarów na dobę). */
export const MAX_HEALTH_HEART_RATE_SAMPLES_PER_SUBMIT = 5000;
/** Odcinki faz snu w jednym wysłaniu. */
export const MAX_HEALTH_SLEEP_SEGMENTS_PER_SUBMIT = 200;
/** Rekordy pokazywane na liście naraz (kolejne po „Pokaż więcej”). */
export const HEALTH_LIST_PAGE_SIZE = 100;
/** Elementy renderowane naraz na długich listach (hooks/useIncrementalList.ts). */
export const LIST_RENDER_PAGE_SIZE = 40;
/** Wysłane wiadomości z pikselem śledzącym pokazywane na liście. */
export const MAIL_PIXELS_LISTED = 50;
/** Opóźnienie (min), od którego aplikacja zakłada zadanie o wniosek o odszkodowanie (rozp. UE 2021/782 art. 19). */
export const TRAIN_COMPENSATION_DELAY_MIN = 60;
/** Ile dni po przejeździe wypada termin tego zadania. */
export const TRAIN_COMPENSATION_DUE_DAYS = 7;
/** Nagłówki RSS pokazywane na planie dnia (pełna lista jest w module Wiadomości). */
export const DAY_NEWS_HEADLINES = 3;
/** Najwcześniejszy rok w wyborze podsumowania roku (pierwsze dane w aplikacji). */
export const YEAR_SUMMARY_FIRST_YEAR = 2024;
/** Wiersze pobierane jednym zapytaniem; baza zwraca zwykle najwyżej 1000. */
export const HEALTH_QUERY_PAGE_SIZE = 1000;
export const HEALTH_QUERY_MAX_PAGES = 10;

// Ceny produktów (ustawienia → Ceny produktów).
/** Maksymalna liczba produktów w katalogu cen użytkownika. */
export const MAX_PRODUCT_PRICES = 1000;
/** Maksymalna liczba wierszy jednego importu (CSV lub paragon). */
export const MAX_PRICE_IMPORT_ROWS = 500;
/** Maksymalna liczba plików paragonów wczytywanych naraz. */
export const MAX_RECEIPT_FILES = 5;
/** Maksymalny rozmiar pliku paragonu (obraz lub PDF) i pliku CSV. */
export const RECEIPT_FILE_MAX_BYTES = 10 * 1024 * 1024;
export const PRICE_CSV_MAX_BYTES = 1024 * 1024;
export const PRODUCT_NAME_MAX_LENGTH = 80;
/** Zmiana ceny względem średniej powyżej tego progu wymaga decyzji użytkownika (domyślnie: nie aktualizuj). */
export const PRICE_CHANGE_THRESHOLD = 0.2;
