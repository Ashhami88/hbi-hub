-- Step 3d: Finance. Money staff = Admin or Bookkeeper (as before) OR a member
-- of the Finance department, with exactly the same powers a Bookkeeper has
-- today: ledger, payouts, HBI fees. Nothing new is opened. Nobody loses access.
create or replace function public.is_money_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where user_id = (select auth.uid()) and team_role in ('admin', 'bookkeeper')
  ) or public.has_department('finance');
$$;
