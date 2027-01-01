# Runbook Dzisiaj.Fun

Procedury operacyjne. Każda sekcja: kiedy jej użyć, co zrobić, jak sprawdzić, jak się wycofać.

## Wdrożenie aplikacji

**Kiedy:** każda zmiana w kodzie.

1. Lokalnie, przed wypchnięciem:
   ```bash
   npm run release   # CODEMAP, format, lint, typecheck, vitest, e2e, knip, deno check, build,
                     # podbicie wersji, commit i push
   npm run check     # sam zestaw kontroli bez wydania (tsc + oxlint + prettier + knip + CODEMAP + testy)
   ```
   `npm run release` sam regeneruje `docs/CODEMAP.md` i podbija `version`. Flagi (jeden myślnik, bez
   `--`): `-patch` (domyślna), `-minor`, `-major`, `-notest` (bez vitest), `-yes`, `-dry-run`,
   `-tylko=lint,test` (diagnoza, bez wydania). Testy i e2e pokazują postęp w jednej linii,
   a nieudane są wypisane w podsumowaniu. Po nieudanej kontroli skrypt pyta, czy mimo to zatwierdzić wydanie
   (domyślnie „nie”, `-yes` tego pytania nie pomija). Bez zainstalowanego Deno skrypt uruchamia je przez `npx`. RLS (`npm run test:db`) nie jest częścią wydania.
2. Push na gałąź główną → Vercel buduje i wdraża automatycznie.
3. **Sprawdzenie:** logowanie, dodanie zadania, otwarcie kalendarza; w Vercel → Logs brak błędów 5xx.
4. **Wycofanie:** Vercel → Deployments → poprzednie wdrożenie → _Promote to Production_.

Jeśli zmiana wymaga zmian w bazie, **najpierw baza, potem kod** (zob. niżej).

## Zmiany w bazie danych

**Kiedy:** nowa tabela, kolumna, polityka, funkcja.

Migracje nie są wersjonowane w repozytorium (od 1.38.7), a produkcja nie ma historii migracji.
Dlatego **nie używaj `supabase db push`**.

1. Napisz skrypt **idempotentny** (`create … if not exists`, `drop … if exists`, `create or replace`) w jednej transakcji (`begin; … commit;`).
2. Uruchom go na kopii schematu lub w projekcie testowym.
3. Produkcja: Dashboard → SQL Editor → Run.
4. **Sprawdzenie:** uruchom `supabase/introspect_schema.sql`. Sekcja `security_findings` powinna zawierać
   tylko pozycje świadomie zaakceptowane (publiczny odczyt `stops`, tabele obsługiwane wyłącznie przez `service_role`).
5. Zachowaj skrypt (np. w `supabase/sql/`), żeby dało się odtworzyć schemat.

**Skrypty w repozytorium – kolejność uruchomienia** (każdy można powtórzyć bez szkody):

| Skrypt                                                | Co robi                                                                                                                                                                                                                                                                         | Uwagi                                                                                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `supabase/sql/2027-01-01_content_shares.sql`          | tabela `content_shares` i funkcje `get_shared_movies`, `get_shared_recipes`, `get_shared_notes` (udostępnianie tylko do odczytu), rozszerzenie `get_related_emails`; uruchomić przed wdrożeniem                                                                                 |
| `supabase/sql/2026-12-31_bill_paid_months.sql`        | kolumna `recurring_bills.paid_months` (miesiące oznaczone jako opłacone bez transakcji); uruchomić przed wdrożeniem aplikacji i Edge Functions                                                                                                                                  |
| `supabase/sql/2026-12-31_show_unscheduled_tasks.sql`  | kolumna `settings.show_unscheduled_tasks` (zadania bez godziny nad planem dnia); uruchomić przed wdrożeniem                                                                                                                                                                     |
| `supabase/sql/2026-12-30_expanded_widgets.sql`        | kolumna `settings.expanded_widgets` (znaczniki planu dnia stale rozwinięte); uruchomić przed wdrożeniem                                                                                                                                                                         |
| `supabase/sql/2026-12-30_work_logs_auto_created.sql`  | kolumna `work_logs.auto_created` i wyzwalacz oznaczający wpisy ze Skrótu; uzupełnia dawne wpisy; uruchomić przed wdrożeniem                                                                                                                                                     |
| `supabase/sql/2026-12-29_sharing_trust.sql`           | udostępnianie tylko przy wzajemnym zaufaniu, usuwanie zadań i wydarzeń tylko przez właściciela, `reject_shared_item`, `get_trusted_user_id`, `get_related_emails`                                                                                                               | **przed** wdrożeniem kodu; potem wdróż też funkcję `send-love`                                                                            |
| `supabase/sql/2026-12-29_sharing_rpc_revoke.sql`      | odbiera klientom stare funkcje ujawniające e-maile i id kont                                                                                                                                                                                                                    | **po** wdrożeniu aplikacji i `send-love`                                                                                                  |
| `supabase/sql/2026-12-29_hardening.sql`               | limity bucketów, `search_path`, `EXECUTE` dla `anon`, indeks, polityka `avatars`, retencja powiadomień 90 dni                                                                                                                                                                   | wymaga `pg_cron`; niezależny od wdrożenia                                                                                                 |
| `supabase/sql/2026-12-26_drop_meals.sql`              | usuwa moduł „Posiłki”: tabele `meal_items`, `meals`, `food_products`, `diet_profiles` wraz z danymi (operacja nieodwracalna – przed nią kopia zapasowa albo eksport konta)                                                                                                      | **po** wdrożeniu kodu bez modułu Posiłki; idempotentny                                                                                    |
| `supabase/sql/2026-12-15_currency.sql`                | kolumny `currency` i `amount_pln` w `transactions` i `recurring_bills` (kwota w walucie operacji + równowartość w złotych po kursie NBP); wiersze sprzed migracji dostają `amount_pln = amount`                                                                                 | **przed** wdrożeniem obsługi walut; idempotentny                                                                                          |
| `supabase/sql/2026-12-13_forwarding_kind_letters.sql` | dopuszcza rodzaj `letters` w ograniczeniu `mail_forwarding_addresses_kind_check` – bez tego adres „s-…” do dosyłania pism nie zapisuje się („Nie udało się utworzyć adresu”)                                                                                                    | **przed** korzystaniem z adresu pism; idempotentny                                                                                        |
| `supabase/sql/2026-12-13_availability_calendars.sql`  | `events.show_as` („Pokaż jako”: `busy`/`free`), `connected_calendars.availability_only` (kalendarz niedostępności) i tabela `availability_blocks` z wysłanymi wpisami „Nieobecność”; usuwa wydarzenia zaimportowane z kalendarzy już oznaczonych jako kalendarze niedostępności | **przed** wdrożeniem kalendarzy niedostępności; idempotentny                                                                              |
| `supabase/sql/2026-12-05_notification_schedule.sql`   | ustawienia powiadomień: `water_goal_l`, `notif_water_hours`, `notif_steps(_hours)`, `notif_spending(_hours)`, `notif_trains`; istniejącym kontom nadaje godziny 10/14/18 i cel 2 l                                                                                              | przed wdrożeniem wersji z wyborem godzin; po nim przestaw crony (niżej)                                                                   |
| `supabase/sql/2026-12-05_ticket_code_format.sql`      | `user_trains.qr_format` – format kodu z biletu (`aztec` dla kolei, `qrcode`); istniejące wiersze dostają `qrcode`                                                                                                                                                               | razem z wersją odczytującą kod biletu dekoderem ZXing; idempotentny                                                                       |
| `supabase/sql/2026-12-02_token_tables_grants.sql`     | granty kolumnowe na `connected_calendars` (przeglądarka traci dostęp do `access_token`/`refresh_token`), zamknięcie `mail_accounts` i `mail_forwarding_addresses` dla roli `authenticated`                                                                                      | po uruchomieniu sprawdź kalendarz i pocztę w aplikacji; błąd 42501 oznacza zapytanie klienta o kolumnę spoza listy                        |
| `supabase/sql/2026-12-02_movie_platforms.sql`         | `movies.platform` (tekst) → `movies.platforms` (`text[]`); rozbija listę po przecinku i **usuwa starą kolumnę**                                                                                                                                                                 | uruchom razem z wdrożeniem wersji czytającej `platforms`; otwarte karty PWA trzeba odświeżyć (stary kod pyta o `platform` i dostanie 400) |
| `supabase/sql/2026-11-22_dashboard_layout.sql`        | `settings.dashboard_layout` (`day`/`week`) – układ planu na ekranie głównym                                                                                                                                                                                                     | **przed** wdrożeniem widoku tygodnia; idempotentny                                                                                        |
| `supabase/sql/2026-11-21_ticket_buffer.sql`           | `mail_forwarding_addresses.buffer_closed_at` – zamknięcie bufora adresu biletów                                                                                                                                                                                                 | **przed** wdrożeniem 1.45.0, po `2026-11-20_brief_feed_tickets.sql`; idempotentny                                                         |
| `supabase/sql/2026-11-20_brief_feed_tickets.sql`      | kolumny briefingu i `letter_mail_accounts` w `settings`, tabela `calendar_feed_tokens`, `transactions.source` + `shortcut`, `user_trains.source/needs_review` + polityka update, `mail_forwarding_addresses.kind`                                                               | **przed** wdrożeniem 1.45.0; zapytanie kontrolne na końcu pliku zwraca 6 wierszy; skrypt jest idempotentny                                |
| `supabase/sql/2026-11-19_product_prices.sql`          | tabele `product_prices`, `receipt_aliases`, `imported_receipts` (RLS, uprawnienia) dla katalogu cen i importu paragonów                                                                                                                                                         | po uruchomieniu: Ustawienia → Ceny produktów pokazują pusty katalog; skrypt jest idempotentny                                             |
| `supabase/sql/2026-11-12_rls_initplan.sql`            | opakowuje `auth.uid()` w `(select auth.uid())` we wszystkich politykach RLS w `public` (szybsze zapytania na dużych tabelach)                                                                                                                                                   | po uruchomieniu zapytanie kontrolne z nagłówka skryptu zwraca 0 wierszy; skrypt jest idempotentny                                         |
| `supabase/sql/2026-10-17_errors_retention.sql`        | pg_cron: usuwanie logów błędów po 30 dniach                                                                                                                                                                                                                                     | wymaga rozszerzenia `pg_cron`                                                                                                             |
| `supabase/sql/2026-10-18_audit_hardening.sql`         | indeksy, uprawnienia `anon`, `NOT NULL` na `user_id`, unikalne subskrypcje push, kolumna `mood_consent_at`, bucket `user-exports`                                                                                                                                               | tabele z wierszami bez właściciela są wypisane w NOTICE i pominięte – przypisz lub usuń te wiersze i uruchom ponownie                     |
| `supabase/sql/2026-10-19_trains_consent_realtime.sql` | kolumny `user_trains.planned_arrival`, `settings.mood_consent_version`; `shopping_lists` w publikacji Realtime                                                                                                                                                                  | bez niego: przyjazd pociągu i wersja zgody nie są zapisywane, listy nie odświeżają się na żywo                                            |
| `supabase/sql/2026-10-18_drop_legacy_tables.sql`      | usuwa nieużywane `bills`, `places`, `google_calendar_tokens`                                                                                                                                                                                                                    | **nieodwracalne** – najpierw kopia (`pg_dump`, instrukcja w pliku)                                                                        |
| `supabase/sql/2027-01-01_merge_letter_cases.sql`      | funkcja `merge_letter_cases` (łączenie spraw pod wcześniejszą sygnaturą); uruchomić przed wdrożeniem                                                                                                                                                                            |
| `supabase/sql/2027-01-01_letters_awaiting.sql`        | kolumna `settings.letters_awaiting_first`, trigger uzupełniający datę odpowiedzi; uruchomić przed wdrożeniem                                                                                                                                                                    |

