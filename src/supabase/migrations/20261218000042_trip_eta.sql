-- Cache one driving-time estimate per trip. A tenant can trigger a refresh at
-- most once every two minutes, even if several server workers handle the page.
alter table public.pro_trip_spots
  add column eta_minutes integer check (eta_minutes between 1 and 1440),
  add column eta_checked_at timestamptz;

-- Keep the existing tenant/HBI-only gate. The new fields are only a road-time
-- estimate and its refresh time; this RPC still returns no route history.
drop function public.job_trip(uuid);
create function public.job_trip(p_job uuid)
returns table (
  job_id uuid,
  pro_first_name text,
  job_title text,
  on_my_way_at timestamptz,
  lat double precision,
  lng double precision,
  accuracy_m integer,
  recorded_at timestamptz,
  home_lat double precision,
  home_lng double precision,
  eta_minutes integer,
  eta_checked_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (public.tenant_can_see_job(p_job) or public.is_job_staff()) then
    raise exception 'Only this job''s tenant or HBI can see the pro on the way'
      using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, split_part(coalesce(pr.full_name, ''), ' ', 1), j.title,
           j.on_my_way_at, s.lat, s.lng, s.accuracy_m, s.recorded_at,
           p.map_lat, p.map_lng, s.eta_minutes, s.eta_checked_at
      from public.jobs j
      join public.properties p on p.id = j.property_id
      left join public.profiles pr on pr.id = j.pro_id
      left join public.pro_trip_spots s
        on s.job_id = j.id and s.recorded_at > now() - interval '12 hours'
     where j.id = p_job and j.status = 'accepted' and j.on_my_way_at is not null;
end;
$$;

create function public.claim_trip_eta(p_job uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare claimed boolean := false;
begin
  if auth.uid() is null or not (public.tenant_can_see_job(p_job) or public.is_job_staff()) then
    raise exception 'Only this job''s tenant or HBI can refresh its ETA'
      using errcode = 'insufficient_privilege';
  end if;
  update public.pro_trip_spots s
     set eta_checked_at = now()
    from public.jobs j
   where s.job_id = p_job
     and j.id = s.job_id
     and j.status = 'accepted'
     and j.on_my_way_at is not null
     and s.recorded_at > now() - interval '5 minutes'
     and (s.eta_checked_at is null or s.eta_checked_at < now() - interval '2 minutes')
  returning true into claimed;
  return coalesce(claimed, false);
end;
$$;

revoke execute on function public.job_trip(uuid), public.claim_trip_eta(uuid)
  from public, anon;
grant execute on function public.job_trip(uuid), public.claim_trip_eta(uuid)
  to authenticated;
