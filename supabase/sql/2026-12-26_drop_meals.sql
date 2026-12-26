-- supabase/sql/2026-12-26_drop_meals.sql
-- Usunięcie modułu „Posiłki”. Kod aplikacji (strona, komponenty, hooki, endpointy /api/nutrition,
-- lib/nutrition, typy, pozycje menu, briefu i podsumowania roku) został usunięty razem z tą migracją.
--
-- UWAGA: operacja kasuje dane bezpowrotnie. Dziennik posiłków, katalog produktów i zaszyfrowany profil
-- żywieniowy znikają wraz z tabelami; po uruchomieniu nie da się ich odtworzyć inaczej niż z kopii
-- zapasowej bazy. Przed uruchomieniem warto wyeksportować dane konta (moduł Dane w Ustawieniach),
-- bo wpisy tych tabel nie są już ujęte w eksporcie (config/userData.ts).
--
-- Kolejność: meal_items zależy od meals (on delete cascade) i od food_products (on delete set null),
-- więc kasujemy je pierwsze. `if exists` i `cascade` sprawiają, że skrypt jest idempotentny i usuwa
-- wraz z tabelami ich polityki RLS, indeksy i wyzwalacze.

drop table if exists public.meal_items cascade;
drop table if exists public.meals cascade;
drop table if exists public.food_products cascade;
drop table if exists public.diet_profiles cascade;

-- Przepisy zostają. W kolumnie recipes.ingredients (jsonb) pozostaje pole „product_id” wskazujące
-- nieistniejący już katalog produktów – nigdy nie było kluczem obcym i nie jest już nigdzie czytane.
