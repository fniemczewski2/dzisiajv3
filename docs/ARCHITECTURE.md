# Architektura Dzisiaj.Fun

Dokument dla osób, które zaczynają pracę z kodem: jak aplikacja jest zbudowana,
gdzie leży granica bezpieczeństwa i dlaczego niektóre rzeczy działają tak, a nie inaczej.
Instalacja i zmienne środowiskowe – zob. [README](../README.md).
Funkcje modułów – [FUNKCJE.md](FUNKCJE.md). Endpointy – [API.md](API.md). Operacje i awarie – [RUNBOOK.md](RUNBOOK.md).

## W skrócie

- **Next.js (Pages Router) na Vercelu** – interfejs i API (`pages/api`).
- **Supabase** – Postgres z RLS, uwierzytelnianie, Storage, Realtime, Edge Functions (Deno).
- **PWA** – service worker (`public/sw.js`) i kolejka zapisów offline (`lib/offlineQueue.ts`).
- **Integracje** – Kalendarz Google, Microsoft Outlook, Slack Lists, TMDB, PKP/PLK (rozkłady i status pociągów).

```mermaid
flowchart LR
  subgraph Klient[Przeglądarka / PWA]
    UI[Strony i komponenty React]
    Q[Kolejka offline<br/>IndexedDB]
  end
  subgraph Vercel[Next.js na Vercelu]
    API[pages/api/*]
  end
  subgraph Supabase
    DB[(Postgres + RLS)]
    ST[(Storage)]
    EF[Edge Functions<br/>Deno]
  end
  EXT[Google / Outlook / Slack / TMDB / PKP]
  CRON[Zewnętrzny harmonogram]

  UI -- klucz publiczny + JWT użytkownika --> DB
  Q -- ponowienie zapisów --> DB
  UI -- sesja / Bearer JWT --> API
  API -- klucz service_role --> DB
  API --> EXT
  UI --> EF
  EF -- service_role --> DB
  CRON -- CRON_SECRET --> API
  CRON -- x-cron-secret --> EF
  UI -- pliki --> ST
```

## Granica bezpieczeństwa

To najważniejsza część tego dokumentu.

1. **Klient rozmawia z bazą bezpośrednio** (kluczem publicznym i JWT zalogowanej osoby).
   Jedyną ochroną danych są więc **polityki RLS**. Każda tabela w `public` ma włączone RLS;
   nowa tabela bez polityk jest niedostępna dla klienta, nowa tabela z błędną polityką – dostępna dla wszystkich.
2. **API i Edge Functions używają klucza `service_role`**, który omija RLS. W tych miejscach
   kod sam musi sprawdzić, czy zasób należy do wywołującego (np. `slack/index.ts` sprawdza
   właściciela zadania, `exportTarget.ts` – właściciela kalendarza). Każdy nowy endpoint
   z `service_role` wymaga takiego sprawdzenia i testu „cudze id → 404”.
3. **Wiersze współdzielone** (`events`, `shopping_lists`, `tasks`) chroni dodatkowo trigger
   `enforce_shared_row_ownership`: `user_id` jest niezmienne, a udostępnienie zmienia tylko właściciel.
   Odbiorca wypisuje się z listy funkcją `leave_shared_shopping_list` (RLS nie pozwala mu na to zwykłym UPDATE).
4. **Tokeny zewnętrzne** (Google, Outlook, Slack) są szyfrowane AES-256-GCM (`lib/server/tokenCrypto.ts`).
   Tokeny Skrótów Siri przechowujemy tylko jako SHA-256. Dodatkowo tabele z tokenami mają **granty kolumnowe**
   (`supabase/sql/2026-12-02_token_tables_grants.sql`): rola `authenticated` czyta z `connected_calendars`
   wyłącznie metadane, a `mail_accounts` i `mail_forwarding_addresses` są dla przeglądarki całkiem zamknięte
   (obsługują je trasy `/api/mail/**` kluczem `service_role`). RLS ogranicza wiersze, granty – kolumny.
5. **Polityki RLS** zapisujemy z `(select auth.uid())`, nie z gołym `auth.uid()` (jedno wyliczenie na zapytanie);
   starsze polityki przepisuje `supabase/sql/2026-11-12_rls_initplan.sql`.
