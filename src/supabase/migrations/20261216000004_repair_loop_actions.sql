-- Phase 2, Step A: every step of a repair job, as a database action.
--
-- Each action checks WHO is asking (owner of the job, the assigned pro, or
-- HBI job staff), checks the job is at the right step, moves it forward, and
-- writes the fake ledger and the audit log, all in one transaction. If any
-- check fails, nothing changes. The app calls these; nothing else may write.

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable from the app)
-- ---------------------------------------------------------------------------
create function public._audit(
  p_actor uuid, p_action text, p_job uuid, p_amount integer, p_reason text, p_details jsonb default '{}'
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.audit_log (actor_id, action, job_id, amount_cents, reason, details)
  values (p_actor, p_action, p_job, p_amount, coalesce(p_reason, ''), coalesce(p_details, '{}'));
$$;

create function public._ledger(p_job uuid, p_kind public.ledger_kind, p_amount integer, p_actor uuid, p_reason text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.ledger_entries (job_id, kind, amount_cents, actor_id, reason)
  values (p_job, p_kind, p_amount, p_actor, p_reason);
$$;

-- Lock a job row for this transaction, or fail if it doesn't exist.
create function public._lock_job(p_job uuid)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare j public.jobs;
begin
  select * into j from public.jobs where id = p_job for update;
  if not found then
    raise exception 'Job not found' using errcode = 'no_data_found';
  end if;
  return j;
end;
$$;

-- Owner paid (or auto-approved): hold the money and open the job to pros.
create function public._hold_and_open(p_job public.jobs, p_actor uuid, p_auto boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public._ledger(p_job.id, 'hold', p_job.total_cents, p_actor,
    case when p_auto then 'Auto-approved under the owner''s limit' else 'Owner approved and paid' end);
  update public.jobs
     set status = 'open', paid_at = now(), auto_approved = p_auto, updated_at = now()
   where id = p_job.id;
  perform public._audit(p_actor, case when p_auto then 'job.auto_approved' else 'job.paid' end,
    p_job.id, p_job.total_cents, 'Payment held (fake)');
end;
$$;

-- Pay the pro and keep HBI's fee.
create function public._release(p_job public.jobs, p_actor uuid, p_outcome text, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public._ledger(p_job.id, 'pay_pro', p_job.pro_amount_cents, p_actor, p_reason);
  perform public._ledger(p_job.id, 'hbi_fee', p_job.fee_cents, p_actor, p_reason);
  update public.jobs
     set status = 'approved', reviewed_at = now(), review_outcome = p_outcome, updated_at = now()
   where id = p_job.id;
  perform public._audit(p_actor, 'job.pro_paid', p_job.id, p_job.pro_amount_cents, p_reason,
    jsonb_build_object('hbi_fee_cents', p_job.fee_cents, 'outcome', p_outcome));
end;
$$;

revoke execute on function
  public._audit(uuid, text, uuid, integer, text, jsonb),
  public._ledger(uuid, public.ledger_kind, integer, uuid, text),
  public._lock_job(uuid),
  public._hold_and_open(public.jobs, uuid, boolean),
  public._release(public.jobs, uuid, text, text)
from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Owner actions
-- ---------------------------------------------------------------------------
create function public.request_repair(
  p_property uuid,
  p_unit uuid,
  p_issue public.repair_issue,
  p_tier public.timing_tier,
  p_route public.job_route,
  p_named_price_cents integer default null,
  p_title text default null,
  p_owner_note text default '',
  p_tenant_note text default ''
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

  if p_route = 'name_price' then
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

  select repair_fee_percent into pct from public.app_settings where id = 1;
  fee := round(pro_cents * pct / 100.0);

  insert into public.jobs (owner_id, property_id, unit_id, issue, tier, route, title,
                           owner_note, tenant_note, pro_amount_cents, fee_percent, fee_cents, total_cents)
  values (me, p_property, p_unit, p_issue, p_tier, p_route,
          coalesce(nullif(trim(p_title), ''), initcap(replace(p_issue::text, '_', ' ')) || ' repair'),
          coalesce(p_owner_note, ''), coalesce(p_tenant_note, ''), pro_cents, pct, fee, pro_cents + fee)
  returning * into j;

  perform public._audit(me, 'job.requested', j.id, j.total_cents, '',
    jsonb_build_object('issue', p_issue, 'tier', p_tier, 'route', p_route,
                       'pro_amount_cents', pro_cents, 'hbi_fee_cents', fee));

  if j.total_cents <= my_limit then
    perform public._hold_and_open(j, me, true);
  end if;

  select * into j from public.jobs where id = j.id;
  return j;
end;
$$;

create function public.pay_job(p_job uuid)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  j := public._lock_job(p_job);
  if j.owner_id is distinct from me then
    raise exception 'Only the owner can pay for this job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'awaiting_payment' then
    raise exception 'This job is not waiting for payment';
  end if;
  perform public._hold_and_open(j, me, false);
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

-- Owner cancels: free before a pro accepts; after that the trip fee applies
-- (spec 4.1 item 6). HBI job staff may cancel only before a pro accepts.
create function public.cancel_job(p_job uuid, p_reason text default '')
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

  if j.status in ('awaiting_payment', 'open') then
    if j.status = 'open' then
      perform public._ledger(j.id, 'refund_owner', j.total_cents, me, 'Cancelled before a pro accepted: full refund');
    end if;
    perform public._audit(me, 'job.cancelled', j.id, case when j.status = 'open' then j.total_cents else 0 end,
      coalesce(p_reason, ''), jsonb_build_object('stage', 'before_accept', 'by', case when is_owner then 'owner' else 'hbi' end));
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

create function public.approve_job(p_job uuid)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  j := public._lock_job(p_job);
  if j.owner_id is distinct from me then
    raise exception 'Only the owner can approve this job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'in_review' then
    raise exception 'This job is not waiting for your review';
  end if;
  perform public._release(j, me, 'approved', 'Owner approved the work');
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

create function public.report_problem(p_job uuid, p_reason text, p_note text default '', p_photo_path text default null)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  j := public._lock_job(p_job);
  if j.owner_id is distinct from me then
    raise exception 'Only the owner can report a problem on this job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'in_review' or j.review_deadline <= now() then
    raise exception 'The review window for this job has closed';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Pick a reason';
  end if;
  insert into public.problem_reports (job_id, reported_by, reason, note, photo_path)
  values (j.id, me, trim(p_reason), coalesce(p_note, ''), p_photo_path);
  update public.jobs set status = 'disputed', updated_at = now() where id = j.id;
  perform public._audit(me, 'job.problem_reported', j.id, j.total_cents, trim(p_reason),
    jsonb_build_object('payment', 'held'));
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

create function public.set_auto_approve_limit(p_cents integer)
returns public.owner_profiles
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); old_cents integer; row_out public.owner_profiles;
begin
  if me is null or not public.has_role('owner') then
    raise exception 'Only owners have an auto-approve limit' using errcode = 'insufficient_privilege';
  end if;
  if p_cents is null or p_cents < 0 or p_cents > 100000 or p_cents % 2500 <> 0 then
    raise exception 'The limit moves in $25 steps, from $0 to $1,000';
  end if;
  select auto_approve_limit_cents into old_cents from public.owner_profiles where user_id = me;
  insert into public.owner_profiles (user_id, auto_approve_limit_cents) values (me, p_cents)
  on conflict (user_id) do update set auto_approve_limit_cents = excluded.auto_approve_limit_cents
  returning * into row_out;
  perform public._audit(me, 'owner.auto_approve_limit_set', null, p_cents, '',
    jsonb_build_object('from_cents', coalesce(old_cents, 7500)));
  return row_out;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pro actions
-- ---------------------------------------------------------------------------
-- Open offers show the AREA only (spec 2.3). Never the address, unit,
-- tenant note or lockbox code.
create function public.list_open_offers()
returns table (
  job_id uuid, title text, issue public.repair_issue, tier public.timing_tier,
  pro_amount_cents integer, area text, paid_at timestamptz, expires_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role('pro') then
    raise exception 'Only pros see offers' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.title, j.issue, j.tier, j.pro_amount_cents, p.area, j.paid_at,
           now() + make_interval(secs => s.offer_expiry_seconds)
      from public.jobs j
      join public.properties p on p.id = j.property_id
      cross join public.app_settings s
     where j.status = 'open' and j.pro_id is null
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
     order by case j.tier when 'urgent' then 0 when 'premium' then 1 else 2 end, j.paid_at;
end;
$$;

create function public.decline_offer(p_job uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.has_role('pro') then
    raise exception 'Only pros can pass on offers' using errcode = 'insufficient_privilege';
  end if;
  insert into public.job_declines (job_id, pro_id) values (p_job, me) on conflict do nothing;
  perform public._audit(me, 'offer.declined', p_job, null, '');
end;
$$;

-- First to accept takes it: the row lock makes a second pro's accept fail.
create function public.accept_offer(p_job uuid)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  if me is null or not public.has_role('pro') then
    raise exception 'Only pros can accept offers' using errcode = 'insufficient_privilege';
  end if;
  j := public._lock_job(p_job);
  if j.status <> 'open' or j.pro_id is not null then
    raise exception 'Another pro already took this job';
  end if;
  update public.jobs set status = 'accepted', pro_id = me, accepted_at = now(), updated_at = now()
   where id = j.id;
  perform public._audit(me, 'job.accepted', j.id, j.pro_amount_cents, '');
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

-- What the assigned pro may see: the address and notes after accepting,
-- and the lockbox code only after checking in.
create function public.job_details_for_pro(p_job uuid)
returns table (
  job_id uuid, title text, status public.job_status, pro_amount_cents integer,
  address text, area text, unit_label text, tenant_note text, entry_note text, lockbox_code text,
  checked_in_at timestamptz, review_deadline timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.jobs where id = p_job and pro_id = auth.uid()) then
    raise exception 'This is not your job' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.title, j.status, j.pro_amount_cents, p.address, p.area, u.label, j.tenant_note,
           coalesce(ua.entry_note, ''),
           case when j.checked_in_at is not null then coalesce(ua.lockbox_code, '') else null end,
           j.checked_in_at, j.review_deadline
      from public.jobs j
      join public.properties p on p.id = j.property_id
      left join public.units u on u.id = j.unit_id
      left join public.unit_access ua on ua.unit_id = j.unit_id
     where j.id = p_job;
end;
$$;

create function public.check_in(p_job uuid)
returns text -- the lockbox code
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; code text;
begin
  j := public._lock_job(p_job);
  if j.pro_id is distinct from me then
    raise exception 'This is not your job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'accepted' then
    raise exception 'You can only check in once, after accepting';
  end if;
  update public.jobs set status = 'checked_in', checked_in_at = now(), updated_at = now() where id = j.id;
  perform public._audit(me, 'job.checked_in', j.id, null, '');
  select coalesce(ua.lockbox_code, '') into code from public.unit_access ua where ua.unit_id = j.unit_id;
  return coalesce(code, '');
end;
$$;

-- Records a photo already uploaded to private storage under jobs/<job id>/.
create function public.add_job_photo(p_job uuid, p_kind public.photo_kind, p_path text)
returns public.job_photos
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; ph public.job_photos;
begin
  j := public._lock_job(p_job);
  if j.pro_id is distinct from me then
    raise exception 'This is not your job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'checked_in' then
    raise exception 'Add photos after checking in and before closing';
  end if;
  if p_path is null or p_path not like 'jobs/' || j.id::text || '/%' then
    raise exception 'Photo is not stored with this job';
  end if;
  insert into public.job_photos (job_id, kind, storage_path, uploaded_by)
  values (j.id, p_kind, p_path, me) returning * into ph;
  perform public._audit(me, 'job.photo_added', j.id, null, '', jsonb_build_object('kind', p_kind));
  return ph;
end;
$$;

create function public.close_job(p_job uuid)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; window_minutes integer;
begin
  j := public._lock_job(p_job);
  if j.pro_id is distinct from me then
    raise exception 'This is not your job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'checked_in' then
    raise exception 'Check in before closing the job';
  end if;
  if not exists (select 1 from public.job_photos where job_id = j.id and kind = 'before')
     or not exists (select 1 from public.job_photos where job_id = j.id and kind = 'after') then
    raise exception 'Add a before photo and an after photo first';
  end if;
  select review_window_minutes into window_minutes from public.app_settings where id = 1;
  update public.jobs
     set status = 'in_review', closed_at = now(),
         review_deadline = now() + make_interval(mins => window_minutes), updated_at = now()
   where id = j.id;
  perform public._audit(me, 'job.closed', j.id, j.pro_amount_cents, 'Sent to owner for review',
    jsonb_build_object('review_window_minutes', window_minutes));
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

-- ---------------------------------------------------------------------------
-- HBI team actions (Admin and Operations)
-- ---------------------------------------------------------------------------
create function public.settle_dispute(p_job uuid, p_decision text, p_reason text)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can settle disputes' using errcode = 'insufficient_privilege';
  end if;
  if p_decision not in ('pay_pro', 'refund_owner') then
    raise exception 'Choose Pay the pro or Refund owner';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Write down why';
  end if;
  j := public._lock_job(p_job);
  if j.status <> 'disputed' then
    raise exception 'This job is not in dispute';
  end if;

  if p_decision = 'pay_pro' then
    perform public._release(j, me, null, 'HBI decided: pay the pro. ' || trim(p_reason));
  else
    perform public._ledger(j.id, 'refund_owner', j.total_cents, me, 'HBI decided: refund owner. ' || trim(p_reason));
    update public.jobs set status = 'refunded', reviewed_at = now(), updated_at = now() where id = j.id;
    perform public._audit(me, 'job.owner_refunded', j.id, j.total_cents, trim(p_reason));
  end if;

  update public.problem_reports
     set decision = p_decision, decided_by = me, decided_at = now(), decision_reason = trim(p_reason)
   where job_id = j.id and decision is null;
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

-- In review: HBI can hold payment, which turns it into a dispute.
create function public.hold_payment(p_job uuid, p_reason text)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can hold payment' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Write down why';
  end if;
  j := public._lock_job(p_job);
  if j.status <> 'in_review' then
    raise exception 'Only jobs in review can be held';
  end if;
  insert into public.problem_reports (job_id, reported_by, reason) values (j.id, me, trim(p_reason));
  update public.jobs set status = 'disputed', updated_at = now() where id = j.id;
  perform public._audit(me, 'job.payment_held', j.id, j.total_cents, trim(p_reason));
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

create function public.remind_owner(p_job uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can remind owners' using errcode = 'insufficient_privilege';
  end if;
  select * into j from public.jobs where id = p_job;
  if not found or j.status <> 'awaiting_payment' then
    raise exception 'This job is not waiting on the owner';
  end if;
  -- Phase 2 records the reminder; email delivery arrives with the email service.
  perform public._audit(me, 'job.owner_reminded', j.id, j.total_cents, '');
end;
$$;

-- ---------------------------------------------------------------------------
-- The 48-hour timer: no answer by the deadline counts as approval.
-- Run by the scheduler (Step D) and by the server; never by a person.
-- ---------------------------------------------------------------------------
create function public.expire_reviews()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare j public.jobs; n integer := 0;
begin
  for j in
    select * from public.jobs
     where status = 'in_review' and review_deadline <= now()
     order by review_deadline
     for update skip locked
  loop
    perform public._release(j, null, 'timed_out', 'Review window ended with no answer: counts as approval');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------
revoke execute on function
  public.request_repair(uuid, uuid, public.repair_issue, public.timing_tier, public.job_route, integer, text, text, text),
  public.pay_job(uuid),
  public.cancel_job(uuid, text),
  public.approve_job(uuid),
  public.report_problem(uuid, text, text, text),
  public.set_auto_approve_limit(integer),
  public.list_open_offers(),
  public.decline_offer(uuid),
  public.accept_offer(uuid),
  public.job_details_for_pro(uuid),
  public.check_in(uuid),
  public.add_job_photo(uuid, public.photo_kind, text),
  public.close_job(uuid),
  public.settle_dispute(uuid, text, text),
  public.hold_payment(uuid, text),
  public.remind_owner(uuid),
  public.expire_reviews()
from public, anon;

grant execute on function
  public.request_repair(uuid, uuid, public.repair_issue, public.timing_tier, public.job_route, integer, text, text, text),
  public.pay_job(uuid),
  public.cancel_job(uuid, text),
  public.approve_job(uuid),
  public.report_problem(uuid, text, text, text),
  public.set_auto_approve_limit(integer),
  public.list_open_offers(),
  public.decline_offer(uuid),
  public.accept_offer(uuid),
  public.job_details_for_pro(uuid),
  public.check_in(uuid),
  public.add_job_photo(uuid, public.photo_kind, text),
  public.close_job(uuid),
  public.settle_dispute(uuid, text, text),
  public.hold_payment(uuid, text),
  public.remind_owner(uuid)
to authenticated;

-- The timer is for the system only.
revoke execute on function public.expire_reviews() from authenticated;
grant execute on function public.expire_reviews() to service_role;
