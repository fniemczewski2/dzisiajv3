# API Dzisiaj.Fun

Endpointy Next.js (`pages/api`) i Edge Functions Supabase. Odpowiedzi błędów mają postać
`{ "error": "<komunikat po polsku>" }`; wyjątkiem są kody techniczne rozpoznawane przez
frontend (`token_refresh_failed`, `LOCATION_REQUIRED`).

## Uwierzytelnianie

| Rodzaj             | Jak przekazać                                                       | Gdzie                                                     |
| ------------------ | ------------------------------------------------------------------- | --------------------------------------------------------- |
| sesja              | ciasteczka Supabase (przeglądarka)                                  | większość endpointów                                      |
| Bearer JWT         | `Authorization: Bearer <access_token z supabase.auth.getSession()>` | kalendarze, Edge Functions                                |
| cron (API)         | `Authorization: Bearer <CRON_SECRET>` (lub `x-cron-secret`)         | zadania cykliczne w `pages/api`                           |
| cron (Edge)        | `x-cron-secret: <CRON_SECRET>`                                      | `process-notifications`, `process-reminders`, `send-push` |
| token Skrótów Siri | `Authorization: Bearer dzs_…`                                       | `/api/worklogs/auto`                                      |
| publiczny          | –                                                                   | strony publiczne, ankiety, wizytówki                      |

„limit” = ograniczenie liczby żądań (`lib/server/rateLimit.ts`, wartości w `config/server.ts` → `RATE_LIMITS`). W produkcji liczniki trzyma Upstash Redis (wspólne dla wszystkich instancji), bez niego – pamięć instancji. Przekroczenie: `429` z nagłówkiem `Retry-After`.

| Limit            | Klucz              | Wartość     |
| ---------------- | ------------------ | ----------- |
| `worklogsAuto`   | IP                 | 30 / 60 s   |
| `quickNotes`     | IP                 | 30 / 60 s   |
| `pollRespond`    | token ankiety + IP | 5 / 10 min  |
| `pollPublicRead` | IP                 | 60 / 60 s   |
| `pollBook`       | token ankiety + IP | 6 / 10 min  |
| `vcard`          | IP                 | 30 / 60 s   |
| `news`           | użytkownik         | 20 / 60 s   |
| `locality`       | użytkownik         | 60 / 60 s   |
| `tmdb`           | użytkownik         | 60 / 60 s   |
| `stationBoard`   | użytkownik         | 30 / 60 s   |
| `parseTicket`    | użytkownik         | 10 / 10 min |
| `pollFinalize`   | użytkownik         | 10 / 10 min |
| `calendarApi`    | użytkownik         | 120 / 60 s  |
| `slackApi`       | użytkownik         | 60 / 60 s   |
| `oauthStart`     | użytkownik         | 20 / 10 min |

## Endpointy Next.js

