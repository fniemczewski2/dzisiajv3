# Funkcje Dzisiaj.Fun

Mapa wszystkich modułów i funkcji aplikacji dla osób pracujących z kodem: co dany moduł robi,
gdzie w repozytorium mieszka, z jakich tabel korzysta i co da się w nim ustawić.
Opis dla użytkownika jest w aplikacji pod `/guide` (źródło: [`config/guideData.tsx`](../config/guideData.tsx)),
karty na stronie startowej – w [`config/features.ts`](../config/features.ts).
Architektura i granica bezpieczeństwa: [ARCHITECTURE.md](ARCHITECTURE.md). Endpointy: [API.md](API.md).
Operacje: [RUNBOOK.md](RUNBOOK.md). Indeks plików: [CODEMAP.md](CODEMAP.md).

## Jak czytać tę mapę

- **Ścieżka** – adres widoku; kolejność i grupy menu pochodzą z [`config/modules.ts`](../config/modules.ts).
- **Wyłączalny** – czy moduł można wyłączyć w Ustawieniach → Moduły (`settings.disabled_modules`).
  Widoki zawsze włączone: `/`, `/tasks`, `/tasks/recurring`, `/calendar`, `/settings`, `/guide`.
- **Dane** – tabele w Postgresie; każda ma RLS i należy do właściciela (`user_id`).
  Listy kolumn do zapytań: [`lib/db/columns.ts`](../lib/db/columns.ts).
- **Ustawienia** – klucze w tabeli `settings` ([`types/settings.ts`](../types/settings.ts)).

## Zasady wspólne dla modułów

- Usunięcie: potwierdzenie, potem „Cofnij” przez 5 s; z bazy wiersz znika po tym czasie albo po schowaniu aplikacji.
  Usunięcie przerwane zamknięciem aplikacji lub brakiem sieci dokańcza się przy następnym uruchomieniu
  (`hooks/useUndoableDelete.ts`, `lib/deleteJobs.ts`, `lib/pendingDeletes.ts`, `components/OfflineSync.tsx`). Zapis edycji też ma „Cofnij” (`lib/undo.ts`).
- Bez „Cofnij”: odłączenie konta, odwołanie adresu lub tokenu, cofnięcie zgody, odrzucenie udostępnionego wpisu,
  usunięcie konta.
- Brak sieci: jeden komunikat w toastach i blokach błędu (`lib/networkError.ts`, `components/ui/ErrorState.tsx`).
- Nieudane pobranie bez danych w pamięci: blok „Spróbuj ponownie” zamiast „Brak…” i zer
  (`components/ui/LoadGate.tsx`, `hooks/useLoadFailure.ts`); kilka błędów naraz daje jeden toast.
- Nieudany zapis: formularz zostaje otwarty z treścią.
- Widok spoza dolnego paska jest zawsze w pełnym menu (`bottomBarFor`, `menuItemsFor` w `config/modules.ts`).
- Formularze: etykieta kończy się dwukropkiem; pole wymagane ma `*` z atrybutu `required` (`.form-label` w
  `styles/globals.css`); „Zapisz” jest aktywny, a brakujące pole dostaje fokus i komunikat przeglądarki.
- „Dodaj” w nagłówku strony znika, gdy formularz jest otwarty; wiersz w formularzu dodaje `AddButton small`.
- Filtry: jeden wiersz przewijany w poziomie (`components/ui/ChipRow.tsx`, `FilterChips.tsx`).
- Kwoty z przecinkiem, daty dd.MM.rrrr; w polach kwot działa też kropka (`lib/amountUtils.ts`, `lib/dateUtils.ts`).

---

## Zadania

### Plan dnia (kokpit) — `/`

Oś godzinowa 06:00–23:00 z zadaniami, wydarzeniami, wpisami schematu dnia, pociągami i czasem pracy;
przeciąganie pozycji między godzinami (dnd-kit), znaczniki dnia, szybkie notatki, briefing poranny i wieczorny, trzy nagłówki RSS. Przerwy od dwóch godzin są zwinięte („wolne”);
w trakcie przeciągania widać wszystkie godziny. Na telefonie sekcje Plan / Zadania / Wydarzenia są przełączane;
przytrzymanie zadania w sekcji Zadania otwiera cały plan, a upuszczenie poza nim wraca do listy.
Ustawienie `show_unscheduled_tasks` pokazuje na telefonie zadania bez godziny nad planem (`UnplannedTasks.tsx`).
Data w nagłówku otwiera kalendarz ze świętami, urodzinami i imieninami; „Dodaj” tworzy zadanie, wydarzenie
albo notatkę (`components/ui/buttons/formButtons.tsx` → `AddButton compactOnMobile`).

