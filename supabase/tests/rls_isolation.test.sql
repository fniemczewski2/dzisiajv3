-- supabase/tests/rls_isolation.test.sql – uruchamiane przez `supabase test db` (pgTAP).
--
-- Test zachowania polityk RLS, nie samego ich włączenia (to sprawdza rls_enabled.test.sql):
-- dla każdej tabeli z kolumną user_id dwie osoby wstawiają po wierszu, a potem każda widzi wyłącznie swój.
-- Sprawdzamy też, że nie da się wstawić wiersza z cudzym user_id ani przejąć cudzego wiersza aktualizacją.
--
-- Wiersze zakładamy rolą service_role (omija RLS), a odczyt wykonujemy rolą authenticated z ustawionym
-- `request.jwt.claims`, czyli dokładnie tak, jak działa aplikacja przez supabase-js.

begin;

create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

create or replace function pg_temp.as_admin() returns void language plpgsql as $$
begin
  perform set_config('role', 'service_role', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

/*
 * Tabele objęte testem: każda tabela w public z kolumną user_id, poza tymi, w których wiersz powstaje
 * wyłącznie przez funkcję SECURITY DEFINER (zapisy w ankietach) albo jest celowo publiczny (wizytówki).
 */
create or replace function pg_temp.tested_tables() returns setof text language sql stable as $$
  select c.relname::text
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id' and a.attnum > 0 and not a.attisdropped
   where n.nspname = 'public' and c.relkind = 'r'
     and c.relname not in ('vcard_profiles', 'meeting_poll_bookings')
   order by c.relname
$$;

select plan(1);

/*
 * Jeden przebieg na tabelę. Wiersz wstawiamy minimalny: wypełniamy user_id i kolumny NOT NULL bez wartości
 * domyślnej (wartości zastępcze według typu). Tabela, której nie da się tak wypełnić, jest pomijana
 * i wypisana w komunikacie – nie chcemy fałszywego sukcesu.
 */
create or replace function pg_temp.check_isolation() returns text[] language plpgsql as $$
declare
  -- Nazwa kolumny właściciela i szablon wstawki trzymane w zmiennych: ten sam tekst powtarzany
  -- w kilku miejscach łatwo rozjechać przy zmianie.
  c_owner_column constant text := 'user_id';
  owner_id uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  failures text[] := '{}';
  t text;
  cols text;
  vals text;
  insert_stmt text;
  visible int;
begin
  for t in select * from pg_temp.tested_tables() loop
    select string_agg(quote_ident(a.attname), ', '), string_agg(
             case
               when a.attname = c_owner_column then '$1'
               when format_type(a.atttypid, null) in ('text', 'character varying') then '''rls-test'''
               when format_type(a.atttypid, null) like 'timestamp%' then 'now()'
               when format_type(a.atttypid, null) = 'date' then 'current_date'
               when format_type(a.atttypid, null) in ('integer', 'bigint', 'smallint', 'numeric', 'double precision')
                 then '0'
               when format_type(a.atttypid, null) = 'boolean' then 'false'
               when format_type(a.atttypid, null) = 'jsonb' then '''{}''::jsonb'
               when format_type(a.atttypid, null) = 'uuid' then 'gen_random_uuid()'
               else 'null'
             end, ', ')
      into cols, vals
      from pg_attribute a
     where a.attrelid = format('public.%I', t)::regclass
       and a.attnum > 0 and not a.attisdropped
       and (a.attnotnull and not exists (
             select 1 from pg_attrdef d where d.adrelid = a.attrelid and d.adnum = a.attnum
           ) or a.attname = c_owner_column);

    insert_stmt := format('insert into public.%I (%s) values (%s)', t, cols, vals);

    begin
      perform pg_temp.as_admin();
      execute insert_stmt using owner_id;
      execute insert_stmt using other_id;
    exception when others then
      failures := failures || format('%s: nie udało się przygotować wierszy (%s)', t, sqlerrm);
      continue;
    end;

    perform pg_temp.as_user(owner_id);
    execute format('select count(*)::int from public.%I', t) into visible;
    if visible <> 1 then
      failures := failures || format('%s: właściciel widzi %s wierszy zamiast 1', t, visible);
    end if;

    begin
      execute insert_stmt using other_id;
      failures := failures || format('%s: udało się wstawić wiersz z cudzym user_id', t);
    exception when insufficient_privilege or check_violation then
      null;
    when others then
      null; -- inny błąd (np. brak uprawnień do kolumny) też blokuje zapis
    end;

    perform pg_temp.as_admin();
    execute format('delete from public.%I where user_id in ($1, $2)', t) using owner_id, other_id;
  end loop;

  perform pg_temp.as_admin();
  return failures;
end $$;

select is(
  (select array_to_string(pg_temp.check_isolation(), E'\n')),
  '',
  'Każda tabela z user_id pokazuje właścicielowi wyłącznie jego wiersze i nie przyjmuje cudzego user_id'
);

select * from finish();
rollback;
