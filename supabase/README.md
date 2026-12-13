# Supabase - schemat i RLS pod kontrolą wersji

Do tej pory tabele i polityki RLS były konfigurowane wyłącznie przez Dashboard
Supabase i nie istniały nigdzie w repozytorium. Ten folder to początek
przenoszenia tego do wersjonowanych migracji SQL.

## Krok 1: wyciągnięcie aktualnego schematu z produkcji

Dwie opcje - wybierz jedną.

### Opcja A (zalecana): Supabase CLI

```bash
npm install -g supabase
supabase login
supabase link --project-ref awgzftvoqyafqlsntmcc
supabase db pull
```

`db pull` wygeneruje pierwszą migrację w `supabase/migrations/` na podstawie
faktycznego stanu produkcji (tabele, kolumny, indeksy, RLS, triggery,
funkcje) - to najbardziej kompletna i wiarygodna metoda, bo korzysta
z `pg_dump`, a nie z ręcznie pisanego zapytania.

### Opcja B: SQL Editor w Dashboardzie

Uruchom `introspect_schema.sql` z tego folderu w Dashboard → SQL Editor.
Zwraca jeden JSON z całym schematem `public` (kolumny, klucze, indeksy,
triggery, RLS, polityki, uprawnienia ról, funkcje z kodem), Storage,
triggerami na `auth.users` oraz listą wykrytych problemów bezpieczeństwa
(`security_findings`). Zapytanie tylko czyta katalog systemowy.

## Krok 2: przegląd i pierwsza migracja

Po wyciągnięciu schematu (metodą A lub B) należy sprawdzić:

- czy nazwy kolumn są konsekwentnie `snake_case`,
- czy typy danych są dopasowane (np. `timestamptz` zamiast `text` na daty,
  `numeric` zamiast `float8` na kwoty pieniężne, `uuid` na klucze obce do
  `auth.users`),
- czy każda tabela z danymi użytkownika ma RLS włączone i polityki
  filtrujące po `auth.uid() = user_id` (nie po wartości z klienta),
- czy nie ma tabel z RLS włączonym, ale bez żadnej polityki (efektywnie
  blokuje to każdy dostęp, łącznie z właścicielem wiersza).

## Krok 3: kolejne zmiany

Od teraz każda zmiana schematu/RLS idzie przez:

```bash
supabase migration new <opisowa_nazwa>
# edytuj wygenerowany plik w supabase/migrations/
supabase db push
```

Dzięki temu każda zmiana ma historię w git, przechodzi code review i da się
odtworzyć całą bazę od zera na nowym środowisku.

## Stan na 2026-10: migracje poza repozytorium

Pliki z `supabase/migrations/` zostały usunięte z repo (wersja 1.38.7), a folder
jest w `.gitignore`. Wcześniejsza ręcznie pisana migracja bazowa nie
odpowiadała produkcji (brak kluczy obcych do `auth.users`, inne kolumny
`tasks`, tabela `reminders`, której na produkcji nie ma).

Dopóki tak zostaje:

1. Zmiany na produkcję wprowadzaj skryptem SQL w SQL Editorze i pisz je
   idempotentnie (`if not exists`, `drop … if exists`, `create or replace`),
   żeby ponowne uruchomienie było bezpieczne.
2. Po każdej zmianie uruchom `introspect_schema.sql` – sekcja
   `security_findings` powinna zawierać tylko pozycje świadomie zaakceptowane
   (np. publiczny odczyt `stops`, tabele obsługiwane wyłącznie przez
   service_role).
3. Docelowo: `supabase db pull` jako nowa migracja bazowa odzwierciedlająca
   produkcję i ponowne wersjonowanie folderu `migrations/`.

## Testy RLS

W `supabase/tests/` są dwa pliki pgTAP:

| Plik                     | Co sprawdza                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `rls_enabled.test.sql`   | strukturę: każda tabela `public` ma włączone RLS, `anon` nie ma uprawnień poza `vcard_profiles`, nikt poza service_role nie może `TRUNCATE` |
| `rls_isolation.test.sql` | zachowanie: dla każdej tabeli z kolumną `user_id` właściciel widzi wyłącznie swój wiersz, a zapis z cudzym `user_id` jest odrzucany         |

Uruchomienie lokalne (wymaga Dockera):

```bash
supabase db start
npm run test:db
```

Test izolacji buduje wiersze automatycznie: wypełnia `user_id` i kolumny `not null`
bez wartości domyślnej wartościami zastępczymi według typu. Tabelę, której nie da się
tak wypełnić, wypisuje w komunikacie zamiast cicho pominąć.

Pominięte celowo: `vcard_profiles` (wizytówka jest publiczna) i `meeting_poll_bookings`
(wiersz powstaje wyłącznie przez funkcję `security definer`, testowaną w `poll_signups.sql`).

W CI job „Baza (migracje i RLS)” uruchamia oba pliki, ale dopiero gdy w repozytorium
pojawi się `supabase/migrations/` – bez schematu lokalna baza jest pusta i test nie ma czego sprawdzać.