Znaczniki (`components/widgets/`, układ: klasa `widget-chips` w `styles/globals.css`):

- nawyki, woda, nastrój – rozwijane (`WidgetShell`); rozwinięty widać raz, zwija go strzałka obok;
  stale rozwinięte wskazuje `expanded_widgets`
- wydatki, kroki, tętno – tylko do odczytu (`WidgetChip`), bez rozwijania
- w wierszu do trzech (5 → 3 + 2, 6 → 3 + 3); cztery w jednym wierszu, poniżej 28 rem po dwa

- Pliki: `components/dashboard/DayView.tsx`, `DailyPlan.tsx`, `DraggablePlanItem.tsx`, `DroppableHourSlot.tsx`,
  `hooks/usePlanByHour.ts`, `hooks/useDashboardDnd.ts`
- Widok tygodnia (`settings.dashboard_layout = "week"`): `components/dashboard/WeekView.tsx`, `lib/weekPlan.ts`,
  `hooks/useWeekDnd.ts`
- Dane: `tasks`, `events`, `daily_habits`, `daily_overrides`, `day_schemas`, `user_trains`, `work_logs`
- Ustawienia: `dashboard_layout`, `expanded_widgets`, `show_unscheduled_tasks`, `show_habits`, `show_water_tracker`, `show_mood_tracker`, `show_budget_items`,
  `water_goal_l`, `daily_spending_limit`, `hide_priority_5`, `energy_mode_enabled`, `energy_profiles`
- Tryb energii (`lib/energy.ts`, `components/dashboard/EnergyPicker.tsx`): poziom wybierany w porannym briefingu
  zawęża widok planu dnia (priorytet zadań, rutyny) tylko na dany dzień; nie zmienia danych, nie dotyczy widoku tygodnia
- Rutynę upuszczoną na pole pod planem dnia przenosi na następny dzień (`DroppableNextDay.tsx`,
  `daily_overrides.carried_label`)
- Mapa aktywności roku na `/year`: `lib/yearSummary/heatmap.ts`, `components/year/ActivityHeatmap.tsx`

### Zadania — `/tasks`

Priorytety 1–5, kategorie własne, terminy, udostępnianie innemu użytkownikowi (akceptacja), przypomnienia push,
zadania cykliczne z wyjątkami terminów, automatyczne przesuwanie zaległych na dziś.

- Pliki: `hooks/db/useTasks.ts`, `components/tasks/`, `lib/taskRecurrence.ts`, `lib/taskOccurrences.ts`,
  `lib/taskReminders.ts`, `components/TaskRollover.tsx`
- Dane: `tasks`, `task_reminders`
- Ustawienia: `task_categories`, `category_colors`, `sort_order`, `show_completed`, `task_rollover`, `notif_tasks`,
  `notif_reminders`, `notif_shared_tasks`

### Zadania cykliczne — `/tasks/recurring`

Widok reguł powtarzania (nie pojedynczych terminów): podgląd, edycja i zakładanie zadania z włączonym powtarzaniem.
Wejście przyciskiem z listy zadań – pozycji nie ma w menu.

- Pliki: `pages/tasks/recurring.tsx`, `hooks/db/useRecurringTasks.ts`

### Plan dnia (schematy) — `/tasks/daySchema`

Powtarzalne schematy dnia (np. dzień pracy, dzień wolny) wstawiane do planu; wyjątki i zmiany godzin na dany dzień.

- Pliki: `hooks/db/useDaySchemas.ts`, `hooks/db/useDailyOverrides.ts`, `lib/daySchemas.ts`
- Dane: `day_schemas`, `day_schema_choices`, `daily_overrides`
- Ustawienia: `notif_day_schema`

### Pomodoro — `/tasks/pomodoro`