**Wersjonowanie schematu (zalecane):** `supabase link` → `supabase db pull` zapisze bieżący schemat do
`supabase/migrations/`. Po usunięciu wpisu `supabase/migrations` z `.gitignore` CI zacznie uruchamiać
test uprawnień `supabase/tests/rls_enabled.test.sql` (pgTAP).

**Wycofanie:** skrypt odwrotny przygotowany przed wdrożeniem; zmiany niszczące dane (usuwanie kolumn) rób
dopiero po wdrożeniu kodu, który ich nie używa.

## Zadania cykliczne (cron)

Harmonogram wywołań HTTP działa w **[cron-job.org](https://cron-job.org)** (konto właściciela projektu).
W bazie działa dodatkowo `pg_cron` z zadaniem `purge-old-error-logs` (03:15 UTC, usuwa wpisy `errors`
starsze niż 30 dni) – skrypt `supabase/sql/2026-10-17_errors_retention.sql`.

### Konfiguracja zadania w cron-job.org

Dla każdego wiersza z tabeli poniżej: **Dashboard → Create cronjob**, potem:

1. **Common → Title**: nazwa z kolumny „Zadanie”.
2. **Common → URL**: adres z kolumny „Adres”. `<projekt>` = identyfikator projektu Supabase
   (z `NEXT_PUBLIC_SUPABASE_URL`, np. `abcdefgh` dla `https://abcdefgh.supabase.co`).
3. **Common → Execution schedule**: „Custom” i wyrażenie z kolumny „Harmonogram”.
4. **Advanced → Time zone**: `Europe/Warsaw` – godziny w tabeli są czasem polskim.
5. **Advanced → Request method**: `GET`.
6. **Advanced → Headers**: nagłówek z kolumny „Nagłówek”, wartość = `CRON_SECRET`
   (ten sam w Vercelu i w sekretach Edge Functions).
7. **Advanced → Timeout**: najwyższy dostępny w planie – synchronizacja kalendarzy i Slacka może trwać dłużej niż kilka sekund.
8. **Notifications**: włącz powiadomienie e-mail o niepowodzeniu (np. po 2 kolejnych błędach).
9. **Save**, potem **Test run** – oczekiwany status `200`.

### Zadania

| Zadanie                                               | Adres                                                                                | Nagłówek                              | Harmonogram (czas polski) |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------- | ------------------------- |
| Synchronizacja kalendarzy                             | `https://www.dzisiaj.fun/api/calendar/sync-calendars`                                | `Authorization: Bearer <CRON_SECRET>` | `*/15 * * * *`            |
| Zamykanie ankiet                                      | `https://www.dzisiaj.fun/api/meeting-polls/close-expired`                            | `Authorization: Bearer <CRON_SECRET>` | `5 * * * *`               |
| Synchronizacja Slacka                                 | `https://www.dzisiaj.fun/api/slack/sync`                                             | `Authorization: Bearer <CRON_SECRET>` | `*/10 * * * *`            |
| Przebieg minutowy (zadania, wydarzenia, schemat dnia) | `https://<projekt>.supabase.co/functions/v1/process-notifications?type=minute_batch` | `x-cron-secret: <CRON_SECRET>`        | `* * * * *`               |
| Zadania z godziną                                     | `…/process-notifications?type=upcoming_task`                                         | `x-cron-secret`                       | `*/15 * * * *`            |
| Nawodnienie                                           | `…/process-notifications?type=hydration`                                             | `x-cron-secret`                       | `0 * * * *`               |
| Kroki                                                 | `…/process-notifications?type=steps_goal`                                            | `x-cron-secret`                       | `0 * * * *`               |
| Limit wydatków                                        | `…/process-notifications?type=spending_limit`                                        | `x-cron-secret`                       | `0 * * * *`               |
| Pociągi (peron, opóźnienie)                           | `https://www.dzisiaj.fun/api/transport/notify-trains`                                | `Authorization: Bearer <CRON_SECRET>` | `*/15 * * * *`            |
| Poranny briefing                                      | `…/process-notifications?type=morning_brief`                                         | `x-cron-secret`                       | `*/15 5-12 * * *`         |
| Rachunki                                              | `…/process-notifications?type=bill_due`                                              | `x-cron-secret`                       | `0 8 * * *`               |
| Terminy pism                                          | `…/process-notifications?type=letters_deadline`                                      | `x-cron-secret`                       | `0 9 * * *`               |
| Zamykanie ankiet – przypomnienie                      | `…/process-notifications?type=poll_closing`                                          | `x-cron-secret`                       | `0 10 * * *`              |
| Urodziny, imieniny, kontakt                           | `…/process-notifications?type=people`                                                | `x-cron-secret`                       | `0 9 * * *`               |
| Nawyki                                                | `…/process-notifications?type=daily_habits`                                          | `x-cron-secret`                       | `0 20 * * *`              |
| Wieczorny briefing                                    | `…/process-notifications?type=evening_audit`                                         | `x-cron-secret`                       | `*/15 16-23 * * *`        |
| Czyszczenie bufora poczty                             | `https://www.dzisiaj.fun/api/mail/inbox/purge`                                       | `Authorization: Bearer <CRON_SECRET>` | `0 * * * *`               |
| Zadania cykliczne                                     | `https://<projekt>.supabase.co/functions/v1/process-reminders`                       | `x-cron-secret: <CRON_SECRET>`        | `0 3 * * *`               |

**Skąd te częstotliwości (z kodu):**

- `task_reminder`, `upcoming_event` – okno wysyłki to 15 minut, a przypomnienie „za 5 minut” ma okno
  5 minut; rzadsze wywołania gubią przypomnienia.
- `day_schema` – porównuje bieżącą godzinę i minutę z punktami schematu, więc wymaga wywołania co minutę.
- `upcoming_task` – zadania zaplanowane w bieżącej godzinie, z ochroną przed duplikatem w ciągu dnia.
- `hydration` – jedno przypomnienie na godzinę.
- `bill_due` – nic nie wysyła przed 8:00 (`BILL_PUSH_HOUR`).
- `morning_brief`, `evening_audit` (od 1.45.0) – godzina z ustawień osoby (`brief_morning_time`, `brief_evening_time`);
  funkcja wysyła, gdy minęła, raz dziennie. Wywołanie co 15 minut = opóźnienie do 15 minut. Godziny ustawione poza
  oknem harmonogramu (np. poranny o 4:00) zadziałają dopiero przy pierwszym wywołaniu w oknie – przy zmianie okna
  w cron-job.org zaktualizuj opis w ustawieniach (`components/settings/SettingsForm.tsx`, sekcja „briefing”).
- Typy dzienne (`morning_brief`, `daily_habits`, `evening_audit`, `letters_deadline`, `poll_closing`,
  `people`) mają ochronę przed ponowną wysyłką tego samego dnia, więc dodatkowe wywołanie nie zdubluje powiadomień.
- Parametru `type` nie pomijaj: bez niego funkcja wykonuje tylko typ domyślny `daily_habits`.

Funkcje `process-notifications` i `process-reminders` mają w `supabase/config.toml` wyłączone
`verify_jwt` – uwierzytelnia je wyłącznie nagłówek `x-cron-secret`. Bez niego odpowiadają `401`.

**Nie przenoś harmonogramu do `vercel.json`, dopóki zadania działają w cron-job.org** – każde wywołanie
wykonałoby się dwa razy.

**Sprawdzenie ręczne:**

```bash
curl -i -H "Authorization: Bearer $CRON_SECRET" https://www.dzisiaj.fun/api/calendar/sync-calendars
# 200 {"success":true,"imported":…,"removed":…,"failedAccounts":[]}

curl -i -H "x-cron-secret: $CRON_SECRET" "https://<projekt>.supabase.co/functions/v1/process-notifications?type=task_reminder"
# 200; bez nagłówka – 401
```

## Awaria: kalendarze się nie synchronizują

1. Wywołaj cron ręcznie (wyżej) i sprawdź `failedAccounts`.
2. W tabeli `connected_calendars` kolumna `sync_error` dla tych kont:
   - `token_refresh_failed` → użytkownik musi ponownie połączyć konto (odwołał dostęp lub token wygasł);
   - błąd zapisu `events` → sprawdź, czy istnieje indeks `events_calendar_google_event_uidx`.
3. W wersji 1.38.11 import był całkowicie zepsuty (usunięte zapytania do Google i Outlooka) – upewnij się, że wdrożona jest wersja z naprawą.

## Awaria: Slack nie synchronizuje

1. `POST /api/slack/sync` jako użytkownik – odpowiedź zawiera komunikat z kodem Slacka.
2. `ratelimited` → poczekaj; synchronizacja sama ponawia po `Retry-After`.
3. `invalid_auth` / `token_revoked` → użytkownik musi ponownie połączyć Slacka.

## Rotacja sekretów

| Sekret                          | Skutek zmiany                                  | Procedura                                                                                   |
| ------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `CRON_SECRET`                   | Harmonogram przestaje działać do aktualizacji  | Zmień w Vercelu i Supabase (secrets), potem w harmonogramie                                 |
| `CALENDAR_TOKEN_ENCRYPTION_KEY` | **Zapisane tokeny przestają być czytelne**     | Nie zmieniaj bez skryptu re-szyfrującego; inaczej użytkownicy muszą ponownie połączyć konta |
| Klucze VAPID                    | Istniejące subskrypcje push przestają działać  | Użytkownicy muszą ponownie włączyć powiadomienia                                            |
| `SUPABASE_SECRET_KEY`           | API traci dostęp do bazy do czasu aktualizacji | Wygeneruj nowy w Supabase, podmień w Vercelu, wdroż ponownie                                |
| Tokeny Skrótów Siri             | –                                              | Użytkownik generuje nowy w Ustawieniach                                                     |

## Jednorazowe: szyfrowanie starych tokenów

```bash
NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SECRET_KEY=… CALENDAR_TOKEN_ENCRYPTION_KEY=… \
  node scripts/encrypt-legacy-tokens.mjs          # podgląd
node scripts/encrypt-legacy-tokens.mjs --apply    # zapis
```

Następnie ustaw `REJECT_PLAINTEXT_TOKENS=1`, żeby niezaszyfrowane tokeny były odrzucane.

## Konfiguracja usług zewnętrznych

**Upstash Redis (limity zapytań).** Vercel → Marketplace → Upstash Redis → podłącz do projektu
(dodaje `KV_REST_API_URL` / `KV_REST_API_TOKEN`; kod czyta też `UPSTASH_REDIS_REST_URL` / `_TOKEN`).
Sprawdzenie: 31 szybkich żądań do `/api/vcard?slug=…` → ostatnie zwraca `429`, także przy żądaniach
trafiających w różne instancje. Bez Redisa limiter działa w pamięci instancji (fail-open przy awarii Redisa).

**Asymetryczne klucze JWT (Supabase → Settings → JWT Keys).** Włączone = `proxy.ts` weryfikuje sesję
lokalnie (`getClaims()`), bez zapytania do Auth przy każdej stronie. Bez nich `getClaims()` pyta serwer.

**Edge Functions – sekret `ALLOWED_ORIGIN`.** Opcjonalny; lista adresów po przecinku, dodawana do domyślnych
`https://dzisiaj.fun` i `https://www.dzisiaj.fun` (lokalnie np. `http://localhost:3000`). Adres spoza listy = przeglądarka
zablokuje odpowiedź funkcji (CORS, w UI „Brak połączenia z funkcją…”). Po zmianie wdróż funkcje ponownie.

**pg_cron.** Dashboard → Database → Extensions → `pg_cron`, potem uruchom
`supabase/sql/2026-10-17_errors_retention.sql`. Sprawdzenie: `select * from cron.job_run_details order by start_time desc limit 5;`.

## Awaria: CSP blokuje zasób

**Objaw:** w konsoli przeglądarki „Refused to load … Content Security Policy”.

1. Tymczasowo: `CSP_REPORT_ONLY=1` w Vercel i ponowne wdrożenie (polityka tylko raportuje).
2. Dopisz domenę do właściwej dyrektywy w `next.config.mjs` (np. `connect-src` dla nowego API).
3. Usuń `CSP_REPORT_ONLY` i wdroż ponownie.

## Cloudflare Turnstile (publiczne formularze ankiet)

Odpowiedź w ankiecie terminów (`/meet/<token>`, tylko nowa odpowiedź) i zapis na termin przechodzą weryfikację
Turnstile (`lib/server/turnstile.ts`, widżet `components/ui/TurnstileWidget.tsx`).

1. Cloudflare → Turnstile → dodaj widżet dla domeny aplikacji (tryb Managed).
2. Vercel: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (publiczny) i `TURNSTILE_SECRET_KEY` (sekret), potem nowe wdrożenie.
3. Bez `TURNSTILE_SECRET_KEY` serwer nie wymaga tokenu (tryb deweloperski); bez klucza witryny widżet się nie wyświetla.
   W produkcji ustaw obie zmienne: z samym sekretem formularz nie da się wysłać, bo widżet nie wygeneruje tokenu.
4. Lokalnie: klucze testowe Cloudflare z `.env.example` (zawsze zaliczają).
5. CSP dopuszcza `https://challenges.cloudflare.com` w `script-src`, `connect-src` i `frame-src` (`next.config.mjs`).
6. Awaria: odpowiedź 503 z endpointu ankiety oznacza brak odpowiedzi Cloudflare; po usunięciu przyczyny nic poza
   ponowieniem próby nie jest potrzebne. Na czas awarii można usunąć `TURNSTILE_SECRET_KEY` (wyłącza weryfikację).

## Build produkcyjny i CSP

`npm run build` = `next build --webpack` + `scripts/check-inline-scripts.mjs`. Webpack wstawia w strony
tylko skrypt motywu (dopuszczony w CSP skrótem). Turbopack (`next dev`) wstawia skrypt startowy
zmieniający się z każdym buildem – w produkcji zostałby zablokowany. Jeśli kontrola po buildzie zgłosi
nowy skrypt: dodaj jego skrót do `script-src` albo przenieś kod do pliku w `public/`.

## Eksport danych użytkownika

Plik do 4 MB wraca w odpowiedzi. Większy trafia do prywatnego bucketu `user-exports`
(`<user_id>/dzisiaj_moje_dane_<data>.json`), a użytkownik dostaje link ważny 10 minut. Poprzedni plik
tej osoby jest usuwany przy kolejnym eksporcie, wszystkie – przy usunięciu konta.

## SonarQube / SonarCloud

1. Utwórz projekt w SonarCloud (organizacja `fniemczewski2`) albo na własnym serwerze SonarQube.
2. W repozytorium GitHub: sekret `SONAR_TOKEN`; dla własnego serwera zmienna `SONAR_HOST_URL`.
3. Sprawdź `sonar.projectKey` i `sonar.organization` w `sonar-project.properties`.
4. Analiza uruchamia się w CI po testach (raport pokrycia: `coverage/lcov.info`).

## Przekierowania poczty (bramka)

Wariant bez dostępu do skrzynki: użytkownik przekierowuje pocztę na adres `p-<token>@poczta.dzisiaj.fun`,
Cloudflare Email Routing przekazuje ją do Email Workera (`docs/mail-gateway/`), a Worker – do
`POST /api/mail/inbound`. Treść jest w aplikacji zaszyfrowana przez 72 godziny.

Wymaganie: strefa DNS `dzisiaj.fun` w Cloudflare. Używamy **subdomeny** `poczta.dzisiaj.fun`, żeby nie zmieniać
rekordów MX domeny głównej (skrzynki `@dzisiaj.fun` działają bez zmian).

1. **Sekret**: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
2. **Vercel → Settings → Environment Variables** (Production, opcjonalnie Preview):
   `MAIL_FORWARDING_DOMAIN=poczta.dzisiaj.fun`, `MAIL_INBOUND_SECRET=<sekret>`; potem **Redeploy**.
   Lokalnie te same wartości w `.env.local` (restart `npm run dev`).
3. **Supabase → SQL Editor**: `supabase/sql/2026-10-25_mail_accounts.sql`, potem `2026-10-26_mail_inbox.sql`
   (i `2026-10-28_mail_hidden_messages.sql`).
4. **Worker** (w katalogu `docs/mail-gateway`): `npm install`, `npx wrangler login`,
   `npx wrangler secret put MAIL_INBOUND_SECRET` (ta sama wartość co w Vercelu), `npm run deploy`.
5. **Cloudflare → dzisiaj.fun → Email → Email Routing**: włącz dla subdomeny `poczta.dzisiaj.fun`
   (Cloudflare doda rekordy MX i SPF dla subdomeny – zatwierdź). W **Routing rules → Catch-all address**:
   akcja „Send to a Worker” → `dzisiaj-mail-gateway`, status **Enabled**.
6. **Cron**: wiersz „Czyszczenie bufora poczty” z tabeli powyżej – bez niego wiadomości zostają po 72 godzinach.
7. **Test aplikacji** (bez DNS): zob. polecenie `Invoke-RestMethod` w sekcji testu poniżej; oczekiwany kod `202`
   dla adresu utworzonego w aplikacji, `404` dla nieznanego.
8. **Test całości**: utwórz adres w aplikacji (Poczta → Przekierowania), wyślij na niego wiadomość z innej skrzynki,
   sprawdź listę przekierowanych; logi Workera: `npx wrangler tail`.

### Test odbioru bez bramki

```powershell
$body = @{ recipient = "p-<token>@poczta.dzisiaj.fun"; from = "test@example.com"; subject = "Test"; text = "Treść testowa" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "https://www.dzisiaj.fun/api/mail/inbound" `
  -Headers @{ "x-mail-inbound-secret" = "<MAIL_INBOUND_SECRET>" } -ContentType "application/json" -Body $body
```

Przekierowanie w Gmailu: **Ustawienia → Przekazywanie i POP/IMAP → Dodaj adres przekierowania**. Gmail wysyła na nowy
adres wiadomość z kodem potwierdzającym – pojawi się na liście przekierowanych w aplikacji; kod wpisz w Gmailu.

## Skróty iOS: dane o zdrowiu (Apple Zdrowie)

Warunki: migracje `supabase/sql/2026-10-30_health_shortcuts.sql` i `supabase/sql/2026-11-03_health_tab.sql`, token
skrótów (Ustawienia → Skróty) i zgoda w Ustawieniach → „Zdrowie ze Skrótów iOS”. Zgoda ma wersję treści
(`HEALTH_CONSENT_VERSION`): po zmianie treści trzeba udzielić jej ponownie. Bez aktualnej zgody endpoint zwraca `403`
i niczego nie zapisuje.

`POST https://www.dzisiaj.fun/api/health/shortcut`, nagłówek `Authorization: Bearer <token>` (bez ręcznego
`Content-Type`), treść JSON. Wymagane jest tylko `date`; pozostałe pola są opcjonalne i można je wysyłać osobnymi
skrótami (pole pominięte niczego nie zmienia).

