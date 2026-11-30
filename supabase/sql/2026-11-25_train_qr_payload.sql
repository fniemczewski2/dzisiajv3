-- Treść kodu QR z biletu (ciąg podpisany przez przewoźnika), żeby dało się okazać bilet w aplikacji.
-- Przechowujemy sam ciąg, a nie plik PDF – bilet zawiera dane osobowe pasażera, których nie trzeba trzymać.
--
-- Skrypt idempotentny.

begin;

alter table public.user_trains
  add column if not exists qr_payload text;

commit;