Timer pracy i przerwy z Wake Lock i sygnałem dźwiękowym. Bez zapisu w bazie.

---

## Spotkania

### Kalendarz — `/calendar`

Wydarzenia własne i współdzielone, import z Google Calendar i Outlooka (co 15 min), eksport nowych wydarzeń do
kalendarza zewnętrznego, wydarzenia cykliczne z wyjątkami pojedynczych terminów, kategorie z kolorami,
wirtualne urodziny i imieniny z modułu Osoby, kanał `.ics` (WebCal).

Każde wydarzenie ma pole **Pokaż jako** (`events.show_as`): „niedostępny” (domyślnie) albo „dostępny”.

**Kalendarze niedostępności.** Połączony kalendarz Google lub Outlook można oznaczyć jako kalendarz
niedostępności (`connected_calendars.availability_only`). Taki kalendarz działa jednokierunkowo:

- jego wydarzenia nie są importowane ani pokazywane w aplikacji (oznaczenie kalendarza usuwa też wydarzenia
  zaimportowane wcześniej),
- w dni, w których pozostałe kalendarze (aplikacja i zwykłe kalendarze zewnętrzne) mają wydarzenie trwające
  co najmniej dobę i nieoznaczone jako „dostępny”, trafia do niego całodniowy wpis **Nieobecność** ze statusem
  zajęty; stykające się i zachodzące na siebie terminy dają jeden wpis na cały zakres,
- wysłane wpisy są zapamiętane w `availability_blocks`, więc zmiana dat wydarzenia zmienia wpis, a usunięcie
  wydarzenia go kasuje.

Przeliczenie działa w cronie synchronizacji kalendarzy (co 15 min), po imporcie. Zakres: 30 dni wstecz i rok
do przodu. Wydarzenia cykliczne nie tworzą wpisów nieobecności — liczy się termin zapisany w `events`.

- Pliki: `hooks/db/useEvents.ts`, `components/calendar/`, `lib/eventUtils.ts`, `lib/calendarExport.ts`,
  `lib/calendarFeed.ts`, `lib/availability.ts`, `lib/server/availabilitySync.ts`, `pages/api/calendar/`,
  `pages/api/{google,outlook}-calendar/`
- Dane: `events`, `event_overrides`, `connected_calendars`, `calendar_feed_tokens`, `availability_blocks`
- Ustawienia: `show_month_view`, `notif_events`, `notif_shared_events`, kategoria importu na kalendarz
  (`connected_calendars.category`), kalendarz niedostępności (`connected_calendars.availability_only`)

### Osoby — `/people`

Kontakty z priorytetem przypominania, datą ostatniego kontaktu, urodzinami i imieninami, telefonami i e‑mailami,
import i eksport CSV, kod QR z vCard.

- Pliki: `pages/people.tsx`, `hooks/db/usePeople.ts`, `components/people/`
- Dane: `people`
- Ustawienia: `sort_people`, `notif_birthdays`, `notif_contact`

### Terminy — `/meetings`

Ankiety terminu spotkania (siatka dostępności, publiczny link bez konta, Turnstile) oraz zapisy na terminy
z limitem miejsc w slocie i limitem slotów na osobę. Finalizacja tworzy wydarzenia.

- Pliki: `pages/meetings/`, `components/meetings/`, `pages/api/meeting-polls/`
- Dane: `meeting_polls`, `meeting_poll_dates`, `meeting_poll_availabilities`, `meeting_poll_responses`,
  `meeting_poll_bookings`
- Ustawienia: `notif_polls`

### Protokół — `/notes/reports`

Protokoły ze spotkań: agenda, uczestnicy, ustalenia, zadania do wykonania, eksport PDF, szablon własny.

- Pliki: `pages/notes/reports.tsx`, `components/reports/`
- Dane: `reports`
- Ustawienia: `report_template`

---

## Informacje i komunikacja

### Poczta — `/mail`

Konta Gmail i Outlook (odczyt, wyszukiwanie, odpowiedź po potwierdzeniu, usuwanie), widok „Wszystkie” łączący
konta i wiadomości przekierowane, adresy przekierowań (`p-…`), zadanie i wydarzenie z wiadomości.

- Pliki: `pages/mail.tsx`, `components/mail/`, `hooks/useMail.ts`, `lib/mail/`, `lib/server/mail*.ts`,
  `pages/api/mail/`