```json
{
  "date": "2026-11-02",
  "steps": 8423,
  "sleepSegments": [
    { "stage": "Głęboki", "start": "2026-11-01T23:05:00+01:00", "end": "2026-11-02T00:35:00+01:00" },
    { "stage": "REM", "start": "2026-11-02T00:35:00+01:00", "end": "2026-11-02T01:10:00+01:00" }
  ],
  "heartRateSamples": [
    { "time": "2026-11-02T07:10:00+01:00", "bpm": 72 },
    { "time": "2026-11-02T07:15:00+01:00", "bpm": "75" }
  ],
  "workouts": [
    {
      "type": "Bieg",
      "start": "2026-11-02T07:10:00+01:00",
      "end": "2026-11-02T07:45:00+01:00",
      "durationMinutes": 35,
      "distanceKm": "6,2",
      "energyKcal": 410,
      "avgHeartRate": 151
    }
  ]
}
```

| Pole                        | Zasada                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `date`                      | `RRRR-MM-DD`, wymagane. Dla kroków: dzień danych. Dla snu pole jest tylko informacją – dzień snu aplikacja wyznacza z czasu odcinków (dzień przebudzenia)                                                                                                                                                                                                                                                                                                                                                        |
| `steps`                     | Łączna liczba kroków od początku dnia. Kolejne wysłanie z tą samą datą **zastępuje** wartość (300, potem 1200 → 1200)                                                                                                                                                                                                                                                                                                                                                                                            |
| `sleepSegments`             | Odcinki faz: `stage`, `start`, `end` (ISO 8601). Faza: Głęboki, REM, Podstawowy (Rdzeń), Przebudzenie (Czuwanie), Nieokreślony (Śpi), W łóżku; także angielskie nazwy, identyfikatory HealthKit i liczby 0–5. Odcinek jest rozpoznawany po początku i fazie, więc ponowne wysłanie niczego nie duplikuje, a nowe odcinki zastępują dotychczasowe z tego samego przedziału czasu. Sny (noc, drzemka) są wydzielane z przerw >= 3 h, więc jedno wysłanie może zawierać kilka dni. Do 200 odcinków, odcinek do 24 h |
| `heartRateSamples`          | Rejestr pomiarów: `time` (ISO 8601), `bpm` (20–250). Pomiar o tym samym czasie zastępuje poprzedni, pozostałe są **dodawane** (nic nie jest usuwane), więc skrót można uruchamiać wielokrotnie. Do 5000 pomiarów w jednym wysłaniu                                                                                                                                                                                                                                                                               |
| `workouts`                  | Do 20 treningów: `type`, `start`, `end` (ISO 8601); opcjonalnie `distanceKm`, `energyKcal`, `avgHeartRate`. Czas trwania jest liczony z `start` i `end` (można podać `durationMinutes`). Trening to rodzaj + początek, ponowne wysłanie aktualizuje go                                                                                                                                                                                                                                                           |
| `sleepMinutes`, `heartRate` | Starsze, zbiorcze pola dnia (średnia, min, maks, spoczynkowe). Pokazywane tylko, gdy brak pełnych danych                                                                                                                                                                                                                                                                                                                                                                                                         |

