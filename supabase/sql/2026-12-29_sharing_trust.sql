-- 2026-12-29_sharing_trust.sql
--
-- Udostępnianie tylko przy wzajemnym zaufaniu (obie osoby mają swój adres na liście settings.users), usuwanie zadań
-- i wydarzeń tylko przez właściciela oraz odrzucanie udostępnionego wpisu przez odbiorcę.
-- Uruchom PRZED wdrożeniem wersji aplikacji, która woła nowe funkcje. Po wdrożeniu aplikacji i funkcji
-- send-love uruchom 2026-12-29_sharing_rpc_revoke.sql. Skrypt jest bezpieczny do ponownego uruchomienia.

begin;

create or replace function public.can_share(p_owner uuid, p_target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from auth.users o
      join public.settings so on so.user_id = o.id
      cross join auth.users t
      join public.settings st on st.user_id = t.id
     where o.id = p_owner and t.id = p_target
       and lower(t.email) in (select lower(btrim(x)) from unnest(so.users) as x)
       and lower(o.email) in (select lower(btrim(x)) from unnest(st.users) as x)
  )
$$;
revoke all on function public.can_share(uuid, uuid) from public, anon, authenticated;

-- Nowe udostępnienie (albo zmiana odbiorcy) wymaga wzajemnego zaufania. Istniejące udostępnienia zostają.
-- Zapisy serwera (service_role, auth.uid() = null) przechodzą.
create or replace function public.enforce_share_trust()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  new_share uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  if auth.uid() is null or new_share is null or new_share = new.user_id then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new_share is not distinct from (to_jsonb(old) ->> tg_argv[0])::uuid then
      return new;
    end if;
  end if;
  if not public.can_share(new.user_id, new_share) then
    raise exception 'share_not_trusted' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_share_trust() from public, anon, authenticated;

drop trigger if exists tasks_enforce_share_trust on public.tasks;
create trigger tasks_enforce_share_trust before insert or update on public.tasks
  for each row execute function public.enforce_share_trust('for_user_id');

drop trigger if exists events_enforce_share_trust on public.events;
create trigger events_enforce_share_trust before insert or update on public.events
  for each row execute function public.enforce_share_trust('shared_with_id');

drop trigger if exists shopping_lists_enforce_share_trust on public.shopping_lists;
create trigger shopping_lists_enforce_share_trust before insert or update on public.shopping_lists
  for each row execute function public.enforce_share_trust('shared_with_id');

-- Jak dotąd: tylko właściciel zmienia odbiorcę. Wyjątek: zwrot wpisu właścicielowi (odrzucenie).
create or replace function public.enforce_shared_row_ownership()
returns trigger language plpgsql set search_path = public as $$
declare
  share_col text := tg_argv[0];
  uid uuid := auth.uid();
  old_share uuid;
  new_share uuid;
begin
  if uid is null then
    return new;
  end if;

  if new.user_id is distinct from old.user_id then
    raise exception 'user_id is immutable' using errcode = '42501';
  end if;

  old_share := (to_jsonb(old) ->> share_col)::uuid;
  new_share := (to_jsonb(new) ->> share_col)::uuid;

  if new_share is distinct from old_share
     and new_share is not null
     and new_share is distinct from old.user_id
     and uid is distinct from old.user_id then
    raise exception 'only the owner can change who a row is shared with' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Całkowite usunięcie: tylko właściciel.
drop policy if exists "events_delete_own_or_shared" on public.events;
drop policy if exists "events_delete_own" on public.events;
create policy "events_delete_own" on public.events for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can delete tasks" on public.tasks;
create policy "Users can delete tasks" on public.tasks for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Odbiorca odrzuca udostępniony wpis: znika u niego, a u właściciela zostaje z dopiskiem w opisie.
create or replace function public.reject_shared_item(p_kind text, p_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_note text;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Brak autoryzacji.' using errcode = '42501';
  end if;
  select 'Odrzucone przez: ' || u.email into v_note from auth.users u where u.id = v_uid;

  if p_kind = 'task' then
    update public.tasks
       set for_user_id = user_id,
           description = concat_ws(E'\n', nullif(description, ''), v_note),
           status = case when status = 'waiting_for_acceptance' then 'pending' else status end
     where id = p_id::integer and for_user_id = v_uid and user_id <> v_uid;
    get diagnostics v_count = row_count;
    if v_count > 0 then
      delete from public.task_reminders where task_id::text = p_id and user_id = v_uid;
    end if;
  elsif p_kind = 'event' then
    update public.events
       set shared_with_id = null,
           description = concat_ws(E'\n', nullif(description, ''), v_note)
     where id = p_id::uuid and shared_with_id = v_uid and user_id <> v_uid;
    get diagnostics v_count = row_count;
  else
    raise exception 'Nieznany rodzaj wpisu.' using errcode = '22023';
  end if;

  return v_count > 0;
end;
$$;
revoke all on function public.reject_shared_item(text, text) from public, anon;
grant execute on function public.reject_shared_item(text, text) to authenticated;

-- Id osoby po adresie: tylko przy wzajemnym zaufaniu (albo własny adres).
create or replace function public.get_trusted_user_id(p_email text)
returns uuid language sql stable security definer set search_path = '' as $$
  select u.id
    from auth.users u
   where lower(u.email) = lower(btrim(p_email))
     and (u.id = auth.uid() or public.can_share(auth.uid(), u.id))
   limit 1
$$;
revoke all on function public.get_trusted_user_id(text) from public, anon;
grant execute on function public.get_trusted_user_id(text) to authenticated;

-- Adresy tylko osób powiązanych z wywołującym: zaufanych albo takich, z którymi ma wspólny wpis.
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
     )
$$;
revoke all on function public.get_related_emails(uuid[]) from public, anon;
grant execute on function public.get_related_emails(uuid[]) to authenticated;

commit;
