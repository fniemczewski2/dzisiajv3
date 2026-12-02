# Ocena skutków dla ochrony danych (DPIA) – moduł „Posiłki”

Dokument roboczy administratora. Wymaga przeglądu przez osobę z uprawnieniami prawnymi przed udostępnieniem
modułu użytkownikom innym niż administrator.

## 0. Czy DPIA jest wymagana

| Kryterium (wytyczne WP248 rev.01)    | Ocena                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| Dane szczególnych kategorii (art. 9) | Tak – dziennik posiłków i profil pozwalają wnioskować o stanie zdrowia, diecie, wyznaniu |
| Osoby szczególnie wrażliwe           | Możliwe: rejestracja otwarta dla każdego konta Google, bez weryfikacji wieku             |
| Systematyczne monitorowanie          | Nie: dane wprowadza użytkownik ręcznie, brak automatycznego zbierania                    |
| Duża skala                           | Prawdopodobnie nie: oczekiwane 10–100 kont w 12 miesięcy                                 |

Dwa spełnione kryteria – DPIA prowadzona.

## 1. Opis przetwarzania (art. 35 ust. 7 lit. a)

| Element          | Opis                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Administrator    | Franciszek Niemczewski – Usługi IT                                                                                                                                  |
| Kto może włączyć | Każdy użytkownik; bez wyraźnej zgody endpoint profilu nie przyjmuje danych                                                                                          |
| Źródła           | Dane wpisywane przez użytkownika; wartości produktów z etykiet oraz z Open Food Facts i USDA FoodData Central                                                       |
| Kategorie danych | Profil: płeć, wiek, masa, wzrost, aktywność, dieta, wykluczenia pokarmowe. Dziennik: produkt, ilość, data i pora posiłku. Katalog: nazwa, marka, kod, wartości      |
| Cel              | Wyliczenie dziennego spożycia, porównanie z normami, wskazanie niedoborów i nadmiarów oraz składników uzupełniających. Brak profilowania i udostępniania            |
| Dlaczego art. 9  | Dziennik posiłków pozwala wnioskować o stanie zdrowia; dieta bywa związana z wyznaniem (koszerna, halal) lub światopoglądem (weganizm)                              |
| Przechowywanie   | Profil – do cofnięcia zgody, usunięcia profilu albo konta. Dziennik – 24 miesiące od daty posiłku (usuwanie automatyczne). Katalog – do usunięcia przez użytkownika |
| Lokalizacja      | Baza Supabase w UE (eu-north-1), funkcje Vercel w Sztokholmie (`arn1`)                                                                                              |
| Dostęp           | Użytkownik (RLS „tylko właściciel”); administrator ma techniczny dostęp przez panel Supabase, ale nie odczyta profilu bez klucza aplikacji                          |
| Szyfrowanie      | Profil żywieniowy szyfrowany kluczem serwera (`lib/server/tokenCrypto.ts`), klucz poza bazą. Dziennik i katalog jawne – sumy liczone po stronie bazy                |
| Skala            | Oczekiwane 10–100 kont w 12 miesięcy                                                                                                                                |
| Logi             | Endpoint profilu loguje wyłącznie komunikat błędu, bez treści żądania                                                                                               |

## 2. Niezbędność i proporcjonalność (art. 35 ust. 7 lit. b)

| Zasada                      | Realizacja                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Podstawa prawna             | Wyraźna zgoda (art. 9 ust. 2 lit. a) wyrażana osobno przed pierwszym zapisem profilu, nie w regulaminie; cofana w ustawieniach |
| Minimalizacja               | Zbierane wyłącznie pola wzoru Mifflina-St Jeora i norm IŻŻ; brak wyników badań, chorób, leków i pomiarów medycznych            |
| Ograniczenie przechowywania | Dziennik usuwany po 24 miesiącach; profil i katalog do decyzji użytkownika                                                     |
| Kontrola użytkownika        | GET/PUT/DELETE profilu; eksport i usunięcie konta obejmują cztery tabele modułu (`config/userData.ts`, testy pokrycia)         |
| Rozdzielenie celów          | Dane nie zasilają powiadomień, statystyk zbiorczych ani innych modułów                                                         |
| Małoletni                   | Polityka wymaga ukończenia 16 lat; wiek nie jest weryfikowany (jak w pozostałych modułach)                                     |