Aplikacja sama wylicza z rejestru tętna: ostatni pomiar, średnią arytmetyczną dnia, minimum i maksimum, a ze snu: czas
snu, przebudzeń i w łóżku oraz czas w fazach. Nakładające się odcinki (np. telefon i zegarek) nie są liczone dwa razy.
Dane są widoczne w zakładce Zdrowie (sen, tętno) i w module Trening (kroki, treningi).

Budowa skrótów (nazwy akcji zależą od wersji iOS; po każdym kroku warto użyć „Pokaż wynik”):

| Skrót    | Akcje                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sen      | „Znajdź próbki zdrowia” (Analiza snu, data zakończenia: dziś) → „Powtarzaj z każdym”: „Słownik” z `stage` (wartość próbki), `start` i `end` (daty sformatowane jako ISO 8601) → „Dodaj do zmiennej” (Odcinki) → po pętli „Słownik” `date` + `sleepSegments` = Odcinki → „Pobierz zawartość adresu URL” (POST, JSON)                                                                                      |
| Tętno    | „Znajdź próbki zdrowia” (Tętno, data rozpoczęcia: w ciągu ostatnich 2 godzin) → „Powtarzaj z każdym”: „Słownik” z `time` (ISO 8601) i `bpm` (liczba) → „Dodaj do zmiennej” (Pomiary) → po pętli „Słownik” `date` + `heartRateSamples` = Pomiary → „Pobierz zawartość adresu URL”                                                                                                                         |
| Kroki    | „Znajdź próbki zdrowia” (Kroki, dziś) → „Oblicz statystyki” (Suma) → `steps`                                                                                                                                                                                                                                                                                                                             |
| Treningi | „Znajdź próbki zdrowia” (Treningi, data rozpoczęcia: w ciągu ostatnich 2 dni) → „Powtarzaj z każdym”: „Formatuj datę” (Data rozpoczęcia i Data zakończenia, ISO 8601) → „Słownik” z `type`, `start`, `end`, `distanceKm`, `energyKcal` → „Dodaj do zmiennej” (Treningi) → po pętli pole `workouts` = Treningi → „Pobierz zawartość adresu URL”. Powtórzone wysyłki są scalane (klucz: rodzaj + początek) |

