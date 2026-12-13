# Dokumentacja Dzisiaj.Fun

Co gdzie jest i po co sięgać.

| Dokument                                                                                                 | Zawartość                                                        | Kiedy czytać                                          |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- |
| [FUNKCJE.md](FUNKCJE.md)                                                                                 | Wszystkie moduły i funkcje: co robią, pliki, tabele, ustawienia  | Szukasz, gdzie mieszka dana funkcja                   |
| [ARCHITECTURE.md](ARCHITECTURE.md)                                                                       | Budowa aplikacji, granica bezpieczeństwa, przepływy danych       | Zmieniasz coś przekrojowego                           |
| [API.md](API.md)                                                                                         | Endpointy `pages/api` i Edge Functions, uwierzytelnianie, limity | Piszesz lub wołasz endpoint                           |
| [CODEMAP.md](CODEMAP.md)                                                                                 | Indeks plików z opisem (generowany: `npm run codemap`)           | Szukasz pliku po nazwie funkcji lub tabeli            |
| [RUNBOOK.md](RUNBOOK.md)                                                                                 | Wdrożenia, migracje, cron, awarie, konfiguracja usług            | Wdrażasz albo coś przestało działać                   |
| [A11Y_AUDIT.md](A11Y_AUDIT.md)                                                                           | Audyt dostępności i stan poprawek                                | Zmieniasz interfejs                                   |
| [DPIA-zdrowie.md](DPIA-zdrowie.md), [DPIA-posilki.md](DPIA-posilki.md), [DPIA-poczta.md](DPIA-poczta.md) | Ocena skutków dla ochrony danych                                 | Dotykasz danych zdrowotnych, żywieniowych albo poczty |
| [mail-gateway/](mail-gateway/)                                                                           | Bramka poczty przychodzącej (Cloudflare Worker)                  | Zmieniasz przekierowania poczty                       |

Poza katalogiem `docs/`:

- [README.md](../README.md) – instalacja, zmienne środowiskowe, skrypty, struktura projektu.
- [CLAUDE.md](../CLAUDE.md) – indeks repozytorium i konwencje kodu.
- [`config/guideData.tsx`](../config/guideData.tsx) – przewodnik dla użytkownika (widok `/guide`).
- [`config/features.ts`](../config/features.ts) – karty funkcji na stronie startowej.
- [`supabase/sql/`](../supabase/sql/) – datowane skrypty SQL; kolejność i sposób uruchamiania w RUNBOOK.

## Zasada aktualizacji

Zmiana funkcji dotyka zwykle trzech miejsc: kodu, opisu dla użytkownika (`config/guideData.tsx`)
i mapy funkcji (`docs/FUNKCJE.md`). `docs/CODEMAP.md` aktualizuje się poleceniem `npm run codemap`
i jest sprawdzany w `npm run check`.
