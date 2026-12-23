-- Show the pro's On my way milestone in the HBI team's Today feed. The
-- location itself stays available only through job_trip() to its tenant/staff.
create or replace function public.team_activity(p_hours integer default 24)
returns table (
  id bigint,
  created_at timestamptz,
  action text,
  job_id uuid,
  actor_name text,
  job_title text,
  place text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can see this'
      using errcode = 'insufficient_privilege';
  end if;
  return query
    select a.id, a.at, a.action, a.job_id, p.full_name, j.title, pr.name
    from public.audit_log a
    join public.profiles p on p.id = a.actor_id
    left join public.team_members tm on tm.user_id = a.actor_id
    left join public.jobs j on j.id = a.job_id
    left join public.properties pr on pr.id = j.property_id
    where a.at >= now() - make_interval(hours => least(greatest(coalesce(p_hours, 24), 1), 168))
      and (
        tm.user_id is not null
        or (
          a.action = 'job.on_my_way'
          and j.pro_id = a.actor_id
          and j.status = 'accepted'
          and j.on_my_way_at is not null
        )
      )
    order by a.at desc
    limit 20;
end;
$$;

revoke execute on function public.team_activity(integer) from public, anon;
grant execute on function public.team_activity(integer) to authenticated;
