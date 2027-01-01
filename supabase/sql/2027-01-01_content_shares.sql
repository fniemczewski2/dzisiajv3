-- Udostępnianie filmów, przepisów i notatek tylko do odczytu (zastępuje 2027-01-01_movie_shares.sql).
--
-- Zakres: cała lista, folder notatek (z podfolderami) albo pojedynczy wpis. Polityki tabel movies, recipes i notes
-- zostają bez zmian: wiersze czyta i zmienia wyłącznie właściciel. Odbiorca czyta je funkcjami get_shared_*,
-- więc nie ma drogi zapisu.
-- Uruchom PRZED wdrożeniem aplikacji, po 2026-12-29_sharing_trust.sql. Skrypt można uruchomić ponownie.

begin;

create table if not exists public.content_shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  shared_with_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  scope text not null default 'all',
  -- Nazwa folderu albo id wpisu (tekstem: notatki mają id liczbowe, przepisy uuid); '' dla całej listy.
  target text not null default '',
  created_at timestamptz not null default now(),
  constraint content_shares_key unique (user_id, shared_with_id, kind, scope, target),
  constraint content_shares_not_self check (user_id <> shared_with_id),
  constraint content_shares_kind check (kind in ('movies', 'recipes', 'notes')),
  constraint content_shares_scope check (
    scope = 'all' or (scope = 'item' and kind <> 'movies') or (scope = 'folder' and kind = 'notes')
  ),
  constraint content_shares_target check ((scope = 'all') = (target = '') and char_length(target) <= 200)
);
create index if not exists content_shares_shared_with_id_idx on public.content_shares (shared_with_id);

alter table public.content_shares enable row level security;
-- Bez UPDATE: zmiana odbiorcy lub zakresu to usunięcie i nowe udostępnienie.
revoke all on public.content_shares from anon, authenticated;
grant select, insert, delete on public.content_shares to authenticated;
grant all on public.content_shares to service_role;

drop policy if exists content_shares_select on public.content_shares;
create policy content_shares_select on public.content_shares for select to authenticated
  using ((select auth.uid()) in (user_id, shared_with_id));

drop policy if exists content_shares_insert on public.content_shares;
create policy content_shares_insert on public.content_shares for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Właściciel odbiera dostęp, odbiorca może zrezygnować.
drop policy if exists content_shares_delete on public.content_shares;
create policy content_shares_delete on public.content_shares for delete to authenticated
  using ((select auth.uid()) in (user_id, shared_with_id));

drop trigger if exists content_shares_enforce_share_trust on public.content_shares;
create trigger content_shares_enforce_share_trust before insert or update on public.content_shares
  for each row execute function public.enforce_share_trust('shared_with_id');

-- Jeśli wcześniejszy skrypt był uruchomiony: przeniesienie udostępnień filmów.
do $$
begin
  if to_regclass('public.movie_shares') is not null then
    insert into public.content_shares (id, user_id, shared_with_id, kind, created_at)
      select id, user_id, shared_with_id, 'movies', created_at from public.movie_shares
      on conflict do nothing;
  end if;
end $$;

-- Usunięcie przepisu lub notatki usuwa jej udostępnienia.
create or replace function public.delete_item_shares()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.content_shares
   where user_id = old.user_id and kind = tg_argv[0] and scope = 'item' and target = old.id::text;
  return old;
end;
$$;
revoke all on function public.delete_item_shares() from public, anon, authenticated;

drop trigger if exists recipes_delete_shares on public.recipes;
create trigger recipes_delete_shares after delete on public.recipes
  for each row execute function public.delete_item_shares('recipes');
drop trigger if exists notes_delete_shares on public.notes;
create trigger notes_delete_shares after delete on public.notes
  for each row execute function public.delete_item_shares('notes');

