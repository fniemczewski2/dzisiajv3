-- Przepisy: gramatura składników i masa gotowej potrawy; posiłki: pozycja będąca porcją przepisu.
--
-- `recipes.products` (same nazwy) zostaje bez zmian – korzystają z niego listy zakupów i eksport do
-- Obsidiana. Gramatura trafia do nowej kolumny `ingredients`:
--   [{ "name": "ryż", "amount_g": 120, "product_id": "<food_products.id>" | null }, …]
-- `yield_g` to masa gotowej potrawy; bez niej liczymy sumę składników (pomijamy ubytek wody).
--
-- Skrypt idempotentny.

begin;

alter table public.recipes
  add column if not exists ingredients jsonb,
  add column if not exists yield_g numeric;

-- Pozycja posiłku może być porcją przepisu zamiast produktu; amount_g to gramatura porcji.
alter table public.meal_items
  add column if not exists recipe_id uuid references public.recipes (id) on delete set null;

create index if not exists meal_items_recipe_id_idx on public.meal_items (recipe_id);

commit;