- Dane: `mail_accounts` (tokeny – tylko serwer), `mail_forwarding_addresses`, `mail_inbox`, `mail_pixels`
- Bramka poczty przychodzącej: `docs/mail-gateway/worker.js`, `pages/api/mail/inbound.ts`
- Ustawienia: `mail_checked_on` (znacznik przejrzenia na potrzeby wieczornej listy kontrolnej)

### Pisma — `/notes/letters`

Rejestr pism urzędowych w sprawach: sygnatura nadawana automatycznie (`n.mm.rrrr.KOD`), kolejne pisma w sprawie
z przyrostkiem (`/2`, `/3`), ustawowe terminy odpowiedzi (art. 57 KPA), załączniki PDF pisma i odpowiedzi,
przekazywanie maili na adres `s-…` (sygnatura w temacie lub sygnatura obca), podpowiedzi adresatów, synchronizacja z Obsidianem.

- Pliki: `hooks/db/useLetters.ts`, `components/letters/`, `lib/letterCases.ts`, `lib/legalDeadlines.ts`,
  `lib/obsidianLetters.ts`, `lib/server/letterInbound.ts`
- Dane: `letter_cases`, `letters`, `letter_attachments`
- Ustawienia: `notif_letters`

### Wiadomości — `/news`

Kanały RSS: lista źródeł wbudowanych i własnych (sprawdzanych przed dodaniem, z kontrolą SSRF), najświeższe
nagłówki na górze.

Okno świeżości jest domknięte z obu stron: wpisy z ostatnich 7 dni i nie dalej niż 1 dzień w przód
(`NEWS_MAX_AGE_DAYS`, `NEWS_MAX_FUTURE_DAYS`). Górna granica odcina kanały wydarzeń, które w `pubDate`
wpisują datę wydarzenia – bez niej ogłoszenie sprzed tygodni z datą za kilka miesięcy stało na szczycie listy.
Wpis bez czytelnej daty odpada. Odpowiedź nie jest zapisywana w IndexedDB, więc po ponownym otwarciu
aplikacji nie wracają nagłówki z poprzedniego dnia.

W planie dnia (tylko dzisiaj) trzy najświeższe nagłówki, każdy z innego źródła, podpisane nazwą kanału.

- Pliki: `pages/news.tsx`, `hooks/useNews.ts`, `pages/api/news.ts`, `lib/server/rss.ts`, `lib/newsFilter.ts`,
  `config/rssSources.ts`, `components/dashboard/DayNews.tsx`
- Ustawienia: `rss_sources`, `rss_custom`

### Pogoda — `/weather`

Prognoza godzinowa i pięciodniowa, jakość powietrza, autorski wskaźnik biometeorologiczny (Open‑Meteo).

- Pliki: `pages/weather.tsx`, `hooks/useWeather.ts`, `components/ui/WeatherIcon.tsx`

---

## Finanse

### Finanse — `/bills`

Transakcje miesiąca (wydatki i wpływy) z kategoriami, profilami, wyszukiwarką i importem wyciągu CSV
(mBank, PKO BP) z rozpoznawaniem sprzedawców i deduplikacją; wiązanie transakcji z rachunkiem cyklicznym.

**Waluty (PLN, EUR).** Wpis zachowuje kwotę w walucie operacji (`amount` + `currency`), a obok niej
równowartość w złotych (`amount_pln`) po kursie średnim NBP (tabela A) z dnia operacji. Sumy, limity
kategorii, budżet i prognozy liczą wyłącznie w złotych – kwot w dwóch walutach nie da się dodać. Kwoty
zapisane w euro są pokazywane osobno: w podsumowaniu miesiąca, w podsumowaniu budżetu i w wyniku importu
CSV. Walutę rozpoznaje import CSV (oznaczenie przy kwocie: `EUR`, `€`, `zł`, `PLN`) i skrót Apple Pay
(pole `currency` albo oznaczenie przy kwocie); brak oznaczenia oznacza złote. Dzień wolny dostaje ostatni
wcześniejszy kurs NBP. Gdy kursu nie da się pobrać, zapis jest przerywany – kwota w euro nie trafia do
bazy jako złotówki.

