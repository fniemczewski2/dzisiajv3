-- supabase/sql/2026-12-13_forwarding_kind_letters.sql
-- Adres „s-…” do dosyłania pism pocztą. Migracja 2026-12-10_letter_cases.sql dodała listę dozwolonych
-- nadawców, ale nie rozszerzyła ograniczenia na kolumnę kind – przez to zapis adresu rodzaju „letters”
-- kończył się błędem naruszenia ograniczenia (w interfejsie: „Nie udało się utworzyć adresu”).

begin;

alter table public.mail_forwarding_addresses
  drop constraint if exists mail_forwarding_addresses_kind_check;

alter table public.mail_forwarding_addresses
  add constraint mail_forwarding_addresses_kind_check
  check (kind in ('mail', 'tickets', 'letters'));

commit;
