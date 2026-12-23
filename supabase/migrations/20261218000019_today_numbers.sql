-- Phase 6, Step E: Today's numbers and the team's own actions in the feed
-- (spec 3.6). For job staff (Admin and Operations), who see the full Today.
-- No money amounts are returned, so Operations never sees HBI fees here.

-- Avg rating = residents' star ratings of HBI (the tenant app's feedback).
create function public.today_numbers()
returns table (avg_rating numeric, ratings integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can see this' using errcode = 'insufficient_privilege';
  end if;
  return query select round(avg(f.rating)::numeric, 1), count(*)::int from public.feedback f;
end;
$$;

create function public.team_activity(p_hours integer default 24)
returns table (id bigint, created_at timestamptz, action text, actor_name text, job_title text, place text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can see this' using errcode = 'insufficient_privilege';
  end if;
  return query
    select a.id, a.created_at, a.action, p.full_name, j.title, pr.name
    from public.audit_log a
    join public.team_members tm on tm.user_id = a.actor_id
    join public.profiles p on p.id = a.actor_id
    left join public.jobs j on j.id = a.job_id
    left join public.properties pr on pr.id = j.property_id
    where a.created_at >= now() - make_interval(hours => least(greatest(coalesce(p_hours, 24), 1), 168))
    order by a.created_at desc
    limit 20;
end;
$$;

revoke execute on function public.today_numbers(), public.team_activity(integer) from public, anon;
grant execute on function public.today_numbers(), public.team_activity(integer) to authenticated;
