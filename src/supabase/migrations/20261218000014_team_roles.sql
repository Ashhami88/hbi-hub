-- Phase 6, Step A: make the four team roles real (spec 2.2).
--
--   Admin       everything
--   Operations  jobs, disputes, late work, residents; NOT payouts, HBI fees, settings, team
--   Leasing     residents, invites, announcements and notices; NOT money, NOT jobs or disputes
--   Bookkeeper  money (ledger, payouts, HBI fees); NOT resident details, NOT jobs or disputes
--
-- Most of this was already true (is_job_staff, is_money_staff, is_resident_staff).
-- The gap: Operations could read each job's HBI fee straight from the jobs
-- table. Now only the owner, the assigned pro and Admin read jobs directly;
-- Operations reads them through team_jobs(), which leaves the fee and the
-- pro's share out for anyone but Admin.

drop policy "jobs: owner, assigned pro, or staff" on public.jobs;
create policy "jobs: owner, assigned pro, or admin" on public.jobs
  for select to authenticated
  using (owner_id = (select auth.uid()) or pro_id = (select auth.uid()) or public.has_team_role('admin'));

create function public.team_jobs(p_ids uuid[] default null)
returns table (
  id uuid, title text, issue public.repair_issue, tier public.timing_tier, status public.job_status,
  owner_id uuid, pro_id uuid,
  pro_amount_cents integer, fee_cents integer, total_cents integer, auto_approved boolean,
  requested_at timestamptz, paid_at timestamptz, accepted_at timestamptz, checked_in_at timestamptz,
  closed_at timestamptz, review_deadline timestamptz, reviewed_at timestamptz, review_outcome text,
  cancelled_at timestamptz, updated_at timestamptz,
  property_name text, property_area text, unit_label text
)
language plpgsql stable security definer set search_path = ''
as $$
declare admin boolean := public.has_team_role('admin');
begin
  if not public.is_job_staff() then
    raise exception 'Jobs are handled by HBI Admin and Operations' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.title, j.issue, j.tier, j.status, j.owner_id, j.pro_id,
           case when admin then j.pro_amount_cents end,
           case when admin then j.fee_cents end,
           j.total_cents, j.auto_approved,
           j.requested_at, j.paid_at, j.accepted_at, j.checked_in_at, j.closed_at,
           j.review_deadline, j.reviewed_at, j.review_outcome, j.cancelled_at, j.updated_at,
           p.name, p.area, u.label
    from public.jobs j
    join public.properties p on p.id = j.property_id
    left join public.units u on u.id = j.unit_id
    where p_ids is null or j.id = any (p_ids)
    order by j.updated_at desc
    limit 300;
end;
$$;
revoke execute on function public.team_jobs(uuid[]) from public, anon;
grant execute on function public.team_jobs(uuid[]) to authenticated;

-- The signed-in team member's role, for screens deciding which tabs to show.
-- (The database rules above still decide what each role can actually read.)
create function public.my_team_role()
returns public.team_role
language sql stable security definer set search_path = ''
as $$
  select team_role from public.team_members where user_id = (select auth.uid());
$$;
revoke execute on function public.my_team_role() from public, anon;
grant execute on function public.my_team_role() to authenticated;
