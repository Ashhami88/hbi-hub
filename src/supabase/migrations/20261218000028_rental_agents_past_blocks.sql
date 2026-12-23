-- Only a block that has already started counts toward a leasing fee.
create or replace function public.rental_agents(p_property uuid)
returns table (agent_id uuid, full_name text, last_block_at timestamptz, fee_cents integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_team_role('admin') then
    raise exception 'Only HBI Admins can record leasing fees' using errcode = 'insufficient_privilege';
  end if;
  return query
    select distinct on (k.agent_id) k.agent_id, p.full_name, b.starts_at, b.fee_cents + b.bonus_cents
    from public.block_picks k
    join public.showing_blocks b on b.id = k.block_id
    join public.profiles p on p.id = k.agent_id
    where b.property_id = p_property and k.dropped_at is null and b.cancelled_at is null
      and b.starts_at <= now() and b.starts_at > now() - interval '120 days'
    order by k.agent_id, b.starts_at desc;
end;
$$;
