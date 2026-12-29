-- 2026-12-29_hardening.sql
--
-- Utwardzenie bazy po audycie: limity Storage, search_path funkcji, EXECUTE dla anon, brakujący indeks,
-- listowanie bucketu avatars oraz retencja powiadomień (90 dni). Bezpieczny do ponownego uruchomienia.

begin;

update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['application/pdf'] where id = 'letters';
update storage.buckets set file_size_limit = 52428800, allowed_mime_types = array['application/json']
 where id = 'user-exports';

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as signature
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('update_google_tokens_updated_at', 'set_updated_at', '_update_updated_at',
         'check_profile_limit', 'tasks_set_timestamps', 'set_meeting_polls_updated_at',
         'set_meeting_poll_responses_updated_at', 'compute_letter_signature', 'set_letters_updated_at',
         'set_movie_watched_at')
  loop
    execute format('alter function %s set search_path = public, extensions', f.signature);
  end loop;

  for f in
    select p.oid::regprocedure as signature
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('can_access_event', 'handle_new_user', 'rls_auto_enable', 'slack_capture_task_deletion')
  loop
    execute format('revoke execute on function %s from public, anon', f.signature);
  end loop;
end $$;

-- can_access_event jest używana w politykach RLS zalogowanych użytkowników.
grant execute on function public.can_access_event(uuid) to authenticated, service_role;

create index if not exists event_overrides_event_id_idx on public.event_overrides (event_id);

-- Publiczne adresy plików działają bez polityki SELECT; polityka pozwalała listować wszystkie awatary.
drop policy if exists "Public Access" on storage.objects;
drop policy if exists "avatars_select_own" on storage.objects;
create policy "avatars_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and owner = (select auth.uid()));

commit;

-- RODO art. 5 ust. 1 lit. e (ograniczenie przechowywania): powiadomienia starsze niż 90 dni są usuwane co noc.
select cron.schedule('purge-old-notifications', '37 3 * * *',
  $$delete from public.notifications where created_at < now() - interval '90 days'$$);