-- Filmy: bez notatek, postępu seriali i dat obejrzenia.
create or replace function public.get_shared_movies(p_owner uuid)
returns table (
  id uuid, title text, genre text, rating numeric, platforms text[], description text, watched boolean,
  media_type text, tmdb_id integer, poster_path text, release_year smallint, seasons_count smallint,
  episodes_count integer, series_status text, created_at timestamptz, updated_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select m.id, m.title, m.genre, m.rating, m.platforms, m.description, m.watched, m.media_type, m.tmdb_id,
         m.poster_path, m.release_year, m.seasons_count, m.episodes_count, m.series_status, m.created_at, m.updated_at
    from public.movies m
   where m.user_id = p_owner
     and exists (select 1 from public.content_shares s
                  where s.user_id = p_owner and s.shared_with_id = (select auth.uid()) and s.kind = 'movies')
$$;
revoke all on function public.get_shared_movies(uuid) from public, anon;
grant execute on function public.get_shared_movies(uuid) to authenticated;

create or replace function public.get_shared_recipes(p_owner uuid)
returns table (
  id uuid, name text, category text, products text[], description text, ingredients jsonb, yield_g numeric,
  created_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select r.id, r.name, r.category::text, r.products, r.description, r.ingredients, r.yield_g, r.created_at
    from public.recipes r
   where r.user_id = p_owner
     and exists (select 1 from public.content_shares s
                  where s.user_id = p_owner and s.shared_with_id = (select auth.uid()) and s.kind = 'recipes'
                    and (s.scope = 'all' or (s.scope = 'item' and s.target = r.id::text)))
$$;
revoke all on function public.get_shared_recipes(uuid) from public, anon;
grant execute on function public.get_shared_recipes(uuid) to authenticated;

-- Notatki: bez zarchiwizowanych i bez informacji o przypięciu. Folder obejmuje podfoldery.
create or replace function public.get_shared_notes(p_owner uuid)
returns table (id integer, title text, items text[], bg_color text, folder text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.id, n.title, n.items, n.bg_color, n.folder, n.updated_at
    from public.notes n
   where n.user_id = p_owner
     and not coalesce(n.archived, false)
     and exists (select 1 from public.content_shares s
                  where s.user_id = p_owner and s.shared_with_id = (select auth.uid()) and s.kind = 'notes'
                    and (s.scope = 'all'
                         or (s.scope = 'item' and s.target = n.id::text)
                         or (s.scope = 'folder' and (n.folder = s.target or starts_with(n.folder, s.target || '/')))))
   order by n.updated_at desc
$$;
revoke all on function public.get_shared_notes(uuid) from public, anon;
grant execute on function public.get_shared_notes(uuid) to authenticated;

-- Adresy osób powiązanych: jak w 2026-12-29_sharing_trust.sql, dodatkowo przez udostępnione listy.
create or replace function public.get_related_emails(p_ids uuid[])
returns table (id uuid, email text) language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text
    from auth.users u
   where u.id = any (p_ids)
     and (
       u.id = auth.uid()
       or public.can_share(auth.uid(), u.id)
       or exists (select 1 from public.tasks x
                   where (x.user_id = auth.uid() and x.for_user_id = u.id)
                      or (x.user_id = u.id and x.for_user_id = auth.uid()))
       or exists (select 1 from public.events x
                   where (x.user_id = auth.uid() and x.shared_with_id = u.id)
                      or (x.user_id = u.id and x.shared_with_id = auth.uid()))
       or exists (select 1 from public.shopping_lists x
                   where (x.user_id = auth.uid() and x.shared_with_id = u.id)
                      or (x.user_id = u.id and x.shared_with_id = auth.uid()))
       or exists (select 1 from public.content_shares x
                   where (x.user_id = auth.uid() and x.shared_with_id = u.id)
                      or (x.user_id = u.id and x.shared_with_id = auth.uid()))
     )
$$;
revoke all on function public.get_related_emails(uuid[]) from public, anon;
grant execute on function public.get_related_emails(uuid[]) to authenticated;

-- Poprzednia tabela (po przeniesieniu danych i zmianie funkcji nic z niej nie korzysta).
drop table if exists public.movie_shares;

commit;