| Metoda          | Ścieżka                                     | Dostęp                                 | Opis                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------- | ------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET             | `/api/auth/callback`                        | publiczny                              | Powrót z logowania Supabase; bezpieczne przekierowanie na `next`.                                                                                                                                                                                                                                                                                                                                                       |
| GET             | `/api/account/export`                       | sesja                                  | Kopia wszystkich danych konta (JSON, `Content-Disposition: attachment`) wg rejestru `config/userData.ts` – bez tokenów i sekretów.                                                                                                                                                                                                                                                                                      |
| POST            | `/api/account/delete`                       | sesja                                  | Usunięcie konta: wszystkie tabele z `config/userData.ts` w kolejności zależności, ankiety (także odpowiedzi w cudzych ankietach), pliki w Storage, konto logowania. Treść: `{"confirmation":"USUŃ KONTO"}`. Przy błędzie przerywa przed usunięciem konta logowania (500, można ponowić).                                                                                                                                |
| GET             | `/api/calendar/sync-calendars`              | cron                                   | Import wydarzeń ze wszystkich podłączonych kalendarzy (Google, Outlook).                                                                                                                                                                                                                                                                                                                                                |
| GET/POST/DELETE | `/api/google-calendar?action=…`             | Bearer JWT                             | `auth-url`, `list-calendars`, `import`, `export` (tworzy albo aktualizuje wydarzenie u Google), `disconnect`, `delete-remote` (POST `{"eventId"}` – usuwa u Google wydarzenie powiązane z wpisem; brak u Google = sukces).                                                                                                                                                                                              |
| GET             | `/api/google-calendar/callback`             | sesja + state                          | Callback OAuth Google (nonce w ciasteczku).                                                                                                                                                                                                                                                                                                                                                                             |
| POST            | `/api/outlook-calendar?action=…`            | sesja / Bearer JWT                     | Jak Google: `auth-url`, `list-calendars`, `import`, `export`, `disconnect`, `delete-remote`.                                                                                                                                                                                                                                                                                                                            |
| GET             | `/api/outlook-calendar/callback`            | sesja + state                          | Callback OAuth Microsoft.                                                                                                                                                                                                                                                                                                                                                                                               |
| POST            | `/api/meeting-polls/[id]/finalize`          | sesja (organizator)                    | Zatwierdza terminy, tworzy wydarzenia u organizatora i zalogowanych uczestników. Jednorazowe (409 przy ponowieniu).                                                                                                                                                                                                                                                                                                     |
| GET             | `/api/meeting-polls/close-expired`          | cron                                   | Zamyka ankiety po terminie `closes_at`.                                                                                                                                                                                                                                                                                                                                                                                 |
| GET             | `/api/meeting-polls/public/[token]`         | publiczny, limit                       | Dane ankiety dla uczestnika. `Cache-Control: public, s-maxage=30`.                                                                                                                                                                                                                                                                                                                                                      |
| GET/POST        | `/api/meeting-polls/public/[token]/respond` | publiczny (sesja opcjonalna), limit    | Odpowiedź uczestnika. GET zwraca zapisaną odpowiedź – token edycji w nagłówku `x-edit-token` (nie w adresie URL), `Cache-Control: private, no-store`. POST zapisuje odpowiedź (limit 5 / 10 min); nowa odpowiedź wymaga tokenu Turnstile w polu `turnstile_token` (poprawa istniejącej odpowiedzi tokenem edycji – nie).                                                                                                |
| GET             | `/api/meeting-polls/public/[token]/slots`   | publiczny, limit                       | Zajętość slotów ankiety zapisów (tylko liczby: pojemność, limit na osobę, zapisy na slot). `Cache-Control: private, no-store`.                                                                                                                                                                                                                                                                                          |
| POST            | `/api/meeting-polls/public/[token]/book`    | publiczny, limit                       | Zapis na terminy: `{ name, email?, slots[], consent, website, turnstile_token }` (`website` – pułapka na boty; `turnstile_token` – token Cloudflare Turnstile, wymagany, gdy ustawiono `TURNSTILE_SECRET_KEY`; 403 przy błędnym tokenie, 503 gdy Cloudflare nie odpowiada). Rezerwacja przez funkcję bazy; 409 gdy termin zajęty, limit osoby, zamknięte; 429 po przekroczeniu limitu `pollBook`.                       |
| POST            | `/api/slack?action=…`                       | sesja                                  | Połączenie, listy, kolumny, przypisanie zadania do listy.                                                                                                                                                                                                                                                                                                                                                               |
| GET             | `/api/slack/callback`                       | sesja + state                          | Callback OAuth Slacka.                                                                                                                                                                                                                                                                                                                                                                                                  |
| GET / POST      | `/api/slack/sync`                           | cron (GET) / sesja (POST)              | Synchronizacja z Slack Lists – wszyscy użytkownicy (cron) albo bieżący.                                                                                                                                                                                                                                                                                                                                                 |
| GET             | `/api/news`                                 | sesja, limit                           | Wiadomości z kanałów RSS wybranych w Ustawieniach (pobierane po stronie serwera, z pamięcią podręczną).                                                                                                                                                                                                                                                                                                                 |
| GET             | `/api/calendar/feed/[token].ics`            | token kanału w ścieżce, limit          | Kanał .ics (WebCal): wydarzenia, zadania z terminem, rutyny planu dnia; −30/+90 dni, `TZID=Europe/Warsaw`. Nieznany token → 404. `Cache-Control: private, no-store`.                                                                                                                                                                                                                                                    |
| POST / DELETE   | `/api/calendar/feed-token`                  | sesja                                  | Nowy token kanału (zwracany raz, poprzedni przestaje działać) / wyłączenie kanału.                                                                                                                                                                                                                                                                                                                                      |
| POST            | `/api/finance/shortcut`                     | token Skrótów Siri, limit              | Automatyzacja Apple Pay: `{"amount":"12,34 zł","merchant":"…","currency":"EUR"?}` – wydatek z dzisiejszą datą (czas polski), `source: "shortcut"`, podpowiedź kategorii i rachunku z historii. Waluta z pola `currency` albo z oznaczenia przy kwocie (domyślnie PLN); dla EUR dopisywana jest równowartość w złotych po kursie NBP, a brak kursu kończy się błędem bez zapisu. Inne pola są ignorowane. Treść do 4 kB. |
| GET             | `/api/finance/eur-rate?dates=`              | sesja, limit `eurRate`                 | Kursy średnie EUR/PLN (NBP, tabela A) dla podanych dni (do 40, po przecinku). Dzień wolny dostaje ostatnią wcześniejszą tabelę – jej datę zwraca `effectiveDate`. Używane przy imporcie CSV i zapisie kwoty w euro.                                                                                                                                                                                                     |
| POST            | `/api/letters/send`                         | sesja, limit `mailSend`                | Wysyłka pisma z połączonej skrzynki: `{ accountId, to, subject, body, confirm: true, track? }`; bez `confirm` – 400. `track: true` dokłada piksel śledzący otwarcie (wiersz w `mail_pixels`, treść wysyłana jako HTML obok wersji tekstowej).                                                                                                                                                                           |
| POST            | `/api/mail/inbound`                         | sekret `x-mail-inbound-secret`         | Bramka poczty. Adres `p-…` – wiadomość do bufora (72 h); adres `b-…` – PDF z biletem → wpisy w `user_trains` (`source: "mail"`, `needs_review`); bez rozpoznanego biletu – do bufora Poczty (`buffered: true`, np. kod weryfikacyjny Gmaila) do zamknięcia bufora (mail weryfikacyjny lub pierwszy bilet, `buffer_closed_at`), potem 422. Treść do 4 MB.                                                                |
| GET/POST/DELETE | `/api/mail/forwarding`                      | sesja                                  | Adresy przekierowania; `kind`: `mail` (domyślnie) albo `tickets` (w GET jako `?kind=`, w POST w treści).                                                                                                                                                                                                                                                                                                                |
| GET             | `/api/mail/pixel/[token].gif`               | publiczny                              | Piksel śledzący otwarcie wysłanej wiadomości. Zawsze zwraca przezroczysty GIF 1×1 i `Cache-Control: no-store`, także dla nieznanego tokenu. Zapisuje wyłącznie licznik i czas otwarć (`mail_pixel_opened`); adres IP i User-Agent odbiorcy nie są zapisywane.                                                                                                                                                           |
| GET/POST/PATCH  | `/api/obsidian/letters`                     | token Skrótów, limit `obsidianLetters` | Moduł Pisma ↔ wtyczka Obsidiana „Zeszyt – pisma”: lista (albo `?id=`) z liczbą załączników, rejestracja (sygnatura z triggera, termin z art. 57 KPA), zmiana pól (`recompute: true` – termin od daty złożenia). Mapowanie pól niżej.                                                                                                                                                                                    |
| POST            | `/api/obsidian/letter-file?id=&kind=&name=` | token Skrótów, limit `obsidianLetters` | PDF pisma (`letter`) albo odpowiedzi (`response`), surowe ciało `application/pdf`, do 4 MB; odpowiedź zmienia status na „odpowiedź” (trigger).                                                                                                                                                                                                                                                                          |
| POST            | `/api/quick-notes`                          | token Skrótów Siri, limit              | `{"text":"…"}` – dodaje szybkie notatki (każda linia osobno, do 20). `409` po przekroczeniu limitu notatek lub długości – komunikat po polsku.                                                                                                                                                                                                                                                                          |
| GET             | `/api/tmdb`                                 | sesja                                  | Proxy do TMDB z listą dozwolonych ścieżek.                                                                                                                                                                                                                                                                                                                                                                              |
| GET             | `/api/transport/locality`                   | sesja, limit                           | Miejscowość dla współrzędnych.                                                                                                                                                                                                                                                                                                                                                                                          |
| POST            | `/api/transport/parse-ticket`               | sesja                                  | Odczyt biletu PKP Intercity z PDF (multipart); przy przesiadce – pierwszy odcinek (`lib/ticketParser.ts`).                                                                                                                                                                                                                                                                                                              |
| GET             | `/api/transport/station-board`              | sesja                                  | Tablica odjazdów stacji.                                                                                                                                                                                                                                                                                                                                                                                                |
| GET             | `/api/transport/train-status`               | sesja                                  | Bieżący status pociągu (opóźnienia).                                                                                                                                                                                                                                                                                                                                                                                    |
| GET             | `/api/vcard?slug=…`                         | publiczny, limit                       | Plik .vcf (vCard 3.0 z polem `N`) publicznej wizytówki. `Cache-Control: public, s-maxage=3600`.                                                                                                                                                                                                                                                                                                                         |
| POST            | `/api/worklogs/auto`                        | token Skrótów Siri, limit              | `{"action":"start"}` / `{"action":"end"}` – wpis czasu pracy.                                                                                                                                                                                                                                                                                                                                                           |
| POST / DELETE   | `/api/worklogs/token`                       | sesja                                  | Wygenerowanie (zwracany raz) / unieważnienie tokenu Skrótów Siri.                                                                                                                                                                                                                                                                                                                                                       |