6. **Ciasteczka sesji** (`@supabase/ssr`): `Secure` w produkcji, `SameSite=Lax` (`config/env.ts` → `sessionCookieOptions`).
   `Strict` zablokowałoby powrót z logowania OAuth, a `HttpOnly` jest niemożliwe, bo klient przeglądarkowy czyta sesję
   z ciasteczka. Tokeny dostępu żyją godzinę, refresh tokeny są rotowane (`supabase/config.toml`).
7. **Formularze publiczne** (odpowiedź w ankiecie, zapis na termin): limit żądań, pułapka na boty i Cloudflare Turnstile.
8. **Funkcje `SECURITY DEFINER`** mają mieć pusty `search_path` i nie mogą być wywoływalne przez `anon`.
   Kontrola: `supabase/introspect_schema.sql` → sekcja `security_findings`.

## Przepływy danych

### Synchronizacja kalendarzy

- Podłączenie konta: OAuth (`/api/google-calendar?action=auth-url` → callback). Wiersz
  `connected_calendars` z `google_calendar_id = '@account_connection'` przechowuje tokeny konta;
  pozostałe wiersze to poszczególne kalendarze.
- Import cykliczny: `/api/calendar/sync-calendars` (cron). Wydarzenia są upsertowane po parze
  `(calendar_id, google_event_id)`; usunięte u dostawcy znikają z aplikacji (w oknie synchronizacji).
  **Kalendarz zewnętrzny jest źródłem prawdy** – lokalne edycje zaimportowanych wydarzeń są nadpisywane,
  z wyjątkiem udostępnienia (`shared_with_id`).
- Eksport (pole „Dodaj do” w formularzu, finalizacja ankiet): `?action=export` z `connectedCalendarId`.
  Wysłane wydarzenie dostaje `calendar_id` i `google_event_id`, dzięki czemu cron go nie duplikuje.
  Wydarzenia cykliczne zostają tylko w aplikacji.

### Slack Lists

- Dwukierunkowa synchronizacja zadań z kategorią Slack (`lib/server/slackSync/*`).
- Zapytania do Slacka są **celowo sekwencyjne** (limity API, nagłówek `Retry-After`) – stąd
  komentarze `// NOSONAR` przy `await` w pętlach.
- Zadanie usunięte w aplikacji trafia do `slack_deleted_tasks` (trigger na `tasks`), a następna
  synchronizacja usuwa element w Slacku.

### Ankiety terminów (meeting polls)

- Organizator tworzy ankietę; uczestnicy odpowiadają **bez konta** pod `/meet/[token]`.
- Finalizacja (`/api/meeting-polls/[id]/finalize`) jest jednorazowa (`finalized_at`) i przy błędzie
  wycofuje utworzone wydarzenia.
- Tryb zapisów (`mode = 'signup'`): sloty wynikają z ankiety (dni × zakres godzin × długość slotu), każdy ma
  `slot_capacity` miejsc, a osoba może zająć do `max_slots_per_person` slotów. Zapis (`.../book`) waliduje serwer, a
  rezerwację wykonuje funkcja bazy `book_meeting_poll_slots` (blokada wiersza ankiety `FOR UPDATE`, atomowość, brak
  nadsprzedaży przy równoczesnych zapisach). Zajętość (`.../slots`) zwraca tylko liczby. Imiona i e-maile czyta wyłącznie
  organizator (RLS na `meeting_poll_bookings`); dane nie trafiają do IndexedDB (`lib/queryPersister.ts`).

### Powiadomienia o zmianach wspólnej listy

- `useShoppingLists.updateElements` przekazuje różnicę stanów listy do `useSharedListNotifier`: bufor per lista,
  wysyłka po `SHARED_LIST_NOTIFY_DELAY_MS` bez nowej zmiany, przy ukryciu karty i zamknięciu widoku; zmiany zbędne się znoszą.