- Pliki: `pages/bills/index.tsx`, `components/finance/`, `hooks/db/useFinance.ts`, `lib/finance.ts`,
  `lib/csvUtils.ts`, `lib/financeDedup.ts`, `lib/currency.ts`, `lib/eurRates.ts`, `lib/server/nbp.ts`,
  `pages/api/finance/eur-rate.ts`
- Dane: `transactions`, `finance_profiles`, `budget_categories`, `recurring_bills`
- Filtr kategorii (przyciski z licznikami, `components/finance/FinanceFilters.tsx`); sortowanie (data, kwota,
  kategoria) z Ustawień, `settings.sort_bills`, `lib/billSort.ts`; profil wybierany z listy (`ProfileSwitcher`).
- Ustawienia: `show_budget_items`, `sort_bills`, `daily_spending_categories`, `daily_spending_limit`,
  `notif_bills`, `notif_spending`, `year_report_categories`

### Rachunki cykliczne — `/bills/recurring`

Reguły płatności cyklicznych: lista z terminami w wybranym miesiącu, reguły wstrzymane i bez terminu,
prognoza na kolejny miesiąc, filtr miesiąca i profilu. Domyślna kategoria nowego rachunku: „Opłaty stałe”.
„Opłacony” oznacza rachunek w wybranym miesiącu bez transakcji (`recurring_bills.paid_months`): znika z zaległych,
briefingów, powiadomień i zadań „Zapłać”. Kwota nie wchodzi do wydatków, bo transakcja nie powstaje.

- Pliki: `pages/bills/recurring.tsx`, `components/finance/RecurringBillsSection.tsx`, `RecurringBillForm.tsx`

### Budżet — `/bills/budget`

Budżet roczny: kategorie z kwotami miesięcznymi, realizacja wobec planu.

- Pliki: `pages/bills/budget.tsx`, `hooks/db/useBudgetCategories.ts`
- Dane: `budget_categories`

### Kalkulator — `/bills/calculator`

Podział kosztów między dwie osoby: część dzielona równo i część proporcjonalna do dochodów (domyślnie 60/40),
opcjonalny limit różnicy wyrażony jako procent całej kwoty (domyślnie 20).

- Pliki: `pages/bills/calculator.tsx`, `lib/billSplit.ts`

### Czas pracy — `/worklogs`

Rejestr godzin pracy: wpisy ręczne i automatyczne przez Skróty iOS (`/api/worklogs/auto`, token `dzs_…`).

- Pliki: `pages/worklogs.tsx`, `hooks/db/useWorkLogs.ts`, `pages/api/worklogs/auto.ts`
- Dane: `work_logs`

---

## Dom i rozrywka

### Zakupy — `/notes/shopping`

Listy zakupów współdzielone, zmiany na żywo (Supabase Realtime), zbiorcze powiadomienia o zmianach,
podpowiedzi nazw produktów z katalogu cen i przepisów wraz z ceną jednostkową.

- Pliki: `pages/notes/shopping.tsx`, `components/shopping/`, `lib/prices/lookup.ts`
- Dane: `shopping_lists`, `product_prices`, `products`
- Ustawienia: `sort_shopping`, `notif_shared_lists`

### Ceny produktów (Ustawienia)

Katalog średnich cen za jednostkę budowany z paragonów Lidl i Biedronki (zdjęcie lub PDF, OCR w przeglądarce)
oraz z plików CSV; weryfikacja przed zapisem, średnia ważona liczbą wystąpień, decyzja przy zmianie ceny > 20%.

- Pliki: `components/settings/ProductPricesSection.tsx`, `lib/prices/`, `hooks/db/useProductPrices.ts`
- Dane: `product_prices`, `receipt_aliases`, `imported_receipts`

### Przepisy — `/notes/recipes`

Przepisy z listą składników i filtrem po składnikach, wydajność w gramach, powiązanie z listami zakupów.

Udostępnianie całej listy lub jednego przepisu zaufanym osobom tylko do odczytu, z kopiowaniem na własną listę.
Całą listę udostępnia się w Ustawieniach → Udostępnianie (`components/settings/ListSharingSection.tsx`).

