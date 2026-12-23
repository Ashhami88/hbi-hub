-- Phase 5, Step B: tenant_jobs also says what kind of repair it is, so the
-- Home visit card can show the right "Get ready" tip. Still no money,
-- lockbox or owner notes.
drop function public.tenant_jobs();
create function public.tenant_jobs()
returns table (
  job_id uuid, title text, issue public.repair_issue, status public.job_status, tier public.timing_tier,
  requested_at timestamptz, paid_at timestamptz, accepted_at timestamptz,
  checked_in_at timestamptz, closed_at timestamptz, cancelled_at timestamptz, pro_name text,
  tenant_report_id uuid, ticket_no bigint
)
language sql stable security definer set search_path = ''
as $$
  select j.id, j.title, j.issue, j.status, j.tier, j.requested_at, j.paid_at, j.accepted_at,
         j.checked_in_at, j.closed_at, j.cancelled_at,
         case when j.accepted_at is not null then p.full_name end,
         j.tenant_report_id, t.ticket_no
  from public.jobs j
  left join public.profiles p on p.id = j.pro_id
  left join public.tenant_reports t on t.id = j.tenant_report_id
  where public.tenant_can_see_job(j.id)
  order by j.requested_at desc;
$$;
revoke execute on function public.tenant_jobs() from public, anon;
grant execute on function public.tenant_jobs() to authenticated;
