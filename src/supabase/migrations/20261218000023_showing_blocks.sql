-- Phase 7, Step A: showing blocks (spec 3.5). HBI Admin and Leasing make
-- blocks; licensed agents pick them (Step B). Fees are SAMPLE and only
-- recorded later; nothing here moves money. Times are Baltimore time.

create function public.is_showings_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members
                 where user_id = (select auth.uid()) and team_role in ('admin', 'leasing'));
$$;
revoke execute on function public.is_showings_staff() from public, anon;
grant execute on function public.is_showings_staff() to authenticated;

create table public.showing_blocks (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete restrict,
  unit_id uuid references public.units (id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  spots integer not null check (spots between 1 and 10),
  fee_cents integer not null check (fee_cents between 0 and 500000),      -- fee if it rents (SAMPLE)
  bonus_cents integer not null default 0 check (bonus_cents between 0 and 100000), -- "Hard to rent" bonus
  note text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  constraint block_times check (ends_at > starts_at and ends_at - starts_at <= interval '8 hours')
);
create index showing_blocks_starts_idx on public.showing_blocks (starts_at);

create table public.block_picks (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.showing_blocks (id) on delete restrict,
  agent_id uuid not null references public.profiles (id) on delete restrict,
  picked_at timestamptz not null default now(),
  dropped_at timestamptz,
  late_drop boolean not null default false  -- dropped inside 24 hours of the start (lowers standing)
);
create unique index block_picks_one_live on public.block_picks (block_id, agent_id) where dropped_at is null;
create index block_picks_agent_idx on public.block_picks (agent_id);

alter table public.showing_blocks enable row level security;
alter table public.block_picks enable row level security;
revoke all on public.showing_blocks, public.block_picks from anon, authenticated;
grant select on public.showing_blocks, public.block_picks to authenticated;

-- Staff (Admin, Leasing) see everything. Agents see live blocks and their own picks.
create policy "blocks: showings staff, or agents see live blocks" on public.showing_blocks
  for select to authenticated
  using (public.is_showings_staff()
         or (public.has_role('agent') and (cancelled_at is null or exists (
               select 1 from public.block_picks p where p.block_id = showing_blocks.id and p.agent_id = (select auth.uid())))));
create policy "picks: showings staff, or the agent's own" on public.block_picks
  for select to authenticated
  using (public.is_showings_staff() or agent_id = (select auth.uid()));

-- Staff read the property names; agents get them through the block list (Step B).

create function public.create_showing_block(
  p_property uuid, p_unit uuid, p_date date, p_start time, p_end time,
  p_spots integer, p_fee_cents integer, p_bonus_cents integer default 0, p_note text default ''
) returns public.showing_blocks
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); b public.showing_blocks; s timestamptz; e timestamptz;
begin
  if not public.is_showings_staff() then
    raise exception 'Only HBI Admin or Leasing can make showing blocks' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.properties where id = p_property) then raise exception 'Pick the property'; end if;
  if p_unit is not null and not exists (select 1 from public.units where id = p_unit and property_id = p_property) then
    raise exception 'That unit is not in this property';
  end if;
  if p_date is null or p_start is null or p_end is null then raise exception 'Pick the date and times'; end if;
  s := (p_date + p_start) at time zone 'America/New_York';
  e := (p_date + p_end) at time zone 'America/New_York';
  if e <= s then raise exception 'The end time must be after the start time'; end if;
  if e - s < interval '30 minutes' then raise exception 'Make the block at least 30 minutes'; end if;
  if e - s > interval '8 hours' then raise exception 'Keep a block to 8 hours or less'; end if;
  if s <= now() then raise exception 'Pick a time in the future'; end if;
  if s > now() + interval '60 days' then raise exception 'Make blocks up to 60 days ahead'; end if;
  if p_spots is null or p_spots not between 1 and 10 then raise exception 'Spots must be 1 to 10'; end if;
  if p_fee_cents is null or p_fee_cents not between 0 and 500000 then raise exception 'Fee must be $0 to $5,000'; end if;
  if coalesce(p_bonus_cents, 0) not between 0 and 100000 then raise exception 'Bonus must be $0 to $1,000'; end if;

  insert into public.showing_blocks (property_id, unit_id, starts_at, ends_at, spots, fee_cents, bonus_cents, note, created_by)
  values (p_property, p_unit, s, e, p_spots, p_fee_cents, coalesce(p_bonus_cents, 0), left(coalesce(trim(p_note), ''), 300), me)
  returning * into b;
  perform public._audit(me, 'block.created', null, null, '', jsonb_build_object('block_id', b.id, 'property_id', p_property));
  return b;
end;
$$;

create function public.cancel_showing_block(p_block uuid, p_reason text default '')
returns public.showing_blocks
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); b public.showing_blocks;
begin
  if not public.is_showings_staff() then
    raise exception 'Only HBI Admin or Leasing can cancel showing blocks' using errcode = 'insufficient_privilege';
  end if;
  select * into b from public.showing_blocks where id = p_block for update;
  if not found then raise exception 'Block not found'; end if;
  if b.cancelled_at is not null then raise exception 'This block is already cancelled'; end if;
  if b.starts_at <= now() then raise exception 'This block has already started'; end if;
  update public.showing_blocks set cancelled_at = now(), cancelled_by = me where id = p_block returning * into b;
  perform public._audit(me, 'block.cancelled', null, null, left(coalesce(trim(p_reason), ''), 300),
    jsonb_build_object('block_id', b.id, 'property_id', b.property_id));
  return b;
end;
$$;

-- The Showings tab list: each block with its place and who picked it.
create function public.showing_blocks_for_team(p_from timestamptz default now() - interval '1 day')
returns table (
  id uuid, property_id uuid, property_name text, unit_label text, starts_at timestamptz, ends_at timestamptz,
  spots integer, fee_cents integer, bonus_cents integer, note text, cancelled_at timestamptz,
  picked integer, agents text[]
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_showings_staff() then
    raise exception 'Only HBI Admin or Leasing can see showing blocks' using errcode = 'insufficient_privilege';
  end if;
  return query
    select b.id, b.property_id, p.name, u.label, b.starts_at, b.ends_at, b.spots, b.fee_cents, b.bonus_cents, b.note, b.cancelled_at,
           (select count(*)::int from public.block_picks k where k.block_id = b.id and k.dropped_at is null),
           coalesce((select array_agg(pr.full_name order by k.picked_at) from public.block_picks k
                       join public.profiles pr on pr.id = k.agent_id where k.block_id = b.id and k.dropped_at is null), '{}')
    from public.showing_blocks b
    join public.properties p on p.id = b.property_id
    left join public.units u on u.id = b.unit_id
    where b.ends_at >= p_from
    order by b.starts_at
    limit 300;
end;
$$;

revoke execute on function public.create_showing_block(uuid, uuid, date, time, time, integer, integer, integer, text),
  public.cancel_showing_block(uuid, text), public.showing_blocks_for_team(timestamptz) from public, anon;
grant execute on function public.create_showing_block(uuid, uuid, date, time, time, integer, integer, integer, text),
  public.cancel_showing_block(uuid, text), public.showing_blocks_for_team(timestamptz) to authenticated;