- Pliki: `pages/notes/recipes.tsx`, `hooks/db/useRecipes.ts`, `hooks/db/useSharing.ts`, `components/sharing/`
- Dane: `recipes`, `products`, `content_shares`
- Ustawienia: `sort_recipes`

### Filmy — `/notes/movies`

Filmy i seriale z TMDB: dostępność VOD w Polsce, sezony i odcinki, postęp oglądania, oceny i notatki.

Udostępnianie listy (Ustawienia → Udostępnianie) zaufanym osobom tylko do odczytu: odbiorca nie ma prawa zapisu w `movies`, a funkcja
`get_shared_movies` pomija notatki, postęp i daty obejrzenia. Tytuł można skopiować na własną listę.

- Pliki: `pages/notes/movies.tsx`, `hooks/db/useMovies.ts`, `hooks/db/useMovieShares.ts`, `hooks/db/useSharing.ts`, `components/movies/`,
  `pages/api/tmdb.ts`
- Dane: `movies`, `content_shares`
- Ustawienia: `sort_movies`

### Trening — `/training`

Timer interwałowy (HIIT/Tabata) z Wake Lock oraz aktywność z Apple Zdrowie (kroki, treningi).

- Pliki: `pages/training.tsx`, `hooks/useIntervalTraining.ts`, `components/training/`
- Dane: `health_daily`, `health_workouts`

---

## Osobiste

### Notatki — `/notes`

Notatki z listami zadań, kolorami, przypinaniem, archiwum i hierarchią folderów; eksport do Markdown,
dwukierunkowa synchronizacja z Obsidianem.

Udostępnianie całej listy, folderu (z podfolderami) lub jednej notatki zaufanym osobom tylko do odczytu;
zarchiwizowane notatki są ukryte przed odbiorcą. Listę i foldery udostępnia się w Ustawieniach → Udostępnianie.

- Pliki: `pages/notes/index.tsx`, `hooks/db/useNotes.ts`, `hooks/db/useSharing.ts`, `components/sharing/`, `lib/obsidian/`
- Dane: `notes`, `content_shares`
- Ustawienia: `sort_notes`

### Zdrowie — `/health`

Sen z fazami, tętno i kroki z Apple Zdrowie (Skróty iOS), nastrój z własną listą stanów.
Dane zdrowotne wymagają osobnej zgody (`health_consent_at`), nastrój – własnej (`mood_consent_at`).

- Pliki: `pages/health.tsx`, `lib/health/`, `hooks/db/useHealthData.ts`, `pages/api/health/`
- Dane: `health_daily`, `health_sleep_segments`, `health_heart_rate`, `health_workouts`, `mood_entries`
- Ustawienia: `show_mood_tracker`, `mood_options`, `daily_steps_goal`, `notif_steps`; cele wody i kroków
  ustawia się na `/settings/zdrowie`
- DPIA: [DPIA-zdrowie.md](DPIA-zdrowie.md)

### Postępy — `/streaks`

Serie dni od wskazanej daty z kamieniami milowymi i ikonami.

- Pliki: `pages/streaks.tsx`, `hooks/db/useStreaks.ts`
- Dane: `streaks`

### Dane (podsumowanie roku) — `/year`

Rok w liczbach, sekcja na moduł: zadania, nawyki, czas pracy, postępy, pisma, kalendarz,
zdrowie i nastrój, filmy, pociągi, finanse oraz zestawienie pozostałych modułów. Eksport całości do Markdown.
Sekcja modułu wyłączonego nie powstaje i nie pobiera danych.

- Pliki: `pages/year.tsx`, `components/year/`, `lib/yearSummary/`, `hooks/db/useYearExtras.ts`,
  `hooks/db/useYearCounts.ts`
- Ustawienia: `year_report_categories`

---

## Podróże

### Komunikacja — `/transport`

Tablice odjazdów na żywo (GPS albo ulubione przystanki, odświeżanie co 30 s).

- Pliki: `pages/transport.tsx`, `supabase/functions/transport-departures/`
- Dane: `stops`; ulubione przystanki w `settings.favorite_stops`

### Pociągi — `/trains`

Śledzenie pociągów PKP: status od 3 h przed odjazdem do 3 h po przyjeździe, opóźnienie końcowe,
bilety z PDF (przycisk wczytania obok „Dodaj” albo adres `b-…`, parser odcinków i kilometrażu), zadanie o rekompensatę przy opóźnieniu ≥ 60 min
(rozporządzenie 2021/782 art. 19).

