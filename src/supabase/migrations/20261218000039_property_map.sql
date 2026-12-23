-- Property map on the Control center's Today tab (docs/plans/map.md, Step A).
-- Each property gets a map spot. Today these are SAMPLE spots; real ones come from the address later.
alter table public.properties
  add column map_lat double precision check (map_lat between -90 and 90),
  add column map_lng double precision check (map_lng between -180 and 180);

-- One row per property with a map spot, plus the ids of its open jobs. The screen
-- colours each pin from those jobs with the same late rule as the Late tile.
-- HBI Admin and Operations only (the same people who see jobs).
create function public.map_properties()
returns table (property_id uuid, name text, area text, lat double precision, lng double precision, open_job_ids uuid[])
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can see the map' using errcode = 'insufficient_privilege';
  end if;
  return query
    select p.id, p.name, p.area, p.map_lat, p.map_lng,
           coalesce(array_agg(j.id order by j.requested_at) filter (where j.id is not null), '{}')
      from public.properties p
      left join public.jobs j on j.property_id = p.id
       and j.status in ('quoting', 'awaiting_payment', 'open', 'accepted', 'checked_in', 'in_review', 'disputed')
     where p.map_lat is not null and p.map_lng is not null
       and p.name <> 'Automated test property'
     group by p.id
     order by p.name;
end;
$$;
revoke execute on function public.map_properties() from public, anon;
grant execute on function public.map_properties() to authenticated;
