-- Moduł „Posiłki”: produkty, posiłki, pozycje posiłków i profil żywieniowy.
--
-- Dane o żywieniu to dane dotyczące zdrowia (art. 9 RODO), dlatego:
--   * każda tabela ma RLS ograniczony do właściciela, bez wyjątków dla anon,
--   * profil żywieniowy (wiek, płeć, masa, aktywność, wykluczenia) trzymamy zaszyfrowany
--     w jednej kolumnie `profile_encrypted` – klucz ma wyłącznie serwer (lib/server/tokenCrypto.ts),
--     więc nawet odczyt bazy nie ujawnia parametrów zdrowotnych,
--   * dziennik posiłków zostaje jawny (inaczej nie dałoby się liczyć sum w bazie), ale jest objęty RLS
--     i wchodzi do eksportu oraz usuwania konta (config/userData.ts).
--
-- Skrypt idempotentny.

begin;

-- 1. Produkty: wartości zawsze na 100 g (albo 100 ml dla płynów), żeby przeliczenia były jednolite.
create table if not exists public.food_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  brand text,
  barcode text,
  -- Skąd pochodzą wartości: etykieta, Open Food Facts, USDA, wpis ręczny.
  source text not null default 'manual',
  -- „solid” (na 100 g) albo „liquid” (na 100 ml).
  basis text not null default 'solid',
  kcal numeric(8, 2),
  protein_g numeric(8, 2),
  carbs_g numeric(8, 2),
  sugars_g numeric(8, 2),
  fat_g numeric(8, 2),
  saturated_fat_g numeric(8, 2),
  fiber_g numeric(8, 2),
  -- Mikroelementy w jednostkach z norm: mg albo µg (zob. lib/nutrition/nutrients.ts).
  sodium_mg numeric(8, 2),
  iron_mg numeric(8, 2),
  calcium_mg numeric(8, 2),
  magnesium_mg numeric(8, 2),
  zinc_mg numeric(8, 2),
  vitamin_d_ug numeric(8, 2),
  vitamin_b12_ug numeric(8, 2),
  folate_ug numeric(8, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists food_products_user_name_idx on public.food_products (user_id, name);
create unique index if not exists food_products_user_barcode_idx
  on public.food_products (user_id, barcode) where barcode is not null;

-- 2. Posiłki i ich pozycje. Wartości liczymy z pozycji, nie zapisujemy sum –
--    poprawka produktu naprawia wtedy całą historię.
create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  -- breakfast | lunch | dinner | snack
  slot text not null default 'snack',
  name text,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists meals_user_date_idx on public.meals (user_id, date);

create table if not exists public.meal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  meal_id uuid not null references public.meals (id) on delete cascade,
  product_id uuid references public.food_products (id) on delete set null,
  -- Nazwa kopiowana w chwili dodania: usunięty produkt nie kasuje historii posiłku.
  product_name text not null,
  amount_g numeric(8, 2) not null,
  created_at timestamptz not null default now()
);

create index if not exists meal_items_meal_idx on public.meal_items (meal_id);

-- 3. Profil żywieniowy: jeden na użytkownika, treść zaszyfrowana po stronie serwera.
create table if not exists public.diet_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Zaszyfrowany JSON: { sex, birthYear, weightKg, heightCm, activity, diet, exclusions[] }.
  profile_encrypted text not null,
  updated_at timestamptz not null default now()
);

-- 4. RLS: wyłącznie właściciel, dla każdej operacji osobno.
do $$
declare
  t text;
begin
  foreach t in array array['food_products', 'meals', 'meal_items', 'diet_profiles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I', t);
    execute format(
      'create policy "%1$s_select_own" on public.%1$I for select using ((select auth.uid()) = user_id)', t);
    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I', t);
    execute format(
      'create policy "%1$s_insert_own" on public.%1$I for insert with check ((select auth.uid()) = user_id)', t);
    execute format('drop policy if exists "%1$s_update_own" on public.%1$I', t);
    execute format(
      'create policy "%1$s_update_own" on public.%1$I for update using ((select auth.uid()) = user_id) '
      'with check ((select auth.uid()) = user_id)', t);
    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I', t);
    execute format(
      'create policy "%1$s_delete_own" on public.%1$I for delete using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

grant select, insert, update, delete on
  public.food_products, public.meals, public.meal_items, public.diet_profiles to authenticated;

commit;