- Pliki: `pages/trains.tsx`, `hooks/db/useTrains.ts`, `lib/ticketParser.ts`, `lib/trainCompensation.ts`,
  `lib/server/ticketInbound.ts`, `pages/api/transport/`
- Dane: `user_trains`
- Ustawienia: `notif_trains`

### Pakowanie — `/packing`

Gotowe listy: plecak, walizka, plecak bezpieczeństwa (ICE). Stan odhaczeń trzymany lokalnie, bez tabeli.

### Wizytówki — `/profiles`

Cyfrowe wizytówki vCard z publicznym linkiem (`/v/<slug>`), własnymi kolorami i danymi firmowymi.

- Pliki: `pages/profiles.tsx`, `pages/api/vcard.ts`
- Dane: `vcard_profiles`

---

## Funkcje przekrojowe

### Briefing dnia

Karty są domyślnie zwinięte do wiersza ze skrótem. Poranna pokazuje też kamienie milowe serii
(start, tydzień, miesięcznice, pełne lata, 67, 69, 420, 2137 i każde 100 dni).
Karta poranna (plan dnia, pogoda, wydarzenia) i wieczorna (podsumowanie dnia, plan na jutro) oraz
wieczorna lista kontrolna: zadania, woda, nawyki, nastrój, wydatki, rachunki, czas pracy
(gdy powstał wpis automatyczny; wymaga godziny końca i własnego opisu), kontakty (wystarczy jeden odnotowany dziś), pisma z terminem na ten dzień i poczta.
Każdą pozycję można wyłączyć w Ustawieniach → Briefing dnia.

- Rachunki: oba briefingi używają `useBillsDue` (termin dziś albo po terminie, bez powiązanej płatności w tym miesiącu);
  do odświeżenia danych sekcja i pozycja listy są ukryte.
- Kontakty: tylko osoby z zapisaną datą ostatniego kontaktu, po progu priorytetu (`usePeople`).
- Pliki: `components/dashboard/DailyBrief.tsx`, `hooks/useBillsDue.ts`, `lib/dailyBrief.ts`, `hooks/useEveningChecklist.ts`
- Ustawienia: `brief_morning_enabled`, `brief_evening_enabled`, `brief_morning_time`, `brief_evening_time`,
  `brief_evening_mode`, `brief_checklist_off`

### Powiadomienia push

Zgody i subskrypcje w przeglądarce, wysyłka z Edge Functions po harmonogramie (cron).

- Pliki: `supabase/functions/process-notifications/`, `process-reminders/`, `send-push/`, `notify-shared/`
- Dane: `push_subscriptions`
- Ustawienia: wszystkie klucze `notif_*` oraz godziny (`notif_water_hours`, `notif_steps_hours`,
  `notif_spending_hours`)

### Ustawienia — `/settings`

Lista sekcji; każda na podstronie `/settings/<id>`. Dawne kotwice `/settings#<id>` przekierowują na podstrony.

- Pliki: `pages/settings.tsx`, `pages/settings/[section].tsx`, `config/settingsSections.ts`,
  `components/settings/SettingsCard.tsx`, `SettingsForm.tsx`, `SettingsSection.tsx`

### Obsidian

Dwukierunkowa synchronizacja notatek (z folderami), przepisów, osób i protokołów jako Markdown z vaultem
w OneDrive lub Google Drive; pisma i zadania przez API z tokenem Skrótów. Pola dodane w Obsidianie są zachowywane,
pliki z `dzisiaj_ignore: true` pomijane, duplikaty osób czekają na decyzję.

- Pliki: `lib/obsidian/`, `lib/obsidianLetters.ts`, `pages/api/obsidian/`
- Dane: `vault_connections`, `vault_sync_state`, `vault_import_decisions`

### Powiązania `@Osoba` `!Zadanie` `$Rachunek`

Wzmianki w tekstach notatek i protokołów prowadzą do wpisu w docelowym module (`?focus=<id>`).

- Pliki: `lib/mentions.ts`, `lib/mentionTargets.ts`, `components/ui/MentionLink.tsx`, `hooks/useFocusTarget.ts`

