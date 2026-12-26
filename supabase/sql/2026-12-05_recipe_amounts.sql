-- Przepisy: gramatura składników i masa gotowej potrawy.
--
-- `recipes.products` (same nazwy) zostaje bez zmian – korzystają z niego listy zakupów i eksport do
-- Obsidiana. Gramatura trafia do nowej kolumny `ingredients`:
--   [{ "name": "ryż", "amount_g": 120, "product_id": null }, …]
-- (`product_id` pochodzi z usuniętego modułu Posiłki i pozostaje puste – patrz 2026-12-26_drop_meals.sql)
-- `yield_g` to masa gotowej potrawy; bez niej liczymy sumę składników (pomijamy ubytek wody).
--
-- Skrypt idempotentny.

begin;

alter table public.recipes
  add column if not exists ingredients jsonb,
  add column if not exists yield_g numeric;

commit;