Pętla w Skrótach jest wolna przy setkach pozycji. Zamiast jednego wysłania całego dnia uruchamiaj skrót tętna co kilka
godzin z oknem „ostatnie 2 godziny” – wysyłki się uzupełniają, a powtórzone pomiary są scalane.

Test bez iPhone’a (PowerShell):

```powershell
$body = '{"date":"2026-11-02","heartRateSamples":[{"time":"2026-11-02T07:10:00+01:00","bpm":72}]}'
Invoke-RestMethod -Method Post -Uri "https://www.dzisiaj.fun/api/health/shortcut" `
  -Headers @{ Authorization = "Bearer <TOKEN>" } -ContentType "application/json" -Body $body
```

## Ankiety w trybie zapisów

Ankieta może być w trybie **zapisów**: terminy z ograniczoną liczbą miejsc (`slot_capacity`) i limitem terminów na osobę
(`max_slots_per_person`). Uczestnik zapisuje się przez `/meet/<token>` (formularz `PublicSignupForm`), organizator widzi
zapisy w `/meetings/<id>` (grupowanie według slotów, usuwanie zapisu, eksport CSV).

Wdrożenie:

1. Migracja `supabase/sql/2026-11-05_poll_signups.sql` (kolumny `mode`, `slot_capacity`, `max_slots_per_person`, tabela
   `meeting_poll_bookings` z RLS, funkcja `book_meeting_poll_slots`) – **przed wdrożeniem kodu**: wybór kolumn w
   `lib/db/columns.ts` i eksport konta zakładają nowe kolumny.
2. Opcjonalnie `supabase/sql/2026-11-05_fk_indexes.sql` (indeksy wskazane przez introspekcję).

Działanie i gwarancje:

- Zapis wykonuje wyłącznie serwer (`pages/api/meeting-polls/public/[token]/book.ts`, rola `service_role`): walidacja
  danych i siatki terminów, limit żądań (`pollBook`: 6 na 10 min na ankietę i IP), pułapka na boty (pole `website`),
  wymagana zgoda (wersja zgody w `SIGNUP_CONSENT_VERSION` trafia do bazy).
- Pojemność i limit na osobę pilnuje funkcja bazy: blokuje wiersz ankiety (`FOR UPDATE`), więc równoczesne zapisy na ostatnie
  miejsce są serializowane; operacja jest atomowa (przy odmowie na którymkolwiek slocie nic się nie zapisuje).
- Osoba jest rozpoznawana po e-mailu (małe litery), a bez e-maila po imieniu (małe litery). To ochrona przed
  przypadkowym duplikatem, nie przed celowym obejściem (inne imię lub inny e-mail) – bez logowania uczestników nie da się
  tego pewnie rozstrzygnąć; ogranicza to limit żądań, a organizator może usunąć zapis.
- Publiczny odczyt zajętości (`.../slots`) zwraca tylko liczby zapisów na slot; imiona i e-maile widzi wyłącznie
  organizator (RLS na `meeting_poll_bookings`). Dane uczestników nie są utrwalane w IndexedDB (`lib/queryPersister.ts`).
- Eksport i usunięcie konta organizatora obejmują zapisy (`meeting_poll_bookings`); usunięcie ankiety kasuje je kaskadowo.
- Eksport CSV neutralizuje komórki zaczynające się od `=`, `+`, `-`, `@` (CSV injection).

Testy bazy (wymagają PostgreSQL; nie wymagają Supabase):

```bash
createdb poll_test
psql -d poll_test -v ON_ERROR_STOP=1 -f supabase/tests/poll_signups.sql          # reguły funkcji i uprawnień
PGDATABASE=poll_test ./supabase/tests/poll_signups_concurrency.sh               # 20 równoległych sesji, 3 miejsca
```

## Powiadomienia o zmianach wspólnej listy

Dodanie i usunięcie pozycji na liście dzielonej z drugą osobą wysyła jej powiadomienie (aplikacja + push, ustawienie
`notif_shared_lists`). Kolejne akcje jedna po drugiej są zbierane do jednego powiadomienia: klient
(`hooks/useSharedListNotifier.ts`) czeka `SHARED_LIST_NOTIFY_DELAY_MS` (5 s) od ostatniej zmiany, scala je (pozycja dodana
i od razu usunięta znosi się, odhaczenie nie jest zmianą) i wywołuje funkcję `notify-shared`. Zaległe zmiany są wysyłane
także przy ukryciu karty i zamknięciu widoku.

- Treść: „Dodano 3 pozycje do listy „X””, „Usunięto 2 pozycje z listy „X””, „Dodano 3 i usunięto 2 pozycje na liście „X””;
  przy jednej zmianie – z nazwą pozycji.
- Liczby ustala serwer ze stanu listy w bazie (dodana pozycja musi na niej być, usunięta nie może); klient nie wpłynie
  na liczby. Odbiorca zawsze wynika z bazy (druga osoba listy).
- Po zmianie kodu funkcji wykonaj `supabase functions deploy notify-shared`.

## Wydanie 1.45.0 – wdrożenie i zmiany

Kolejność wdrożenia:

1. SQL Editor: `supabase/sql/2026-11-20_brief_feed_tickets.sql`, potem `2026-11-21_ticket_buffer.sql` – **przed** aplikacją.
2. Funkcja Edge: `supabase functions deploy process-notifications` (wersja `1.45.0` w odpowiedzi, `_shared/contacts.ts`).
3. cron-job.org: `morning_brief` → `*/15 5-12 * * *`, `evening_audit` → `*/15 16-23 * * *` (tabela „Zadania”).
4. Bramka poczty: `cd docs/mail-gateway && npm run deploy` (PDF dla adresów biletów, `MAX_PDF_BYTES`).
5. Aplikacja (Vercel). Brak nowych zmiennych środowiskowych.

| Obszar        | Zmiana                                                                                                                                                                                                                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Briefing dnia | Karta na planie dnia (dziś) od godziny z ustawień do zamknięcia: pogoda, zadania i zaległe, spotkania, rachunki (dziś i zaległe), pociągi z bazy (bez statusu PKP PLK), osoby do kontaktu wg priorytetu. Wieczorem: podsumowanie, plan na jutro albo oba (`brief_evening_mode`). Push o tej samej godzinie |
| Powiązania    | `@Osoba`, `!Zadanie`, `$Rachunek` (spacja = `_`) w notatkach, zadaniach, wydarzeniach i protokołach – kliknięcie otwiera wpis (`?focus=<id>`). W poczcie wyłączone. Obsidian: `[[Nazwa]]`, `tags`, `dzisiaj_links` (powrót znacznika przy imporcie)                                                        |
| WebCal        | Ustawienia → Kanał kalendarza: adres `webcal://…/api/calendar/feed/<token>.ics`                                                                                                                                                                                                                            |
| Apple Pay     | `POST /api/finance/shortcut` (token Skrótów); instrukcja – sekcja „Skróty iOS: płatności Apple Pay”                                                                                                                                                                                                        |
| Pisma         | Terminy wg art. 57 KPA (miesiące kalendarzowe, sobota i dni wolne → następny dzień roboczy), warianty terminu z podstawą prawną; wyszukiwanie UPO/UPP/e-Doręczeń w wybranych skrzynkach (propozycje do zatwierdzenia); wysyłka e-mailem z potwierdzeniem                                                   |
| Pociągi       | Adres na bilety (`b-…`, Ustawienia → Bilety z poczty), bilet z przesiadką → osobne odcinki, wpis „do sprawdzenia” z przyciskami „Zatwierdź” / „Popraw”; poprawka odczytu biletu z odcinkami także przy wgrywaniu PDF                                                                                       |
| Poprawki      | Data propozycji terminu pisma nie przesuwa się o dzień (UTC); Wigilia dniem wolnym od 2025 r.; jeden próg kontaktu (60 dni dla priorytetu 3) w aplikacji i push; opis powiadomienia o rachunkach zgodny z działaniem                                                                                       |