- Funkcja Edge `notify-shared` wyznacza odbiorcę z bazy (druga osoba listy), potwierdza zmiany stanem listy (dodana
  pozycja musi być na liście, usunięta nie może), sprawdza ustawienie odbiorcy i zapisuje powiadomienie oraz push.

### Ceny produktów (katalog cen i import paragonów)

- Ustawienia → Ceny produktów (`components/settings/ProductPricesSection.tsx`). Tabele `product_prices` (średnia cena za
  jednostkę i liczba wystąpień), `receipt_aliases` (zapamiętane dopasowania nazw z paragonu) i `imported_receipts`
  (skrót SHA-256 paragonu, tylko do blokady ponownego importu); RLS po `user_id`. Pliki paragonów nie są zapisywane.
- Odczyt paragonu działa w przeglądarce (`lib/prices/ocr.ts`: tesseract.js, model angielski; PDF rysowany przez
  `pdfjs-dist` w `lib/prices/pdfPages.ts`). Silnik i model ładują się z jsDelivr (wersje przypięte w
  `config/constants.ts`, źródło dopuszczone w CSP).
- `lib/prices/receiptParser.ts` składa pozycje (Lidl, Biedronka), sprawdza `ilość × cena = wartość` i sumę paragonu,
  naprawia typowe błędy OCR; `lib/prices/importPlan.ts` buduje wiersze do weryfikacji (jednostka istniejącego produktu
  ma pierwszeństwo) i zmiany w katalogu; `lib/prices/catalog.ts` liczy średnią ważoną (zmiana powyżej 20% wymaga
  decyzji, domyślnie „nie aktualizuj”).
- Lista zakupów: `lib/prices/lookup.ts` dopasowuje cenę do pozycji i podpowiada nazwy (przepisy + katalog).

### Wspólny widok poczty

- `pages/mail.tsx`: widok „Wszystkie” składa listy ze wszystkich kont (`useMailMessagesOfAccounts`, wspólny cache z widokiem
  konta) i przekierowane (`lib/mail/unified.ts`); treść wiadomości dalej tylko w pamięci.

### Posiłki i normy żywieniowe

Profil żywieniowy (płeć, wiek, masa, wzrost, aktywność, dieta) to dane dotyczące zdrowia, więc nie jest czytany z
bazy przez przeglądarkę: cały dostęp idzie przez `/api/nutrition/profile`, a treść jest szyfrowana kluczem serwera
(`lib/server/tokenCrypto.ts`). Dziennik posiłków i katalog produktów są jawne, bo sumy liczy baza; chroni je RLS.

Produkty pochodzą z trzech źródeł: katalogu użytkownika (`food_products`), etykiety opakowania (siedem wartości
wymaganych rozporządzeniem 1169/2011; sól przeliczamy na sód) i bazy Open Food Facts przez proxy
`/api/nutrition/products` – zapytania idą przez serwer, bo OFF wymaga nagłówka `User-Agent` i ma być limitowany
per użytkownik. Wpis z OFF trafia do bazy dopiero, gdy użytkownik go wybierze.

Źródłem norm są „Normy żywienia dla populacji Polski” (NIZP-PZH): energia liczona przemianą podstawową
(Mifflin-St Jeor) przemnożoną przez PAL, białko w g/kg masy ciała (diety wysokobiałkowe podnoszą normę,
nigdy jej nie obniżają), granice węglowodanów i tłuszczów z zakresów RI, górne granice z EFSA – normy krajowe
własnych nie ustalają. Mnożnik diety nie może wypchnąć normy ponad granicę bezpieczeństwa.

Wyliczenia są bezstanowe i żyją w `lib/nutrition/`: `nutrients.ts` (normy wg płci, wieku i diety, górne granice),
`intake.ts` (suma z pozycji posiłków, ocena niedoborów i nadmiarów), `sources.ts` (składniki uzupełniające,
filtrowane dietą). Nic nie jest zapisywane w bazie jako wynik – poprawka produktu naprawia całą historię.
Szczegóły prawne: `docs/DPIA-posilki.md`.

### Offline

