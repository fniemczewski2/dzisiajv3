-- 2026-12-29_sharing_rpc_revoke.sql
--
-- Odbiera klientom dostęp do starych funkcji, które ujawniały adresy e-mail i identyfikatory dowolnych kont.
-- Uruchom dopiero PO wdrożeniu aplikacji i funkcji send-love korzystających z get_trusted_user_id
-- i get_related_emails (2026-12-29_sharing_trust.sql). Bezpieczny do ponownego uruchomienia.

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as signature
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('get_email_by_user_id', 'get_emails_by_ids', 'get_user_id_by_email', 'find_user_id_by_email')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
  end loop;
end $$;
