-- Bilety: format kodu 2D zapisanego przy imporcie.
--
-- Bilety kolejowe (PKP Intercity, norma UIC 918.3) mają kod **Aztec**, nie QR. Aplikacja rysuje kod
-- ponownie z zapisanej treści, więc musi wiedzieć, w jakim formacie – ta sama treść narysowana jako QR
-- nie zostanie przyjęta przez czytnik konduktora.
--
-- Dotychczasowe wiersze mają treść odczytaną dekoderem QR, więc dostają format 'qrcode'.
-- Skrypt idempotentny.

begin;

alter table public.user_trains
  add column if not exists qr_format text;

update public.user_trains
set qr_format = 'qrcode'
where qr_payload is not null
  and qr_format is null;

commit;