Ograniczenia:

- Termin dla wykroczeń (art. 54 § 1 KPSW) biegnie od wszczęcia czynności wyjaśniających, nie od złożenia zawiadomienia – data jest
  szacunkiem.
- Otwieranie z powiązania wyróżnia wpis tylko, gdy jest widoczny w bieżącym widoku (filtry, ukryty priorytet 5, rachunek bez terminu
  w tym miesiącu) – inaczej komunikat.

## Skróty iOS: płatności Apple Pay

Automatyzacja osobista w aplikacji Skróty: **Automatyzacja → Nowa → Transakcja** (wyzwalacz: płatność wybraną kartą w Portfelu,
„Uruchom natychmiast”). Akcja „Pobierz zawartość adresu URL”: `POST https://www.dzisiaj.fun/api/finance/shortcut`, nagłówek
`Authorization: Bearer <token Skrótów>`, treść JSON z dwoma polami ze zmiennych wyzwalacza: `amount` (Kwota) i `merchant`
(Sprzedawca). Nazwy pól wyzwalacza zależą od wersji iOS. Nie dodawaj innych pól – serwer je pomija, ale nie powinny opuszczać
telefonu.

Zapis: wydatek z dzisiejszą datą (czas polski), profil finansowy o najniższej kolejności, `source = "shortcut"`; kategoria z
ostatniej transakcji tego samego sprzedawcy, powiązanie z rachunkiem stałym jako sugestia (`link_status = "suggested"`).