### Przykład: Skrót Siri

```bash
curl -X POST https://www.dzisiaj.fun/api/worklogs/auto \
  -H "Authorization: Bearer dzs_…" -H "Content-Type: application/json" \
  -d '{"action":"start"}'
# 200 {"success":true,"message":"Rozpoczęto pracę", …}
# 400 Masz już rozpoczęty wpis czasu pracy. | 401 Brak autoryzacji. | 429 Zbyt wiele żądań.
```

### Przykład: wysłanie wydarzenia do kalendarza

```ts
await fetch("/api/google-calendar?action=export", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
  body: JSON.stringify({ connectedCalendarId, eventIds: [eventId] }),
});
// → { exported: 1, skipped: 0 }. Używaj lib/calendarExport.ts – sprawdza odpowiedź.
```

### Pisma: pola wspólne z Obsidianem

| Frontmatter notatki                                       | Kolumna `letters`                                         | Uwagi                                                                       |
| --------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------- |
| `kategoria_dzisiaj`, `kategoria_inna`, `kod`              | `category`, `category_other`, `category_code`             | ustalane przy rejestracji                                                   |
| `sygnatura`                                               | `signature`                                               | tylko z bazy (trigger `compute_letter_signature`)                           |
| `data`, `miejscowosc`                                     | `issue_date`, `issue_place`                               | data pisma (z niej sygnatura)                                               |
| `wyslano`, `kanal`                                        | `sent_date`, `channel`                                    | data i sposób złożenia; od `sent_date` (albo `issue_date`) liczy się termin |
| `wariant_terminu`, `termin_odpowiedzi`                    | `term_id`, `response_date`                                | warianty z `RESPONSE_TERMS`                                                 |
| `status`, `data_odpowiedzi`                               | `status`, `response_received_date`                        | szkic / wysłane / odpowiedź / zamknięte                                     |
| `adresat` (link do katalogu) / `adresat_tekst`            | `recipient`                                               | nazwa i adres jednym wierszem                                               |
| `nadawca` (link do profilu)                               | `sender`                                                  | nazwa profilu                                                               |
| `tytul`, `podtytul`, `znak_sprawy`                        | `title`, `subtitle`, `case_number`                        |                                                                             |
| treść notatki (bez nagłówka, podpisu i `%% %%`)           | `description`                                             | Markdown                                                                    |
| `zalaczniki`, `do_wiadomosci`                             | `enclosures`, `copies_to`                                 | listy                                                                       |
| `nr_rejestracyjny`, `data_zdarzenia`, `miejsce_zdarzenia` | `license_plate_number`, `incident_date`, `incident_place` | wykroczenia                                                                 |

