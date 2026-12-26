-- Owner Phase 2: let an owner see the residents of their OWN units, add lease dates,
-- and add an optional property photo address. Nothing is removed or loosened for anyone else.

alter table public.residents
  add column if not exists lease_start date,
  add column if not exists lease_end date;

alter table public.properties
  add column if not exists photo_url text;

create policy "residents: owner reads own units"
  on public.residents for select to authenticated
  using (
    exists (
      select 1
      from public.units u
      join public.properties p on p.id = u.property_id
      where u.id = residents.unit_id
        and p.owner_id = (select auth.uid())
    )
  );
