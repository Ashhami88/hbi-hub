-- Team tab lists match the Network: test runs and automation-only accounts don't show.

create or replace function public.agents_list()
returns table (user_id uuid, full_name text, email text, license_number text, license_checked_at timestamptz,
               team_role public.team_role, status text, added_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_team_role('admin') then
    raise exception 'Only HBI Admins can see showing agents' using errcode = 'insufficient_privilege';
  end if;
  return query
    select r.user_id, p.full_name, u.email::text, coalesce(a.license_number, ''), a.license_checked_at, tm.team_role,
           case when u.last_sign_in_at is not null
                  or exists (select 1 from public.invites i where i.user_id = r.user_id and i.accepted_at is not null)
                then 'Active' else 'Invited' end,
           r.created_at
    from public.user_roles r
    join public.profiles p on p.id = r.user_id
    join auth.users u on u.id = r.user_id
    left join public.agent_profiles a on a.user_id = r.user_id
    left join public.team_members tm on tm.user_id = r.user_id
    where r.role = 'agent' and u.email not like 'test.auto%@example.com'
    order by r.created_at;
end;
$$;

create or replace function public.pros_list()
returns table (user_id uuid, full_name text, email text, trades text[], area text,
               license_checked_at timestamptz, insured_checked_at timestamptz, background_checked_at timestamptz,
               jobs_done integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_team_role('admin') then
    raise exception 'Only HBI Admins can see pro checks' using errcode = 'insufficient_privilege';
  end if;
  return query
    select pp.user_id, p.full_name, u.email::text, pp.trades, pp.area,
           pp.license_checked_at, pp.insured_checked_at, pp.background_checked_at,
           (select count(*)::int from public.jobs j join public.properties t on t.id = j.property_id
            where j.pro_id = pp.user_id and j.status = 'approved' and t.name <> 'Automated test property')
    from public.pro_profiles pp
    join public.profiles p on p.id = pp.user_id
    join auth.users u on u.id = pp.user_id
    order by p.full_name;
end;
$$;