- Ostatnio pobrane listy są w IndexedDB (`lib/offlineCache.ts`) pod kluczami z id użytkownika.
- Zadania dodane bez sieci trafiają do kolejki w IndexedDB (`lib/offlineQueue.ts`). Każdy wpis ma
  właściciela; `components/OfflineSync.tsx` wysyła wpisy zalogowanej osoby **w kolejności dodania**
  przy starcie aplikacji i po zdarzeniu `online`. Wpis odrzucony 3 razy przez bazę jest usuwany
  z komunikatem dla użytkownika.
- Service worker zapisuje wyłącznie zasoby aplikacji, nie odpowiedzi API.
- Wylogowanie i zalogowanie innej osoby czyszczą IndexedDB, kolejkę, pamięć service workera
  i klucze localStorage z `config/storage.ts` (`lib/localUserData.ts`).

### Ustawienia

- `providers/SettingsProvider.tsx` pobiera wiersz `settings` raz po zalogowaniu; `useSettings`,
  `useTaskCategories` i `useEnabledModules` czytają ten sam stan (jedno zapytanie zamiast kilkunastu).

### Konfiguracja

- `config/env.ts` – jedyne miejsce odczytu zmiennych środowiskowych (walidacja przy użyciu).
- `config/limits.ts`, `timing.ts`, `server.ts`, `defaults.ts`, `storage.ts` – limity, czasy, rate
  limity i paginacja serwera, wartości domyślne, klucze pamięci przeglądarki.
- `config/userData.ts` – rejestr tabel z danymi użytkownika dla eksportu i usuwania konta.
- Kod wspólny z Edge Functions leży w `supabase/functions/_shared/` i jest importowany w aplikacji
  jako `@/shared/*` (tylko czyste moduły bez API Deno).

## Ważne decyzje i ich koszty

| Decyzja                                                             | Dlaczego                                            | Koszt                                                                                                     |
| ------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Klient pisze do bazy bezpośrednio                                   | Mniej kodu API, działa offline                      | Cała autoryzacja w RLS – błędna polityka = wyciek                                                         |
| Migracje poza repozytorium (od 1.38.7)                              | Migracja bazowa nie odpowiadała produkcji           | Zmiany schematu nie są wersjonowane; zob. RUNBOOK                                                         |
| Zewnętrzny kalendarz jako źródło prawdy                             | Brak konfliktów przy synchronizacji                 | Edycje zaimportowanych wydarzeń w aplikacji znikają                                                       |
| Jawne listy kolumn zamiast `select("*")` (`lib/db/columns.ts`)      | Sekret w nowej kolumnie nie trafia do klienta       | Nową kolumnę trzeba dopisać do listy (pilnuje test); typ zwracany `"*"` do czasu wygenerowania typów bazy |
| Rezerwacje zapisów w funkcji bazy, nie w kodzie aplikacji           | Atomowość i limit miejsc przy równoległych zapisach | Reguły w SQL; testy tylko na PostgreSQL (`supabase/tests/`), poza CI                                      |
| Sekwencyjne zapytania do Slacka                                     | Limity API                                          | Synchronizacja dużych list trwa dłużej                                                                    |
| Pula równoległości (`@/shared/asyncPool`) dla niezależnych operacji | Krótszy czas cronów                                 | Błąd jednej operacji odrzuca całą pulę, jeśli nie jest łapany w środku                                    |

## Struktura katalogów (najważniejsze)

| Ścieżka                          | Zawartość                                                            |
| -------------------------------- | -------------------------------------------------------------------- |
| `pages/`                         | Strony; `pages/api/` – endpointy (zob. API.md)                       |
| `components/`                    | Komponenty UI pogrupowane według modułów; `components/ui/` – wspólne |
| `hooks/db/`                      | Dostęp do danych (Supabase) z optymistycznymi aktualizacjami         |
| `lib/`                           | Logika bez Reacta; `lib/server/` – tylko po stronie serwera          |
| `supabase/functions/`            | Edge Functions; `_shared/` – kod wspólny (kopie helperów z `lib/`)   |
| `supabase/introspect_schema.sql` | Zrzut schematu i audyt bezpieczeństwa bazy                           |
| `__tests__/`                     | Vitest + Testing Library                                             |

### Wspólne moduły (audyt 2026-10-18)