Synchronizacja: wtyczka pamięta skrót stanu z ostatniej wymiany (`dzisiaj_hash`); zmiana tylko po jednej stronie przechodzi na drugą, zmiana po obu – wygrywa nowsza (czas modyfikacji notatki vs `updated_at`).

## Edge Functions (Supabase)

Wszystkie funkcje importują klienta z `_shared/supabase.ts` (jedna przypięta wersja) i nagłówki z `_shared/auth.ts`. CORS przepuszcza adresy `https://dzisiaj.fun`, `https://www.dzisiaj.fun` oraz adresy z sekretu `ALLOWED_ORIGIN` (po przecinku); nagłówek dobiera `withCors` do `Origin` żądania.

| Funkcja                 | Dostęp                                  | Opis                                                                                                                                                           |
| ----------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `process-notifications` | cron (`x-cron-secret`)                  | Powiadomienia: poranne podsumowanie, wydarzenia, zadania, urodziny i imieniny.                                                                                 |
| `process-reminders`     | cron                                    | Zadania cykliczne – tworzenie kolejnych wystąpień.                                                                                                             |
| `send-push`             | cron albo JWT (tylko własne urządzenia) | Wysyłka Web Push (VAPID).                                                                                                                                      |
| `send-love`             | JWT                                     | „Serduszko” do osoby z listy zaufanych – tylko przy wzajemności; limit 5 na 10 minut.                                                                          |
| `log-error`             | JWT, limit 20 / 10 min                  | Zapis błędu klienta w tabeli `errors` (usuwane po 30 dniach – `supabase/sql/2026-10-17_errors_retention.sql`).                                                 |
| `transport-departures`  | JWT                                     | Odjazdy z przystanków komunikacji miejskiej.                                                                                                                   |
| `notify-shared`         | JWT                                     | Powiadomienia o współdzieleniu: zadanie, wydarzenie, zmiany listy `{ kind: "list_item", id, added[], removed[] }` (liczby potwierdza baza; limit 30 / 10 min). |

