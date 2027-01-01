<!-- Plik generowany: npm run codemap. Nie edytować ręcznie. -->

# Mapa kodu Dzisiaj.Fun

Format wpisu: `ścieżka` – opis z nagłówka · exp: eksporty · http: metody · db: tabele Supabase · rpc: funkcje.
Testy (340 plików): `__tests__/<ta sama ścieżka>.test.ts(x)`. Architektura: [ARCHITECTURE.md](ARCHITECTURE.md), API: [API.md](API.md).

## (root)

- `next.config.mjs`
- `playwright.config.ts` – Testy e2e: uruchamiają zbudowaną aplikację i sprawdzają ścieżki, których testy jednostkowe nie obejmują (routing między stronami, service worker, tryb…
- `postcss.config.js`
- `proxy.ts` – Strażnik stron: niezalogowanych przekierowuje na /start (poza PUBLIC_PATHS, np. /demo), zalogowanych z /start – na stronę docelową. · exp: proxy, config
- `vitest.setup.ts`

## components

- `CookieBanner.tsx`
- `Header.tsx` – exp: WeatherDetails, Header
- `Navbar.tsx`
- `OfflineSync.tsx` – Wysyła zapisy z kolejki offline zalogowanej osoby: po starcie aplikacji i po każdym odzyskaniu połączenia.
- `TaskRollover.tsx` – Przenosi niewykonane zadania z minionych dni na dzień dzisiejszy, gdy ustawienie „Przenoś zaległe zadania na dziś” jest włączone (settings.task_rollover). · db: tasks

## components/budget

- `BudgetCategoriesEditor.tsx`
- `BudgetOverview.tsx`
- `YearTable.tsx` – Rok w liczbach: wpływy, wydatki i bilans w każdym miesiącu, z transakcji. (Zastępuje dawną tabelę ze stawką godzinową.)

## components/calendar

- `BirthdayIndicator.tsx` – Dni szczególne miesiąca (święta, urodziny, imieniny, rocznice) – oznaczenia i lista w wyborze daty planu dnia i w Kalendarzu. · exp: SPECIAL_DAY_ICONS, useSpecialDays, SpecialDayList
- `CalendarCell.tsx`
- `CalendarHeader.tsx`
- `ConflictNotice.tsx` – Ostrzeżenie o nakładaniu się terminów w formularzu wydarzenia.
- `ConnectedCalendars.tsx`
- `EventCategorySelect.tsx` – Opcjonalna kategoria wydarzenia – ta sama lista, co w zadaniach. Obok pola próbka koloru, żeby od razu było widać, jak wydarzenie wyjdzie w kalendarzu.
- `EventForm.tsx` – db: connected_calendars
- `EventItem.tsx`
- `EventsBulkImport.tsx` – Masowe dodawanie wydarzeń: wklejasz listę (harmonogram zjazdów, terminy posiedzeń, plan konferencji…), aplikacja rozpoznaje w każdej linii datę, godziny i… · db: events
- `EventShowAsSelect.tsx` – „Pokaż jako”: czy wydarzenie zajmuje czas. Domyślnie „niedostępny”.
- `MonthView.tsx`

## components/dashboard

- `AddMenu.tsx` – Jeden przycisk „Dodaj” w nagłówku dnia: zadanie, wydarzenie albo notatka.
- `DailyBrief.tsx` – Briefing dnia na planie dnia (tylko dziś): poranny od brief_morning_time, wieczorny od brief_evening_time (każdy można wyłączyć: brief_morning_enabled /… · db: tasks
- `DailyPlan.tsx`
- `DatePickerDialog.tsx` – Wybór daty planu dnia: siatka miesiąca (od poniedziałku) z oznaczonymi dniami szczególnymi i ich listą.
- `DayEvents.tsx`
- `DayHeader.tsx`
- `DayNews.tsx` – Trzy najświeższe nagłówki z kanałów RSS wybranych w Ustawieniach, każdy z innego źródła (plan dnia ma dawać przegląd, a nie trzy wpisy z jednego kanału).
- `DaySchemaSwitcher.tsx` – Przełącznik schematu na planie dnia. Pokazuje, który schemat obowiązuje i pozwala wybrać inny tylko na ten dzień (albo dzień bez schematu).
- `DayStreaks.tsx` – Sekcja „Postępy” porannego briefingu: serie, które mają dziś kamień milowy (getMilestoneMessage). · exp: useMilestoneStreaks, DayStreaks
- `DayTasks.tsx`
- `DayView.tsx`
- `DraggablePlanItem.tsx`
- `DraggingItem.tsx` – exp: DraggingTaskItem, DraggingEventItem
- `DroppableHourSlot.tsx`
- `DroppableNextDay.tsx` – Pole na dole planu dnia, widoczne w trakcie przeciągania rutyny: upuszczenie przenosi ją na następny dzień. · exp: NEXT_DAY_DROP_ID, DroppableNextDay
- `EnergyPicker.tsx` – Wybór poziomu energii na dziś (poranny briefing).
- `PlanItem.tsx`
- `QuickNotes.tsx` – Szybkie notatki na planie dnia: wiersz z ikoną, polem i przyciskiem zapisu, pod nim lista punktów do zamiany w zadanie lub wydarzenie.
- `TrainPlanItem.tsx`
- `UnplannedTasks.tsx` – Zadania bez godziny nad planem dnia, w wyglądzie pozycji planu; przytrzymanie i przeciągnięcie na godzinę je planuje.
- `WeekDayColumn.tsx` – Kolumna dnia w widoku tygodnia: strefa upuszczenia (id 'day-yyyy-MM-dd'), nagłówek z dniem i świętem, przyciski dodania zadania i wydarzenia na ten dzień,…
- `WeekItem.tsx` – Zwarte karty widoku tygodnia (wąska kolumna dnia): zadanie z priorytetem, godziną, kategorią i przyciskiem „Zrobione”; wydarzenie z godzinami i znacznikiem… · exp: WeekTaskItem, WeekEventItem
- `WeekOverdue.tsx` – Rząd „Zaległe” nad kolumnami widoku tygodnia: niewykonane zadania z terminem przed pierwszym dniem zakresu.
- `WeekView.tsx` – Widok tygodnia na ekranie głównym (ustawienie dashboard_layout = "week"): wczoraj, dzień widoku i 5 kolejnych dni.

## components/daySchema

- `DaySchemaForm.tsx`

## components/demo

- `DemoTour.tsx` – Przewodnik krok po kroku po funkcjach aplikacji. Nawigacja przyciskami (obsługa klawiaturą natywna), numer kroku ogłaszany na żywo, „Wypróbuj” prowadzi przez…

## components/features

- `FeatureStatusBadge.tsx`

## components/finance

- `CsvImport.tsx` – Import wyciągu z banku (CSV, format mBanku i zgodne). Każda transakcja dostaje kategorię (z pliku, a jeśli jej nie ma w budżecie – z historii podobnych…
- `FinanceFields.tsx` – Pola wspólne formularzy transakcji i płatności cyklicznych. · exp: AmountField, CategorySelect, ProfileSelect
- `FinanceFilters.tsx` – Filtr kategorii w Finansach – przyciski z licznikami, jak foldery w Notatkach.
- `LastImportInfo.tsx` – Data ostatniego importu wyciągu. Osobny komponent, bo TransactionsSection dostaje dane w propsach i nie sięga do bazy – dzięki temu da się go testować bez…
- `ProfileSwitcher.tsx` – Wybór profilu finansowego (konto osobiste, firmowe, wspólne…) – lista rozwijana jak przełącznik schematu dnia.
- `RecurringBillForm.tsx`
- `RecurringBillsSection.tsx`
- `TransactionForm.tsx`
- `TransactionsSection.tsx` – Wydatki i wpływy miesiąca – w tym samym układzie co „Płatności cykliczne”: nagłówek (przycisk „Dodaj” stoi wyżej, przy tytule strony), podsumowanie, a niżej…

## components/health

- `HealthDateNav.tsx` – Wybór dnia (poprzedni / następny) – ten sam układ co przełącznik miesiąca w budżecie.
- `HeartRateSection.tsx` – Tętno z wybranego dnia: ostatni pomiar, średnia, minimum i maksimum (liczone z rejestru) oraz lista pomiarów.
- `SleepSection.tsx` – Sen z wybranej doby: czas snu, przebudzeń i w łóżku, udział faz (pasek i tabela) oraz przebieg nocy.
- `StatTile.tsx` – Kafelek z jedną wartością (element listy opisów <dl>): etykieta, wartość i opcjonalna podpowiedź.

## components/letters

- `LetterCaseHeader.tsx` – Nagłówek sprawy na liście pism: sygnatura, liczba pism, sygnatury obce oraz akcje sprawy (kolejne pismo, sygnatury obce, połączenie z inną sprawą).
- `LetterCaseMerge.tsx` – Panel łączenia sprawy z inną: wybór z listy i potwierdzenie. Zostaje wcześniejsza sygnatura (funkcja SQL).
- `LetterCaseRefs.tsx` – Formularz sygnatur obcych sprawy (nadanych przez organy), oddzielanych średnikami.
- `LetterDetailsFields.tsx` – Pola pisma zgodne z notatkami wtyczki Obsidiana „Zeszyt – pisma”: status, data złożenia, sposób złożenia, nadawca, tytuł, znak sprawy, załączniki, „do… · exp: linesToList, LetterDetailsFields
- `LetterForm.tsx`
- `LetterList.tsx` – exp: AttachmentSlot, LetterList
- `RecipientInput.tsx` – Pole adresata/nadawcy z podpowiedziami z pism już zapisanych w rejestrze.

## components/mail

- `ForwardingPanel.tsx` – Adresy przekierowania (wariant A). Adres z tokenem jest pokazywany jednorazowo po utworzeniu.
- `InboxList.tsx` – Przekierowane wiadomości z bufora: zwinięte do nagłówka, rozwinięcie pokazuje treść (HTML lub tekst). · exp: InboxRow, InboxList
- `MailAccountsPanel.tsx`
- `MailBody.tsx` – Treść wiadomości. HTML: izolowana ramka (sandbox bez allow-scripts – skrypty z maila nie działają, linki otwierają się w nowej karcie), wysokość dopasowana do…
- `MessageDetail.tsx` – Wiadomość: nagłówek, przyciski „Zadanie” i „Wydarzenie” (jak na pulpicie), zaproszenie, treść (HTML lub tekst) i odpowiedź.
- `MessageList.tsx`
- `UnifiedMailList.tsx` – Wspólny widok skrzynek: wiadomości ze wszystkich kont i przekierowane w jednej liście, z etykietą źródła.

## components/meetingPolls

- `MeetingPollBookings.tsx` – Widok organizatora ankiety zapisów: link do udostępnienia, zapisy pogrupowane według slotów (z zajętością), usuwanie zapisu i eksport CSV.
- `MeetingPollDetails.tsx` – Strona wyników ankiety: dla ankiety zapisów widok zapisów, dla ankiety dostępności siatka wyników.
- `MeetingPollForm.tsx`
- `MeetingPollGrid.tsx` – exp: GridLegend, MeetingPollGrid
- `MeetingPollList.tsx` – db: meeting_poll_responses, meeting_poll_dates
- `MeetingPollRespondents.tsx` – exp: initialsOf, MeetingPollRespondents
- `MeetingPollResults.tsx`
- `PublicPollForm.tsx`
- `PublicSignupForm.tsx` – Publiczny formularz zapisów na terminy: lista slotów z liczbą wolnych miejsc, imię, opcjonalny e-mail i zgoda.
- `RespondentResultsGrid.tsx` – Siatka wyników dla uczestnika: ten sam układ co u organizatora (dni × godziny, najlepsze przedziały), tylko do odczytu i bez imion, adresów oraz akcji.

## components/movies

- `MovieCard.tsx`
- `MovieDetails.tsx` – Treść karty filmu lub serialu (plakat, tytuł, znaczniki, opis) – wspólna dla własnej i udostępnionej listy.
- `MovieForm.tsx` – exp: MediaTypeBadge, MovieAddForm, pluralSeasons
- `MovieList.tsx` – Podgląd list innych osób (hooks/db/useSharing.ts); własną udostępnia się w Ustawieniach. · exp: MovieWatchlist
- `MovieSharePanel.tsx` – Udostępnianie listy filmów (zawsze całej) – panel w Ustawieniach.
- `SeriesProgress.tsx` – Gdzie jestem w serialu: sezon + ostatni obejrzany odcinek (0 = jeszcze nie zacząłem sezonu).
- `SharedMovieCard.tsx` – Pozycja z cudzej listy: tylko podgląd i „Dodaj do mojej listy”. Kopia ma własny stan obejrzenia.

## components/news

- `NewsSourcesPanel.tsx`

## components/notes

- `NoteCard.tsx` – Karta notatki. Długa treść jest zwinięta (przycisk „Pokaż więcej”), żeby lista nie wymagała przewijania.
- `NoteColorPicker.tsx` – Wybór koloru tła notatki: grupa przycisków radiowych (natywne input type="radio" – strzałki, Tab i czytniki ekranu działają bez dodatkowego kodu).
- `NoteEditForm.tsx`
- `NoteForm.tsx`
- `NoteFormatToolbar.tsx`
- `NoteList.tsx`
- `NoteSharePanel.tsx` – Udostępnianie notatek: całej listy lub folderu (panel w Ustawieniach) albo jednej notatki (panel w karcie).

## components/packing

- `PackingList.tsx`

## components/people

- `ExportPeople.tsx`
- `ImportPeople.tsx`
- `PersonCard.tsx`
- `PersonForm.tsx`

## components/profiles

- `ProfileEditorForm.tsx` – db: vcard_profiles
- `ProfilesList.tsx`
- `TypedValueList.tsx` – Lista par „typ + wartość” w edytorze wizytówki (telefony, e-maile, adresy). Jeden komponent zamiast trzech kopii tego samego układu.
- `VCardPreview.tsx`

## components/recipes

- `RecipeForm.tsx`
- `RecipeSharePanel.tsx` – Udostępnianie przepisów: całej listy (panel w Ustawieniach) albo jednego przepisu (panel w karcie).
- `RecipesList.tsx`

## components/reports

- `ReportForm.tsx`
- `ReportTasksToApp.tsx` – Zadania z protokołu → Zadania, pojedynczo: każde zadanie ma własny przycisk „Dodaj”. · db: tasks
- `ReportTemplatePanel.tsx`

## components/settings

- `AddItemInput.tsx` – Reużywalne pole „dodaj pozycję” do list w ustawieniach (nastroje, nawyki, kategorie, osoby zaufane, profile finansowe, szablony): pole tekstowe + przycisk…
- `CalendarFeedSection.tsx` – Prywatny adres kanału kalendarza (.ics, WebCal): zadania z terminem, wydarzenia i rutyny planu dnia do subskrypcji w Kalendarzu Apple, Thunderbirdzie i innych. · db: calendar_feed_tokens
- `CategoryColorPicker.tsx` – Wybór koloru kategorii z zamkniętej palety. Przycisk-próbka otwiera grupę przycisków radiowych (natywne <input type="radio">, więc strzałki, Tab i czytniki…
- `DataExportSection.tsx`
- `EnergyProfilesEditor.tsx` – Konfiguracja trybu energii: dla każdego poziomu najniższy widoczny priorytet i ukrywanie rutyn.
- `FinanceSettings.tsx` – Ustawienia Finansów: profile finansowe (do 5, zapis od razu), kategorie liczone jako „Wydatki dnia” i push w dniu terminu płatności (zapis z resztą formularza…
- `HabitsEditor.tsx` – Własne nawyki: do 8 pozycji, każda z nazwą i ikoną. Zmiany trafiają do formularza ustawień i zapisują się przyciskiem „Zapisz”.
- `HealthConsentSection.tsx` – Zgoda na przekazywanie danych o zdrowiu ze Skrótów iOS i jej cofnięcie (z usunięciem danych).
- `InstallButton.tsx` – exp: InstallPromptButton
- `LetterForwardingSection.tsx` – Adres do dosyłania pism do sprawy (s-<token>@…). Sprawę wskazuje sygnatura w temacie albo sygnatura obca; PDF-y i treść trafiają jako odpowiedź do ostatniego…
- `ListSharingSection.tsx` – Udostępnianie całych list (notatki i foldery, przepisy, filmy) w Ustawieniach → Udostępnianie.
- `LocationSection.tsx`
- `LoveButton.tsx`
- `LoveCat.tsx`
- `ModulesEditor.tsx` – Włączanie i wyłączanie modułów. Wyłączony moduł znika z menu i wyszukiwarki; jego dane zostają w bazie i wracają po ponownym włączeniu.
- `NotificationHours.tsx` – Godziny powiadomień dla typów zależnych od celu dnia (woda, kroki, wydatki).
- `NotificationPreferencesForm.tsx` – exp: NotificationPreferences
- `ObsidianSection.tsx` – Vault Obsidiana w OneDrive lub Google Drive: połączenie, folder vaultu (OneDrive), synchronizacja na żądanie, duplikaty osób do decyzji, odłączenie.
- `PriceImportReview.tsx` – Tabela weryfikacji importu (paragon albo CSV): użytkownik poprawia nazwę, jednostkę i cenę, wybiera, co zrobić przy zmianie ceny o więcej niż próg, i…
- `ProductPriceCatalog.tsx` – Katalog cen: wyszukiwanie, ręczne dodawanie, zmiana jednostki i ceny oraz usuwanie produktów.
- `ProductPricesSection.tsx` – Ceny produktów: import z CSV (nazwa, jednostka, cena) i z paragonów Lidl oraz Biedronki (zdjęcie lub PDF), weryfikacja przed zapisem i ręczna edycja katalogu.
- `PushNotificationManager.tsx`
- `SettingsCard.tsx` – Wspólna karta ustawień: nagłówek z ikoną, opis, miejsce na przycisk po prawej i treść. · exp: SettingsPageTitle, SettingsHeader, SettingsCard, DetailsToggle
- `SettingsForm.tsx` – Sekcje ustawień z formularzem; podstrona pokazuje jedną (prop 'section'). Każda ma własną kopię roboczą i własny przycisk „Zapisz” – zapisuje tylko swoje pola.
- `SettingsSection.tsx` – Sekcja ustawień z własnym zapisem. Trzyma kopię roboczą tylko swoich pól, więc „Zapisz” w jednej sekcji nie rusza niezapisanych zmian w innej.
- `ShortcutTokenSection.tsx` – db: shortcut_tokens
- `SlackListEditor.tsx`
- `SlackListsSection.tsx`
- `TaskCategoriesEditor.tsx` – Edycja własnych kategorii (zadań i wydarzeń) wraz z kolorami. Zmiany trafiają do formularza ustawień i zapisują się razem z nim (przycisk „Zapisz”).
- `ThemeButton.tsx` – exp: ThemeToggle
- `TicketForwardingSection.tsx` – Adres do przekierowania maili z biletami (b-<token>@…). Bilety PKP Intercity w PDF trafiają do „Pociągów” z oznaczeniem do sprawdzenia.
- `TrustedUsersField.tsx` – Lista adresów e-mail zaufanych osób. Każdy wiersz ma stały identyfikator (nie indeks) – usunięcie środkowej osoby nie przenosi fokusu ani wpisanego tekstu do…
- `UserSection.tsx`
- `VaultDuplicates.tsx` – Duplikaty osób przy imporcie z vaultu Obsidiana: plik z folderu „Osoby” ma to samo imię i nazwisko co osoba w aplikacji.
- `Version.tsx` – Wersja wdrożonej aplikacji. Numer pochodzi z package.json, a data i skrót commita z builda (next.config.mjs) – bez zapytań do GitHuba z przeglądarki. · exp: VersionInfo

## components/sharing

- `SharedListControls.tsx` – Wspólne elementy oglądania cudzych list: przełącznik „Moja lista / adres osoby”, rezygnacja i kopiowanie do siebie. · exp: SharedListSwitcher, LeaveListButton, CopyToMine
- `SharePanel.tsx` – Komu udostępniam listę, folder lub wpis: wybór zaufanej osoby i odebranie dostępu. Odbiorca treść tylko ogląda.

## components/shopping

- `ProductSuggestInput.tsx` – Pole nazwy produktu z podpowiedziami z katalogu cen i z przepisów (components/ui/SuggestInput.tsx): dopasowanie po dowolnym fragmencie, bez względu na wielkość… · exp: matchProductNames, ProductSuggestInput
- `ShoppingForm.tsx`
- `ShoppingListView.tsx`

## components/streaks

- `StreakCard.tsx`
- `StreakForm.tsx`

## components/tasks

- `CategoryFilter.tsx` – Filtr kategorii zadań – te same przyciski z licznikami co w Finansach i Notatkach, z kolorem kategorii.
- `RecurringPreviewList.tsx` – Podgląd przyszłych wystąpień zadań cyklicznych. Tylko do odczytu: wystąpienie staje się prawdziwym zadaniem po wykonaniu bieżącego.
- `TaskEditForm.tsx` – Formularz edycji zadania (wydzielony z TaskItem – osobny plik, mniejszy komponent listy).
- `TaskForm.tsx`
- `TaskItem.tsx` – db: tasks
- `TaskList.tsx`
- `TaskRemindersEditor.tsx` – Do 5 przypomnień push o zadaniu, każde z własną datą i godziną.
- `TimeContextBadge.tsx`

## components/training

- `HealthActivitySection.tsx` – Aktywność: kroki z ostatnich 7 dni (Skróty iOS) i treningi z 30 dni – ze Skrótów oraz dodane ręcznie.
- `ManualWorkoutForm.tsx` – Formularz własnego treningu (poza danymi ze Skrótów iOS). Walidacja w lib/health/manualWorkout.ts.

## components/transport

- `AddTrainWidget.tsx` – exp: AddTrainForm
- `StationBoard.tsx` – exp: StationBoardWidget
- `TicketQrModal.tsx` – Okno z kodem QR biletu – wspólne dla karty w „Pociągach” i kafelka na planie dnia.
- `TrackedTrainCard.tsx`

## components/ui

- `buttons/actionButtonVariants.ts` – exp: actionButton, actionIcon, ACTION_LABEL_CLASS
- `buttons/addSpecificButton.tsx` – exp: AddSpecificButton
- `buttons/copyButtonSmall.tsx` – exp: CopyButtonSmall
- `buttons/formButtons.tsx` – exp: AddButton, CloseButton, SaveButton, CancelButton, FormButtons
- `buttons/iconButtons.tsx` – Pokazanie kodu QR biletu (karta pociągu). Układ i kolory jak w pozostałych akcjach kart. · exp: ConfirmButton, DeleteButton, NotifyButton, EditButton, ShowQrButton, FavButton, RescheduleButton, ShareButton, +12
- `buttons/secondaryFullButton.tsx` – exp: SecondaryFullButton
- `buttons/toggles.tsx` – exp: IconActionButton, ToggleChip, ToggleSwitch
- `ChipRow.tsx` – Jeden wiersz przycisków filtra, przewijany w poziomie (bez zawijania). Zaznaczony przycisk jest zawsze widoczny.
- `CommonButtons.tsx`
- `ErrorBoundary.tsx`
- `ErrorState.tsx` – Blok błędu pobierania danych w widoku: komunikat (brak sieci – jeden w całej aplikacji) i „Spróbuj ponownie”.
- `FilterChips.tsx` – Filtr listy w całej aplikacji: przyciski z licznikami (foldery notatek, kategorie finansów i zadań, platformy).
- `GlobalSearch.tsx`
- `Layout.tsx`
- `LoadGate.tsx` – Treść zależna od pobranych danych. Gdy pobranie się nie uda, zamiast „Brak…” i zer pokazuje błąd z ponowieniem.
- `LoadingState.tsx`
- `MentionAutocomplete.tsx` – Podpowiedzi przy wpisywaniu @ (osoby), ! (zadania), $ (rachunki) i # (wydarzenia) w polach z atrybutem 'data-mentions'.
- `MentionLink.tsx` – Klikalne powiązanie w treści (@Osoba, !Zadanie, $Rachunek, #Wydarzenie): po kliknięciu wyszukuje wpis i otwiera go na stronie modułu ('?focus=<id>').
- `Modal.tsx` – Native <dialog>-based modal. Replaces the previous pattern of a '<div role="dialog">' overlay with a manual onClick-outside-to-close handler - that pattern…
- `ModuleGate.tsx`
- `NoResultsState.tsx`
- `QrCode.tsx` – Kod QR ładowany dopiero przy pierwszym wyświetleniu (qrcode.react nie trafia do głównego pakietu).
- `RecurrenceEditor.tsx` – Edytor powtarzania dla wydarzeń i zadań. Na górze zwykły wybór (nie / codziennie / co tydzień / co miesiąc / co rok); szczegóły (co ile, dni tygodnia, wariant…
- `SearchBar.tsx`
- `SelectSwitcher.tsx` – Przełącznik widoku listą rozwijaną: ikona z nazwą po lewej, wybór po prawej (profil finansów, rodzaj filmów).
- `SEO.tsx` – exp: Seo
- `Skeleton.tsx` – exp: SkeletonLine, SkeletonCard, SkeletonSlotGrid, SkeletonRow, SkeletonShoppingList, SkeletonCalendar, SkeletonTaskList, SkeletonBudgetTable, +7
- `SuggestInput.tsx` – Pole tekstowe z listą podpowiedzi. Zamiast <datalist> (na iOS bywa niewidoczny, a w Chrome dopasowuje tylko od początku nazwy) zwykła lista przycisków.
- `TicketCode.tsx` – Kod 2D biletu rysowany ponownie z zapisanej treści. Format ma znaczenie: bilety kolejowe (UIC 918.3) niosą kod Aztec i czytnik konduktora oczekuje właśnie jego…
- `Timer.tsx` – exp: UniversalTimer
- `TurnstileWidget.tsx` – Widżet Cloudflare Turnstile w formularzach publicznych. Bez NEXT_PUBLIC_TURNSTILE_SITE_KEY nic nie renderuje, a formularz nie wymaga tokenu (zob. · exp: TURNSTILE_ENABLED, TurnstileWidget
- `WeatherIcon.tsx` – Ikona pogody dla kodu WMO (Open-Meteo). Jedno miejsce dla paska górnego, strony pogody i briefingu dnia, żeby ten sam kod nie dawał różnych ikon w różnych… · exp: weatherVisual, WeatherIcon

## components/widgets

- `DailyHeartRateWidget.tsx` – Ostatni pomiar tętna z dnia – znacznik tylko do odczytu.
- `DailySpendingWidget.tsx` – Wydatki dnia – znacznik tylko do odczytu z paskiem względem limitu dziennego.
- `DailyStepsWidget.tsx` – Kroki dnia – znacznik tylko do odczytu z paskiem względem celu.
- `DashboardWidgets.tsx`
- `habitIconMap.ts` – exp: habitIcon
- `HabitIcons.tsx` – Nawyki dnia jako przyciski-przełączniki (aria-pressed). Lista pochodzi z ustawień: własne nawyki albo domyślne.
- `MoodTracker.tsx` – exp: MoodWidget
- `WaterTracker.tsx`
- `WidgetShell.tsx` – Znaczniki planu dnia. 'WidgetShell' – rozwijany: przycisk z ikoną i wartością, po kliknięciu zastępowany panelem z pełną kontrolką i przyciskiem zwijania… · exp: WidgetLayoutContext, WidgetChip, WidgetShell

## components/year

- `ActivityHeatmap.tsx` – Mapa aktywności: kolumny to tygodnie, wiersze to dni od poniedziałku.
- `ActivityYearSection.tsx` – Sekcje podsumowania roku oparte na wpisach dziennych: zadania, nawyki i czas pracy.
- `CalendarYearSection.tsx` – Podsumowanie roku dla Kalendarza: liczba wydarzeń, kategorie, rozkład na miesiące i dni tygodnia.
- `FinanceYearSection.tsx` – Podsumowanie roku dla modułu Finanse: sumy, struktura przychodów i wydatków według kategorii, struktura miesięczna wydatków i wypisane transakcje z kategorii…
- `HealthYearSection.tsx` – Podsumowanie roku dla Zdrowia i nastroju: kroki, sen i wpisy nastroju.
- `LettersYearSection.tsx` – Podsumowanie roku dla modułu Pisma: sprawy, pisma, kategorie i to, jak organy trzymały się terminów.
- `MediaYearSection.tsx` – Podsumowanie roku dla modułu Filmy: liczone po dacie obejrzenia zapisanej przy oznaczeniu pozycji.
- `ModulesYearSection.tsx` – Pozostałe moduły w jednym zestawieniu: ile wpisów powstało w danym roku.
- `ProgressYearSection.tsx` – Podsumowanie roku dla modułu Postępy: wszystkie serie z liczbą dni.
- `TrainsYearSection.tsx` – Podsumowanie roku dla modułu Pociągi: liczba przejazdów, kilometry, najczęstsze trasy i pociągi, punktualność, największe opóźnienie i rozkład miesięczny – z…
- `YearExportButton.tsx` – Pobranie całego podsumowania jako plik Markdown (do Obsidiana).
- `YearParts.tsx` – Wspólne elementy podsumowania roku: kafel z liczbą i zmianą rok do roku, lista pozycji z udziałem procentowym oraz wykres miesięczny (słupki, opcjonalnie z… · exp: Change, StatTile, ShareList, MonthChart

## config

- `constants.ts` – Skrypt widżetu Cloudflare Turnstile (źródło dopuszczone w CSP w next.config.mjs). · exp: TURNSTILE_SCRIPT_URL, DESCRIPTION_MAPPINGS, BOILERPLATE_REGEXES, REFUND_CATEGORY, MAX_NOTIF_HOURS, FIXED_FEES_CATEGORY, REQUIRED_CATEGORIES, EXTRA_WATCH_PROVIDERS, +2
- `defaults.ts` – Wartości domyślne: ustawienia nowego konta, nastroje, kalkulator rachunków, formularze. Limity – config/limits.ts, czasy – config/timing.ts. · exp: DEFAULT_MOODS, DEFAULT_SETTINGS, BILLS_CALCULATOR_DEFAULTS, DEFAULT_EVENT_DURATION_MIN, DEFAULT_OTHER_DAY_START_HOUR, MEETING_POLL_QUICK_WORKING_DAYS, RECURRING_PREVIEW_DAYS, DEFAULT_REPORT_LOGO_WIDTH, +10
- `env.ts` – Jedyne miejsce, w którym aplikacja czyta zmienne środowiskowe. - 'publicEnv' – zmienne NEXT_PUBLIC_*, wstawiane do kodu klienta podczas builda. · exp: publicEnv, serverEnv
- `features.ts` – exp: FEATURE_STATUS_LABEL, FEATURE_GROUPS, getFeaturesWithStatus
- `globalSearch.ts` – exp: GLOBAL_SEARCH_MIN_CHARS, GLOBAL_SEARCH_LIMIT, GLOBAL_SEARCH_SOURCES
- `guideData.tsx` – exp: guideSections
- `limits.ts` – Limity danych i interfejsu widoczne dla użytkownika (ile czegoś można mieć, jak duży może być plik, ile pozycji pokazać). · exp: MAX_SHOPPING_LISTS, MAX_FAVORITE_STOPS, MAX_TRUSTED_USERS, MAX_MOODS, MAX_CATEGORIES, MAX_RECIPE_PRODUCTS, MAX_HABITS, MAX_VCARD_PROFILES, +80
- `modules.ts` – Menu aplikacji: kolejność grup (NAV_GROUPS) i pozycji. Test __tests__/config/navigation.test.ts pilnuje, żeby każdy widok był w menu, a grupy były spójne i w… · exp: NAVIGATION_BUTTONS, moduleForPath, isPathEnabled, normalizeDisabledModules, TOGGLEABLE_MODULES, BOTTOM_BAR, bottomBarFor, menuItemsFor, +1
- `noteColors.ts` – Kolory tła notatek. Klucze to wartości kolumny 'notes.bg_color' w bazie (historyczne nazwy klas Tailwinda) – nie zmieniaj ich. · exp: NOTE_COLORS, DEFAULT_NOTE_COLOR, noteColorClass
- `packing.ts` – exp: BACKPACK, SAFETY, SUITCASE
- `priority.ts` – exp: getPriorityColors
- `rssSources.ts` – exp: RSS_SOURCES, RSS_GROUPS, MAX_CUSTOM_FEEDS, defaultEnabledSources, resolveEnabledSources, normalizeCustomFeeds
- `server.ts` – Stałe wyłącznie serwerowe: limity zapytań, timeouty integracji, paginacja i nagłówki cache. Limity widoczne dla użytkownika są w config/limits.ts. · exp: RATE_LIMITS, RATE_LIMIT_REDIS_TIMEOUT_MS, RATE_LIMIT_MEMORY_MAX_KEYS, POLL_EDIT_TOKEN_HEADER, TURNSTILE, CACHE_CONTROL, TIMEOUTS_MS, SERVER_TTL_MS, +31
- `settingsSections.ts` – Spis podstron Ustawień ('/settings/<id>'): tytuł, ikona i opis na liście głównej oraz mapowanie dawnych kotwic '/settings#…' na podstrony. · exp: SETTINGS_GROUPS, SETTINGS_PAGES, legacySettingsHref
- `slack.ts` – Dawna kategoria systemowa zadań ze Slacka. Od 1.40 o synchronizacji decyduje powiązanie zadania z listą (slack_task_links / slack_task_targets), a zadania z… · exp: SLACK_API_BASE, SLACK_AUTHORIZE_URL, SLACK_STATE_COOKIE, SLACK_STATE_TTL_SECONDS, SLACK_USER_SCOPES, SLACK_REQUEST_TIMEOUT_MS, SLACK_ITEMS_PAGE_SIZE, SLACK_RATE_LIMIT_RETRIES, +16
- `storage.ts` – Wszystko, co aplikacja zapisuje w przeglądarce. Lista jest źródłem dla polityki prywatności (sekcja „Pliki cookie i pamięć przeglądarki”) i dla czyszczenia… · exp: OFFLINE_CACHE_DB, OFFLINE_CACHE_STORE, OFFLINE_CACHE_DB_VERSION, OFFLINE_QUEUE_DB, OFFLINE_QUEUE_STORE, OFFLINE_QUEUE_DB_VERSION, USER_LOCAL_STORAGE_KEYS, DEVICE_LOCAL_STORAGE_KEYS, +5
- `tasks.ts` – Kategoria zadań utworzonych z poczty (kategoria systemowa – zawsze dostępna). · exp: TASK_CATEGORIES, DEFAULT_TASK_CATEGORY, MEETING_POLL_TASK_CATEGORY, MAIL_TASK_CATEGORY, MEETING_POLL_TASK_TITLE, MEETING_POLL_TASK_PRIORITY
- `theme.mjs` – Ustawienia next-themes – wspólne dla _app (ThemeProvider) i next.config.mjs, który liczy z nich skrót SHA-256 skryptu motywu do CSP. · exp: THEME_PROVIDER_PROPS
- `timing.ts` – Czasy po stronie klienta: ponowienia, okna cofania, odświeżanie danych. Timeouty i TTL serwera – config/server.ts. · exp: RETRY_DELAY_MS, RETRY_MAX_ATTEMPTS, UNDO_WINDOW_MS, PENDING_DELETE_REPLAY_MS, FOCUS_HIGHLIGHT_MS, FOCUS_WAIT_MS, FOCUS_RETRY_MS, SEARCH_DEBOUNCE_MS, +19
- `userData.ts` – Rejestr wszystkich tabel z danymi użytkownika – jedno źródło dla eksportu danych (RODO art. 15 i 20) i usuwania konta (art. 17). · exp: USER_TABLES, MEETING_POLL_EXPORT_LABELS, MEETING_POLL_EXPORT_COLUMNS, SHARED_REFERENCES, EXPORT_BUCKET, USER_STORAGE_BUCKETS, ACCOUNT_DELETE_CONFIRMATION, EXPORT_FILE_PREFIX, +1
- `widgets.ts` – Rozwijane znaczniki planu dnia (nawyki, woda, nastrój): domyślnie zwinięte do ikony z wartością; ustawienie 'expanded_widgets' wskazuje te, które mają być… · exp: DASHBOARD_WIDGETS, normalizeExpandedWidgets

## e2e

- `api-access.spec.ts` – Endpointy z danymi użytkownika odrzucają wywołania bez sesji albo tokenu (zbudowana aplikacja, z proxy.ts).
- `public-pages.spec.ts` – Strony dostępne bez konta oraz przekierowanie z widoku wymagającego logowania.
- `pwa.spec.ts` – PWA: manifest, rejestracja service workera i zachowanie bez sieci.

## hooks

- `useAbortController.ts`
- `useAppStreak.ts` – db: app_usage_days
- `useBillsDue.ts` – Rachunki na dziś i zaległe dla obu briefingów. „Zaległy” znaczy: nie ma powiązanej płatności, więc wolno to stwierdzić tylko na świeżych danych.
- `useConfirmedMove.ts` – Wspólny przebieg przeniesienia na planie dnia i w widoku tygodnia: pytanie „Przenieść…?”, zapis bez własnego toastu (hook edycji pokazuje tylko błąd),…
- `useDashboardDnd.ts` – Przeciąganie na planie dnia: zadanie lub wydarzenie upuszczone na slot godzinowy dostaje nową godzinę (pytanie i „Cofnij” – useConfirmedMove). · exp: unplannedTaskDragId, isUnplannedTaskDrag, usePlanSensors, planCollision, followPointer, overlayStyle, PLAN_DND_ACCESSIBILITY, useDashboardDnd
- `useDataExport.ts` – Pobranie kopii wszystkich danych konta (/api/account/export) jako pliku JSON.
- `useDragAutoscroll.ts` – Extracted from DayView.tsx: while any drag is active, scrolls the window when the pointer nears the top/bottom edge so long day plans stay reachable during…
- `useDragSelectGrid.ts` – Zaznaczanie komórek siatki przeciąganiem – myszą, palcem i rysikiem. Na telefonie nie działało z trzech powodów: 1. · exp: dragCellStyle, useDragSelectGrid
- `useEnabledModules.ts` – Wyłączone moduły z ustawień użytkownika (SettingsProvider). Używane naraz przez pasek, menu, wyszukiwarkę i strażnika strony – wszystkie czytają ten sam stan,…
- `useEuroRate.ts`
- `useEveningChecklist.ts` – Lista kontrolna wieczornego briefingu: czy dzisiejszy dzień jest uzupełniony w każdym włączonym module. · db: work_logs, daily_habits, letters
- `useEventConflicts.ts` – Sprawdza na bieżąco, czy wpisywany termin nakłada się na inne wydarzenia. · exp: parseLocalInput, useEventConflicts · db: events
- `useFocusTarget.ts` – Otwarcie wpisu z adresu '?focus=<id>' (powiązania @/!/$, powiadomienia): po wczytaniu listy przewija do elementu 'id="item-<id>"', ustawia na nim fokus i na… · exp: focusElementId, focusItemElement, useFocusTarget
- `useHealthConsent.ts` – Zgoda na dane o zdrowiu ze Skrótów iOS (art. 9 ust. 2 lit. a RODO). Cofnięcie zgody usuwa zapisane dane (art. 7 ust.
- `useIncrementalList.ts` – Okienkowanie list o zmiennej wysokości elementu (siatka kart, układ kolumnowy): na starcie renderujemy jedną porcję, kolejne dochodzą dopiero wtedy, gdy…
- `useIntervalTraining.ts`
- `useIsClient.ts` – Wartości dostępne tylko w przeglądarce bez efektu ustawiającego stan po zamontowaniu (useSyncExternalStore: na serwerze i przy hydratacji wartość serwerowa,… · exp: useIsClient, useOrigin
- `useKeepFieldVisible.ts` – Zabezpieczenie dla iOS (PWA): przy otwartej klawiaturze WebKit potrafi po wpisaniu znaku przewinąć stronę tak, że edytowane pole znika z ekranu. · exp: isOutOfView, useKeepFieldVisible
- `useLatestRef.ts` – Ref z najnowszą wartością – dla callbacków, które nie powinny zmieniać tożsamości przy każdej zmianie danych.
- `useLoadFailure.ts` – Nieudane pobranie danych widoku: zapytanie zakończyło się błędem i nie ma nawet kopii w pamięci. Bez tego pusta lista wyglądałaby jak brak wpisów.
- `useMail.ts` – Dane modułu poczty przez TanStack Query (jak pozostałe moduły): deduplikacja żądań i cache w pamięci. · exp: MAIL_KEYS, useMailClient, useMailAccounts, useMailMessages, useMailMessagesOfAccounts, useMailMessage, useMailForwarding, useMailInbox, +1
- `useMailActions.ts` – Akcje strony /mail (łączenie, odłączanie, usuwanie, przekierowania) – poza komponentem strony.
- `useMeetingPollStats.ts` – Obliczenia wyników ankiety terminów (liczba osób w każdym terminie, najlepsze przedziały, dostępność wybranej osoby i zaznaczenia) oraz lista kalendarzy do… · exp: useMeetingPollStats, useCalendarOptions · db: connected_calendars
- `useMoodConsent.ts` – Wyraźna zgoda na zapis nastroju (art. 9 ust. 2 lit. a RODO – nastrój może ujawniać informacje o zdrowiu). · db: mood_entries
- `useNews.ts` – Wiadomości z kanałów RSS (TanStack Query – powrót na stronę nie pobiera ich od nowa). · exp: useNews, checkCustomFeed
- `useNotificationNavigation.ts` – Kliknięcie powiadomienia, gdy aplikacja jest już otwarta: service worker przesyła adres wpisu, a przejście robi router (bez przeładowania strony;…
- `useNow.ts` – Bieżący czas jako stan zewnętrzny (useSyncExternalStore) – render pozostaje czysty (bez new Date() w trakcie renderu), a komponent odświeża się co…
- `useOccurrenceScope.ts` – Zakres wyjątku terminu przy wydarzeniu współdzielonym: wyjątek może obowiązywać tylko autora albo obie strony.
- `usePlanByHour.ts` – Extracted from DayView.tsx: builds the hour -> plan-items map that DailyPlan renders, and (for today only) trims hours that are fully in the past with nothing…
- `usePublicMeetingPoll.ts`
- `usePublicSignup.ts` – Publiczny formularz zapisów: zajętość slotów (odświeżana po powrocie do karty i po błędzie „termin zajęty”) oraz wysłanie zapisu.
- `useQueryState.ts` – Dane z bazy przez TanStack Query z możliwością lokalnych (optymistycznych) zmian: 'setData' zapisuje wprost do pamięci zapytania, więc wszystkie komponenty z…
- `useQuickAction.ts`
- `useReportTemplate.ts` – Szablony PDF protokołów (do 5) zapisane w ustawieniach + operacje na plikach w Storage. Każda zmiana zapisuje się od razu. · exp: useReportTemplates
- `useResponsive.ts` – Czy ekran jest węższy niż 'breakpoint' (domyślnie telefon). Przy hydratacji zwraca wartość z serwera (false), a dopiero potem prawdziwą – odczyt szerokości w…
- `useRetry.ts`
- `useSharedListNotifier.ts` – Powiadomienia o zmianach na wspólnej liście. Każda zmiana (dodanie, usunięcie pozycji) trafia do bufora listy; gdy przez SHARED_LIST_NOTIFY_DELAY_MS nie ma…
- `useTaskCategories.ts` – Kategorie zadań i ich kolory – z ustawień użytkownika (SettingsProvider), więc zmiana w Ustawieniach jest od razu widoczna w formularzach i na liście. · exp: useTaskCategories, useCategoryColors, applyTaskCategoryRenames · db: tasks, events
- `useTimer.ts` – exp: engineReducer, useTimerEngine
- `useUndoableDelete.ts` – Usuwanie w całej aplikacji: pytanie o potwierdzenie, zniknięcie wiersza z ekranu, toast z „Cofnij” i dopiero po oknie na cofnięcie – usunięcie z bazy…
- `useWeather.ts` – Prognoza i jakość powietrza (Open-Meteo) dla bieżącej lokalizacji.
- `useWeekDnd.ts` – Przeciąganie w widoku tygodnia: zadanie lub wydarzenie upuszczone na kolumnę innego dnia dostaje nowy termin (godzina i czas trwania bez zmian,… · exp: weekTaskDragId, weekEventDragId, useWeekDnd

## hooks/db

- `useBudgetCategories.ts` – db: budget_categories
- `useBudgetSummary.ts` – Zaplanowane wydatki: terminy rachunków stałych od dziś do końca roku, z pominięciem miesięcy, w których rachunek ma już powiązaną płatność. · exp: plannedBillRows, useBudgetSummary · db: transactions
- `useCalendarProviders.ts` – Dostawca kalendarza, z którym powiązane jest wydarzenie (events.calendar_id → connected_calendars). · db: connected_calendars
- `useConnectedCalendars.ts` – exp: fetchProviderCalendars, useConnectedCalendars · db: connected_calendars, events
- `useCrudResource.ts`
- `useDailyHabits.ts` – db: daily_habits
- `useDailyOverrides.ts` – db: daily_overrides
- `useDaySchemaChoice.ts` – Ręczny wybór schematu na konkretny dzień (tabela day_schema_choices). · db: day_schema_choices, daily_overrides
- `useDaySchemas.ts`
- `useEventOverrides.ts` – Wyjątki pojedynczych terminów serii (tabela event_overrides): przeniesienie albo odwołanie jednego wystąpienia nie rusza reguły, więc kolejne terminy wypadają… · db: event_overrides
- `useEvents.ts` – Kalendarz zewnętrzny odmówił usunięcia – wydarzenie zostaje także w aplikacji. · exp: useVirtualBirthdayEvents, useEvents · db: people, events
- `useFinance.ts` – Dane Finansów: profile, rachunki stałe i transakcje. Zmiany zapisują się od razu (optymistycznie), a błędy cofają stan i pokazują komunikat. · exp: useFinanceProfiles, useRecurringBills, useTransactions, useCategoryNameMap · db: finance_profiles, recurring_bills, tasks, transactions
- `useHealthData.ts` – Dane o zdrowiu (Skróty iOS i wpisy ręczne): dzień (kroki), treningi, rejestr tętna, fazy snu. · exp: useHealthDays, useHealthWorkouts, useHeartRateDay, useSleepNight, useWorkoutMutations · db: health_daily, health_workouts, health_heart_rate, health_sleep_segments
- `useLastCsvImport.ts` – Data ostatniego importu wyciągu (transakcje z source = "csv"). · db: transactions
- `useLetterCases.ts` – Sprawy z rejestru pism: odczyt, łączenie i zapis sygnatur obcych (po nich synchronizacja z Gmailem rozpoznaje sprawę). · db: letter_cases · rpc: merge_letter_cases
- `useLetters.ts` – db: letter_attachments, letters
- `useMeetingPollBookings.ts` – Zapisy uczestników w ankiecie zapisów – odczyt i usuwanie przez sesję organizatora (RLS: tylko właściciel ankiety). · db: meeting_poll_bookings
- `useMeetingPolls.ts` – db: meeting_polls, meeting_poll_dates, tasks, meeting_poll_responses, meeting_poll_availabilities
- `useMoods.ts` – db: mood_entries
- `useMovies.ts`
- `useMovieShares.ts` – Filmy z listy udostępnionej przez inną osobę – bez notatek, postępu i dat obejrzenia. · exp: useSharedMovies
- `useNotes.ts`
- `usePeople.ts`
- `useProductPrices.ts` – Katalog cen produktów użytkownika, zapamiętane dopasowania nazw z paragonów i zapis zatwierdzonego importu. · db: product_prices, receipt_aliases, imported_receipts
- `useProfiles.ts` – Wizytówki (vcard_profiles) – na wspólnym useCrudResource: optymistyczne zmiany, ponowienia i kopia offline jak w pozostałych modułach.
- `usePushNotifications.ts` – db: push_subscriptions
- `useQuickNotes.ts` – Szybkie notatki użytkownika. Notatki dodane Skrótem pojawiają się po powrocie do aplikacji: odświeżamy listę, gdy karta znów staje się widoczna. · db: quick_notes
- `useRecipes.ts` – db: products
- `useRecurringTaskPreviews.ts` – Zadania cykliczne użytkownika (niezależnie od terminu i statusu – zrobione, czekające na przesunięcie terminu też) i ich przyszłe wystąpienia w zakresie dat. · db: tasks
- `useRecurringTasks.ts` – Wzorce zadań cyklicznych (wiersze tasks z is_recurring = true), własne i udostępnione. · exp: RECURRING_TASKS_KEY, useRecurringTasks · db: tasks
- `useReports.ts`
- `useSettings.ts` – Dostęp do ustawień użytkownika z SettingsProvider (providers/SettingsProvider.tsx). Wszystkie komponenty dzielą jeden stan i jedno zapytanie do bazy.
- `useSharing.ts` – Udostępnianie filmów, przepisów i notatek tylko do odczytu (tabela content_shares): komu udostępniam, kto udostępnia mnie, wybór oglądanej listy oraz jej treść… · exp: useSharing, useSharedContent · db: content_shares
- `useShoppingLists.ts` – db: shopping_lists
- `useSlackListOptions.ts` – exp: useSlackListOptions, setSlackTaskTarget
- `useSlackTasks.ts` – exp: useSlackTasks, triggerSlackSync
- `useStreaks.ts` – Kamień milowy serii na dany dzień (miesięcznice, pełne lata, setki dni i wybrane liczby) albo "". · exp: getMilestoneMessage, useStreaks
- `useTasks.ts` – Wynik usuwania: całe zadanie, tylko bieżący termin serii albo rezygnacja. · db: tasks
- `useTrains.ts` – Podział na pociągi bieżące (w oknie odpytywania PKP PLK), nadchodzące (przed oknem) i odbyte (po oknie). · exp: splitTrains, useTrains, useTrainsForDate, useTrainStatus, useTrainPlanStatus · db: user_trains, tasks
- `useTrainsForYear.ts` – Przejazdy z jednego roku (podsumowanie roku) oraz znane długości relacji ze wszystkich lat – bilet z inną datą tak samo dobrze opisuje długość trasy, więc… · db: user_trains
- `useTransport.ts` – db: stops
- `useWorkLogs.ts`
- `useYearActivity.ts` – Wpisy z jednego roku dla sekcji podsumowania: zadania, nawyki i czas pracy. · db: tasks, daily_habits, work_logs
- `useYearCounts.ts` – Liczby wpisów w roku dla modułów bez własnej sekcji podsumowania (lib/yearSummary/counts.ts).
- `useYearExtras.ts` – Dane jednego roku dla sekcji podsumowania dołożonych obok zadań i finansów: pisma, kalendarz, zdrowie, nastrój, filmy i postępy. · db: letters, events, health_daily, mood_entries, movies, streaks

## lib

- `abortUtils.ts` – exp: isAbortError, createAbortError
- `amountUtils.ts` – Kwota po polsku: przecinek dziesiętny, bez waluty („2630,00”). · exp: isValidAmountInput, parseAmountInput, formatAmount, parseAmount, toAmountInput
- `appStreak.ts` – exp: computeStreak
- `availability.ts` – Kalendarze niedostępności: z wydarzeń trwających co najmniej dobę wyliczamy zakresy dni, na które trzeba wysłać wpis „Nieobecność”, i porównujemy je z wpisami… · exp: ABSENCE_TITLE, shiftDay, absenceRanges, planBlocks, exclusiveEnd
- `billSort.ts` – Sortowanie i filtr kategorii w Finansach (transakcje i rachunki cykliczne). · exp: BILL_SORT_OPTIONS, DEFAULT_BILL_SORT, NO_CATEGORY, resolveBillSort, sortByBillOrder, matchesCategory, categoryCounts
- `billSplit.ts` – Podział kosztów między dwie osoby i tekst podziału do wysłania (schowek, udostępnianie, e-mail). · exp: BILL_SPLIT_SUBJECT, formatBillSplit, buildMailtoHref, splitBill
- `budgetUtils.ts` – exp: calculateExpectedYearlyLimit, propagateMonthlyLimits
- `bulkEvents.ts` – Masowe dodawanie wydarzeń z wklejonej listy. Każda linia to wydarzenie: data albo zakres dat (formaty jak w zjazdyParser), opcjonalnie godziny („10:00–12:00”… · exp: parseBulkEvents, eventEndTime
- `calendarExport.ts` – Przeniesienie edycji lub usunięcia wydarzenia z aplikacji do powiązanego kalendarza zewnętrznego. · exp: calendarTargetLabel, exportEventToCalendar, syncLinkedEventChange, syncLinkedOccurrenceChange · db: connected_calendars
- `calendarFeed.ts` – Kanał kalendarza (.ics, subskrypcja WebCal): wydarzenia (z wystąpieniami cyklicznymi), zadania z terminem i rutyny planu dnia. · exp: escapeIcsText, foldLine, buildCalendarFeed, feedRange
- `categoryColors.ts` – Kolory kategorii. Paleta jest zamknięta (bez dowolnego HEX-a), bo na pasku wydarzenia w kalendarzu leży biały tekst: każdy kolor ma kontrast co najmniej 4.5:1… · exp: CATEGORY_PALETTE, isPaletteColor, paletteColorName, normalizeCategoryColors, remapCategoryColors
- `cn.ts` – Combines conditional classes (clsx) and resolves conflicting Tailwind utilities in favor of the last one (tailwind-merge) - e.g.
- `contrast.ts` – Kontrast kolorów wg WCAG 2.x – do wyboru koloru tekstu na tle wybranym przez użytkownika (nastroje, kategorie) i do testów tokenów motywu. · exp: contrastRatio, readableTextColor
- `csvUtils.ts` – exp: readFileAsText, processCsvText
- `currency.ts` – Waluty wpisów finansowych. Kwota jest przechowywana w walucie wpisu ('amount' + 'currency'), a obok niej równowartość w złotych ('amount_pln') – to ona wchodzi… · exp: CURRENCIES, DEFAULT_CURRENCY, toCurrency, currencyInText, toPln, plnValue, sumByCurrency, formatMoney, +1
- `dailyBrief.ts` – Briefing dnia – logika bez dostępu do bazy: kiedy pokazać kartę (od godziny z ustawień do zamknięcia przez użytkownika, tylko tego dnia) i które rachunki są… · exp: appTimeHm, briefVisibility, eveningParts, billsDue, eventTimeLabel, BRIEF_CHECKLIST_ITEMS, isChecklistItemOn, briefChecklist, +1
- `dateUtils.ts` – Data po polsku: dd.MM.rrrr. Przyjmuje „yyyy-MM-dd” (także z godziną) albo Date; inny tekst zwraca bez zmian. · exp: formatDatePl, formatTime, localDateTimeToISO, parseEventDate, dateToTimestamp, eventSpansDate, APP_TIME_ZONE, getAppDate, +3
- `daySchemas.ts` – Kilka schematów może obejmować ten sam dzień tygodnia (np. „Zwykły czwartek” i „Czwartek z warsztatem”). · exp: schemasForWeekday, defaultSchemaFor, resolveActiveSchema, sortSchemas, uniqueCopyName, buildSchemaCopy
- `deleteJobs.ts` – Usunięcie zapisane jako dane (nie funkcja): po oknie na „Cofnij” wykonuje je ta karta, a gdy aplikacja została zamknięta lub zabrakło sieci – następne… · exp: RemoteCalendarError, runDeleteJob, finishDeleteJob · rpc: leave_shared_shopping_list
- `deleteQuestion.ts` – Pytanie o usunięcie z nazwą wpisu: „Usunąć „Faktura za grudzień”?”. Długa nazwa jest skracana, a cudzysłów w niej zamieniany na wewnętrzny.
- `demoTour.ts` – Dane przewodnika demo: kroki po funkcjach budowane z FEATURE_GROUPS (jedno źródło prawdy z /start i /guide) oraz krótka instrukcja pierwszych kroków dla nowego… · exp: DEMO_QUICK_START, buildDemoSteps, tryHref
- `edgeFunctions.ts` – Jedno miejsce wywoływania Edge Functions z przeglądarki: zawsze przez 'supabase.functions.invoke' (adres projektu, klucz publiczny i token sesji dokleja klient… · exp: invokeEdgeFunction
- `energy.ts` – Tryb energii: poziom wybierany na dany dzień zawęża widok planu (zadania do ustalonego priorytetu, opcjonalnie bez rutyn). · exp: ENERGY_LEVELS, DEFAULT_ENERGY_PROFILES, normalizeEnergyProfiles, activeEnergy, filterByEnergy
- `errorReport.ts` – Wysyła błędy aplikacji do tabeli 'errors' przez Edge Function 'log-error'. Działa poza kontekstem React (także w ErrorBoundary i globalnych handlerach). · exp: errorMessageOf, redactMessage, reportError, installGlobalErrorHandlers
- `errors.ts` – Akcja wymaga zalogowania, a sesji nie ma (np. wygasła w innej karcie). · exp: NotSignedInError
- `errorUtils.ts` – exp: getErrorMessage, getPostgresErrorCode
- `eurRates.ts` – Kursy EUR/PLN po stronie przeglądarki: pytanie idzie do /api/finance/eur-rate (serwer trzyma wyniki w pamięci i odpytuje NBP), bo kwota w euro bez kursu nie… · exp: fetchEurRates, toPlnByDate
- `eventConflicts.ts` – Wykrywanie nakładających się terminów. Zasady: - kolizja to część wspólna dwóch wydarzeń z godziną (stykające się, np. · exp: isAllDayEvent, rangesOverlap, findConflicts, overlappingEventIds, formatConflictRange
- `eventTimes.ts` – exp: LOCAL_DATE_FORMAT, QUICK_EVENT_DURATIONS, addMinutesToLocal, durationBetween, defaultTimedStart
- `eventUtils.ts` – Reguła wydarzenia: nowe pole 'recurrence', a przy starszych wpisach – 'repeat'. · exp: eventRule, OCCURRENCE_OVERRIDE_WINDOW_DAYS, seriesOccurrence, expandRepeatingEvents, getEventsForDay
- `finance.ts` – Logika finansów bez dostępu do bazy (łatwa do testowania): - terminy rachunków stałych (ten sam silnik reguł co zadania i wydarzenia), - prognoza rachunków na… · exp: billOccurrences, nextBillDue, monthRange, nextMonthKey, forecastMonth, billMonthStatus, merchantKey, suggestBillLink, +8
- `financeDedup.ts` – Rozpoznawanie transakcji, które już są w aplikacji, przy imporcie wyciągu z banku. · exp: DEDUP_DATE_WINDOW_DAYS, normalizeMerchant, sameMerchant, isSameTransaction, splitByDuplicates
- `financeShortcut.ts` – Treść żądania z automatyzacji Skrótów iOS „Transakcja” (Apple Pay): kwota, waluta i nazwa sprzedawcy. · exp: parseAmount, parseFinanceShortcutPayload
- `fonts.ts` – Jedyny krój aplikacji. Klasa 'variable' trafia na <html> (pages/_document.tsx), więc zmienna --font-atkinson jest dostępna w całym dokumencie, także w oknach i… · exp: atkinson
- `habits.ts` – Własne nawyki: do 8, każdy z nazwą i ikoną. Dawne 8 stałych nawyków (kolumny pills…duolingo i przełączniki habit_*) to teraz po prostu domyślna lista – ich… · exp: HABIT_ICON_NAMES, LEGACY_HABITS, isLegacyHabitId, normalizeHabits, resolveHabits, isHabitDone, newHabitId
- `holidays.ts` – exp: getPolishHolidays
- `icsGenerator.ts` – Eksport pojedynczego wydarzenia do pliku .ics. · exp: buildSingleEventICS, generateSingleEventICS
- `imgUtils.ts` – exp: useImages · db: avatars
- `legalDeadlines.ts` – Obliczanie terminów ustawowych: art. 57 KPA (tak samo art. 123 KPK). · exp: isNonWorkingDay, nextWorkingDay, rawTermEnd, termEnd, describeTerm
- `letterArchive.ts` – Pakowanie plików pisma do jednego archiwum ZIP: jeden katalog o nazwie sygnatury, w nim podfoldery „pismo” i „odpowiedz” z numerowanymi plikami PDF. · exp: safeName, archiveEntryPaths, buildLetterArchive, archiveFileName, downloadBlob
- `letterCases.ts` – Sprawy i numerowanie pism w ich ramach. Sygnatura należy do sprawy (1.12.2026.U), a każde pismo w niej dostaje przyrostek z numerem kolejnym (-1, -2),… · exp: letterSignature, nextItemNumber, caseSignatureOf, signatureFromSubject, caseByExternalRef, isAutoReplySubject, isSenderAllowed, groupLettersByCase, +5
- `letterRecipients.ts` – Podpowiedzi adresatów pism: lista już użytych, od najczęstszych, filtrowana po dowolnym fragmencie bez względu na wielkość liter i polskie znaki. · exp: usedRecipients, matchRecipients
- `letterTemplates.ts` – exp: generateLetterBody
- `letterTerms.ts` – Terminy odpowiedzi na pisma: warianty z RESPONSE_TERMS i data końca terminu wg art. 57 KPA (lib/legalDeadlines.ts). · exp: responseTermsFor, suggestResponseDate, termStart
- `localUserData.ts` – Usuwa z przeglądarki wszystko, co dotyczy zalogowanego konta: kopię danych offline, kolejkę niewysłanych zapisów, pamięć service workera i klucze localStorage… · exp: clearLocalUserData
- `locationUtils.ts` – exp: setGpsCookie, requestSmartLocation
- `meetingLinks.ts` – Linki do spotkań online (Teams, Google Meet, Zoom, Webex, Whereby, Jitsi) w wydarzeniach. · exp: meetingProvider, findMeetingLinks, meetingPlace, eventMeetingLink
- `meetingPollDeadline.ts` – exp: pollAutoCloseAt, effectivePollStatus
- `meetingPollGrid.ts` – Koniec przedziału; w odróżnieniu od addMinutesToTime nie zawija północy („24:00” zamiast „00:00”). · exp: generateTimeSlots, slotKey, buildAllowedSlotSet, slotEndTime, formatDurationMinutes, formatPollDay, nextWorkingDays, contiguousRanges, +2
- `meetingPollResults.ts` – Agregacja wyników ankiety dla osoby uczestniczącej: ile osób zaznaczyło każdy termin. · exp: summarizeResponses, isRespondentResults
- `meetingPollSignup.ts` – Ankiety w trybie zapisów: walidacja zapisu, komunikaty błędów funkcji bazy, siatka slotów z zajętością, grupowanie zapisów i eksport CSV dla organizatora. · exp: SIGNUP_CONSENT_VERSION, MAX_BOOKING_SLOTS, validateBookingPayload, personKey, bookingFailure, buildSignupDays, countBySlot, groupBookings, +2
- `mentions.ts` – Powiązania encji w treści: @Osoba, !Zadanie, $Rachunek, #Wydarzenie. · exp: MENTION_SIGILS, SIGIL_OF, tokenFromName, findMentions, splitMentions, toObsidianLinks, fromObsidianLinks, obsidianTag
- `mentionTargets.ts` – Rozwiązanie powiązania (@Osoba, !Zadanie, $Rachunek, #Wydarzenie) na identyfikator wpisu i stronę modułu. · exp: MENTION_HREF, MENTION_LABEL, pickCandidate, resolveMention, mentionToken, suggestMentions · db: tasks, people, events, recurring_bills, transactions
- `mentionTrigger.ts` – Wykrywanie wpisywanego powiązania przed kursorem (@ ! $ #) i wstawianie wybranej podpowiedzi. · exp: findTrigger, applySuggestion
- `moviePlatforms.ts` – Platformy dostępności filmu trzymamy jako tablicę ('movies.platforms'), a w formularzu wpisuje się je po przecinku. · exp: parsePlatforms, formatPlatforms, hasPlatform, platformOptions
- `networkError.ts` – Jeden komunikat o braku sieci w całej aplikacji: toasty (ToastProvider) i bloki błędu (ErrorState). · exp: OFFLINE_MESSAGE, LOAD_FAILURES_MESSAGE, isLoadFailure, isNetworkError, errorMessage
- `newsFilter.ts` – Odsiew wpisów RSS, które nie są świeżymi wiadomościami. Kanały potrafią trzymać w pliku pozycje sprzed miesięcy, a kanały wydarzeń (np. · exp: NEWS_MAX_AGE_DAYS, NEWS_MAX_FUTURE_DAYS, itemAgeDays, recentItems, byNewest, headlinesFromDistinctSources
- `noteEditing.ts` – exp: applyBold, toggleListPrefix, continueListOnEnter, handleListContinuation
- `noteFormatting.tsx` – 'mentions: false' – treść spoza aplikacji (poczta): znaki @/!/$ zostają zwykłym tekstem. · exp: renderNoteLineContent, parseNoteLine, groupNoteLines, linkifyText
- `notesUtils.ts` – Normalizes one raw textarea line before it's stored as a note item: trims whitespace and adds an https:// scheme when the whole line is a bare domain (e.g. · exp: filterNotes, getNoteTitles, normalizeNoteLine
- `objectUtils.ts` – Kopia obiektu bez wskazanych kluczy. Zastępuje destrukturyzację w stylu 'const { id: _id, ...rest } = obj', która zostawiała nieużywane zmienne. · exp: omit
- `obsidianLetters.ts` – Pisma z Obsidiana (wtyczka „Zeszyt – pisma”) ↔ tabela letters. Czyste funkcje bez bazy: walidacja danych z wtyczki, wiersz do zapisu, termin odpowiedzi (art. · exp: isValidDay, readLetterCreate, readLetterPatch, toObsidianLetter, looksLikePdf
- `obsidianTasks.ts` – Zadania z Obsidiana (format wtyczki Tasks) → wiersze tabeli tasks, oraz plan dnia → Markdown dla notatki dziennej. · exp: parseTaskLine, readObsidianTasks, taskToLine, dayPlanMarkdown
- `offlineCache.ts` – Ostatnio pobrane listy (zadania, notatki…) w IndexedDB, żeby aplikacja pokazywała dane bez sieci. · exp: readCache, writeCache, clearOfflineCache
- `offlineQueue.ts` – Zapisy wykonane bez sieci. Każdy wpis pamięta właściciela (id użytkownika): wysyłamy wyłącznie wpisy zalogowanej osoby, w kolejności dodania, po odzyskaniu… · exp: isOffline, enqueueInsert, flushQueue, clearQueue
- `pendingDeletes.ts` – Usunięcia z oknem na „Cofnij”: wiersz znika z ekranu od razu, a z bazy dopiero po UNDO_WINDOW_MS. · exp: flushPendingDeletes, schedulePendingDelete, cancelPendingDelete, replayStoredDeletes, clearPendingDeletes, taskDeleteKey, withoutDeleted, pruneDeleted
- `planGaps.ts` – Grupowanie godzin planu dnia: co najmniej dwie kolejne puste godziny tworzą jedną przerwę („wolne”). · exp: planRows
- `pomodoro.ts` – Stan licznika Pomodoro: skupienie i przerwa na zmianę, każda faza uruchamiana ręcznie. Reducer zamiast kilku efektów reagujących na stan. · exp: pomodoroReducer
- `postgrestFilters.ts` – Bezpieczne składanie filtrów PostgREST. Wartości wstawiane do '.or()' i do wzorców 'ilike' są walidowane albo escapowane, żeby dane wejściowe nie mogły zmienić… · exp: InvalidFilterValueError, assertUuid, ownedOrSharedFilter, quotedIsoTimestamp, escapeLikePattern, containsPattern
- `pushKeys.ts` – Czy subskrypcja push przeglądarki została utworzona z bieżącym kluczem VAPID. · exp: subscriptionMatchesVapidKey
- `pushTestResult.ts` – Opis wyniku testowego powiadomienia dla użytkownika. Przycisk testu ma służyć do diagnozy, więc rozróżniamy trzy przypadki zamiast jednego „wysłano (0 / 0)”. · exp: describePushHttpError, describePushTestResult
- `queryClient.ts` – Klient TanStack Query – wspólna pamięć podręczna zapytań do bazy. · exp: getQueryClient, clearQueryCache
- `queryPersister.ts` – Zapis pamięci TanStack Query w IndexedDB (jedna warstwa pamięci podręcznej zamiast osobnej kopii list). · exp: shouldPersistQuery, queryPersister
- `queuedTask.ts` – Zadanie dodane bez sieci: ma tymczasowe id i czeka w kolejce offline, więc nie da się jeszcze nic do niego dowiązać. · exp: TEMP_ID_PREFIX, isQueuedTask
- `quickNotes.ts` – Komunikat, gdy baza odrzuci notatkę (trigger limitu lub ograniczenie długości, kod 23514). Ten sam w aplikacji i w odpowiedzi dla Skrótów Siri. · exp: QUICK_NOTES_LIMIT_MESSAGE, stripBullet, splitQuickNoteText, readQuickNoteText
- `recipeUtils.ts` – Przycina, skraca zbyt długie i usuwa duplikaty (bez względu na wielkość liter). · exp: normalizeProducts, hasProduct, collectProducts, normalizeIngredients, normalizeRecipe, isRecipeValid, sortRecipes, filterRecipes
- `redirect.ts` – Bezpieczna ścieżka przekierowania po logowaniu: tylko ścieżka w obrębie aplikacji (zaczyna się od jednego „/”), bez schematu, hosta i ukośników wstecznych. · exp: safeRedirectPath
- `rejectShared.ts` – Odrzucenie udostępnionego zadania albo wydarzenia przez odbiorcę: znika z jego widoków, a właściciel widzi w opisie „Odrzucone przez: <e-mail>”. · exp: rejectSharedItem · rpc: reject_shared_item
- `reportColors.ts` – Kolory PDF protokołu wyprowadzone z jednego koloru nagłówków wybranego przez użytkownika: nagłówki i numeracja w tym kolorze, tekst prawie czarny z odrobiną… · exp: isHexColor, mix, contrastOnWhite, ensureReadable, derivePalette
- `reportExport.ts` – Eksport protokołu ze spotkania do Markdown i PDF. Oba formaty mają tę samą, dotychczasową kolejność sekcji: nagłówek (temat, data) → agenda → obecni… · exp: formatReportDate, reportAgenda, reportParticipants, reportTasks, reportFileName, buildReportMarkdown, TEMPLATE_FONT_NAMES, resolveReportFonts, +5
- `reportTemplate.ts` – Szablon PDF protokołów: własne czcionki (tytuł, nagłówki, treść) i logo papieru firmowego. · exp: REPORT_TEMPLATE_BUCKET, LOGO_WIDTH_RANGE, FONT_ROLES, detectFontKind, detectImageKind, clampLogoWidth, normalizeReportTemplate, normalizeTemplateSet, +8
- `reportToTasks.ts` – Zadania z protokołu → zadania w aplikacji. Każde utworzone zadanie zapisuje swój identyfikator w protokole (tasks[i].app_task_id), więc nie da się go dodać… · exp: reportTaskChoices, toAppTask, withAppTaskIds
- `sanitize.ts` – Validates a meeting-poll finalize slot coming straight from the request body before it's interpolated into an 'events' insert (date/time were previously… · exp: sanitizeHref, sanitizeJsonLd, validateEmail, validateSlot, validateFinalizeSlot
- `serviceWorker.ts` – Jedno miejsce rejestracji service workera. W trybie deweloperskim (next dev) service worker jest domyślnie wyłączony (w produkcji i testach – włączony): serwer… · exp: SERVICE_WORKER_DISABLED_MESSAGE, registerServiceWorker, checkForServiceWorkerUpdate
- `settings.ts` – Zamiana wiersza 'settings' z bazy na obiekt ustawień (wartości domyślne, normalizacja pól JSON). Bez Reacta – używane przez SettingsProvider i testy. · exp: normalizeHours, settingsFromRow
- `share.tsx` – Udostępnianie: opis „Udostępniono / Od”, odczyt adresów powiązanych osób i id zaufanej osoby po adresie. · exp: ShareNotAllowedError, shareErrorMessage, fetchEmails, getEmailById, resolveSharedEmails, getUserIdByEmail · rpc: get_related_emails, get_trusted_user_id
- `sharedListChanges.ts` – Zmiany pozycji wspólnej listy zbierane do jednego powiadomienia: różnica między dwoma stanami listy, scalanie kolejnych zmian (dodanie i usunięcie tej samej… · exp: MAX_NOTIFY_LABELS, diffElements, mergeChange, toPayload
- `shares.ts` – Udostępnianie: czy istniejące udostępnienie obejmuje daną treść i kto udostępnił swoją listę. · exp: shareCovers, sharingPeople
- `stopGroupKeys.ts` – Starsza wersja funkcji 'transport-departures' nie zwraca pola 'key'. Bez niego ulubione nie pasują do żadnej grupy, a React dostaje zduplikowane klucze. · exp: withFavoriteKeys, withNearbyKeys
- `taskCategories.ts` – Kategorie zadań: użytkownik ustala własną listę w Ustawieniach (kolumna settings.task_categories). · exp: SYSTEM_TASK_CATEGORIES, DEFAULT_USER_TASK_CATEGORIES, resolveUserTaskCategories, taskCategoryOptions, defaultTaskCategory, normalizeTaskCategoryName, validateTaskCategoryName
- `taskOccurrences.ts` – Podgląd przyszłych wystąpień zadań cyklicznych. Zadanie cykliczne to jeden wiersz z bieżącym terminem – kolejne wystąpienia liczymy tym samym silnikiem reguł… · exp: projectTaskOccurrences, groupPreviewsByDate
- `taskRecurrence.ts` – Pola zadania cyklicznego. Nowa reguła trafia do 'recurrence'; stare pola (repeat_days, recurring_until) wypełniamy zgodnie z nią, żeby starsze miejsca w kodzie… · exp: taskRecurrenceFields, taskAnchor, taskRule, nextTaskOccurrence
- `taskReminders.ts` – Przypomnienia o zadaniu (tabela task_reminders). W formularzu trzymamy je jako wartości pola datetime-local („2026-10-12T09:00”), ale TA WARTOŚĆ JEST ZAWSZE… · exp: warsawDateTimeToUTC, toLocalInput, reminderPresets, validateReminders, fetchPendingReminders, replacePendingReminders · db: task_reminders
- `taskRollover.ts` – Przesuwanie niewykonanych zadań z minionych dni na dzień dzisiejszy. · exp: rolloverStamp, groupByDueDate, rolloverMessage
- `text.ts` – Liniowe operacje na tekście zamiast wyrażeń regularnych z nawracaniem (np. · exp: trimWhere, trimChars, isSimpleEmail
- `themeScriptHash.mjs` – Skrót SHA-256 skryptu, który next-themes wstawia w treść strony (ustawia motyw przed pierwszym renderem).
- `ticketDistances.ts` – Kilometraż odcinków biletów z przesiadką: bilet podaje tylko sumę dla całej trasy. · exp: fillLegDistances
- `ticketParser.ts` – Odczyt biletu PKP Intercity z tekstu PDF (pdf-parse): stacje, data, godzina, pociąg, wagon, miejsce, kilometry. Bilet z przesiadką ma kilka odcinków („1. · exp: extractStationNames, extractRoute, parseTicketData, parseTicketLegs, ticketDateToIso
- `timeContext.ts` – exp: getTimeContext
- `tmdb.ts` – Zamienia wyniki /search/multi na wspólny kształt; pomija osoby i nieznane typy. · exp: translateSeriesStatus, isSafePosterPath, posterUrl, normalizeSearchResults, extractPolishProviders, extractExtraProviders, extractProviders, buildMovieData, +2
- `trainCompensation.ts` – Zadanie przypominające o wniosku o odszkodowanie za opóźniony pociąg. · exp: qualifiesForCompensation, compensationTaskTitle, compensationTaskDueDate
- `trainPlan.ts` – Okno odpytywania PKP PLK: od 3 h przed planowym odjazdem ze stacji początkowej do 3 h po planowym przyjeździe do stacji docelowej. · exp: plannedDeparture, formatHm, planHourKey, expectedDeparture, trainStatusWindow, trainTimePhase, isStatusRelevant, relativeDeparture, +6
- `trainPunctuality.ts` – Jeden opis punktualności pociągu dla planu dnia i widoku „Pociągi” – te same znaki i ta sama ocena. · exp: describeFinalPunctuality, describeTrainPunctuality
- `trainRoute.ts` – 4 – ta sama nazwa, 3 – jedna jest początkiem drugiej, 2 – zawiera, 0 – brak. · exp: normalizeStationName, stationMatchScore, resolveRouteStations
- `trainRouteMatch.ts` – Dopasowanie pociągu z biletu do kursu w rozkładzie PKP PLK. Pociągi międzynarodowe mają dwa numery (np. · exp: toHm, findRouteByDeparture, matchRoute
- `trainStatusDetails.ts` – exp: buildStationDetails
- `trainTicketUtils.ts` – Dane odczytane z biletu PDF; 'missing' – nazwy pól, których nie rozpoznano. · exp: useTicketUpload
- `transactionNames.ts` – Upraszczanie nazw transakcji – jedno miejsce dla importu CSV z banku i dla Apple Pay (Skróty iOS). · exp: MAX_TRANSACTION_NAME, shortenName, simplifyTransactionName
- `travelTickets.ts` – Przypomnienie o zakupie biletów przed podróżą: dla wydarzenia z kategorią podróżną tworzymy zadanie „Kup bilety: …” na 30 dni przed wyjazdem (PKP Intercity… · exp: TICKET_REMINDER_DAYS_BEFORE, isTravelCategory, ticketTaskDay, createTicketReminderTask · db: tasks
- `undo.ts` – Wspólne elementy „Cofnij”: opcje toastu z akcją, wartości sprzed edycji i powrót usuniętego wiersza na miejsce. · exp: UNDONE_EDIT, undoOptions, previousValues, restoreAt
- `urlBase64ToUint8Array.tsx`
- `vcard.ts` – Jedno miejsce generowania plików vCard 3.0 (RFC 2426): publiczna wizytówka (/api/vcard), podgląd wizytówki i kontakt z modułu Osoby. · exp: escVCardValue, sanitizeTypeToken, vcardType, safeFileName, structuredName, buildVCard, vcardContentDisposition
- `weekPlan.ts` – Widok tygodnia na ekranie głównym: zakres dni (wczoraj względem dnia widoku i 5 kolejnych), podział zadań na zaległe i dni zakresu, wydarzenia po dniach oraz… · exp: parseDay, weekDays, dayDropId, parseDayDropId, splitWeekTasks, groupEventsByDay, isMovableEvent, moveTaskToDay, +2
- `workLogTime.ts` – Konwersje czasu wpisów pracy: wartość z pola datetime-local (czas lokalny bez strefy) ↔ ISO z przesunięciem strefy, które zapisujemy w bazie. · exp: toIsoWithLocalOffset, toLocalInputValue, nowLocalInputValue, validateWorkLogRange
- `zjazdyParser.ts` – Wyszukuje terminy zjazdów w tekście skopiowanym ze strony uczelni (tabela, lista, akapit). Rozpoznaje m.in.: 11-12.10.2025 · 11–12.10.2025 r. · exp: findDateMatches, parseStudyDates

## lib/db

- `columns.ts` – Jawne listy kolumn tabel (zamiast select("*")): zapytanie czyta tylko to, czego potrzebuje, a nowa kolumna w bazie (np. · exp: TABLE_COLUMNS, cols, pickColumns

## lib/health

- `format.ts` – 431 → „7 h 11 min”; 45 → „45 min”. · exp: formatSteps, formatMinutes
- `heartRateThinning.ts` – Ograniczenie częstotliwości pomiarów tętna: najwyżej jeden pomiar w każdym przedziale 15 minut (przedziały liczone od północy UTC, czyli od początku epoki). · exp: HEART_RATE_INTERVAL_MS, thinHeartRateSamples
- `manualWorkout.ts` – Ręcznie dodany trening: walidacja formularza i wiersz do zapisu (source = "manual"). · exp: WORKOUT_SUGGESTIONS, emptyManualWorkout, buildManualWorkout
- `shortcutPayload.ts` – Walidacja danych ze Skrótów iOS (Apple Zdrowie). Skróty wysyłają liczby także jako tekst z przecinkiem („6,2”), dlatego wartości liczbowe są normalizowane. · exp: toNumber, parseHealthPayload
- `sleepSessions.ts` – Sny (sesje) z surowych odcinków: jeden sen to odcinki oddzielone krótkimi przerwami. · exp: SLEEP_FETCH_MARGIN_MS, groupSleepSessions, sleepSessionsEndingOn
- `sleepStages.ts` – Fazy snu z Apple Zdrowie. Skróty zwracają nazwy w języku systemu („Głęboki”, „Podstawowy”, „REM”, „Przebudzenie”, „W łóżku”…), więc nazwy są normalizowane (bez… · exp: SLEEP_STAGES, SLEEP_STAGE_LABELS, ASLEEP_STAGES, normalizeSleepStage
- `summary.ts` – Podsumowania liczone w aplikacji z surowych danych: tętno (ostatni pomiar, średnia, minimum, maksimum) i sen (czas snu, przebudzeń i w łóżku oraz czas w… · exp: summarizeHeartRate, resolveSleepTimeline, summarizeSleep
- `time.ts` – Doba i godziny danych zdrowotnych w strefie aplikacji (Europe/Warsaw). · exp: warsawDate, warsawTime, warsawInstant, addDaysToDate, dayBounds

## lib/mail

- `accessToken.ts` – Zwraca ważny access token konta poczty (Gmail lub Outlook): z bazy, gdy jeszcze jest ważny, albo po odświeżeniu. · exp: ACCESS_TOKEN_SKEW_MS, resolveAccessToken
- `accountRules.ts` – Czysta logika kont poczty: limit kont, normalizacja adresu, odpowiedź tokenowa Google, adres autoryzacji i bezpieczny widok konta (bez tokenów). · exp: planAccountSave, normalizeEmail, parseTokenResponse, profileEmail, buildGoogleAuthUrl, canDeleteInMailbox, toPublicAccount
- `addresses.ts` – Adres e-mail z nagłówka „Imię <adres@domena>” albo „adres@domena”. · exp: extractAddress
- `client.ts` – Klient API poczty po stronie przeglądarki. Błędy HTTP są zamieniane na MailApiError z komunikatem serwera. · exp: MailApiError, createMailClient
- `dateMentions.ts` – Wykrywanie terminu w treści wiadomości (gdy nie ma pliku .ics) – podstawa podpowiedzi „Dodaj wydarzenie”. · exp: findDateMention
- `deleteFlow.ts` – Dwustopniowe potwierdzenie usunięcia wiadomości: 1) „Usunąć z aplikacji?” – Anuluj kończy bez zmian, 2) „Przenieść też do kosza w poczcie?” – tylko jawne… · exp: askDeleteMode
- `emailHtml.ts` – Przygotowanie HTML wiadomości do wyświetlenia w izolowanym <iframe srcdoc> (bez skryptów): sanitizacja DOMPurify, bezpieczne linki w nowej karcie, obrazy… · exp: remoteImageUrl, prepareEmailHtml
- `format.ts` – Dziś: „14:05”; w tym roku: „3 paź”; starsze: „3.10.2025”. Niepoprawna data: pusty tekst. · exp: formatMailDate, senderName
- `forwarding.ts` – Wariant A (bez dostępu do skrzynki): każde konto dostaje unikalny adres, na który użytkownik ustawia przekierowanie. · exp: isForwardingKind, createForwardingToken, forwardingAddress, isForwardingConfirmation, parseForwardingRecipient, hashForwardingToken, planForwardingCreate
- `gmail.ts` – Klient Gmail API (wariant B). Fetch jest wstrzykiwany, więc logikę można testować bez sieci. · exp: parseBatchResponse, GmailApiError, decodeBase64Url, parseGmailMessage, createGmailClient
- `htmlText.ts` – Tekst z HTML (bez DOM) – na potrzeby wykrywania zaproszeń i podglądu, gdy wiadomość nie ma części text/plain. · exp: htmlToPlainText
- `inbound.ts` – Walidacja przychodzącej wiadomości przekierowanej do aplikacji (wariant A). · exp: parseInboundPayload, invitationOf
- `inboxActions.ts` – Zamiana przekierowanej wiadomości (z bufora) na wiersz zadania lub wydarzenia. Czysta logika. · exp: inboxActionRow
- `invitations.ts` – Wykrywanie zaproszeń na spotkania: załącznik iCalendar (.ics), linki do konferencji oraz wiadomości z zaproszeniem bez załącznika. · exp: findConferenceLinks, zonedWallTimeToUtc, parseIcsDate, parseIcs, detectInvitation
- `letterNotice.ts` – Odpowiedź wysyłana przez bramkę do nadawcy wiadomości dosłanej na adres pism (s-…). · exp: letterNoticeSubject, letterNoticeBody
- `mailTasks.ts` – Wiersz zadania utworzonego z wiadomości. Treść wiadomości NIE trafia do zadania; zapisujemy wyłącznie nadawcę, żeby zadanie wskazywało źródło. · exp: nextDay, buildMailTaskRow
- `notices.ts` – Komunikaty po powrocie z trasy połączenia konta (parametr ?connected= albo ?error=). · exp: callbackNoticeFor
- `outlook.ts` – Klient Microsoft Graph (poczta Outlook). Fetch jest wstrzykiwany; logika jest testowalna bez sieci. · exp: GraphApiError, formatGraphAddress, decodeBase64Utf8, createOutlookClient
- `outlookAuth.ts` – Adres autoryzacji Microsoft dla poczty oraz odczyt adresu konta z Graph. · exp: buildMicrosoftMailAuthUrl, graphProfileEmail
- `provider.ts` – Jednolity interfejs dla dostawców poczty (Gmail, Outlook). Trasy /api/mail/* nie znają szczegółów API. · exp: ReplyAddressError, gmailProvider, outlookProvider
- `reply.ts` – Budowa odpowiedzi w formacie RFC 5322 (MIME, UTF-8) i kodowanie dla Gmail API. · exp: encodeHeaderValue, utf8ToBase64, toBase64Url, buildReplyMime
- `search.ts` – Fraza wyszukiwania wiadomości: normalizacja i przekład na składnię Gmaila oraz Microsoft Graph. · exp: normalizeSearchQuery, gmailQuery, outlookSearchParam
- `tasks.ts` – Zadanie utworzone z wiadomości: tytuł „Odpowiedz: <temat>”, kategoria „poczta”. · exp: replyTaskTitle
- `ticketNotice.ts` – Treść odpowiedzi na wiadomość z biletem. Odpowiedź wysyła bramka poczty (docs/mail-gateway/worker.js) jako reply na przekierowaną wiadomość: nadawcą jest adres… · exp: ticketNoticeSubject, ticketNoticeBody
- `types.ts` – Wspólne typy modułu poczty (Gmail, Outlook, przekierowanie). Treść wiadomości nie jest zapisywana w bazie: istnieje tylko w pamięci podczas wyświetlania.
- `unified.ts` – Wspólny widok skrzynek: wiadomości ze wszystkich połączonych kont i przekierowane w jednej liście, od najnowszych. · exp: mergeMail, filterInbox

## lib/notes

- `export.ts` – Eksport notatek do Markdown: pojedyncza notatka (z nagłówkiem YAML jak w synchronizacji z Obsidianem) albo wszystkie w jednym pliku (do archiwum lub… · exp: noteMarkdownFile, allNotesMarkdown, downloadNoteMarkdown, downloadAllNotesMarkdown
- `folders.ts` – Foldery notatek (np. „Fundacje/Zapłon”): normalizacja nazwy, lista folderów i filtr. · exp: MAX_FOLDER_LENGTH, normalizeFolder, folderOptions, ALL_FOLDERS, matchesFolder, folderCounts

## lib/obsidian

- `frontMatter.ts` – Minimalny nagłówek YAML (front matter) dla Obsidiana. Zapisujemy wartości w składni zgodnej z JSON (cudzysłowy, listy w nawiasach) – to poprawny YAML. · exp: stringifyFrontMatter, parseFrontMatter
- `importItems.ts` – Nowe pliki utworzone w Obsidianie → wiersze w aplikacji: przepisy, osoby i protokoły (notatki mają osobną ścieżkę). · exp: recipeValues, personValues, reportValues, importValues
- `markdown.ts` – Notatki, przepisy, osoby i protokoły jako Markdown z nagłówkiem YAML (format Obsidiana) i z powrotem. · exp: noteToMarkdown, noteFromMarkdown, recipeToMarkdown, recipeFromMarkdown, personToMarkdown, personFromMarkdown, reportToMarkdown, reportFromMarkdown, +1
- `merge.ts` – Zapis wersji z aplikacji do istniejącego pliku vaultu bez utraty pól dodanych w Obsidianie (aliases, author, własne tagi, cssclasses…). · exp: mergeIntoExisting, isIgnoredFile
- `paths.ts` – Ścieżki plików w vaulcie. Tożsamość wpisu wyznacza dzisiaj_id w nagłówku, nie ścieżka – zmiana nazwy lub przeniesienie pliku w Obsidianie nie zrywa powiązania. · exp: VAULT_FOLDERS, safeSegment, noteFolderPath, vaultPath, typeFromPath, folderFromNotePath
- `personMatch.ts` – Wykrywanie duplikatów przy imporcie osób z vaultu: to samo imię i nazwisko (bez wielkości liter, z normalizacją Unicode i odstępów). Dopasowanie niepewne (np. · exp: personKey, findPersonDuplicates, mergePersonChanges
- `runSync.ts` – Wykonanie synchronizacji: dane aplikacji → Markdown → plan (syncPlan) → zapis w vaulcie i w aplikacji. · exp: runVaultSync
- `storage.ts` – Dostęp do vaultu w chmurze za wspólnym interfejsem. Fetch wstrzykiwany (testy bez sieci). OneDrive: folder wskazany przez użytkownika (np. · exp: VaultStorageError, normalizeVaultRoot, oneDriveFolderExists, createOneDriveVault, createGoogleDriveVault
- `syncPlan.ts` – Plan synchronizacji dwukierunkowej aplikacja ↔ vault (OneDrive / Google Drive). Czysta logika. · exp: contentHash, planSync

## lib/prices

- `catalog.ts` – Łączenie nowych cen z katalogiem. Katalog nie przechowuje pojedynczych paragonów, tylko średnią i liczbę wystąpień; nowa cena wchodzi do średniej ważonej,… · exp: relativeChange, needsDecision, mergePrice
- `csv.ts` – Import cen z pliku CSV o stałym formacie: nazwa, jednostka, cena (np. 'Ananas,kg,"7,99zł"'). Nagłówek (pierwsza kolumna zaczyna się od „Nazwa”) jest pomijany. · exp: splitCsv, parsePriceCsv
- `fingerprint.ts` – Jednokierunkowy skrót paragonu (SHA-256) wyłącznie do wykrywania ponownego importu tego samego paragonu. · exp: receiptFingerprint
- `importPlan.ts` – Plan importu: z odczytanego paragonu albo CSV powstaje lista wierszy do weryfikacji (nazwa, jednostka, cena), a po zatwierdzeniu lista zmian w katalogu i… · exp: priceForUnit, suggestProductName, buildReceiptRows, buildCsvRows, rowIssues, rowChange, rowNeedsDecision, buildChanges
- `lookup.ts` – Szukanie ceny dla pozycji listy zakupów i podpowiedzi nazw (przepisy + katalog cen). · exp: lookupPrice, suggestionNames
- `ocr.ts` – Rozpoznawanie tekstu paragonów w przeglądarce (tesseract.js): plik nie opuszcza urządzenia, na serwer trafiają dopiero zatwierdzone pozycje i ceny. · exp: recognizeReceipts
- `pdfPages.ts` – Renderowanie stron PDF na płótna (canvas) do rozpoznawania tekstu. Paragony w PDF (np. Biedronka) są obrazami bez warstwy tekstowej, więc trzeba je narysować. · exp: renderPdfPages
- `receiptParser.ts` – Parser tekstu paragonów Lidl i Biedronki rozpoznanego przez OCR (model angielski, bo najlepiej czyta cyfry). · exp: displayNameOf, parseReceiptText
- `text.ts` – Wspólne funkcje na nazwach, jednostkach i cenach (CSV, paragony, lista zakupów). · exp: nameKey, normalizeUnit, parsePrice, roundTo, formatPln, formatUnitPrice, packSizeFromName, comparePolish

## lib/server

- `accountData.ts` – Eksport i usuwanie wszystkich danych konta (RODO art. 15, 17, 20) na podstawie rejestru config/userData.ts. · exp: AccountDataError, exportUserData, deleteUserData
- `apiGuards.ts` – Wspólne sprawdzenia na początku endpointów: dozwolona metoda HTTP i zalogowany użytkownik. Zwracają null po wysłaniu odpowiedzi błędu. · exp: allowMethods, requireUser
- `availabilitySync.ts` – Wysyłanie wpisów „Nieobecność” do kalendarzy niedostępności. Uruchamiane w cronie synchronizacji kalendarzy (pages/api/calendar/sync-calendars.ts) po imporcie,… · exp: syncUserAvailability · db: events, availability_blocks
- `calendarFeedTokens.ts` – Token kanału kalendarza (.ics). Osobny od tokenu Skrótów: adres kanału trafia do aplikacji kalendarza i bywa synchronizowany między urządzeniami, więc jego… · exp: generateFeedToken, hashFeedToken, feedTokenFromPath
- `calendarTime.ts` – exp: toSupabaseTime, outlookToSupabaseTime, warsawNaiveToRFC3339
- `cronAuth.ts` – exp: verifyCronRequest
- `exportTarget.ts` – Czy wydarzenie można przypiąć do docelowego kalendarza. - Cykliczne: nie. · exp: resolveExportTarget, canAttachToTarget · db: connected_calendars
- `fetchWithTimeout.ts`
- `googleCalendarApi.ts` – Builds the Google Calendar events endpoint URL for a calendar, optionally scoped to a single event. · exp: buildGoogleEventsUrl
- `googleScopes.ts` – Minimalny zestaw uprawnień Google. Wcześniej aplikacja prosiła o 8 zakresów, w tym nowe, bardzo szczegółowe (calendar.events.owned, calendar.calendars…), z… · exp: GOOGLE_CALENDAR_SCOPES
- `imageProxy.ts` – Pobieranie zdalnych obrazów z treści maili przez serwer (CSP aplikacji blokuje obce img-src, a proxy ukrywa adres IP użytkownika przed nadawcą). · exp: isPublicAddress, parseImageUrl, resolvePublicHost, pinnedLookup, pinnedGet, fetchRemoteImage, readLimited
- `inboundAuth.ts` – Czy nagłówek bramki poczty zawiera oczekiwany sekret. Brak sekretu po stronie serwera = odmowa. · exp: isInboundAuthorized
- `inboundPdfs.ts` – Załączniki PDF z przekierowanej wiadomości, przycięte do limitów serwera (liczba plików i łączny rozmiar base64).
- `letterInbound.ts` – Pisma dosyłane pocztą: wiadomość przekierowana na adres s-<token>@… z sygnaturą sprawy w temacie albo z sygnaturą obcą (urzędu) w temacie lub treści. · exp: importLetterMail · db: letters, letter_cases, letter_attachments
- `mailAttachments.ts` – Dołącza treść załączników kalendarza (.ics) do wiadomości – potrzebne do wykrycia zaproszenia. · exp: invitationFor
- `mailEvents.ts` – Wiersz wydarzenia z zaproszenia w formacie aplikacji: czas polski „YYYY-MM-DDTHH:MM:SS” (jak finalizacja ankiet i synchronizacja kalendarzy), brak miejsca =… · exp: buildMailEventRow
- `mailInlineImages.ts` – Obrazy osadzone (cid:) jako adresy data: – CSP aplikacji dopuszcza data: w img-src. · exp: inlineImageDataUris
- `mailOAuth.ts` – Wspólny przepływ OAuth kont poczty (Gmail, Outlook) – odpowiednik handleOAuthCallback z kalendarzy: start (nonce w ciasteczku) i powrót (stan, wymiana kodu,… · exp: startMailOAuth, handleMailOAuthCallback · db: mail_accounts
- `mailPdf.ts` – PDF z treścią wiadomości e-mail do rejestru pism (pdfmake, czcionka Roboto z polskimi znakami). · exp: renderMailPdf
- `mailProviders.ts` – Konfiguracja OAuth dostawców poczty dla wspólnego przepływu z lib/server/mailOAuth.ts. · exp: GMAIL_OAUTH, OUTLOOK_OAUTH
- `mailRoute.ts` – Wspólne przygotowanie tras /api/mail/*: sesja (requireUser), identyfikator konta, ważny token (z odświeżeniem) i klient dostawcy (Gmail lub Outlook) za… · exp: isUuid, isValidMessageId, loadMailContext · db: mail_accounts
- `nbp.ts` – Kurs średni EUR/PLN z NBP (tabela A) na dzień operacji. NBP publikuje tabelę tylko w dni robocze, więc dla soboty, niedzieli i świąt bierzemy ostatni ogłoszony… · exp: getEurRate
- `oauthCallback.ts` – exp: handleOAuthCallback · db: connected_calendars
- `oauthState.ts` – Nonce OAuth jest jednorazowy – kasujemy ciasteczko niezależnie od wyniku. · exp: clearStateCookie
- `oauthTokens.ts` – exp: GOOGLE_TOKEN_URL, refreshGoogleToken, refreshOutlookToken
- `pdfCanvasGlobals.ts` – exp: ensurePdfCanvasGlobals
- `rateLimit.ts` – Limit zapytań. W produkcji liczniki trzyma Upstash Redis (wspólne dla wszystkich instancji serverless). · exp: checkRateLimit, enforceRateLimit, clientIp, __resetRateLimit
- `rss.ts` – Pobieranie i parsowanie kanałów RSS 2.0, RSS 1.0 (RDF) i Atom po stronie serwera. · exp: stripHtml, parseFeed, checkPublicUrl, getFeed
- `safeEqual.ts` – Porównanie sekretów w czasie stałym. Obie strony są najpierw haszowane SHA-256, więc czas nie zdradza też długości oczekiwanej wartości (zwykłe…
- `shortcutAuth.ts` – exp: extractShortcutToken, resolveShortcutUser · db: shortcut_tokens
- `shortcutTokens.ts` – Nowy token: 32 losowe bajty. Jawna wartość trafia do użytkownika tylko raz. · exp: generateShortcutToken, hashShortcutToken, looksLikeShortcutToken
- `slackLists.ts` – exp: translateSlackError, listColumns, listColumnsSafe, findAssigneeColumn, lookupUserIdByEmail, readUserIds, buildAssigneeValue, listItems, +7
- `slackSync/pull.ts` – Uzupełnia w zadaniu pola puste w aplikacji, a wypełnione w Slacku (bez nadpisywania). · exp: pullItem, backfillFromItem, createTaskFromItem, applyAppDeletions · db: tasks, slack_task_links, slack_deleted_tasks
- `slackSync/push.ts` – exp: touchLink, pushTask · db: slack_task_links
- `slackSync/syncList.ts` – Filtr „pobieraj tylko zadania przypisane do”. Adresy zamieniamy na identyfikatory użytkowników Slacka; nieznane adresy są pomijane. · exp: belongsOnList, buildAssigneeFilter, syncList · db: slack_task_links, slack_deleted_tasks
- `slackSync/targets.ts` – exp: loadTargets, loadTasks · db: slack_lists, slack_connections, slack_task_links, slack_task_targets, tasks
- `slackSync/taskMapping.ts` – Pola puste w aplikacji, a wypełnione w Slacku (np. termin dodany do mapowania po pierwszym imporcie). · exp: withBuiltInColumns, missingFieldsFromItem, todayInPoland, isWithinImportHorizon, fingerprint, buildFields, itemToTaskPatch, itemChangedSince, +3
- `slackSync/types.ts`
- `supabaseAdmin.ts` – Klient Supabase z kluczem service_role – omija RLS, więc wolno go używać wyłącznie po stronie serwera i tylko po własnym sprawdzeniu, czy zasób należy do…
- `ticketInbound.ts` – Bilety z poczty: wiadomość przekierowana na adres b-<token>@… (np. potwierdzenie zakupu PKP Intercity). · exp: legToRow, describeRow, importTicketMail · db: user_trains
- `ticketPdf.ts` – Tekst z PDF biletu (pdf-parse). Tylko serwer: wymaga atrapy canvas (lib/server/pdfCanvasGlobals.ts). · exp: PdfReadError, extractPdfText
- `ticketQr.ts` – Odczyt kodu 2D z biletu PDF. Zapisujemy sam ciąg zakodowany w kodzie (podpisany przez przewoźnika), a aplikacja rysuje kod ponownie przy okazaniu biletu –… · exp: decodeImage, regions, extractTicketQr
- `tokenCrypto.ts` – exp: encryptToken, decryptToken
- `trainNotify.ts` – Logika powiadomień o pociągach: które przejazdy sprawdzić i co napisać. Czysta część (bez zapytań), żeby dało się ją przetestować bez PKP PLK i Supabase. · exp: MAX_TRAINS_PER_RUN, minutesOfDay, leadFor, trainNotice
- `trainStatus.ts` – Pobranie statusu pociągu z PKP PLK (rozkład + operacje) niezależnie od żądania HTTP. · exp: fetchTrainStatus
- `turnstile.ts` – Weryfikacja tokenu Cloudflare Turnstile po stronie serwera (publiczne formularze ankiet). · exp: enforceTurnstile
- `vaultConnection.ts` – Połączenie z vaultem (OAuth OneDrive / Google Drive), ważny token i repozytorium danych dla runVaultSync. · exp: startVaultOAuth, handleVaultCallback, vaultAccessToken, vaultStorageFor, supabaseVaultRepo · db: vault_connections, vault_sync_state, notes, vault_import_decisions

## lib/supabase

- `client.ts` – Jeden klient przeglądarkowy na kartę. Kolejne wywołania zwracają ten sam obiekt – kilka instancji GoTrue rywalizowałoby o odświeżanie sesji. · exp: createClient
- `server.ts` – Klient z sesją użytkownika z ciasteczek (API routes, getServerSideProps). Obowiązuje RLS. · exp: createServerSupabase, createAnonSupabase

## lib/yearSummary

- `activity.ts` – Podsumowanie roku dla modułów opartych na dziennych wpisach: zadania, nawyki i czas pracy. · exp: countByMonth, activeDays, longestStreak, summarizeTasks, summarizeHabits, summarizeWork
- `counts.ts` – Moduły, dla których podsumowanie roku pokazuje samą liczbę wpisów – bez osobnej sekcji z wykresami. · exp: YEAR_COUNT_SOURCES, yearBounds
- `events.ts` – Podsumowanie roku dla Kalendarza: liczba wydarzeń, rozkład na miesiące i dni tygodnia oraz podział na kategorie. · exp: WEEKDAY_NAMES, summarizeEvents
- `finance.ts` – Podsumowanie roku dla modułu Finanse: struktura przychodów i wydatków w podziale na kategorie, struktura miesięczna, wypisane transakcje z kategorii wskazanych… · exp: categoryKey, summarizeFinance
- `health.ts` – Podsumowanie roku dla Zdrowia i nastroju: kroki, sen i wpisy nastroju. · exp: summarizeHealth, summarizeMoods
- `heatmap.ts` – Mapa aktywności roku: liczba wpisów na dzień (wykonane zadania wg terminu, odhaczone nawyki, dzień z czasem pracy) i poziom natężenia 0–4 względem… · exp: buildHeatmap
- `letters.ts` – Podsumowanie roku dla modułu Pisma: ile spraw i pism, w jakich kategoriach, jak organy dotrzymywały terminów i jak długo czekałeś na odpowiedź. · exp: summarizeLetters
- `media.ts` – Podsumowanie roku dla modułu Filmy. Rok bierzemy z 'watched_at' – daty obejrzenia ustawianej przy oznaczeniu pozycji (migracja 2026-12-12_movies_watched_at). · exp: summarizeMedia
- `progress.ts` – Podsumowanie roku dla modułu Postępy: wszystkie serie z liczbą dni na koniec okresu. · exp: summarizeProgress
- `report.ts` – Podsumowanie roku jako Markdown do zapisania w Obsidianie: nagłówek YAML, sekcje z liczbami i tabele. · exp: yearReportFileName, buildYearReport
- `trains.ts` – Podsumowanie roku dla modułu Pociągi: trasy, kilometry, opóźnienia, punktualność, rozkład miesięczny i porównanie z rokiem poprzednim. · exp: PUNCTUALITY_THRESHOLD_MIN, routeKey, relationKey, knownDistances, summarizeTrains, yearChange

## pages

- `_app.tsx` – exp: MyApp
- `_document.tsx` – exp: Document
- `404.tsx` – Własna strona „nie znaleziono”: statyczna, bez zapytań do bazy. · exp: NotFoundPage
- `500.tsx` – Własna strona błędu serwera: statyczna, bez zapytań do bazy. · exp: ServerErrorPage
- `calendar.tsx` – exp: CalendarPage
- `demo.tsx` – exp: DemoPage
- `guide.tsx` – exp: GuidePage
- `health.tsx` – Zdrowie: sen (fazy) i tętno (rejestr pomiarów) z Apple Zdrowie, dzień po dniu. Kroki i treningi są w module Trening. Dane tylko przy aktualnej zgodzie (art. · exp: HealthPage
- `index.tsx` – exp: IndexPage
- `mail.tsx` – Poczta: konta Gmail/Outlook (odczyt, odpowiedź po potwierdzeniu, zadanie, wydarzenie, usuwanie) oraz przekierowania. · exp: MailPage
- `news.tsx` – Wiadomości z wybranych kanałów RSS: filtr grup, wyszukiwanie, ładowanie porcjami. Linki otwierają się w nowej karcie (ogłoszone czytnikom ekranu). · exp: NewsPage
- `people.tsx` – exp: PeoplePage
- `privacy.tsx` – exp: PrivacyPage
- `profiles.tsx` – exp: ProfilesPage
- `settings.tsx` – Lista sekcji Ustawień; każda sekcja ma własną podstronę (pages/settings/[section].tsx). · exp: SettingsPage
- `sitemap.xml.ts` – exp: getServerSideProps, SiteMap
- `start.tsx` – exp: StartPage
- `streaks.tsx` – exp: StreaksPage
- `terms.tsx` – exp: TermsPage
- `thanks.tsx` – Strona podziękowania po czynnościach kończących sesję. Komunikat wybiera parametr 'z' z zamkniętej listy (nieznana wartość daje komunikat domyślny). · exp: ThanksPage
- `training.tsx` – exp: TrainingPage
- `trains.tsx` – exp: TrainsPage
- `transport.tsx` – exp: TransportPage
- `weather.tsx` – exp: WeatherPage
- `worklogs.tsx` – exp: WorkLogsPage
- `year.tsx` – Podsumowanie roku: osobna sekcja na moduł, każda liczy swoje dane dopiero po wybraniu roku. · exp: YearPage

## pages/api

- `news.ts` – GET /api/news → wiadomości z wybranych źródeł użytkownika POST /api/news?check=1 → sprawdzenie własnego kanału przed dodaniem ({ url }) Źródła i własne kanały… · http: POST,GET · db: settings
- `quick-notes.ts` – http: POST · db: quick_notes
- `tmdb.ts` – exp: isAllowedPath, buildTmdbUrl · http: GET
- `vcard.ts` – GET /api/vcard?slug=… – plik .vcf publicznej wizytówki (bez logowania). · http: GET · db: vcard_profiles

## pages/api/account

- `delete.ts` – POST – usunięcie konta: wszystkie dane (config/userData.ts), pliki w Storage i konto logowania. Wymaga frazy potwierdzającej w treści.
- `export.ts` – GET – kopia wszystkich danych konta w jednym pliku JSON (RODO art. 15 i 20). Bez haseł, tokenów integracji, kluczy push i tokenów udostępniania ankiet.

## pages/api/auth

- `callback.ts` – Powrót z logowania Supabase (OAuth/magic link): wymiana kodu na sesję i krótka strona przejściowa, która powiadamia pozostałe karty i przechodzi pod adres z… · exp: renderCallbackPage · http: GET

## pages/api/calendar

- `feed-token.ts` – Token kanału kalendarza: POST – nowy token (poprzedni przestaje działać), DELETE – wyłączenie kanału. Jawny token zwracany jest tylko raz; w bazie skrót. · http: DELETE · db: calendar_feed_tokens
- `feed/[token].ts` – Kanał kalendarza .ics do subskrypcji (webcal://…/api/calendar/feed/<token>.ics) w Kalendarzu Apple, Thunderbirdzie i innych. · db: calendar_feed_tokens, events, tasks, day_schemas, day_schema_choices, daily_overrides, event_overrides
- `sync-calendars.ts` – http: GET · db: events, connected_calendars

## pages/api/finance

- `eur-rate.ts` – GET /api/finance/eur-rate?dates=2026-12-14,2026-12-15 → kursy średnie EUR/PLN (NBP, tabela A) na te dni.
- `shortcut.ts` – POST z automatyzacji Skrótów iOS wyzwalanej płatnością Apple Pay: { amount, merchant, currency? }. · db: finance_profiles, transactions, recurring_bills, budget_categories

## pages/api/google-calendar

- `callback.ts`
- `index.ts` – db: connected_calendars, events

## pages/api/health

- `shortcut.ts` – POST ze Skrótu iOS (Apple Zdrowie): kroki, tętno, sen, treningi. Uwierzytelnianie tokenem skrótów (jak czas pracy i szybkie notatki). Dane o zdrowiu (art. · db: health_daily, health_workouts, health_sleep_segments, health_heart_rate, settings

## pages/api/mail

- `accounts.ts` – Lista podłączonych kont poczty (bez tokenów) i odłączanie konta (z unieważnieniem tokenu Google). · http: GET · db: mail_accounts
- `delete.ts` – Usunięcie wiadomości z aplikacji (zapis identyfikatora w mail_hidden_messages) oraz – tylko gdy użytkownik wybrał to w potwierdzeniu (mailbox: true) –… · db: mail_hidden_messages
- `event.ts` – Dodaje wydarzenie z zaproszenia (załącznik .ics lub wiadomość z linkiem) do kalendarza użytkownika. · db: events
- `forwarding.ts` – Adresy przekierowania (wariant A): lista, utworzenie (adres pokazany jednorazowo) i odwołanie. W bazie zapisywany jest wyłącznie skrót tokenu. · http: GET,POST,PATCH · db: mail_forwarding_addresses
- `gmail/callback.ts`
- `gmail/index.ts`
- `image.ts` – Proxy zdalnych obrazów z treści maili – wywoływane dopiero po kliknięciu „Pokaż obrazy”.
- `inbound.ts` – Odbiór wiadomości przekierowanej z bramki poczty (wariant A). Dostęp chroniony sekretem nagłówka. · db: mail_forwarding_addresses, mail_inbox
- `inbox.ts` – Odczyt i usuwanie przekierowanych wiadomości zalogowanego użytkownika (wygasłe nie są zwracane). · http: GET · db: mail_inbox
- `inbox/action.ts` – Dodaje zadanie albo wydarzenie z przekierowanej wiadomości. Wiersz zapisuje sesja użytkownika (RLS). · db: mail_inbox, tasks, events
- `inbox/purge.ts` – Usuwa wygasłe wiadomości z bufora. Wywoływane przez harmonogram (sekret CRON). · db: mail_inbox
- `message.ts` – Pełna treść wiadomości na żądanie użytkownika + wykryte zaproszenie. Treść nie jest zapisywana.
- `messages.ts` – Lista ostatnich wiadomości z folderu odbiorczego (tylko nagłówki; treść pobierana osobno, na żądanie). · db: mail_hidden_messages
- `outlook/callback.ts`
- `outlook/index.ts`
- `reply.ts` – Wysyła odpowiedź w wątku (Gmail lub Outlook). Wymaga jawnego potwierdzenia (confirm: true) z interfejsu; bez tej flagi nic nie jest wysyłane.
- `task.ts` – Tworzy zadanie „Odpowiedz: <temat>” w kategorii „poczta” z wiadomości (bez treści w zadaniu). · db: tasks

## pages/api/meeting-polls

- `[id]/finalize.ts` – http: POST · db: meeting_polls, meeting_poll_responses, meeting_poll_availabilities, events
- `[id]/responses.ts` – DELETE ?responseId=… – organizator ankiety usuwa pojedynczą odpowiedź (z dostępnością). · db: meeting_polls, meeting_poll_responses, meeting_poll_availabilities
- `close-expired.ts` – db: meeting_polls
- `public/[token]/book.ts` – Zapis uczestnika na terminy w ankiecie zapisów. Serwer waliduje dane i siatkę terminów, a rezerwację wykonuje funkcja bazy book_meeting_poll_slots (blokada… · http: POST · db: meeting_polls, meeting_poll_dates · rpc: book_meeting_poll_slots
- `public/[token]/index.ts` – http: GET · db: meeting_polls, meeting_poll_dates
- `public/[token]/respond.ts` – http: POST,GET · db: meeting_polls, meeting_poll_responses, meeting_poll_availabilities, meeting_poll_dates
- `public/[token]/results.ts` – Wyniki ankiety dla osoby, która już odpowiedziała. Dostęp wymaga tokenu edycji (nagłówek), czyli dowodu, że odpowiedź została wysłana, oraz włączenia opcji… · http: GET · db: meeting_polls, meeting_poll_responses, meeting_poll_availabilities
- `public/[token]/slots.ts` – Zajętość slotów w ankiecie zapisów (publiczny odczyt): tylko liczby zapisów na slot, bez imion i adresów. · http: GET · db: meeting_polls, meeting_poll_bookings

## pages/api/obsidian

- `connection.ts` – GET – stan połączenia z vaultem (bez tokenów); PATCH { rootPath } – folder vaultu w OneDrive (sprawdzany w chmurze; zmiana folderu kasuje stan synchronizacji i… · http: GET,PATCH · db: vault_connections, vault_sync_state, vault_import_decisions
- `gdrive/callback.ts`
- `gdrive/index.ts`
- `import-decisions.ts` – Duplikaty osób przy imporcie z vaultu Obsidiana. GET – pliki czekające na decyzję z kandydatami (osoby o tym samym imieniu i nazwisku). · http: GET · db: vault_import_decisions, people
- `letter-file.ts` – PDF pisma albo odpowiedzi z Obsidiana do modułu Pisma (bucket „letters”, tabela letter_attachments). · db: letters, letter_attachments
- `letters.ts` – Obsidian (wtyczka „Zeszyt – pisma”) ↔ moduł Pisma, tokenem Skrótów (jak /api/obsidian/tasks). · http: GET,POST · db: letter_attachments, letters
- `onedrive/callback.ts`
- `onedrive/index.ts`
- `sync.ts` – POST – synchronizacja z vaultem Obsidiana. Odpowiedź: liczba wysłanych, zaktualizowanych, zaimportowanych plików i konfliktów. · db: vault_connections
- `tasks.ts` – Obsidian ↔ zadania, tokenem Skrótów (jak szybkie notatki). Bez sesji – wywołania z Templatera / QuickAdd. · http: GET · db: tasks, events

## pages/api/outlook-calendar

- `callback.ts`
- `index.ts` – http: POST · db: connected_calendars, events

## pages/api/slack

- `callback.ts` – http: GET · db: slack_connections
- `index.ts` – exp: extractListId · http: POST · db: slack_connections, slack_lists, tasks, slack_task_targets
- `sync.ts` – exp: belongsOnList, resolveDirection, taskUpdatedAt, itemUpdatedAt · http: GET,POST · db: slack_task_links, slack_task_targets

## pages/api/transport

- `locality.ts` – exp: parseCoord, pickLocality · http: GET
- `notify-trains.ts` – Powiadomienia o pociągach bez otwierania aplikacji: cron sprawdza w PKP PLK przejazdy, które zaczynają się za ok. · db: notifications, settings, user_trains
- `parse-ticket.ts` – http: POST
- `station-board.ts` – http: GET
- `train-status.ts` – Status pociągu dla zalogowanego użytkownika. Całą rozmowę z PKP PLK prowadzi lib/server/trainStatus.ts, wspólny z cronem powiadomień… · http: GET

## pages/api/worklogs

- `auto.ts` – http: POST · db: work_logs
- `token.ts` – http: POST,DELETE · db: shortcut_tokens

## pages/bills

- `budget.tsx` – exp: BudgetPage
- `calculator.tsx` – exp: BillCalculator
- `index.tsx` – Finanse: miesięczne wydatki i wpływy, z wyborem profilu, miesiąca i wyszukiwarką. Płatności cykliczne wraz z prognozą mają własny widok (/bills/recurring). · exp: FinancePage
- `recurring.tsx` – Rachunki cykliczne: płatności z terminem w wybranym miesiącu, pozostałe reguły (nieaktywne i bez terminu) oraz prognoza na kolejny miesiąc. · exp: RecurringBillsPage

## pages/meet

- `[token].tsx` – exp: PublicMeetingPollPage

## pages/meetings

- `[id].tsx` – exp: MeetingPollResultsPage
- `index.tsx` – exp: MeetingsPage

## pages/notes

- `index.tsx` – exp: NotesPage
- `letters.tsx` – exp: LettersPage
- `movies.tsx` – exp: MoviesPage
- `recipes.tsx` – exp: RecipesPage
- `reports.tsx` – Protokoły: lista pogrupowana po miesiącach, wyszukiwanie i sortowanie, karta z datą, skrótem treści i rozwijanymi szczegółami. · exp: ReportsPage
- `shopping.tsx` – exp: ShoppingPage

## pages/packing

- `[id].tsx` – exp: DynamicPackingPage
- `index.tsx` – exp: PackingMenuPage

## pages/settings

- `[section].tsx` – Podstrona jednej sekcji Ustawień (spis: config/settingsSections.ts); nieznany adres wraca na listę. · exp: SettingsSectionPage

## pages/tasks

- `daySchema.tsx` – exp: DaySchemaPage
- `index.tsx` – exp: TasksPage
- `pomodoro.tsx` – exp: PomodoroPage
- `recurring.tsx` – Zadania cykliczne w jednym miejscu: lista reguł z opisem powtarzania, edycja (także reguły) i usuwanie. · exp: RecurringTasksPage

## pages/v

- `[slug].tsx` – exp: PublicVCard, getServerSideProps · db: vcard_profiles

## providers

- `AuthProvider.tsx` – exp: AuthProvider, useAuth
- `QueryProvider.tsx` – TanStack Query z zapisem pamięci w IndexedDB (lib/queryPersister.ts). 'buster' = wersja aplikacji: po wdrożeniu nowej wersji stary zapis jest pomijany.
- `SettingsProvider.tsx` – Ustawienia użytkownika – jedno źródło dla całej aplikacji. Wiersz 'settings' pobieramy raz po zalogowaniu; wszystkie komponenty (pasek, formularze, kategorie… · exp: SettingsContext, SettingsProvider · db: settings
- `ToastProvider.tsx` – exp: ToastProvider, useToast

## scripts

- `check-inline-scripts.mjs` – Kontrola po buildzie: każdy skrypt wykonywalny wstawiony w treść wygenerowanych stron musi mieć skrót dopuszczony w CSP (next.config.mjs).
- `codemap.mjs` – Generuje docs/CODEMAP.md: katalog plików źródłowych (ścieżka, opis z nagłówka, eksporty, tabele Supabase, metody HTTP endpointów).
- `encrypt-legacy-tokens.mjs`
- `release.mjs` – Wydanie: podbicie wersji, kontrole (CODEMAP, format, lint, typecheck, vitest, e2e, knip, deno check, build), opis commita i – po potwierdzeniu – git commit…
- `tickets-to-sql.ts` – Jednorazowy import biletów PKP Intercity z folderu PDF: generuje SQL do Supabase SQL Editor.

## supabase

- `introspect_schema.sql` – Pełny obraz bazy Supabase w JEDNYM wyniku JSON: tabele (kolumny, klucze, indeksy, triggery, RLS, polityki, uprawnienia ról), widoki, funkcje (z kodem i…

## supabase/functions/_shared

- `asyncPool.ts` – Wspólne dla aplikacji (import "@/shared/asyncPool") i Edge Functions. · exp: mapPool, chunk, forEachPage
- `auth.ts` – Wspólne nagłówki HTTP, CORS i sprawdzanie sekretu crona dla Edge Functions. · exp: safeEqual, verifyCronSecret, ALLOWED_ORIGINS, ALLOWED_ORIGIN, corsHeaders, jsonHeaders, json, preflight, +2
- `bills.ts` – Terminy rachunków stałych – wspólne dla aplikacji i edge functions (bez zależności zewnętrznych, jak recurrence.ts). · exp: billOccurrences, isBillDueOn, isMarkedPaid, BILL_TASK_CATEGORY, billTaskTitle
- `columns.ts` – Kopia list kolumn z lib/db/columns.ts dla funkcji Edge (Deno nie importuje spoza supabase/functions). · exp: TABLE_COLUMNS, cols
- `config.ts` – Limity i ustawienia funkcji Edge (Deno). Pliki z config/ są poza bundlem funkcji, dlatego wartości używane także w aplikacji (np. · exp: MAX_INTERVAL, MAX_COUNT, MAX_STEPS, MAX_SHARED_NOTIFY_TEXT, MAX_ERROR_CONTEXT, MAX_ERROR_MESSAGE, MAX_ERROR_STACK, MAX_MINUTES_AHEAD, +3
- `contacts.ts` – Progi przypomnień o kontakcie według priorytetu osoby – jedno źródło dla aplikacji (usePeople, briefing) i funkcji process-notifications. · exp: CONTACT_THRESHOLD_DAYS, daysSinceContact, isContactOverdue, CONTACT_PRIORITY_LABELS
- `errors.ts` – exp: getErrorMessage
- `keys.ts` – Nowy system kluczy API Supabase: publishable (sb_publishable_...) zamiast anon, secret (sb_secret_...) zamiast service_role. · exp: getSecretKey, getPublishableKey
- `notificationLinks.ts` – Adresy otwierane po kliknięciu powiadomienia: strona modułu i konkretny wpis ('?focus=<id>'). · exp: taskLink, letterLink, personLink, trainLink, shoppingListLink, pollLink, recurringBillsLink, eventLink
- `notificationTime_test.ts`
- `notificationTime.ts` – Obliczenia czasu dla powiadomień – wydzielone, żeby dało się je testować. · exp: weekdayIndexPL, plDayBoundsUTC, REMINDER_TOLERANCE_MS, warsawWallClockToInstant, warsawWallClockNow, isAllDayStored, wallClockDayBounds, eventReminderType
- `recurrence.ts` – 0 = poniedziałek … 6 = niedziela. · exp: parseDay, formatDay, weekdayOf, weekdayPosition, normalizeRule, ruleFromLegacyRepeat, withMonthDay, legacyRepeatFor, +4
- `sharedNotifyRules.ts` – Czyste reguły powiadomień o współdzieleniu (bez zależności Deno, testowalne w Vitest). · exp: PREFERENCE_BY_KIND, NOTIFICATION_TYPE_BY_KIND, pushUrl, isRecipientEnabled, planListDelivery, resolveRecipient, summarizeListChange, pozycjaForm, +2
- `stopGrouping.ts` – exp: CLUSTER_RADIUS_M, networkOf, normalizeStopName, distanceM, clusterStops, ambiguousNames, isAmbiguous, pickClusterForFavorite, +4
- `supabase.ts` – Jedyny import klienta Supabase w Edge Functions – jedna, przypięta wersja (ta sama co w aplikacji Next.js). Aktualizacja: zmień numer tutaj. · exp: createClient, SupabaseClient

## supabase/functions/log-error

- `index.ts` – Zapis błędu aplikacji zgłoszonego przez zalogowanego użytkownika (tabela 'errors'). Limit: LOG_LIMIT zgłoszeń na LOG_WINDOW_MINUTES minut na konto. · db: errors

## supabase/functions/notify-shared

- `index.ts` – Powiadomienia o współdzieleniu: zmiany na wspólnej liście (dodane i usunięte pozycje, zbiorczo), zadanie lub wydarzenie przydzielone innej osobie. · db: notifications, settings

## supabase/functions/process-notifications

- `batch_test.ts`
- `batch.ts` – Zapytania zbiorcze zamiast zapytań w pętli po użytkownikach (N+1): jedno zapytanie na typ powiadomienia i jedno na tabelę danych, wyniki pogrupowane po user_id… · exp: usersNotifiedToday, sentDataKeys, sentKey, rowsByUser · db: notifications
- `index.ts` – db: settings, notifications, tasks, events, budget_categories, transactions, day_schemas, day_schema_choices, letters, letter_attachments, meeting_polls, meeting_poll_responses, people, task_reminders, recurring_bills

## supabase/functions/process-reminders

- `index.ts` – Następny termin po wykonaniu. Kotwicą reguły jest 'recurrence_anchor' (a dla starszych zadań bieżący termin), więc przeniesienie jednego zadania na inny dzień… · exp: nextDueDate · db: tasks, recurring_bills, transactions

## supabase/functions/send-love

- `index.ts` – db: settings, notifications · rpc: get_trusted_user_id

## supabase/functions/send-push

- `index.ts` – db: push_subscriptions

## supabase/functions/transport-departures

- `index.ts` – db: stops

## supabase/sql

- `2026-10-25_mail_accounts.sql` – Konta poczty (Gmail, Outlook) i adresy przekierowania (wariant A). · obj: mail_accounts, mail_accounts_select_own, mail_accounts_insert_own, mail_accounts_update_own, mail_accounts_delete_own, mail_forwarding_addresses, mail_forwarding_select_own, mail_forwarding_insert_own, mail_forwarding_update_own
- `2026-10-26_mail_inbox.sql` – Bufor przekierowanych wiadomości (wariant A). Treść jest szyfrowana (AES-256-GCM) i usuwana po wygaśnięciu (expires_at). · obj: mail_inbox, mail_inbox_select_own, mail_inbox_delete_own
- `2026-10-28_mail_hidden_messages.sql` – Wiadomości usunięte z aplikacji (bez usuwania w skrzynce). Tylko identyfikatory – bez treści. Uruchom PO 2026-10-25_mail_accounts.sql. · obj: mail_hidden_messages, mail_hidden_select_own, mail_hidden_insert_own, mail_hidden_delete_own
- `2026-10-30_health_shortcuts.sql` – Dane o zdrowiu przekazywane ze Skrótów iOS (Apple Zdrowie): kroki, tętno, sen, treningi. Szczególna kategoria danych (art. · obj: health_daily, health_workouts, health_daily_select_own, health_daily_delete_own, health_workouts_select_own, health_workouts_delete_own
- `2026-10-31_notes_folders.sql` – Foldery notatek (np. „Fundacje/Zapłon”) – także struktura folderów w vaulcie Obsidiana.
- `2026-11-01_obsidian_vault.sql` – Synchronizacja z vaultem Obsidiana w OneDrive (folder aplikacji) lub Google Drive (folder „dzisiaj.fun”). Jedno połączenie na użytkownika. · obj: vault_connections, vault_sync_state, vault_connections_own, vault_sync_state_own
- `2026-11-03_health_tab.sql` – Zakładka „Zdrowie”: pełne dane o śnie (fazy) i rejestr tętna ze Skrótów iOS oraz ręczne treningi. Dane o zdrowiu (art. · obj: health_sleep_segments, health_heart_rate, health_sleep_select_own, health_sleep_delete_own, health_heart_rate_select_own, health_heart_rate_delete_own, health_workouts_insert_manual
- `2026-11-04_sleep_sessions.sql` – Sen: odcinki są unikalne po czasie, nie po dobie. Skrót mógł wysłać ten sam odcinek z różnymi datami (np.
- `2026-11-05_fk_indexes.sql` – Indeksy kluczy obcych wskazane przez introspekcję (fk_without_index): szybsze usuwanie konta (ON DELETE CASCADE) i zapytania po tych kolumnach.
- `2026-11-05_poll_signups.sql` – Ankiety w trybie zapisów: terminy z ograniczoną liczbą miejsc (pojemność slotu) i limitem terminów na osobę. · obj: meeting_poll_bookings, meeting_poll_bookings_select_own, meeting_poll_bookings_delete_own, _meeting_poll_fail, _meeting_poll_slot_rows, _meeting_poll_slot_json, book_meeting_poll_slots
- `2026-11-12_rls_initplan.sql` – Polityki RLS w schemacie public: 'auth.uid()' w warunku jest wyliczane dla każdego wiersza.
- `2026-11-19_product_prices.sql` – Katalog cen produktów (Ustawienia → Ceny produktów) i dane pomocnicze importu paragonów. · obj: product_prices, receipt_aliases, imported_receipts, product_prices_own, receipt_aliases_own, imported_receipts_own
- `2026-11-20_brief_feed_tickets.sql` – Wydanie 1.45.0: briefing dnia, kanał .ics (WebCal), płatności ze Skrótów (Apple Pay), bilety z poczty, skrzynki do wyszukiwania potwierdzeń ePUAP / e-Doręczeń. · obj: calendar_feed_tokens, calendar_feed_tokens_select_own, user_trains_update_own
- `2026-11-21_ticket_buffer.sql` – Wydanie 1.45.0 (uzupełnienie): adres biletów przyjmuje wiadomości bez biletu do bufora Poczty tylko do chwili potwierdzenia przekazywania (mail weryfikacyjny…
- `2026-11-21_vault_root_and_import_decisions.sql` – Vault Obsidiana w folderze wskazanym przez użytkownika (np. „Apps/remotely-save/Zeszyt” – Remotely Save) oraz decyzje o duplikatach przy imporcie osób z vaultu… · obj: vault_import_decisions, vault_import_decisions_own
- `2026-11-22_brief_toggles.sql` – Włączniki briefingu dnia: każdą kartę (poranną i wieczorną) można wyłączyć niezależnie. Domyślnie włączone, czyli zachowanie sprzed zmiany. Skrypt idempotentny.
- `2026-11-22_dashboard_layout.sql` – Układ planu na ekranie głównym: jeden dzień albo tydzień (wczoraj, dzień widoku i 5 kolejnych dni). Skrypt idempotentny – można go uruchomić ponownie.
- `2026-11-22_series_occurrence_exceptions.sql` – Wyjątki pojedynczych terminów serii. 1. Wydarzenia: tabela event_overrides – jedno wystąpienie reguły (dzień z siatki) może mieć własny początek i koniec,… · obj: event_overrides, can_access_event, event_overrides_select_own, event_overrides_insert_own, event_overrides_update_own, event_overrides_delete_own
- `2026-11-23_train_final_delay.sql` – Wynik przejazdu zapamiętany po przyjeździe na stację docelową.
- `2026-11-24_transaction_refund_from.sql` – Kategoria „Do zwrotu”: wydatek poniesiony za kogoś, który ma wrócić.
- `2026-11-25_task_skipped_dates.sql` – Odwołanie pojedynczego terminu zadania cyklicznego – odpowiednik event_overrides.canceled dla zadań.
- `2026-11-25_train_qr_payload.sql` – Treść kodu QR z biletu (ciąg podpisany przez przewoźnika), żeby dało się okazać bilet w aplikacji.
- `2026-12-02_movie_platforms.sql` – Filmy: pole 'platform' (tekst z nazwami po przecinku) → 'platforms' (tablica tekstów).
- `2026-12-02_token_tables_grants.sql` – Ograniczenie dostępu przeglądarki do tabel z tokenami OAuth. Problem: 'connected_calendars' i 'mail_accounts' miały pełne 'grant' dla roli 'authenticated',…
- `2026-12-05_notification_schedule.sql` – Powiadomienia: własne progi i godziny. Dotąd godziny i progi były zapisane w kodzie (nawodnienie: 9–18, progi 0/1,0/1,5 l), a cele dzienne (kroki, wydatki) nie…
- `2026-12-05_recipe_amounts.sql` – Przepisy: gramatura składników i masa gotowej potrawy. 'recipes.products' (same nazwy) zostaje bez zmian – korzystają z niego listy zakupów i eksport do…
- `2026-12-05_ticket_code_format.sql` – Bilety: format kodu 2D zapisanego przy imporcie. Bilety kolejowe (PKP Intercity, norma UIC 918.3) mają kod **Aztec**, nie QR.
- `2026-12-06_letters_obsidian_fields.sql` – Pisma: pola zgodne z notatkami wtyczki Obsidiana „Zeszyt – pisma” (synchronizacja dwukierunkowa). · obj: letters_mark_answered, letter_attachments_mark_answered
- `2026-12-08_task_rollover_calendar_category.sql` – Automatyczne przesuwanie niewykonanych zadań na kolejny dzień oraz kategoria kalendarza zewnętrznego (wydarzenia z importu dostają kolor tej kategorii). · obj: connected_calendars_update_own
- `2026-12-09_mail_pixels.sql` – Piksel śledzący otwarcie wysłanej wiadomości + usunięcie ustawienia po module „Powiadomienia ePUAP i e-Doręczeń” (moduł wycofany razem z /api/letters/scan). · obj: mail_pixels, mail_pixels_select_own, mail_pixels_delete_own, mail_pixel_opened
- `2026-12-09_year_summary.sql` – Podsumowanie roku: długość trasy przejazdu (moduł Pociągi) i wybór kategorii, których wydatki mają być wypisane w raporcie (moduł Finanse).
- `2026-12-10_letter_cases.sql` – Pisma jako sprawy: sygnatura przechodzi na sprawę, a pisma w jej ramach dostają numer kolejny (1.12.2026.U, potem 1.12.2026.U/2, /3). · obj: letter_cases, letter_cases_select_own, letter_cases_insert_own, letter_cases_update_own, letter_cases_delete_own, compute_case_signature, letter_cases_signature, compute_letter_case_number, z_letters_case_number
- `2026-12-12_brief_checklist.sql` – Wieczorna lista kontrolna: które pozycje są wymagane (przełączniki w Ustawieniach) oraz znacznik przejrzenia poczty. Skrypt idempotentny.
- `2026-12-12_movies_watched_at.sql` – Data obejrzenia filmu lub serialu. Dotąd podsumowanie roku brało rok z 'updated_at' (data ostatniej zmiany wpisu), co przypisywało pozycję do złego roku po… · obj: set_movie_watched_at, movies_watched_at
- `2026-12-13_availability_calendars.sql` – Kalendarze niedostępności: wydarzenia dostają status „Pokaż jako”, kalendarz zewnętrzny można oznaczyć jako kalendarz niedostępności (nie jest pokazywany w… · obj: availability_blocks, availability_blocks_own
- `2026-12-13_forwarding_kind_letters.sql` – Adres „s-…” do dosyłania pism pocztą. Migracja 2026-12-10_letter_cases.sql dodała listę dozwolonych nadawców, ale nie rozszerzyła ograniczenia na kolumnę kind…
- `2026-12-15_currency.sql` – Waluta wpisów finansowych. Kwota zostaje w walucie operacji (amount + currency), a obok niej zapisujemy równowartość w złotych (amount_pln) – to ona wchodzi do…
- `2026-12-26_drop_meals.sql` – Usunięcie modułu „Posiłki”. Kod aplikacji (strona, komponenty, hooki, endpointy /api/nutrition, lib/nutrition, typy, pozycje menu, briefu i podsumowania roku)…
- `2026-12-29_energy_mode_carried_routines.sql` – Tryb energii (ustawienia i wybór na dany dzień) oraz przenoszenie rutyny na następny dzień. · obj: daily_overrides_update_own
- `2026-12-29_hardening.sql` – Utwardzenie bazy po audycie: limity Storage, search_path funkcji, EXECUTE dla anon, brakujący indeks, listowanie bucketu avatars oraz retencja powiadomień (90… · obj: avatars_select_own
- `2026-12-29_sharing_rpc_revoke.sql` – Odbiera klientom dostęp do starych funkcji, które ujawniały adresy e-mail i identyfikatory dowolnych kont.
- `2026-12-29_sharing_trust.sql` – Udostępnianie tylko przy wzajemnym zaufaniu (obie osoby mają swój adres na liście settings.users), usuwanie zadań i wydarzeń tylko przez właściciela oraz… · obj: can_share, enforce_share_trust, tasks_enforce_share_trust, events_enforce_share_trust, shopping_lists_enforce_share_trust, enforce_shared_row_ownership, events_delete_own, Users, reject_shared_item, get_trusted_user_id
- `2026-12-30_expanded_widgets.sql` – Znaczniki planu dnia (woda, nawyki, wydatki, kroki, tętno, nastrój) stale rozwinięte; domyślnie żaden. Skrypt idempotentny – można go uruchomić ponownie.
- `2026-12-30_work_logs_auto_created.sql` – Znacznik wpisu czasu pracy utworzonego automatycznie (Skrót → /api/worklogs/auto). · obj: mark_auto_work_log, work_logs_mark_auto
- `2026-12-31_bill_paid_months.sql` – Rachunki cykliczne: miesiące (yyyy-MM) oznaczone ręcznie jako opłacone, bez powiązanej transakcji. Skrypt idempotentny – można go uruchomić ponownie.
- `2026-12-31_show_unscheduled_tasks.sql` – Zadania bez godziny nad planem dnia (ustawienie „Pokazuj zadania poza planem dnia”); domyślnie wyłączone. Skrypt idempotentny – można go uruchomić ponownie.
- `2027-01-01_content_shares.sql` – Udostępnianie filmów, przepisów i notatek tylko do odczytu (zastępuje 2027-01-01_movie_shares.sql). · obj: content_shares, content_shares_select, content_shares_insert, content_shares_delete, content_shares_enforce_share_trust, delete_item_shares, recipes_delete_shares, notes_delete_shares, get_shared_movies, get_shared_recipes
- `2027-01-01_letter_numbering.sql` – Pisma: karta sprawy z wymianą pism w obu kierunkach. Sprawa nosi sygnaturę n.mm.rrrr.KOD, każde pismo ma przyrostek -1, -2… Jeden licznik (konto + rok pisma),… · obj: compute_letter_signature
- `2027-01-01_letters_awaiting.sql` – Pisma oczekujące na odpowiedź: ustawienie „pokazuj na górze listy” oraz automatyczne uzupełnianie daty odpowiedzi, gdy do sprawy trafia pismo przychodzące. · obj: letters_mark_replied
- `2027-01-01_merge_letter_cases.sql` – Łączenie dwóch spraw z rejestru pism. Zostaje sprawa o wcześniejszej sygnaturze (rok, numer); pisma drugiej dostają jej sygnaturę z kolejnymi przyrostkami (wg… · obj: merge_letter_cases

## supabase/tests

- `poll_signups.sql` – Test funkcji book_meeting_poll_slots na czystym PostgreSQL (psql -v ON_ERROR_STOP=1 -f ...). · obj: pg_temp, auth, meeting_polls
- `rls_enabled.test.sql` – Każda tabela w schemacie public ma włączone RLS (poza publicznym rozkładem przystanków), a rola anon nie ma dostępu do tabel poza wizytówkami.
- `rls_isolation.test.sql` – Test zachowania polityk RLS, nie samego ich włączenia (to sprawdza rls_enabled.test.sql): dla każdej tabeli z kolumną user_id dwie osoby wstawiają po wierszu,… · obj: pg_temp
- `sharing_trust.test.sql` – Udostępnianie wymaga wzajemnego zaufania, odbiorca nie usuwa cudzych wpisów, tylko je odrzuca (supabase/sql/2026-12-29_sharing_trust.sql). · obj: pg_temp

## types

- `bills.ts`
- `connectedCalendars.ts`
- `events.ts` – Status wydarzenia dla kalendarzy niedostępności. · exp: EVENT_SHOW_AS_LABELS, DEFAULT_EVENT_SHOW_AS
- `finance.ts` – Finanse (od 1.40): profile, rachunki stałe (zaplanowane, z regułą powtarzania) i transakcje (faktyczne wpływy/wydatki).
- `googleCalendar.ts`
- `habits.ts` – Nawyk zdefiniowany przez użytkownika (max 8). 'id' dawnych nawyków = ich HabitKey.
- `letters.ts` – Jednostka terminu: dni (art. 57 § 1 KPA), tygodnie (§ 2), miesiące (§ 3). · exp: LETTER_CATEGORIES, CATEGORY_CODE_MAP, RESPONSE_TERMS, LETTER_STATUSES, LETTER_CHANNELS
- `meetingPolls.ts` – availability – uczestnicy zaznaczają, kiedy mogą; signup – zapisują się na terminy z ograniczoną liczbą miejsc. · exp: MEETING_POLL_SLOT_DURATIONS
- `moods.ts`
- `movies.ts` – Pozycja z listy udostępnionej przez inną osobę (get_shared_movies) – bez danych prywatnych właściciela. · exp: MEDIA_TYPE_LABELS
- `notes.ts`
- `outlookCalendar.ts`
- `people.ts`
- `pkpplk.ts`
- `prices.ts` – Katalog cen produktów: średnia cena za jednostkę (zł) liczona ze wszystkich importów (średnia ważona liczbą wystąpień). · exp: PRICE_UNITS, STORE_LABELS
- `profiles.ts`
- `recipes.ts` – Jedyne źródło prawdy dla kategorii przepisów. Wartości muszą być zgodne z enumem 'public.recipe_category' w bazie (patrz migracja… · exp: RECIPE_CATEGORIES, DEFAULT_RECIPE_CATEGORY, isRecipeCategory
- `reports.ts` – Rola czcionki w szablonie protokołu.
- `schemas.ts`
- `settings.ts` – Ustawienia użytkownika (tabela settings): kolumny w lib/db/columns.ts, wartości domyślne w config/defaults.ts.
- `shares.ts` – Udostępnianie treści tylko do odczytu (tabela content_shares).
- `shopping.ts`
- `streaks.ts`
- `tasks.ts`
- `toasts.ts` – 'null' – zamknięcie bez wyboru (Anuluj, Escape).
- `transport.ts`
- `weather.ts`
- `worklogs.ts`

