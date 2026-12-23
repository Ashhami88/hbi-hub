-- Job board, Step A (part 2): quote jobs ("Take bids", spec 3.2 step 3, 3.1 Job board).
-- Founder's decisions 2026-12-18: the owner pays after picking a quote; quotes stay
-- open 24 hours (test value); each quote shows the pro's name, rating and checks.
-- Fake money only: nothing is held until the owner picks and pays.

-- A quote job has no price until the owner picks one.
alter table public.jobs drop constraint jobs_pro_amount_cents_check;
alter table public.jobs add constraint jobs_pro_amount_cents_check check (pro_amount_cents > 0 or status = 'quoting');
alter table public.jobs
  add column quotes_close_at timestamptz,
  add column picked_quote_id uuid;

alter table public.app_settings
  add column quote_window_minutes integer not null default 1440 check (quote_window_minutes > 0); -- 24 hours, TEST VALUE

create table public.job_quotes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  pro_id uuid not null references public.profiles (id) on delete restrict,
  amount_cents integer not null check (amount_cents between 2500 and 500000 and amount_cents % 100 = 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, pro_id)
);
create index job_quotes_job_id_idx on public.job_quotes (job_id);
alter table public.jobs add constraint jobs_picked_quote_fk foreign key (picked_quote_id) references public.job_quotes (id);

-- Read only, and only your own: the pro who sent it, the job's owner, or HBI job staff.
alter table public.job_quotes enable row level security;
create policy job_quotes_read on public.job_quotes for select to authenticated using (
  pro_id = auth.uid()
  or exists (select 1 from public.jobs j where j.id = job_id and j.owner_id = auth.uid())
  or public.is_job_staff()
);
revoke all on public.job_quotes from anon, authenticated;
grant select on public.job_quotes to authenticated;
grant select, insert, update, delete on public.job_quotes to service_role;

-- ---------------------------------------------------------------------------
-- Request: "Take bids" makes a quote job. Nothing is charged yet.
-- ---------------------------------------------------------------------------
create or replace function public.request_repair(
  p_property uuid,
  p_unit uuid,
  p_issue public.repair_issue,
  p_tier public.timing_tier,
  p_route public.job_route,
  p_named_price_cents integer default null,
  p_title text default null,
  p_owner_note text default '',
  p_tenant_note text default '',
  p_pro uuid default null
) returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_plan public.owner_plan;
  my_limit integer;
  pro_cents integer;
  pct numeric(5, 2);
  fee integer;
  win integer;
  j public.jobs;
begin
  if me is null or not public.has_role('owner') then
    raise exception 'Only owners can request repairs' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.properties where id = p_property and owner_id = me) then
    raise exception 'That property is not yours' using errcode = 'insufficient_privilege';
  end if;
  if p_unit is not null and not exists (select 1 from public.units where id = p_unit and property_id = p_property) then
    raise exception 'That unit is not on this property';
  end if;

  select coalesce(op.plan, 'standard'), coalesce(op.auto_approve_limit_cents, 7500)
    into my_plan, my_limit
    from (select 1) one left join public.owner_profiles op on op.user_id = me;

  if p_tier = 'premium' and my_plan <> 'premium' then
    raise exception 'Premium timing needs the Premium plan';
  end if;

  if p_route = 'take_bids' and p_pro is not null then
    raise exception 'Take bids goes to all pros. To ask one pro, use Open call or Name the price';
  end if;

  if p_route = 'take_bids' then
    pro_cents := 0;
  elsif p_route = 'name_price' then
    if p_named_price_cents is null or p_named_price_cents <= 0 or p_named_price_cents % 100 <> 0 then
      raise exception 'Name a price in whole dollars';
    end if;
    pro_cents := p_named_price_cents;
  else
    select pro_amount_cents into pro_cents from public.repair_prices where issue = p_issue;
    if pro_cents is null then
      raise exception 'No price is set for this issue yet';
    end if;
  end if;

  if p_pro is not null and not exists (select 1 from public.user_roles r where r.user_id = p_pro and r.role = 'pro') then
    raise exception 'That pro is not on the HBI Network';
  end if;

  select repair_fee_percent, quote_window_minutes into pct, win from public.app_settings where id = 1;
  fee := round(pro_cents * pct / 100.0);

  insert into public.jobs (owner_id, property_id, unit_id, issue, tier, route, title,
                           owner_note, tenant_note, pro_amount_cents, fee_percent, fee_cents, total_cents,
                           requested_pro_id, status, quotes_close_at)
  values (me, p_property, p_unit, p_issue, p_tier, p_route,
          coalesce(nullif(trim(p_title), ''), initcap(replace(p_issue::text, '_', ' ')) || ' repair'),
          coalesce(p_owner_note, ''), coalesce(p_tenant_note, ''), pro_cents, pct, fee, pro_cents + fee, p_pro,
          case when p_route = 'take_bids' then 'quoting'::public.job_status else 'awaiting_payment'::public.job_status end,
          case when p_route = 'take_bids' then now() + make_interval(mins => win) end)
  returning * into j;

  perform public._audit(me, 'job.requested', j.id, j.total_cents, '',
    jsonb_build_object('issue', p_issue, 'tier', p_tier, 'route', p_route,
                       'pro_amount_cents', pro_cents, 'hbi_fee_cents', fee, 'requested_pro', p_pro));

  if p_route <> 'take_bids' and j.total_cents <= my_limit then
    perform public._hold_and_open(j, me, true);
  end if;

  select * into j from public.jobs where id = j.id;
  return j;
