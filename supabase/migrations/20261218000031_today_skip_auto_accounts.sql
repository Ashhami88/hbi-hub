-- Today's feed leaves out entries about automation-only test accounts (test.auto…@example.com).
create or replace function public.team_activity(p_hours integer default 24)
returns table (id bigint, created_at timestamptz, action text, job_id uuid, actor_name text, job_title text, place text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can see this' using errcode = 'insufficient_privilege';
  end if;
  return query
    select a.id, a.at, a.action, a.job_id, p.full_name, j.title, pr.name
    from public.audit_log a
    join public.team_members tm on tm.user_id = a.actor_id
    join public.profiles p on p.id = a.actor_id
    left join public.jobs j on j.id = a.job_id
    left join public.properties pr on pr.id = j.property_id
    where a.at >= now() - make_interval(hours => least(greatest(coalesce(p_hours, 24), 1), 168))
      and coalesce((select t.name from public.properties t where t.id = public._audit_property(a)), '') <> 'Automated test property'
      and not exists (select 1 from auth.users u where u.id = (a.details ->> 'user_id')::uuid and u.email like 'test.auto%@example.com')
    order by a.at desc
    limit 20;
end;
$$;
