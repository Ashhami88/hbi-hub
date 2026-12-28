-- Step 3b: Property Operations. Job staff = Admin or Operations (as before)
-- OR a member of the Property Operations department. Nobody loses access.
-- Every job screen and rule already asks is_job_staff(), so this one change
-- covers them all.
create or replace function public.is_job_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where user_id = (select auth.uid()) and team_role in ('admin', 'operations')
  ) or public.has_department('property_operations');
$$;
