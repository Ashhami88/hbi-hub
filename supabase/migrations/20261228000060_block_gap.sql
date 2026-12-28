-- Showing blocks: an agent can't hold two blocks at the same time, and needs a
-- gap between them for travel (default 60 minutes, one setting HBI can change).
-- Enforced here in the database, not only on the screen.

alter table public.app_settings
  add column block_gap_minutes integer not null default 60 check (block_gap_minutes between 0 and 480);

create or replace function public.pick_block(p_block uuid)
returns public.block_picks
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); b public.showing_blocks; k public.block_picks; gap interval;
begin
  perform public._require_agent();
  if not exists (select 1 from public.agent_profiles a where a.user_id = me and a.license_checked_at is not null) then
    raise exception 'HBI is still checking your license. You can pick blocks once it''s checked';
  end if;
  -- One agent's picks are checked one at a time, so two quick taps can't both get through.
  perform pg_advisory_xact_lock(hashtext(me::text));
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
  select make_interval(mins => block_gap_minutes) into gap from public.app_settings where id = 1;
  if exists (
    select 1 from public.block_picks k2
    join public.showing_blocks o on o.id = k2.block_id
    where k2.agent_id = me and k2.dropped_at is null and o.cancelled_at is null
      and o.starts_at < b.ends_at + gap and o.ends_at + gap > b.starts_at
  ) then
    raise exception 'You already have a block at this time. Blocks need % minutes between them', extract(epoch from gap)::int / 60;
  end if;
  insert into public.block_picks (block_id, agent_id) values (p_block, me) returning * into k;
  perform public._audit(me, 'block.picked', null, null, '', jsonb_build_object('block_id', p_block, 'property_id', b.property_id));
  return k;
end;
$$;
