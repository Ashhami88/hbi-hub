-- Step 3c: Resident Services. Residents, Updates, Showings and Leads staff
-- keep their current roles and ALSO accept members of the Resident Services
-- department. Nobody loses access.
create or replace function public.is_resident_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where user_id = (select auth.uid()) and team_role in ('admin', 'operations', 'leasing')
  ) or public.has_department('resident_services');
$$;

create or replace function public.is_leads_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members
                 where user_id = (select auth.uid()) and team_role in ('admin', 'leasing'))
      or public.has_department('resident_services');
$$;

create or replace function public.is_updates_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members
                 where user_id = (select auth.uid()) and team_role in ('admin', 'leasing'))
      or public.has_department('resident_services');
$$;

create or replace function public.is_showings_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members
                 where user_id = (select auth.uid()) and team_role in ('admin', 'leasing'))
      or public.has_department('resident_services');
$$;
