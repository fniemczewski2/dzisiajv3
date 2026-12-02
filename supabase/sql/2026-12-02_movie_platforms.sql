-- Filmy: pole `platform` (tekst z nazwami po przecinku) → `platforms` (tablica tekstów).
--
-- Powód: platformy były sklejane w jeden napis, więc filtrowanie i porównania wymagały
-- przeszukiwania tekstu („HBO Max” wpadało w wynik dla „Max”). Tablica pozwala filtrować
-- po konkretnej platformie (operator `cs` w PostgREST) i poprawnie liczyć pozycje.
--
-- UWAGA: skrypt usuwa starą kolumnę. Wdrażaj razem z wersją aplikacji, która czyta `platforms`
-- (karty z pamięci podręcznej PWA wczytają nowy kod po odświeżeniu; patrz docs/RUNBOOK.md).
--
-- Skrypt idempotentny.

begin;

alter table public.movies
  add column if not exists platforms text[];

-- Rozbicie listy po przecinku, bez pustych elementów i bez spacji wiodących.
update public.movies
set platforms = (
  select array_agg(name)
  from (
    select btrim(part) as name
    from unnest(string_to_array(platform, ',')) as part
    where btrim(part) <> ''
  ) as parts
)
where platforms is null
  and platform is not null
  and btrim(platform) <> '';

alter table public.movies
  drop column if exists platform;

commit;