## Funkcje bazy wywoływane przez klienta (RPC)

| Funkcja                                                                           | Dostęp          | Opis                                                                                                                                                          |
| --------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_user_id_by_email`, `get_email_by_user_id`, `get_emails_by_ids`               | `authenticated` | Rozpoznawanie osób przy udostępnianiu.                                                                                                                        |
| `find_user_id_by_email`                                                           | `authenticated` | Jak wyżej (używane przez `send-love`).                                                                                                                        |
| `leave_shared_shopping_list(p_list_id)`                                           | `authenticated` | Wypisanie się odbiorcy z udostępnionej listy; zwraca `true`, gdy się udało.                                                                                   |
| `book_meeting_poll_slots(p_poll_id, p_name, p_email, p_slots, p_consent_version)` | `service_role`  | Atomowa rezerwacja slotów ankiety zapisów (blokada ankiety); zwraca `{ ok, booked }` albo `{ ok: false, error: full / limit / already_booked / closed / … }`. |

## /api/nutrition/profile

Profil żywieniowy zalogowanego użytkownika. Treść jest szyfrowana kluczem serwera, więc przeglądarka nigdy nie
odpytuje tabeli `diet_profiles` bezpośrednio.

| Metoda | Działanie                                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------- |
| GET    | `{ profile, consentVersion, requiredConsent }` – odszyfrowany profil albo `null`, gdy go nie ma       |
| PUT    | zapis po walidacji zakresów (wiek 13–120, masa 25–350 kg, wzrost 100–250 cm, dieta ze znanego zbioru) |
| DELETE | usunięcie profilu i śladu zgody (cofnięcie zgody, prawo do usunięcia danych bez usuwania konta)       |

PUT wymaga pola `consentVersion` równego `NUTRITION_CONSENT_VERSION` (`config/constants.ts`); bez niego `403`.
Zgoda jest wersjonowana – zmiana zakresu przetwarzania podnosi wersję i użytkownik jest pytany ponownie.
Błędy logują wyłącznie komunikat, bez treści żądania.

## /api/nutrition/products

Wyszukiwarka produktów: proxy do Open Food Facts (serwer, nie przeglądarka – OFF nie jest w CSP i wymaga nagłówka
`User-Agent` z kontaktem). Limit `foodProducts` (20 zapytań/min na użytkownika). Endpoint nic nie zapisuje.

| Parametr  | Działanie                                           |
| --------- | --------------------------------------------------- |
| `q`       | fraza (3–100 znaków) → do dziesięciu produktów      |
| `barcode` | kod kreskowy (6–14 cyfr) → jeden produkt albo `404` |

Odpowiedź: `{ products: [{ name, brand, barcode, basis, kcal, protein_g, … }] }`, wartości na 100 g (albo 100 ml),
mikroelementy przeliczone z gramów OFF na mg i µg (`lib/nutrition/openFoodFacts.ts`). Brak danych = `null`, nie zero.

## /api/nutrition/purge

Retencja dziennika posiłków (24 miesiące, `MEAL_RETENTION_MONTHS`). Wywoływane z crona, nagłówek `CRON_SECRET`;
bez niego `401`. Usuwa wiersze `meals` starsze niż granica – pozycje znikają kaskadą. Zwraca `{ deleted, cutoff }`.