```powershell
$body = '{"amount":"12,34 zł","merchant":"Kawiarnia"}'
Invoke-RestMethod -Method Post -Uri "https://www.dzisiaj.fun/api/finance/shortcut" `
  -Headers @{ Authorization = "Bearer <TOKEN>" } -ContentType "application/json" -Body $body
```

## Kanał kalendarza (WebCal)

Ustawienia → Kanał kalendarza → „Utwórz adres”. Adres (pokazywany raz) dodaje się jako subskrybowany kalendarz w Kalendarzu Apple
(macOS: Plik → Nowa subskrypcja kalendarza; iOS: ustawienia Kalendarza → Konta → Dodaj konto → Inne → Dodaj subskrybowany
kalendarz – nazwy zależą od wersji systemu) albo w Thunderbirdzie (Nowy kalendarz → W sieci). Na iPhonie wystarczy też dotknąć
odnośnika „Dodaj do kalendarza” w ustawieniach aplikacji. Kalendarz pobiera kanał sam; częstotliwość ustawia klient (kanał sugeruje 1 h). Nowy adres
unieważnia poprzedni. Token w bazie tylko jako SHA-256; wyciek adresu = podgląd planu do czasu wygenerowania nowego.

## Limity wiadomości (bilety)

Adres biletów `b-<token>@poczta.dzisiaj.fun` przekazuje PDF (base64) do `/api/mail/inbound`. Ograniczenia na ścieżce:

| Miejsce                   | Limit                                                                      | Gdzie zmienić                                                                                                                             |
| ------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Cloudflare Email Routing  | rozmiar wiadomości ustala Cloudflare (dokumentacja Email Routing → Limits) | nie da się zmienić                                                                                                                        |
| Worker                    | jeden PDF ≤ `MAX_PDF_BYTES` (2 000 000 B), łącznie 2,9 MB, do 5 PDF        | `docs/mail-gateway/wrangler.toml` → `[vars] MAX_PDF_BYTES`; stałe `MAX_TOTAL_PDF_BYTES`, `MAX_PDFS` w `worker.js`; potem `npm run deploy` |
| Aplikacja – walidacja     | base64 jednego PDF ≤ 2 800 000 znaków, łącznie 3 900 000, do 5 PDF         | `config/server.ts`: `MAX_INBOUND_PDF_BASE64`, `MAX_INBOUND_PDF_TOTAL_BASE64`, `MAX_INBOUND_PDFS`                                          |
| Aplikacja – treść żądania | 4 MB                                                                       | `pages/api/mail/inbound.ts` → `config.api.bodyParser.sizeLimit`                                                                           |
| Vercel Functions          | treść żądania do 4,5 MB (limit platformy)                                  | nie da się zwiększyć – większe pliki wymagają zapisu do Storage w Workerze i przekazania odnośnika                                        |

Zasada: base64 = 4/3 rozmiaru pliku, więc łączny rozmiar PDF × 4/3 + treść wiadomości musi zmieścić się w 4,5 MB. Zmieniaj
limity razem we wszystkich trzech miejscach. Bilety PKP Intercity z próbek mają 96–117 kB.

Test bez bramki (PowerShell, PDF z dysku):

```powershell
$pdf = [Convert]::ToBase64String([IO.File]::ReadAllBytes("bilet.pdf"))
$body = @{ recipient = "b-<token>@poczta.dzisiaj.fun"; from = "bilet@intercity.pl"; subject = "Bilet"; text = "";
  attachments = @(@{ filename = "bilet.pdf"; mimeType = "application/pdf"; pdfBase64 = $pdf }) } | ConvertTo-Json -Depth 4
Invoke-RestMethod -Method Post -Uri "https://www.dzisiaj.fun/api/mail/inbound" `
  -Headers @{ "x-mail-inbound-secret" = "<MAIL_INBOUND_SECRET>" } -ContentType "application/json" -Body $body
```

Oczekiwany wynik: `202` z `{ added, duplicates, unreadable, notice }`; ponowne wysłanie – `duplicates`; wiadomość bez
biletu – `202` z `buffered: true` (Poczta → Przekierowane, 72 h). Aplikacja nigdy nie odrzuca wiadomości na adres
biletów: zwrot SMTP kończył się komunikatem od mailer-daemona i utratą biletu.

### Odpowiedzi na wiadomości z biletami

Pole `notice` (temat + treść) bramka wysyła jako **reply** na przekierowaną wiadomość: nadawcą jest adres biletów
`b-<token>@…`, adresatem skrzynka, która wiadomość przekazała (nadawca koperty SMTP). Działa jednakowo dla
automatycznego przekazywania w Gmailu i dla ręcznego „Przekaż dalej”. Adres z koperty, a nie z nagłówka `From`:
przy przekazywaniu automatycznym `From` zostaje przewoźnika, więc odpowiedź trafiłaby do PKP Intercity.

Cloudflare dopuszcza `From` tylko z domeny obsługiwanej przez Email Routing na tym koncie. Bramka próbuje po kolei
trzech nadawców i poprzestaje na pierwszym, który przejdzie:

1. `REPLY_FROM` z `wrangler.toml` (jeśli ustawiony),
2. adres biletów, na który wiadomość przyszła (`b-<token>@poczta.…`),
3. `no-reply@<domena nadrzędna>` – gdy Email Routing obsługuje tylko domenę główną.

Każda próba ma jeszcze wariant przez binding `[[send_email]]` (zakomentowany w `wrangler.toml`), który działa
wyłącznie dla zweryfikowanych adresów docelowych, więc przy wielu użytkownikach nie zastępuje `message.reply()` –
jest zapasem dla własnych skrzynek. Gdy żadna próba nie przejdzie, w logach pojawia się
`reply: nie udało się wysłać odpowiedzi` z powodami wszystkich prób; wtedy ustaw `REPLY_FROM` na adres z domeny
głównej albo przenieś adresy biletów na tę domenę (`MAIL_FORWARDING_DOMAIN` w Vercelu, nowy adres w Ustawieniach,
przepięcie filtra w Gmailu).

Odpowiedź dostaje każdy nadawca, bez względu na domenę – `message.reply()` nie wymaga weryfikacji adresata.
Wyjątkiem jest mail weryfikacyjny przekazywania w Gmailu: na niego aplikacja celowo nie odpowiada.
Przy nierozpoznanym bilecie treść zawiera inwentarz załączników, które dotarły do aplikacji (nazwa, typ MIME, czy miały
treść PDF) – to rozstrzyga, czy problem jest w bramce, czy w parserze. Reply wymaga Workera w wersji z `message.reply()`
(`docs/mail-gateway/worker.js`), więc po tej zmianie konieczny jest `npm run deploy` bramki.

Bufor adresu biletów zamyka się automatycznie (`buffer_closed_at`) po mailu weryfikacyjnym przekazywania (nadawca
`forwarding-noreply@google.com` albo temat „Forwarding Confirmation” / „Potwierdzenie przekazywania”) lub po pierwszym
rozpoznanym bilecie. Ponowne otwarcie: nowy adres w Ustawieniach (stary odwołaj) albo w SQL Editor
`update public.mail_forwarding_addresses set buffer_closed_at = null where id = '<id>';`.

Gmail – automatyczne przekazywanie: Ustawienia → Przekazywanie i POP/IMAP → Dodaj adres przekierowania (`b-…`). Kod
weryfikacyjny pojawia się w Poczta → Przekierowane; po potwierdzeniu: filtr „Od: bilet@intercity.pl”, „Zawiera załącznik” →
„Przekaż do” adres `b-…`.

## Wydanie 1.43.0 – wdrożenie i zmiany

Kolejność wdrożenia:

1. Migracje SQL (SQL Editor Supabase): `supabase/sql/2026-11-05_poll_signups.sql` – **przed** wdrożeniem aplikacji
   (zapytania wybierają nowe kolumny ankiet); opcjonalnie `supabase/sql/2026-11-05_fk_indexes.sql`. Migracja snu
   `2026-11-04_sleep_sessions.sql` musi być wykonana wcześniej (jest warunkiem poprawnego zapisu faz snu).
2. Funkcje Edge: `supabase functions deploy notify-shared` (nowy format zmian listy) oraz funkcje korzystające z
   `_shared/columns.ts`: `process-notifications`, `process-reminders`.
3. Aplikacja (Vercel). Brak nowych zmiennych środowiskowych.

Zmiany:

| Obszar        | Zmiana                                                                                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Dane          | Jawne listy kolumn zamiast `select("*")` (`lib/db/columns.ts`); strażniki: kolumny, pokrycie eksportu i usuwania konta     |
| Notatki       | Foldery (pole, podpowiedzi, filtr), eksport Markdown (jedna notatka i wszystkie)                                           |
| Obsidian      | Import nowych plików: przepisy, osoby, protokoły (wcześniej tylko notatki); braki uzupełniane z nazwy pliku                |
| Poczta        | Widok „Wszystkie”: konta i przekierowania w jednej liście (domyślny, gdy jest połączone konto)                             |
| Ankiety       | Tryb zapisów: pojemność slotu, limit na osobę, atomowa rezerwacja, lista zapisów, CSV; zapisy w eksporcie i usuwaniu konta |
| Listy zakupów | Powiadomienia o dodaniu i usunięciu pozycji, scalane w jedno (5 s od ostatniej zmiany); liczby weryfikuje serwer           |
| Kalendarze    | Synchronizacja (cron): kalendarze jednego konta współdzielą jedno odświeżenie tokenu (wcześniej odświeżane osobno)         |
| Zdrowie       | Widżet tętna nie zmienia danych z cache zapytania w miejscu                                                                |
| Testy         | Testy OAuth (kalendarze, vault), cron synchronizacji, tras kalendarzy, repozytorium vaultu; testy SQL rezerwacji           |

Wartości ustalone na podstawie schematu bazy z 2026-11-03: po zmianie schematu zaktualizuj
`__tests__/fixtures/dbSchema.ts` (zob. README, sekcja Testy).

Otwarte zalecenie bezpieczeństwa: kolumny tokenów w `connected_calendars` są czytelne dla roli `authenticated` przez RLS
(aplikacja ich już nie pobiera, ale baza nie blokuje zapytania). Rozważ `REVOKE SELECT (access_token, refresh_token,
sync_token) ON public.connected_calendars FROM authenticated` po sprawdzeniu, że klient nie czyta tych kolumn.

## Naruszenie ochrony danych

Naruszenie to każde przypadkowe lub bezprawne zniszczenie, utrata, zmiana, ujawnienie lub nieuprawniony dostęp do danych
osobowych (np. wyciek klucza szyfrującego lub bazy, dostęp obcej osoby do konta Supabase albo Vercel).

1. **Zatrzymaj i zabezpiecz** (od razu): odetnij dostęp (zmiana haseł i unieważnienie sesji na Supabase, Vercel, Google,
   Microsoft), a przy wycieku tokenów unieważnij je u dostawców; zachowaj logi.
2. **Oceń ryzyko** dla osób: jakie dane (zdrowie, poczta, tokeny), ilu użytkowników, czy dane były zaszyfrowane.
3. **Zgłoś do Prezesa UODO w ciągu 72 godzin** od stwierdzenia (art. 33 RODO), chyba że naruszenie raczej nie powoduje
   ryzyka dla osób. Zgłoszenie zawiera opis, kategorie i liczbę osób, skutki i podjęte środki.
4. **Powiadom osoby**, jeśli ryzyko jest wysokie (art. 34), np. wyciek danych zdrowotnych lub tokenów dostępu do poczty.
5. **Wpisz do rejestru naruszeń** (art. 33 ust. 5): fakty, skutki, działania – także dla naruszeń niezgłaszanych.
6. **Usuń przyczynę**: rotacja kluczy (`CALENDAR_TOKEN_ENCRYPTION_KEY` wymaga ponownego zaszyfrowania zapisanych tokenów albo
   ponownego połączenia kont przez użytkowników), poprawka błędu, przegląd polityk RLS.

## Lista kontrolna zgodności (do okresowego przeglądu)

| Pozycja                           | Stan w repozytorium                                                        | Do sprawdzenia poza kodem                                                                                       |
| --------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Umowy powierzenia (art. 28)       | Brak informacji                                                            | Warunki DPA: Supabase, Vercel, Upstash, Cloudflare                                                              |
| Region funkcji Vercel             | W repozytorium niewskazany; w panelu: `arn1` (Sztokholm) wg administratora | Nagłówek `x-vercel-id` po wdrożeniu; rozważ `vercel.json` z `{ "regions": ["arn1"] }` (ustawienie wersjonowane) |
| Kopie zapasowe bazy               | Brak dokumentacji                                                          | Plan Supabase i ustawienia kopii (Database → Backups)                                                           |
| Rotacja klucza szyfrującego       | Brak mechanizmu (jest tylko `scripts/encrypt-legacy-tokens.mjs`)           | Plan rotacji; ewentualny skrypt ponownego szyfrowania                                                           |
| Retencja pomiarów tętna           | Brak automatycznego usuwania (tabela rośnie)                               | Decyzja o okresie przechowywania lub agregacji                                                                  |
| Weryfikacja wieku (moduł zdrowia) | Brak; polityka wymaga 16 lat                                               | Potwierdzenie wieku przy włączaniu modułu zdrowia                                                               |
| DPIA                              | `docs/DPIA-poczta.md`, `docs/DPIA-zdrowie.md` (projekty)                   | Weryfikacja prawna, decyzja administratora                                                                      |

## Testy e2e (Playwright)

**Kiedy:** przed większym wdrożeniem i w CI przy każdym pushu.

```bash
npm run e2e:install   # raz na maszynę (pobiera Chromium)
npm run e2e           # buduje aplikację i uruchamia ją na porcie 3100
npm run e2e -- --ui   # tryb interaktywny przy diagnozie
```

Zakres: strony publiczne (`/start`, `/demo`, `/guide`, `/privacy`, `/terms`), przekierowanie
widoku wymagającego konta na `/start?next=…`, strona 404 oraz PWA (manifest, rejestracja
service workera, otwarcie strony bez sieci). Logowanie przez Google nie jest testowane –
wymagałoby konta u zewnętrznego dostawcy; testy sprawdzają stan niezalogowany.

Raport po nieudanym przebiegu w CI: artefakt `playwright-report`.

## Ustawienia poza repozytorium (audyt 2026-12-27)

- [ ] Supabase → Authentication → Providers: wyłącz rejestrację e-mail/hasło, jeśli logowanie ma być tylko przez Google.
- [ ] Supabase → Infrastructure: aktualizacja Postgresa (najpierw kopia zapasowa).
- [ ] Vercel → Environment Variables: `REJECT_PLAINTEXT_TOKENS=1`, sprawdź `TURNSTILE_SECRET_KEY` i `UPSTASH_REDIS_REST_URL`/`TOKEN`.
- [ ] Wersjonowanie schematu: `npx supabase link --project-ref <ref>`, potem `npx supabase db pull` (hasło bazy) i commit `supabase/migrations/`.
- [ ] Umowy powierzenia (RODO art. 28 ust. 3): Supabase, Vercel, pozostali dostawcy z polityki prywatności.
