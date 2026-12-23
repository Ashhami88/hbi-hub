-- Today leaves out automated test runs (everything at "Automated test property"),
-- so they never clutter the real feed or the rating.

-- The property an audit entry is about, when it can be told.
create function public._audit_property(a public.audit_log)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select j.property_id from public.jobs j where j.id = a.job_id),
    (select u.property_id from public.units u where u.id = (a.details ->> 'unit_id')::uuid),
    (select u.property_id from public.residents r join public.units u on u.id = r.unit_id where r.id = (a.details ->> 'resident_id')::uuid),
    (select coalesce(x.property_id, u.property_id) from public.updates x left join public.units u on u.id = x.unit_id where x.id = (a.details ->> 'update_id')::uuid),
    (select u.property_id from public.tenant_reports t join public.units u on u.id = t.unit_id where t.id = (a.details ->> 'report_id')::uuid)
  );
$$;
revoke execute on function public._audit_property(public.audit_log) from public, anon, authenticated;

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
    order by a.at desc
    limit 20;
end;
$$;

create or replace function public.today_numbers()
returns table (avg_rating numeric, ratings integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can see this' using errcode = 'insufficient_privilege';
  end if;
  return query
    select round(avg(f.rating)::numeric, 1), count(*)::int
    from public.feedback f
    where not exists (
      select 1 from public.residents r join public.units u on u.id = r.unit_id join public.properties pp on pp.id = u.property_id
      where r.user_id = f.user_id and pp.name = 'Automated test property');
end;
$$;