### Slack Lists

Dwukierunkowa synchronizacja zadań z listami Slacka: mapowanie kolumn, lista domyślna, kategoria importu,
rejestr powiązań i zadań usuniętych po obu stronach.

- Pliki: `components/settings/SlackListsSection.tsx`, `SlackListEditor.tsx`, `hooks/db/useSlackTasks.ts`,
  `lib/server/slack*`, `pages/api/slack/`
- Dane: `slack_connections`, `slack_lists`, `slack_task_links`, `slack_task_targets`, `slack_deleted_tasks`

### Szybkie notatki

Notatki dyktowane Skrótem iOS trafiają do aplikacji przez `/api/quick-notes`; lista odświeża się po powrocie
do karty.

- Pliki: `hooks/db/useQuickNotes.ts`, `pages/api/quick-notes.ts`, `components/dashboard/QuickNotes.tsx`
- Dane: `quick_notes`

### Tokeny Skrótów i integracje zewnętrzne

Tokeny `dzs_…` dla Skrótów iOS (czas pracy, zdrowie, Apple Pay, notatki, Obsidian) oraz tokeny kanału kalendarza.

- Pliki: `components/settings/ShortcutTokenSection.tsx`, `CalendarFeedSection.tsx`
- Dane: `shortcut_tokens`, `calendar_feed_tokens`

### Powiadomienia i diagnostyka

Kolejka powiadomień push (`notifications`), licznik dni korzystania z aplikacji dla serii użytkownika
(`app_usage_days`), dziennik błędów klienta (`errors`, Edge Function `log-error`),
lista wiadomości ukrytych w module Poczta (`mail_hidden_messages`), katalog zaufanych użytkowników (`users`).

- Pliki: `hooks/useAppStreak.ts`, `supabase/functions/log-error/`, `supabase/functions/process-notifications/`

### Przycisk „kocham”

Jednorazowe powiadomienie do zaufanej osoby (Edge Function `send-love`, ustawienie `notif_love`).

- Pliki: `components/settings/LoveButton.tsx`, `supabase/functions/send-love/`

### Udostępnianie

Zadania, wydarzenia i listy zakupów można udostępnić tylko przy wzajemnym zaufaniu (obie osoby mają swój adres
w `settings.users`); zmiany wywołują powiadomienie drugiej strony. Całkowicie usunąć zadanie lub wydarzenie może
tylko właściciel; odbiorca je odrzuca – znika u niego, a w opisie pojawia się „Odrzucone przez: <e-mail>”.

### Powiązania w treści

`@Osoba`, `!Zadanie`, `$Rachunek`, `#Wydarzenie` (spacje jako `_`). W opisach, notatkach, raportach i szybkich
notatkach po wpisaniu znaku pojawiają się podpowiedzi (strzałki, Enter/Tab, Escape). Przy eksporcie do Obsidiana
`#…` zostaje tagiem.

- Pliki: `lib/mentions.ts`, `lib/mentionTargets.ts`, `lib/mentionTrigger.ts`, `components/ui/MentionAutocomplete.tsx`

### PWA i tryb offline

Service worker, instalacja na urządzeniu, kolejka zapisów offline z ponowieniem po powrocie sieci,
zapis odpowiedzi zapytań w IndexedDB.

- Pliki: `public/sw.js`, `lib/offlineQueue.ts`, `providers/QueryProvider.tsx`

### Moje dane

Eksport wszystkich danych użytkownika do JSON i usunięcie konta razem z danymi; rejestr tabel w
[`config/userData.ts`](../config/userData.ts) decyduje, co wchodzi do eksportu i co jest kasowane.

- Pliki: `components/settings/DataExportSection.tsx`, `pages/api/account/`

### Skróty iOS

Start i koniec pracy, dane z Apple Zdrowie, płatności Apple Pay – przez token `dzs_…`.
Konfiguracja skrótów: [RUNBOOK.md](RUNBOOK.md).

---

## Czego tu nie ma

- Pakowanie i Pomodoro nie zapisują niczego w bazie, więc nie pojawiają się w podsumowaniu roku.
- Pogoda i Wiadomości pobierają dane z zewnątrz przy każdym wejściu – nie mają własnych tabel.
