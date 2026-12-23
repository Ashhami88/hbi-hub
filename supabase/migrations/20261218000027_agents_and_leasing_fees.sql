-- Phase 7, Step C: showing agents on the Team tab, the license check, and
-- leasing fees recorded (SAMPLE, record only) when a unit rents. No money
-- moves here: payouts go through HBI's broker, per the broker's process.
-- Fee records can never be edited or deleted.

-- Admin only: every showing agent, with the license and whether they're also on the team.
create function public.agents_list()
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
    where r.role = 'agent'
    order by r.created_at;
end;
$$;

-- Admin only: mark an agent's license as checked (or not) after checking it by hand.
create function public.set_agent_license_checked(p_agent uuid, p_checked boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if not public.has_team_role('admin') then
    raise exception 'Only HBI Admins can check licenses' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.user_roles where user_id = p_agent and role = 'agent') then
    raise exception 'That person is not a showing agent';
  end if;
  if p_checked and coalesce((select trim(license_number) from public.agent_profiles where user_id = p_agent), '') = '' then
    raise exception 'Add their license number first';
  end if;
  update public.agent_profiles
     set license_checked_at = case when p_checked then now() end,
         license_checked_by = case when p_checked then me end
   where user_id = p_agent;
  perform public._audit(me, case when p_checked then 'agent.license_checked' else 'agent.license_unchecked' end, null, null, '',
    jsonb_build_object('user_id', p_agent));
end;
$$;

create table public.leasing_fees (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete restrict,
  unit_id uuid references public.units (id) on delete restrict,
  agent_id uuid not null references public.profiles (id) on delete restrict,
  lease_signed_on date not null,
  first_rent_cleared_on date not null,
  fee_cents integer not null check (fee_cents between 0 and 500000),
  sample boolean not null default true,  -- every fee is SAMPLE until the broker's process is set
  note text not null default '',
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_at timestamptz not null default now(),
  constraint fee_dates check (first_rent_cleared_on >= lease_signed_on)
);
create unique index leasing_fees_one_per_lease
  on public.leasing_fees (property_id, coalesce(unit_id, '00000000-0000-0000-0000-000000000000'::uuid), lease_signed_on);
create trigger leasing_fees_locked before update or delete on public.leasing_fees
  for each row execute function public.refuse_change();
alter table public.leasing_fees enable row level security;
revoke all on public.leasing_fees from anon, authenticated;
grant select on public.leasing_fees to service_role;

-- Admin only: agents who had a showing block at this property (picked, not dropped) in the last 120 days.
create function public.rental_agents(p_property uuid)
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
      and b.starts_at > now() - interval '120 days'
    order by k.agent_id, b.starts_at desc;
end;
$$;

-- Admin only: the unit rented. Records the SAMPLE fee for the one agent HBI picks (founder's decision D).
create function public.record_leasing_fee(
  p_property uuid, p_unit uuid, p_agent uuid, p_lease_signed date, p_rent_cleared date, p_fee_cents integer, p_note text default ''
) returns public.leasing_fees
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); f public.leasing_fees;
begin
  if not public.has_team_role('admin') then
    raise exception 'Only HBI Admins can record leasing fees' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.properties where id = p_property) then raise exception 'Pick the property'; end if;
  if p_unit is not null and not exists (select 1 from public.units where id = p_unit and property_id = p_property) then
    raise exception 'That unit is not in this property';
  end if;
  if p_agent is null or not exists (select 1 from public.rental_agents(p_property) r where r.agent_id = p_agent) then
    raise exception 'Pick an agent who had a showing block at this property';
  end if;
  if p_lease_signed is null or p_rent_cleared is null then raise exception 'Add the lease signed date and the date first rent cleared'; end if;
  if p_lease_signed > (now() at time zone 'America/New_York')::date then raise exception 'The lease signed date can''t be in the future'; end if;
  if p_rent_cleared > (now() at time zone 'America/New_York')::date then raise exception 'First rent can''t clear in the future. Record the fee once it has'; end if;
  if p_rent_cleared < p_lease_signed then raise exception 'First rent clears on or after the lease is signed'; end if;
  if p_fee_cents is null or p_fee_cents not between 0 and 500000 then raise exception 'Fee must be $0 to $5,000'; end if;
  if exists (select 1 from public.leasing_fees x where x.property_id = p_property
               and x.unit_id is not distinct from p_unit and x.lease_signed_on = p_lease_signed) then
    raise exception 'A fee is already recorded for this lease';
  end if;

  insert into public.leasing_fees (property_id, unit_id, agent_id, lease_signed_on, first_rent_cleared_on, fee_cents, note, recorded_by)
  values (p_property, p_unit, p_agent, p_lease_signed, p_rent_cleared, p_fee_cents, left(coalesce(trim(p_note), ''), 300), me)
  returning * into f;
  perform public._audit(me, 'fee.recorded', null, p_fee_cents, 'Leasing fee (SAMPLE, record only)',
    jsonb_build_object('fee_id', f.id, 'property_id', p_property, 'unit_id', p_unit, 'agent_id', p_agent));
  return f;
end;
$$;

-- Money staff see every fee; an agent sees their own.
create function public.leasing_fees_list()
returns table (id uuid, property_name text, unit_label text, agent_name text, lease_signed_on date,
               first_rent_cleared_on date, fee_cents integer, sample boolean, recorded_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := auth.uid(); staff boolean := public.is_money_staff();
begin
  if not staff and not public.has_role('agent') then
    raise exception 'Only money staff or showing agents can see leasing fees' using errcode = 'insufficient_privilege';
  end if;
  return query
    select f.id, p.name, u.label, pr.full_name, f.lease_signed_on, f.first_rent_cleared_on, f.fee_cents, f.sample, f.recorded_at
    from public.leasing_fees f
    join public.properties p on p.id = f.property_id
    left join public.units u on u.id = f.unit_id
    join public.profiles pr on pr.id = f.agent_id
    where staff or f.agent_id = me
    order by f.recorded_at desc
    limit 200;
end;
$$;

revoke execute on function public.agents_list(), public.set_agent_license_checked(uuid, boolean), public.rental_agents(uuid),
  public.record_leasing_fee(uuid, uuid, uuid, date, date, integer, text), public.leasing_fees_list() from public, anon;
grant execute on function public.agents_list(), public.set_agent_license_checked(uuid, boolean), public.rental_agents(uuid),
  public.record_leasing_fee(uuid, uuid, uuid, date, date, integer, text), public.leasing_fees_list() to authenticated;