- `lib/postgrestFilters.ts` – walidacja UUID i dat oraz escapowanie `LIKE` przed wstawieniem do filtrów PostgREST.
- `lib/edgeFunctions.ts` – jedno wywołanie Edge Functions z przeglądarki (`supabase.functions.invoke`) ze statusem HTTP i treścią błędu.
- `lib/server/apiGuards.ts` – `allowMethods` i `requireUser` na początku endpointów.
- `hooks/useNow.ts`, `hooks/useIsClient.ts` – czas i wartości przeglądarki bez `new Date()` i efektów w renderze.
- `supabase/functions/process-notifications/batch.ts` – zapytania zbiorcze zamiast zapytań w pętli po użytkownikach.
- Formularze synchronizują stan z propsami w trakcie renderu (wzorzec „stan zależny od propsów”), nie w `useEffect`.
- Dane z bazy i API pobiera **TanStack Query** (`lib/queryClient.ts`, `providers/QueryProvider.tsx`):
  komponenty z tym samym kluczem dzielą jedno zapytanie i pamięć, a powrót do odwiedzonego widoku jest
  natychmiastowy. Hooki z optymistycznymi zmianami używają `hooks/useQueryState.ts` (`setData` zapisuje
  wprost do pamięci zapytania). Pamięć jest czyszczona przy wylogowaniu (`lib/localUserData.ts`).
- Domyślnie: `staleTime` 60 s, `gcTime` 5 min, bez automatycznych ponowień (robi je `useRetry`) i bez
  odświeżania po powrocie do karty; odjazdy w pobliżu i status pociągów odświeżają się cyklicznie
  (`refetchInterval`) tylko przy widocznej karcie.
- Liczniki (pomodoro, trening interwałowy) to reducery (`lib/pomodoro.ts`, `hooks/useTimer.ts`) – bez
  efektów reagujących na stan. Reguła `react/set-state-in-effect` jest błędem lintera.

### Zmiany z audytu 3 (2026-10-19)

- **Pamięć zapytań w IndexedDB** (`lib/queryPersister.ts`, `PersistQueryClientProvider`): jedna warstwa pamięci
  podręcznej – po ponownym otwarciu (także bez sieci) widoki mają ostatnie dane. Zapis najwyżej raz na sekundę,
  ważny 24 h, unieważniany nową wersją aplikacji; dane na żywo (odjazdy, statusy pociągów) nie są zapisywane.
- **Wydarzenia**: zapytanie ograniczone do zakresu widoku (±1 dzień) plus powtarzalne; każdy zakres to osobny
  wpis w pamięci, zmiana wydarzenia oznacza pozostałe zakresy jako nieaktualne.
- **Kalendarze zewnętrzne**: edycja i usunięcie wydarzenia powiązanego (`google_event_id` + `calendar_id`) idą do
  Google/Outlooka (`lib/calendarExport.ts` → `syncLinkedEventChange`). Usunięcie najpierw u dostawcy – gdyby się
  nie udało, wpis zostaje w aplikacji (inaczej import przywróciłby wydarzenie).
- **Listy zakupów**: Supabase Realtime (`postgres_changes` z filtrem na `user_id` i `shared_with_id`). Zdarzenia
  `DELETE` nie są filtrowane po kolumnach, więc usunięcie listy przez właściciela odbiorca zobaczy po odświeżeniu.
- **Pociągi**: okno odpytywania PKP PLK (`lib/trainPlan.ts`, `trainStatusWindow`) – od 3 h przed planowym odjazdem
  do 3 h po planowym przyjeździe (`user_trains.planned_arrival`, zapisywany po pierwszej odpowiedzi). Okno pilnuje
  `useTrainStatus`, więc obowiązuje na liście pociągów i w planie dnia.
- **Zgoda na moduł nastroju**: data i wersja treści (`MOOD_CONSENT_VERSION`); podczas wczytywania ustawień prośba
  o zgodę nie jest pokazywana.
- **Style**: `.card` ma zaokrąglenie `rounded-card`; nagłówki sekcji `section-title`, nazwy okresów `period-title`
  (pilnuje `__tests__/styles/headings.test.ts`).