end;
$$;

-- Holding the payment: a picked quote goes straight to its pro; everything else opens to pros.
create or replace function public._hold_and_open(p_job public.jobs, p_actor uuid, p_auto boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare q public.job_quotes;
begin
  perform public._ledger(p_job.id, 'hold', p_job.total_cents, p_actor,
    case when p_auto then 'Auto-approved under the owner''s limit' else 'Owner approved and paid' end);
  if p_job.picked_quote_id is not null then
    select * into q from public.job_quotes where id = p_job.picked_quote_id;
    update public.jobs
       set status = 'accepted', pro_id = q.pro_id, paid_at = now(), accepted_at = now(),
           auto_approved = p_auto, updated_at = now()
     where id = p_job.id;
  else
    update public.jobs
       set status = 'open', paid_at = now(), auto_approved = p_auto, updated_at = now()
     where id = p_job.id;
  end if;
  perform public._audit(p_actor, case when p_auto then 'job.auto_approved' else 'job.paid' end,
    p_job.id, p_job.total_cents, 'Payment held (fake)');
  if p_job.picked_quote_id is not null then
    perform public._audit(p_actor, 'job.accepted', p_job.id, p_job.pro_amount_cents, 'Picked quote',
      jsonb_build_object('pro_id', q.pro_id, 'quote_id', q.id));
  end if;
end;
$$;
revoke execute on function public._hold_and_open(public.jobs, uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pro: send or change a quote while the job is open for quotes.
-- ---------------------------------------------------------------------------
create function public.send_quote(p_job uuid, p_amount_cents integer)
returns public.job_quotes
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; q public.job_quotes; was integer;
begin
  if me is null or not public.has_role('pro') then
    raise exception 'Only pros can send quotes' using errcode = 'insufficient_privilege';
  end if;
  j := public._lock_job(p_job);
  if j.status <> 'quoting' then
    raise exception 'This job is no longer taking quotes';
  end if;
  if now() >= j.quotes_close_at then
    raise exception 'Quotes for this job have closed';
  end if;
  if p_amount_cents is null or p_amount_cents < 2500 or p_amount_cents > 500000 or p_amount_cents % 100 <> 0 then
    raise exception 'Quote between $25 and $5,000, in whole dollars';
  end if;
  select amount_cents into was from public.job_quotes where job_id = p_job and pro_id = me;
  insert into public.job_quotes (job_id, pro_id, amount_cents) values (p_job, me, p_amount_cents)
  on conflict (job_id, pro_id) do update set amount_cents = excluded.amount_cents, updated_at = now()
  returning * into q;
  perform public._audit(me, case when was is null then 'quote.sent' else 'quote.changed' end, p_job, p_amount_cents, '',
    jsonb_build_object('quote_id', q.id, 'was_cents', was));
  return q;
end;
$$;

-- ---------------------------------------------------------------------------
-- Owner: the quotes on one job, with the pro's Network name, rating and checks.
-- ---------------------------------------------------------------------------
create function public.job_quotes_for_owner(p_job uuid)
returns table (quote_id uuid, pro_id uuid, pro_name text, amount_cents integer, fee_cents integer, total_cents integer,
               avg_stars numeric, reviews integer, jobs_done integer,
               license_checked boolean, insured boolean, background_checked boolean, sent_at timestamptz, picked boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare j public.jobs;
begin
  select * into j from public.jobs where id = p_job;
  if not found or not (j.owner_id = auth.uid() or public.is_job_staff()) then
    raise exception 'Job not found' using errcode = 'insufficient_privilege';
  end if;
  return query
    select q.id, q.pro_id, p.full_name, q.amount_cents,
           round(q.amount_cents * j.fee_percent / 100.0)::int,
           q.amount_cents + round(q.amount_cents * j.fee_percent / 100.0)::int,
           n.avg_stars, coalesce(n.reviews, 0), coalesce(n.jobs_done, 0),
           coalesce(n.license_checked, false), coalesce(n.insured, false), coalesce(n.background_checked, false),
           q.updated_at, q.id = j.picked_quote_id
    from public.job_quotes q
    join public.profiles p on p.id = q.pro_id
    left join lateral public._network_rows(q.pro_id) n on true
    where q.job_id = p_job
    order by q.amount_cents, q.updated_at;
end;
$$;

-- Owner picks a quote: the price is set, then pay as usual (or it's held at once under the auto-approve limit).
create function public.pick_quote(p_job uuid, p_quote uuid)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; q public.job_quotes; fee integer; my_limit integer;
begin
  j := public._lock_job(p_job);
  if j.owner_id is distinct from me then
    raise exception 'Only the owner can pick a quote' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'quoting' then
    raise exception 'A quote was already picked for this job';
  end if;
  select * into q from public.job_quotes where id = p_quote and job_id = p_job;
  if not found then
    raise exception 'That quote is not on this job';
  end if;
  fee := round(q.amount_cents * j.fee_percent / 100.0);
  update public.jobs
     set status = 'awaiting_payment', picked_quote_id = q.id,
         pro_amount_cents = q.amount_cents, fee_cents = fee, total_cents = q.amount_cents + fee, updated_at = now()
   where id = p_job
   returning * into j;
  perform public._audit(me, 'quote.picked', p_job, j.total_cents, '',
    jsonb_build_object('quote_id', q.id, 'pro_id', q.pro_id, 'pro_amount_cents', q.amount_cents, 'hbi_fee_cents', fee));

  select coalesce(op.auto_approve_limit_cents, 7500) into my_limit
    from (select 1) one left join public.owner_profiles op on op.user_id = me;
  if j.total_cents <= my_limit then
    perform public._hold_and_open(j, me, true);
  end if;
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

-- Owner: no quote they like? Switch the job to an open call or a named price.
create function public.switch_quote_job(p_job uuid, p_route public.job_route, p_named_price_cents integer default null)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; pro_cents integer; fee integer; my_limit integer;
begin
  j := public._lock_job(p_job);
  if j.owner_id is distinct from me then
    raise exception 'Only the owner can change this job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'quoting' then
    raise exception 'This job is no longer taking quotes';
  end if;
  if p_route = 'name_price' then
    if p_named_price_cents is null or p_named_price_cents <= 0 or p_named_price_cents % 100 <> 0 then
      raise exception 'Name a price in whole dollars';
    end if;
    pro_cents := p_named_price_cents;
  elsif p_route = 'open_call' then
    select pro_amount_cents into pro_cents from public.repair_prices where issue = j.issue;
    if pro_cents is null then raise exception 'No price is set for this issue yet'; end if;
  else
    raise exception 'Pick Open call or Name the price';
  end if;
  fee := round(pro_cents * j.fee_percent / 100.0);
  update public.jobs
     set status = 'awaiting_payment', route = p_route, quotes_close_at = least(quotes_close_at, now()),
         pro_amount_cents = pro_cents, fee_cents = fee, total_cents = pro_cents + fee, updated_at = now()
   where id = p_job
   returning * into j;
  perform public._audit(me, 'quote.switched', p_job, j.total_cents, '', jsonb_build_object('route', p_route));
  select coalesce(op.auto_approve_limit_cents, 7500) into my_limit
    from (select 1) one left join public.owner_profiles op on op.user_id = me;
  if j.total_cents <= my_limit then
    perform public._hold_and_open(j, me, true);
  end if;
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

-- Cancelling a quote job costs nothing: no money is held yet.
create or replace function public.cancel_job(p_job uuid, p_reason text default '')
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  j public.jobs;
  is_owner boolean;
  trip integer;
begin
  j := public._lock_job(p_job);
  is_owner := j.owner_id = me;
  if not is_owner and not public.is_job_staff() then
    raise exception 'You cannot cancel this job' using errcode = 'insufficient_privilege';
  end if;

  if j.status in ('quoting', 'awaiting_payment', 'open') then
    if j.status = 'open' then
      perform public._ledger(j.id, 'refund_owner', j.total_cents, me, 'Cancelled before a pro accepted: full refund');
    end if;
    perform public._audit(me, 'job.cancelled', j.id, case when j.status = 'open' then j.total_cents else 0 end,
      coalesce(p_reason, ''), jsonb_build_object('stage', case when j.status = 'quoting' then 'quoting' else 'before_accept' end, 'by', case when is_owner then 'owner' else 'hbi' end));
  elsif j.status in ('accepted', 'checked_in') and is_owner then
    select least(trip_fee_cents, j.total_cents) into trip from public.app_settings where id = 1;
    if trip > 0 then
      perform public._ledger(j.id, 'trip_fee_to_pro', trip, me, 'Cancelled after a pro accepted: trip fee');
    end if;
    perform public._ledger(j.id, 'refund_owner', j.total_cents - trip, me, 'Cancelled after a pro accepted: refund less trip fee');
    perform public._audit(me, 'job.cancelled', j.id, j.total_cents - trip, coalesce(p_reason, ''),
      jsonb_build_object('stage', 'after_accept', 'trip_fee_cents', trip, 'by', 'owner'));
  else
    raise exception 'This job can no longer be cancelled here';
  end if;

  update public.jobs
     set status = 'cancelled', cancelled_at = now(), cancelled_by = me, updated_at = now()
   where id = j.id;
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pro: the Job board. Every open set-price job and every quote job, by area only.
-- Other pros' prices never show, only how many quotes there are.
-- ---------------------------------------------------------------------------
create function public.job_board()
returns table (job_id uuid, kind text, title text, issue public.repair_issue, tier public.timing_tier,
               pro_amount_cents integer, area text, for_you boolean, quote_count integer, my_quote_cents integer,
               posted_at timestamptz, closes_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role('pro') then
    raise exception 'Only pros see the Job board' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, 'set'::text, j.title, j.issue, j.tier, j.pro_amount_cents, p.area,
           j.requested_pro_id = auth.uid(), 0, null::int, j.paid_at, null::timestamptz
      from public.jobs j
      join public.properties p on p.id = j.property_id
     where j.status = 'open' and j.pro_id is null
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
       and (not public._pro_request_live(j) or j.requested_pro_id = auth.uid())
    union all
    select j.id, 'quote'::text, j.title, j.issue, j.tier, null::int, p.area,
           false, (select count(*)::int from public.job_quotes q where q.job_id = j.id),
           (select q.amount_cents from public.job_quotes q where q.job_id = j.id and q.pro_id = auth.uid()),
           j.requested_at, j.quotes_close_at
      from public.jobs j
      join public.properties p on p.id = j.property_id
     where j.status = 'quoting' and now() < j.quotes_close_at
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
     order by 8 desc, 5, 11;
end;
$$;

-- Pro: my quotes from the last 14 days and how each turned out.
create function public.my_quotes()
returns table (job_id uuid, title text, area text, amount_cents integer, outcome text, sent_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role('pro') then
    raise exception 'Only pros have quotes' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.title, p.area, q.amount_cents,
           case when j.picked_quote_id = q.id then 'picked'
                when j.status = 'quoting' and now() < j.quotes_close_at then 'waiting'
                when j.status = 'quoting' then 'closed'
                when j.status = 'cancelled' and j.picked_quote_id is null then 'cancelled'
                else 'not_picked' end,
           q.updated_at
      from public.job_quotes q
      join public.jobs j on j.id = q.job_id
      join public.properties p on p.id = j.property_id
     where q.pro_id = auth.uid() and q.updated_at > now() - interval '14 days'
     order by q.updated_at desc;
end;
$$;

revoke execute on function public.send_quote(uuid, integer), public.job_quotes_for_owner(uuid), public.pick_quote(uuid, uuid),
  public.switch_quote_job(uuid, public.job_route, integer), public.job_board(), public.my_quotes() from public, anon;
grant execute on function public.send_quote(uuid, integer), public.job_quotes_for_owner(uuid), public.pick_quote(uuid, uuid),
  public.switch_quote_job(uuid, public.job_route, integer), public.job_board(), public.my_quotes() to authenticated;
