-- Łączenie dwóch spraw z rejestru pism. Zostaje sprawa o wcześniejszej sygnaturze (rok, numer); pisma drugiej
-- dostają jej sygnaturę z kolejnymi przyrostkami (wg daty), a dawna sygnatura trafia do sygnatur obcych,
-- żeby synchronizacja z Gmailem nadal ją rozpoznawała. Wywołanie: rpc merge_letter_cases. Idempotentny.

begin;

create or replace function public.merge_letter_cases(p_first uuid, p_second uuid)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_target public.letter_cases%rowtype;
  v_source public.letter_cases%rowtype;
begin
  if p_first = p_second then
    raise exception 'Wybierz dwie różne sprawy';
  end if;

  -- Blokada obu wierszy; kolejność wyniku wyznacza też sprawę docelową.
  perform 1 from public.letter_cases
  where id in (p_first, p_second) and user_id = auth.uid()
  order by id
  for update;

  select * into v_target from public.letter_cases
  where id in (p_first, p_second) and user_id = auth.uid()
  order by sequence_year, sequence_number, signature
  limit 1;
  select * into v_source from public.letter_cases
  where id in (p_first, p_second) and user_id = auth.uid() and id <> v_target.id;
  if v_target.id is null or v_source.id is null then
    raise exception 'Nie znaleziono sprawy';
  end if;

  with moved as (
    select id,
           row_number() over (order by issue_date, sent_date, case_item_number, id)
             + (select coalesce(max(case_item_number), 0) from public.letters where case_id = v_target.id) as item
    from public.letters
    where case_id = v_source.id
  )
  update public.letters l
  set case_id = v_target.id,
      case_item_number = m.item,
      sequence_number = v_target.sequence_number,
      sequence_year = v_target.sequence_year,
      signature = v_target.signature || '-' || m.item
  from moved m
  where l.id = m.id;

  update public.letter_cases
  set external_refs = array(
        select distinct ref
        from unnest(v_target.external_refs || v_source.external_refs || v_source.signature) as ref
      ),
      gmail_thread_ids = array(
        select distinct thread from unnest(v_target.gmail_thread_ids || v_source.gmail_thread_ids) as thread
      ),
      updated_at = now()
  where id = v_target.id;

  delete from public.letter_cases where id = v_source.id;
  return v_target.signature;
end;
$$;

revoke all on function public.merge_letter_cases(uuid, uuid) from public, anon;
grant execute on function public.merge_letter_cases(uuid, uuid) to authenticated;

commit;
