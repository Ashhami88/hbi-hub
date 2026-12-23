-- Permanent numbers for jobs (J-1001…) and showing blocks (S-0101…), shown on every card,
-- plus look-ups so the forms can warn before someone sends a copy of one still open
-- (founder, 2026-12-18: warn and let them confirm; the same number means the same job).

alter table public.jobs add column job_no bigint generated always as identity (start with 1001) unique;
alter table public.showing_blocks add column block_no bigint generated always as identity (start with 101) unique;

drop function public.team_jobs(uuid[]);
create function public.team_jobs(p_ids uuid[] default null)
returns table (
  id uuid, job_no bigint, title text, issue public.repair_issue, tier public.timing_tier, status public.job_status,
  owner_id uuid, pro_id uuid,
  pro_amount_cents integer, fee_cents integer, total_cents integer, auto_approved boolean,
  requested_at timestamptz, paid_at timestamptz, accepted_at timestamptz, checked_in_at timestamptz,
  closed_at timestamptz, review_deadline timestamptz, reviewed_at timestamptz, review_outcome text,
  cancelled_at timestamptz, updated_at timestamptz,
  property_name text, property_area text, unit_label text
)
language plpgsql stable security definer set search_path = ''
as $$
declare admin boolean := public.has_team_role('admin');
begin
  if not public.is_job_staff() then
    raise exception 'Jobs are handled by HBI Admin and Operations' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.job_no, j.title, j.issue, j.tier, j.status, j.owner_id, j.pro_id,
           case when admin then j.pro_amount_cents end,
           case when admin then j.fee_cents end,
           j.total_cents, j.auto_approved,
           j.requested_at, j.paid_at, j.accepted_at, j.checked_in_at, j.closed_at,
           j.review_deadline, j.reviewed_at, j.review_outcome, j.cancelled_at, j.updated_at,
           p.name, p.area, u.label
    from public.jobs j
    join public.properties p on p.id = j.property_id
    left join public.units u on u.id = j.unit_id
    where p_ids is null or j.id = any (p_ids)
    order by j.updated_at desc
    limit 300;
end;
$$;
revoke execute on function public.team_jobs(uuid[]) from public, anon;
grant execute on function public.team_jobs(uuid[]) to authenticated;

drop function public.showing_blocks_for_team(timestamptz);
create function public.showing_blocks_for_team(p_from timestamptz default now() - interval '1 day')
returns table (
  id uuid, block_no bigint, property_id uuid, property_name text, unit_label text, starts_at timestamptz, ends_at timestamptz,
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
    select b.id, b.block_no, b.property_id, p.name, u.label, b.starts_at, b.ends_at, b.spots, b.fee_cents, b.bonus_cents, b.note, b.cancelled_at,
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
revoke execute on function public.showing_blocks_for_team(timestamptz) from public, anon;
grant execute on function public.showing_blocks_for_team(timestamptz) to authenticated;

drop function public.list_open_offers();
create function public.list_open_offers()
returns table (
  job_id uuid, job_no bigint, title text, issue public.repair_issue, tier public.timing_tier,
  pro_amount_cents integer, area text, paid_at timestamptz, expires_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role('pro') then
    raise exception 'Only pros see offers' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.job_no, j.title, j.issue, j.tier, j.pro_amount_cents, p.area, j.paid_at,
           now() + make_interval(secs => s.offer_expiry_seconds)
      from public.jobs j
      join public.properties p on p.id = j.property_id
      cross join public.app_settings s
     where j.status = 'open' and j.pro_id is null
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
       -- A requested pro gets it first; everyone else once that request has ended.
       and (not public._pro_request_live(j) or j.requested_pro_id = auth.uid())
     order by case j.tier when 'urgent' then 0 when 'premium' then 1 else 2 end, j.paid_at;
end;
$$;
revoke execute on function public.list_open_offers() from public, anon;
grant execute on function public.list_open_offers() to authenticated;

drop function public.job_board();
create function public.job_board()
returns table (job_id uuid, job_no bigint, kind text, title text, issue public.repair_issue, tier public.timing_tier,
               pro_amount_cents integer, area text, for_you boolean, quote_count integer, my_quote_cents integer,
               posted_at timestamptz, closes_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role('pro') then
    raise exception 'Only pros see the Job board' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.job_no, 'set'::text, j.title, j.issue, j.tier, j.pro_amount_cents, p.area,
           j.requested_pro_id = auth.uid(), 0, null::int, j.paid_at, null::timestamptz
      from public.jobs j
      join public.properties p on p.id = j.property_id
     where j.status = 'open' and j.pro_id is null
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
       and (not public._pro_request_live(j) or j.requested_pro_id = auth.uid())
    union all
    select j.id, j.job_no, 'quote'::text, j.title, j.issue, j.tier, null::int, p.area,
           false, (select count(*)::int from public.job_quotes q where q.job_id = j.id),
           (select q.amount_cents from public.job_quotes q where q.job_id = j.id and q.pro_id = auth.uid()),
           j.requested_at, j.quotes_close_at
      from public.jobs j
      join public.properties p on p.id = j.property_id
     where j.status = 'quoting' and now() < j.quotes_close_at
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
     order by 9 desc, 6, 12;
end;
$$;
revoke execute on function public.job_board() from public, anon;
grant execute on function public.job_board() to authenticated;

create or replace function public.agent_home()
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
        'id', b.id, 'block_no', b.block_no, 'property_name', p.name, 'unit_label', u.label, 'starts_at', b.starts_at, 'ends_at', b.ends_at,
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

-- Is a job for the same property, unit and issue still open? (The owner's own, or any for HBI job staff.)
create function public.open_duplicate_job(p_property uuid, p_unit uuid, p_issue public.repair_issue)
returns table (job_id uuid, job_no bigint, status public.job_status, requested_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.properties where id = p_property and (owner_id = auth.uid() or public.is_job_staff())) then
    raise exception 'That property is not yours' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.job_no, j.status, j.requested_at from public.jobs j
    where j.property_id = p_property and j.unit_id is not distinct from p_unit and j.issue = p_issue
      and j.status in ('quoting', 'awaiting_payment', 'open', 'accepted', 'checked_in', 'in_review', 'disputed')
    order by j.requested_at desc limit 1;
end;
$$;

-- Does a live block at the same property and unit overlap these Baltimore times? (Admin and Leasing.)
create function public.overlapping_block(p_property uuid, p_unit uuid, p_day date, p_start time, p_end time)
returns table (block_id uuid, block_no bigint, starts_at timestamptz, ends_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare s timestamptz := (p_day + p_start) at time zone 'America/New_York';
        e timestamptz := (p_day + p_end) at time zone 'America/New_York';
begin
  if not public.is_showings_staff() then
    raise exception 'Only HBI Admin or Leasing can see showing blocks' using errcode = 'insufficient_privilege';
  end if;
  return query
    select b.id, b.block_no, b.starts_at, b.ends_at from public.showing_blocks b
    where b.property_id = p_property and b.unit_id is not distinct from p_unit and b.cancelled_at is null
      and b.starts_at < e and b.ends_at > s
    order by b.starts_at limit 1;
end;
$$;
revoke execute on function public.open_duplicate_job(uuid, uuid, public.repair_issue),
  public.overlapping_block(uuid, uuid, date, time, time) from public, anon;
grant execute on function public.open_duplicate_job(uuid, uuid, public.repair_issue),
  public.overlapping_block(uuid, uuid, date, time, time) to authenticated;
