-- Live pro-on-the-way map, Step A (docs/plans/live-map.md).
-- The pro taps On my way; while the job is accepted (not yet checked in) their phone
-- sends its latest spot. Only the job's tenant and HBI Admin/Operations can read it
-- (founder decision B: not the owner). The spot is deleted at check-in or cancel, and
-- never kept past 12 hours. Only the times stay (on_my_way_at, checked_in_at).
-- ATTORNEY: consent wording in the pro agreement before any real pro uses this.

alter table public.jobs add column on_my_way_at timestamptz;

-- One row per job: the latest spot only, never a trail.
create table public.pro_trip_spots (
  job_id uuid primary key references public.jobs (id) on delete cascade,
  pro_id uuid not null references public.profiles (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy_m integer check (accuracy_m between 0 and 100000),
  recorded_at timestamptz not null default now()
);
alter table public.pro_trip_spots enable row level security;
revoke all on public.pro_trip_spots from anon, authenticated;
grant all on public.pro_trip_spots to service_role;
-- No select policy for signed-in people: reading goes through job_trip() below.

-- On my way: the pro who has the job, after accepting and before check-in.
create function public.start_trip(p_job uuid)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  j := public._lock_job(p_job);
  if j.pro_id is distinct from me then
    raise exception 'This is not your job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'accepted' then
    raise exception 'You can only start the trip after accepting and before checking in';
  end if;
  if j.on_my_way_at is null then
    update public.jobs set on_my_way_at = now(), updated_at = now() where id = j.id;
    perform public._audit(me, 'job.on_my_way', j.id, null, '');
    return now();
  end if;
  return j.on_my_way_at;
end;
$$;

-- The phone's latest spot. Replaces the last one (no trail).
create function public.send_trip_spot(p_job uuid, p_lat double precision, p_lng double precision, p_accuracy_m integer default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  select * into j from public.jobs where id = p_job;
  if not found or j.pro_id is distinct from me then
    raise exception 'This is not your job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'accepted' or j.on_my_way_at is null then
    raise exception 'Location is shared only between On my way and check-in';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'That is not a map spot';
  end if;
  insert into public.pro_trip_spots (job_id, pro_id, lat, lng, accuracy_m, recorded_at)
  values (j.id, me, p_lat, p_lng, least(greatest(p_accuracy_m, 0), 100000), now())
  on conflict (job_id) do update
    set lat = excluded.lat, lng = excluded.lng, accuracy_m = excluded.accuracy_m, recorded_at = excluded.recorded_at;
end;
$$;

-- The trip for one job: the job's tenant, or HBI Admin/Operations. Not the owner.
-- Returns nothing once the pro has checked in, or if the spot is over 12 hours old.
create function public.job_trip(p_job uuid)
returns table (job_id uuid, pro_first_name text, job_title text, on_my_way_at timestamptz,
               lat double precision, lng double precision, accuracy_m integer, recorded_at timestamptz,
               home_lat double precision, home_lng double precision)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (public.tenant_can_see_job(p_job) or public.is_job_staff()) then
    raise exception 'Only this job''s tenant or HBI can see the pro on the way' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, split_part(coalesce(pr.full_name, ''), ' ', 1), j.title, j.on_my_way_at,
           s.lat, s.lng, s.accuracy_m, s.recorded_at, p.map_lat, p.map_lng
      from public.jobs j
      join public.properties p on p.id = j.property_id
      left join public.profiles pr on pr.id = j.pro_id
      left join public.pro_trip_spots s on s.job_id = j.id and s.recorded_at > now() - interval '12 hours'
     where j.id = p_job and j.status = 'accepted' and j.on_my_way_at is not null;
end;
$$;

-- Delete the spot as soon as the trip ends: check-in, cancel, or any move off "accepted".
create function public._end_trip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status <> 'accepted' then
    delete from public.pro_trip_spots where job_id = new.id;
  end if;
  return new;
end;
$$;
create trigger jobs_end_trip after update of status on public.jobs
  for each row when (old.status is distinct from new.status) execute function public._end_trip();

-- Belt and braces: the system clears any spot older than 12 hours.
create function public.purge_old_trip_spots()
returns integer
language sql security definer set search_path = ''
as $$
  with d as (delete from public.pro_trip_spots where recorded_at < now() - interval '12 hours' returning 1)
  select count(*)::int from d;
$$;

revoke execute on function public._end_trip() from public, anon, authenticated;
revoke execute on function public.purge_old_trip_spots() from public, anon, authenticated;
grant execute on function public.purge_old_trip_spots() to service_role;
revoke execute on function public.start_trip(uuid), public.send_trip_spot(uuid, double precision, double precision, integer),
  public.job_trip(uuid) from public, anon;
grant execute on function public.start_trip(uuid), public.send_trip_spot(uuid, double precision, double precision, integer),
  public.job_trip(uuid) to authenticated;
