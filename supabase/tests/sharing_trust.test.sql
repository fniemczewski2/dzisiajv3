-- supabase/tests/sharing_trust.test.sql – uruchamiane przez `supabase test db` (pgTAP).
--
-- Udostępnianie wymaga wzajemnego zaufania, odbiorca nie usuwa cudzych wpisów, tylko je odrzuca
-- (supabase/sql/2026-12-29_sharing_trust.sql).

begin;

\set owner_id '''00000000-0000-4000-8000-00000000000a'''
\set friend_id '''00000000-0000-4000-8000-00000000000b'''
\set stranger_id '''00000000-0000-4000-8000-00000000000c'''

create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id, email) values
  (:owner_id, 'owner@example.test'), (:friend_id, 'friend@example.test'), (:stranger_id, 'stranger@example.test');
insert into public.settings (user_id, users) values
  (:owner_id, array['friend@example.test']),
  (:friend_id, array['owner@example.test']),
  (:stranger_id, array['owner@example.test'])
on conflict (user_id) do update set users = excluded.users;

select plan(8);

select pg_temp.as_user(:stranger_id);

select throws_ok(
  format('insert into public.tasks (title, user_id, for_user_id) values (%L, %L, %L)',
         'spam', :stranger_id, :owner_id),
  'share_not_trusted', 'Obcy nie udostępni zadania');
select throws_ok(
  format('insert into public.events (title, start_time, end_time, user_id, shared_with_id) values (%L, now(), now(), %L, %L)',
         'spam', :stranger_id, :owner_id),
  'share_not_trusted', 'Obcy nie udostępni wydarzenia');
select throws_ok(
  format('insert into public.shopping_lists (name, user_id, shared_with_id) values (%L, %L, %L)',
         'spam', :stranger_id, :owner_id),
  'share_not_trusted', 'Obcy nie udostępni listy zakupów');
select is(public.get_trusted_user_id('owner@example.test'), null, 'Obcy nie pozna id konta po adresie');

select pg_temp.as_user(:owner_id);
select lives_ok(
  format('insert into public.tasks (title, user_id, for_user_id) values (%L, %L, %L)',
         'wspolne', :owner_id, :friend_id),
  'Udostępnienie przy wzajemnym zaufaniu działa');

select pg_temp.as_user(:friend_id);
delete from public.tasks where title = 'wspolne';
select is((select count(*)::int from public.tasks where title = 'wspolne'), 1, 'Odbiorca nie usuwa cudzego zadania');
select ok(
  public.reject_shared_item('task', (select id::text from public.tasks where title = 'wspolne')),
  'Odbiorca może odrzucić zadanie');

select pg_temp.as_user(:owner_id);
select is(
  (select description from public.tasks where title = 'wspolne'),
  'Odrzucone przez: friend@example.test', 'Właściciel widzi informację o odrzuceniu');

select * from finish();
rollback;
