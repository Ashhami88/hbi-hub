-- Phase 5, Step B: what the tenant Home needs to show their own home.
--
-- Tenants can't read the units or properties tables (those hold the owner's
-- details and entry notes), so this hands them just their own unit label and
-- property name, plus their rent card and checklist from their resident row.
create function public.my_home()
returns table (
  resident_id uuid, full_name text, unit_label text, property_name text,
  monthly_rent_cents integer, due_day integer, setup_done_at timestamptz,
  details_confirmed_at timestamptz, notices_set_at timestamptz,
  notices_email boolean, emergency_seen_at timestamptz, email text
)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.full_name, u.label, p.name, r.monthly_rent_cents, r.due_day, r.setup_done_at,
         r.details_confirmed_at, r.notices_set_at, r.notices_email, r.emergency_seen_at, r.email
  from public.my_residency() r
  join public.units u on u.id = r.unit_id
  join public.properties p on p.id = u.property_id
  where r.id is not null;
$$;
revoke execute on function public.my_home() from public, anon;
grant execute on function public.my_home() to authenticated;
