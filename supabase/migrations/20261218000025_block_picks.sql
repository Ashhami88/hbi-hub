-- Phase 7, Step B: agents pick and drop showing blocks (spec 3.5, 4.4).
-- Licensed agents only, once HBI has checked the license. A drop more than
-- 24 hours before the start is free; inside 24 hours it lowers standing.
-- Standing (OPEN_QUESTIONS 7, test values): start at 100, minus 10 for each
-- late drop in the last 90 days. Labels are mapped in src/config/showings.ts.

create table public.agent_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  license_number text not null default '',
  license_checked_at timestamptz,
  license_checked_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.agent_profiles enable row level security;
revoke all on public.agent_profiles from anon, authenticated;
grant select on public.agent_profiles to authenticated;
grant select, insert, update on public.agent_profiles to service_role;
create policy "agent profiles: own, or showings staff" on public.agent_profiles
  for select to authenticated using (user_id = (select auth.uid()) or public.is_showings_staff());

create function public.agent_standing(p_agent uuid)
returns table (score integer, late_drops_90d integer)
language sql stable security definer set search_path = ''
as $$
  select greatest(0, 100 - 10 * count(*))::int, count(*)::int
  from public.block_picks
  where agent_id = p_agent and late_drop and dropped_at > now() - interval '90 days';
$$;
revoke execute on function public.agent_standing(uuid) from public, anon, authenticated;

create function public._require_agent()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_role('agent') then
    raise exception 'Only licensed showing agents can do this' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke execute on function public._require_agent() from public, anon, authenticated;

-- The agent's screen: me, my standing, live blocks for the next 7 days, and my picks.
create function public.agent_home()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := auth.uid(); st record;
begin
  perform public._require_agent();
  select * into st from public.agent_standing(me);
  return jsonb_build_object(
    'license_checked', exists (select 1 from public.agent_profiles a where a.user_id = me and a.license_checked_at is not null),
    'score', st.score,
    'late_drops_90d', st.late_drops_90d,
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'property_name', p.name, 'unit_label', u.label, 'starts_at', b.starts_at, 'ends_at', b.ends_at,
        'fee_cents', b.fee_cents, 'bonus_cents', b.bonus_cents, 'note', b.note, 'spots', b.spots,
        'picked', (select count(*) from public.block_picks k where k.block_id = b.id and k.dropped_at is null),
        'mine', exists (select 1 from public.block_picks k where k.block_id = b.id and k.agent_id = me and k.dropped_at is null)
      ) order by b.starts_at)
      from public.showing_blocks b
      join public.properties p on p.id = b.property_id
      left join public.units u on u.id = b.unit_id
      where b.cancelled_at is null and b.starts_at > now() and b.starts_at < now() + interval '8 days'
    ), '[]'::jsonb),
    'picks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pick_id', k.id, 'block_id', b.id, 'property_name', p.name, 'unit_label', u.label,
        'starts_at', b.starts_at, 'ends_at', b.ends_at, 'fee_cents', b.fee_cents, 'bonus_cents', b.bonus_cents,
        'note', b.note, 'cancelled', b.cancelled_at is not null
      ) order by b.starts_at)
      from public.block_picks k
      join public.showing_blocks b on b.id = k.block_id
      join public.properties p on p.id = b.property_id
      left join public.units u on u.id = b.unit_id
      where k.agent_id = me and k.dropped_at is null and b.ends_at > now()
    ), '[]'::jsonb)
  );
end;
$$;

create function public.pick_block(p_block uuid)
returns public.block_picks
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); b public.showing_blocks; k public.block_picks;
begin
  perform public._require_agent();
  if not exists (select 1 from public.agent_profiles a where a.user_id = me and a.license_checked_at is not null) then
    raise exception 'HBI is still checking your license. You can pick blocks once it''s checked';
  end if;
  -- Lock the block so two agents can't take the last spot at once.
  select * into b from public.showing_blocks where id = p_block for update;
  if not found or b.cancelled_at is not null then raise exception 'This block isn''t open anymore'; end if;
  if b.starts_at <= now() then raise exception 'This block has already started'; end if;
  if exists (select 1 from public.block_picks where block_id = p_block and agent_id = me and dropped_at is null) then
    raise exception 'You already picked this block';
  end if;
  if (select count(*) from public.block_picks where block_id = p_block and dropped_at is null) >= b.spots then
    raise exception 'This block is full';
  end if;
  insert into public.block_picks (block_id, agent_id) values (p_block, me) returning * into k;
  perform public._audit(me, 'block.picked', null, null, '', jsonb_build_object('block_id', p_block, 'property_id', b.property_id));
  return k;
end;
$$;

create function public.drop_block(p_block uuid)
returns public.block_picks
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); b public.showing_blocks; k public.block_picks; late boolean;
begin
  perform public._require_agent();
  select * into b from public.showing_blocks where id = p_block;
  if not found then raise exception 'Block not found'; end if;
  select * into k from public.block_picks where block_id = p_block and agent_id = me and dropped_at is null for update;
  if not found then raise exception 'You haven''t picked this block'; end if;
  if b.starts_at <= now() then raise exception 'This block has already started. Call HBI if you can''t make it'; end if;
  -- A block HBI cancelled never counts against the agent.
  late := b.cancelled_at is null and b.starts_at - now() < interval '24 hours';
  update public.block_picks set dropped_at = now(), late_drop = late where id = k.id returning * into k;
  perform public._audit(me, case when late then 'block.dropped_late' else 'block.dropped' end, null, null, '',
    jsonb_build_object('block_id', p_block, 'property_id', b.property_id));
  return k;
end;
$$;

revoke execute on function public.agent_home(), public.pick_block(uuid), public.drop_block(uuid) from public, anon;
grant execute on function public.agent_home(), public.pick_block(uuid), public.drop_block(uuid) to authenticated;