## 3. Ryzyka i środki (art. 35 ust. 7 lit. c–d)

| Ryzyko                                             | Ocena | Środki                                                                                                                        |
| -------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| Wyciek bazy ujawnia dane o zdrowiu                 | 2/3   | Profil zaszyfrowany kluczem spoza bazy; dziennik chroniony RLS i szyfrowaniem dysku dostawcy                                  |
| Błąd polityk RLS odsłania dane innego użytkownika  | 1/3   | Osobne polityki dla każdej operacji i tabeli, `revoke` dla roli `anon`, test pokrycia tabel w eksporcie i usuwaniu konta      |
| Szkodliwa decyzja żywieniowa na podstawie wyliczeń | 2/2   | Zastrzeżenie w interfejsie i polityce, że to nie porada; normy dla osób zdrowych; brak diet leczniczych i oceny stanu zdrowia |
| Dostęp administratora                              | 1/2   | Uwierzytelnianie dwuskładnikowe; profil nieczytelny z panelu bazy; brak dziennika dostępu administratora                      |
| Ujawnienie przez logi                              | 1/2   | Logi bez treści żądania i bez obiektów błędów                                                                                 |
| Przekazanie danych do zewnętrznej bazy produktów   | 1/2   | Zapytanie zawiera wyłącznie nazwę lub kod produktu; bez identyfikatora użytkownika, profilu i dziennika                       |

## 4. Środki organizacyjne

Jak w `docs/DPIA-poczta.md`, punkt 4 (umowy powierzenia, region funkcji, procedura naruszeń, kopie zapasowe,
opinia prawna). Dodatkowo: przegląd wartości norm przy każdej aktualizacji opracowania IŻŻ.

## 5. Decyzja i konsultacja z organem (art. 36)

Ryzyko szczątkowe wg administratora: niskie prawdopodobieństwo, wysoka dotkliwość. Zastosowane środki –
szyfrowanie profilu, RLS, minimalizacja zakresu, krótka retencja dziennika – sprowadzają ryzyko poniżej progu
„wysokiego ryzyka mimo zabezpieczeń”, więc uprzednia konsultacja z Prezesem UODO nie jest w ocenie
administratora wymagana. Decyzję należy zrewidować, jeśli liczba kont przekroczy 1000 albo moduł zacznie
przetwarzać dane wykraczające poza zakres z punktu 1.

## 6. Do wykonania przed udostępnieniem modułu

- [x] Ekran wyraźnej zgody przed pierwszym zapisem profilu (wersjonowana, cofalna) – `pages/meals.tsx`
- [x] Automatyczne usuwanie wpisów dziennika starszych niż 24 miesiące – `pages/api/nutrition/purge.ts` (cron)
- [x] Zastrzeżenie „to nie jest porada dietetyczna” widoczne w module – `components/meals/DayNutrition.tsx`
- [~] Weryfikacja wartości norm z „Normami żywienia dla populacji Polski” (NIZP-PZH). Potwierdzone:
  współczynniki PAL (1,4 / 1,6 / 1,8 / 2,0), RDA białka (0,90 g/kg m.c.; 1,10 powyżej 65 lat),
  RI węglowodanów (45–65% energii) i tłuszczów (20–35%), AI błonnika (25 g; 20 g powyżej 65 lat),
  AI sodu (1500 / 1300 / 1200 mg wg wieku) oraz to, że normy krajowe nie ustalają własnych UL
  i odsyłają do EFSA. **Do weryfikacji**: RDA żelaza, wapnia, magnezu, cynku, witamin D i B12 oraz
  folianów w podziale na płeć i grupy wieku wobec wydania 2024
- [ ] Przegląd dokumentu przez osobę z uprawnieniami prawnymi
