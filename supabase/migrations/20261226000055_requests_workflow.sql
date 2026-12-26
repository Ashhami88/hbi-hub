-- Requests workflow: owner message channel, ask-a-question, auto-approve setting with HBI follow-up,
-- problem reports after approval (configurable window), Resolution Center case history, credential expiry.
-- All values marked TEST are design placeholders until legal review.

------------------------------------------------------------------ 1. message channels
alter table public.job_messages add column if not exists channel text not null default 'tenant';
alter table public.job_messages drop constraint if exists job_messages_channel_check;
alter table public.job_messages add constraint job_messages_channel_check check (channel in ('tenant', 'owner'));
create index if not exists job_messages_job_channel_idx on public.job_messages (job_id, channel, created_at);

create or replace function public._clean_message(p_body text) returns text
language plpgsql immutable set search_path = ''
as $$
declare clean text := btrim(coalesce(p_body, ''));
begin
  if clean = '' or char_length(clean) > 2000 then
    raise exception 'Write a message with 1 to 2000 characters';
  end if;
  if clean ~ '(^|[^0-9])([+]?[1][ .()-]*)?([(][0-9]{3}[)]|[0-9]{3})[ .-]*[0-9]{3}[ .-]*[0-9]{4}([^0-9]|$)' then
    raise exception 'For privacy, send the message without a phone number';
  end if;
  if clean ~* '((lockbox|door|gate|entry|keypad|access)[[:space:]_-]*(code|pin)|(code|pin)[[:space:]_-]*(for[[:space:]]+)?(lockbox|door|gate|entry|keypad|access)).{0,16}[0-9]{3,8}' then
    raise exception 'Never send an entry or lockbox code in a message';
  end if;
  return clean;
end;
$$;

create or replace function public._can_use_channel(p_job uuid, p_channel text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and (
    public.is_job_staff()
    or exists (select 1 from public.jobs j where j.id = p_job and j.pro_id = auth.uid())
    or (p_channel = 'tenant' and public.tenant_can_see_job(p_job))
    or (p_channel = 'owner' and exists (select 1 from public.jobs j where j.id = p_job and j.owner_id = auth.uid()))
  );
$$;

drop function if exists public.job_messages_for(uuid);
create function public.job_messages_for(p_job uuid, p_channel text default 'tenant')
returns table(id uuid, sender_id uuid, sender_name text, sender_role text, body text, created_at timestamptz, is_mine boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_channel not in ('tenant', 'owner') then
    raise exception 'Unknown message channel';
  end if;
  if not public._can_use_channel(p_job, p_channel) then
    raise exception 'You cannot read this conversation' using errcode = 'insufficient_privilege';
  end if;
  return query
    select recent.id, recent.sender_id,
           coalesce(nullif(p.full_name, ''), 'Removed person'),
           case
             when tm.user_id is not null then 'HBI'
             when exists (select 1 from public.jobs jj where jj.id = p_job and jj.owner_id = recent.sender_id) then 'Owner'
             when exists (select 1 from public.user_roles ur where ur.user_id = recent.sender_id and ur.role = 'tenant') then 'Tenant'
             when exists (select 1 from public.user_roles ur where ur.user_id = recent.sender_id and ur.role = 'pro') then 'Pro'
             else 'Former member'
           end,
           recent.body, recent.created_at,
           coalesce(recent.sender_id = auth.uid(), false)
      from (
        select m.id, m.sender_id, m.body, m.created_at
          from public.job_messages m
         where m.job_id = p_job and m.channel = p_channel
         order by m.created_at desc, m.id desc
         limit 100
      ) recent
      left join public.profiles p on p.id = recent.sender_id
      left join public.team_members tm on tm.user_id = recent.sender_id
     order by recent.created_at, recent.id;
end;
$$;

drop function if exists public.send_job_message(uuid, text);
create function public.send_job_message(p_job uuid, p_body text, p_channel text default 'tenant')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  clean text;
  new_id uuid;
  recent_count integer;
begin
  if me is null then
    raise exception 'Sign in before sending a message' using errcode = 'insufficient_privilege';
  end if;
  if p_channel not in ('tenant', 'owner') then
    raise exception 'Unknown message channel';
  end if;
  if not public._can_use_channel(p_job, p_channel) then
    raise exception 'You cannot send messages in this conversation' using errcode = 'insufficient_privilege';
  end if;
  clean := public._clean_message(p_body);
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  select count(*)::integer into recent_count
    from public.job_messages m
   where m.sender_id = me and m.created_at > now() - interval '1 minute';
  if recent_count >= 10 then
    raise exception 'Please wait a moment before sending another message';
  end if;
  insert into public.job_messages (job_id, sender_id, body, channel)
  values (p_job, me, clean, p_channel)
  returning id into new_id;
  return new_id;
end;
$$;

-- Message alerts now follow the channel: owner thread alerts owner, pro and HBI; tenant thread alerts tenant, pro and HBI.
create or replace function public._job_message_notification() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.job_notifications (recipient_id, job_id, event_type, from_status, to_status)
  select distinct r.user_id, new.job_id, 'message', null, null
    from (
      select j.pro_id as user_id from public.jobs j where j.id = new.job_id
      union all
      select j.owner_id from public.jobs j where j.id = new.job_id and new.channel = 'owner'
      union all
      select rs.user_id from public.jobs j join public.residents rs on rs.unit_id = j.unit_id
       where j.id = new.job_id and new.channel = 'tenant' and rs.user_id is not null and rs.moved_out_at is null
      union all
      select tm.user_id from public.team_members tm where tm.team_role in ('admin', 'operations')
    ) r
   where r.user_id is not null and r.user_id is distinct from new.sender_id;
  return new;
end;
$$;

------------------------------------------------------------------ 2. settings and job fields
alter table public.jobs
  add column if not exists clarification_asked_at timestamptz,
  add column if not exists clarification_answered_at timestamptz,
  add column if not exists review_auto_approve boolean;

alter table public.owner_profiles
  add column if not exists auto_approve_reviews boolean not null default true;

alter table public.app_settings
  add column if not exists problem_window_days integer not null default 7,
  add column if not exists clarification_extension_hours integer not null default 24;
alter table public.app_settings drop constraint if exists app_settings_problem_window_check;
alter table public.app_settings add constraint app_settings_problem_window_check check (problem_window_days between 0 and 365);
alter table public.app_settings drop constraint if exists app_settings_clarification_hours_check;
alter table public.app_settings add constraint app_settings_clarification_hours_check check (clarification_extension_hours between 1 and 168);

-- The owner's choice is locked onto the job when the request is sent.
create or replace function public._job_snapshot_review_setting() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.review_auto_approve is null then
    new.review_auto_approve := coalesce(
      (select o.auto_approve_reviews from public.owner_profiles o where o.user_id = new.owner_id), true);
  end if;
  return new;
end;
$$;
drop trigger if exists jobs_snapshot_review_setting on public.jobs;
create trigger jobs_snapshot_review_setting before insert on public.jobs
  for each row execute function public._job_snapshot_review_setting();

create or replace function public.set_auto_approve_reviews(p_on boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'owner') then
    raise exception 'Only owners can change this setting' using errcode = 'insufficient_privilege';
  end if;
  update public.owner_profiles set auto_approve_reviews = coalesce(p_on, true) where user_id = auth.uid();
  if not found then
    insert into public.owner_profiles (user_id, auto_approve_reviews) values (auth.uid(), coalesce(p_on, true));
  end if;
end;
$$;

------------------------------------------------------------------ 3. cases and follow-up tasks
alter table public.problem_reports
  add column if not exists case_status text not null default 'open',
  add column if not exists assigned_to uuid references auth.users (id),
  add column if not exists after_release boolean not null default false;
alter table public.problem_reports drop constraint if exists problem_reports_case_status_check;
alter table public.problem_reports add constraint problem_reports_case_status_check
  check (case_status in ('open', 'in_review', 'awaiting_pro', 'resolved'));
update public.problem_reports set case_status = 'resolved' where decision is not null and case_status = 'open';

create table if not exists public.resolution_events (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.problem_reports (id),
  job_id uuid not null references public.jobs (id),
  actor_id uuid,
  kind text not null check (kind in ('reported', 'status', 'note', 'fix_requested', 'pro_response', 'decided', 'closed')),
  note text not null default '',
  visibility text not null default 'all' check (visibility in ('all', 'staff')),
  created_at timestamptz not null default now()
);
create index if not exists resolution_events_report_idx on public.resolution_events (report_id, created_at);
alter table public.resolution_events enable row level security;
drop policy if exists "resolution_events: staff read" on public.resolution_events;
create policy "resolution_events: staff read" on public.resolution_events for select to authenticated using (public.is_job_staff());
drop policy if exists "resolution_events: people on the job read" on public.resolution_events;
create policy "resolution_events: people on the job read" on public.resolution_events for select to authenticated
  using (visibility = 'all' and public.can_see_job(job_id));
revoke insert, update, delete, truncate on public.resolution_events from authenticated, anon, public;

create or replace function public._resolution_events_locked() returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'Case history cannot be edited or deleted';
end;
$$;
drop trigger if exists resolution_events_no_change on public.resolution_events;
create trigger resolution_events_no_change before update or delete on public.resolution_events
  for each row execute function public._resolution_events_locked();
drop trigger if exists resolution_events_no_truncate on public.resolution_events;
create trigger resolution_events_no_truncate before truncate on public.resolution_events
  for each statement execute function public._resolution_events_locked();

-- Every existing report gets a starting entry; existing decisions get a decision entry.
insert into public.resolution_events (report_id, job_id, actor_id, kind, note, created_at)
select r.id, r.job_id, r.reported_by, 'reported', r.reason, r.created_at
  from public.problem_reports r
 where not exists (select 1 from public.resolution_events e where e.report_id = r.id and e.kind = 'reported');
insert into public.resolution_events (report_id, job_id, actor_id, kind, note, created_at)
select r.id, r.job_id, r.decided_by, 'decided', coalesce(r.decision, '') || ': ' || coalesce(r.decision_reason, ''), r.decided_at
  from public.problem_reports r
 where r.decision is not null
   and not exists (select 1 from public.resolution_events e where e.report_id = r.id and e.kind = 'decided');

create table if not exists public.followup_tasks (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id),
  kind text not null check (kind in ('review_expired', 'question_unanswered')),
  status text not null default 'open' check (status in ('open', 'done')),
  note text not null default '',
  created_at timestamptz not null default now(),
  done_by uuid,
  done_at timestamptz,
  done_note text not null default ''
);
create unique index if not exists followup_tasks_one_open on public.followup_tasks (job_id, kind) where status = 'open';
alter table public.followup_tasks enable row level security;
drop policy if exists "followup_tasks: staff read" on public.followup_tasks;
create policy "followup_tasks: staff read" on public.followup_tasks for select to authenticated using (public.is_job_staff());
revoke insert, update, delete, truncate on public.followup_tasks from authenticated, anon, public;

create or replace function public.complete_followup(p_task uuid, p_note text default '') returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can close follow-ups' using errcode = 'insufficient_privilege';
  end if;
  update public.followup_tasks
     set status = 'done', done_by = auth.uid(), done_at = now(), done_note = coalesce(trim(p_note), '')
   where id = p_task and status = 'open';
end;
$$;

------------------------------------------------------------------ 4. review expiry, ask a question, problem reports
create or replace function public.expire_reviews() returns integer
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
    if j.clarification_asked_at is not null and j.clarification_answered_at is null then
      -- The owner asked a question nobody answered: never approve in silence.
      insert into public.followup_tasks (job_id, kind, note)
      values (j.id, 'question_unanswered', 'The owner asked a question and nobody answered before the review deadline.')
      on conflict (job_id, kind) where status = 'open' do nothing;
    elsif coalesce(j.review_auto_approve, true) then
      perform public._release(j, null, 'timed_out', 'Review window ended with no answer: counts as approval of the finished job');
      n := n + 1;
    else
      insert into public.followup_tasks (job_id, kind, note)
      values (j.id, 'review_expired', 'Review window ended. The owner has auto-approve turned off, so payment stays held until the owner acts.')
      on conflict (job_id, kind) where status = 'open' do nothing;
    end if;
  end loop;
  return n;
end;
$$;

create or replace function public.ask_clarification(p_job uuid, p_body text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; clean text; new_id uuid;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = 'insufficient_privilege';
  end if;
  j := public._lock_job(p_job);
  if j.owner_id is distinct from me then
    raise exception 'Only the owner can ask a question on this job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'in_review' then
    raise exception 'You can ask a question while the finished work is in review';
  end if;
  if j.clarification_asked_at is not null then
    raise exception 'You already asked a question on this job. You can still approve or report a problem.';
  end if;
  if j.review_deadline <= now() and coalesce(j.review_auto_approve, true) then
    raise exception 'The review window for this job has closed';
  end if;
  clean := public._clean_message(p_body);
  insert into public.job_messages (job_id, sender_id, body, channel) values (j.id, me, clean, 'owner') returning id into new_id;
  update public.jobs set clarification_asked_at = now(), updated_at = now() where id = j.id;
  perform public._audit(me, 'job.question_asked', j.id, 0, 'Owner asked a question', '{}'::jsonb);
  return new_id;
end;
$$;

-- When the pro or HBI answers, the deadline moves to 24 hours (setting) after the reply.
create or replace function public._question_answered() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare ext integer;
begin
  if new.channel <> 'owner' then return new; end if;
  select clarification_extension_hours into ext from public.app_settings where id = 1;
  update public.jobs j
     set clarification_answered_at = now(),
         review_deadline = greatest(j.review_deadline, now() + make_interval(hours => coalesce(ext, 24))),
         updated_at = now()
   where j.id = new.job_id and j.status = 'in_review'
     and j.clarification_asked_at is not null and j.clarification_answered_at is null
     and new.sender_id is distinct from j.owner_id;
  return new;
end;
$$;
drop trigger if exists job_messages_question_answered on public.job_messages;
create trigger job_messages_question_answered after insert on public.job_messages
  for each row execute function public._question_answered();

create or replace function public.report_problem(
  p_job uuid, p_reason text, p_note text default '', p_photo_path text default null
) returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; win integer; rid uuid; after boolean := false;
begin
  j := public._lock_job(p_job);
  if j.owner_id is distinct from me then
    raise exception 'Only the owner can report a problem on this job' using errcode = 'insufficient_privilege';
  end if;
  select problem_window_days into win from public.app_settings where id = 1;
  if j.status = 'in_review' and (
       j.review_deadline > now()
       or coalesce(j.review_auto_approve, true) = false
       or (j.clarification_asked_at is not null and j.clarification_answered_at is null)
     ) then
    after := false;
  elsif j.status = 'approved' and j.reviewed_at is not null
        and j.reviewed_at > now() - make_interval(days => coalesce(win, 7)) then
    if exists (select 1 from public.problem_reports r where r.job_id = j.id and r.after_release and r.case_status <> 'resolved') then
      raise exception 'A problem is already open for this job';
    end if;
    after := true;
  else
    raise exception 'The window to report a problem for this job has closed';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Pick a reason';
  end if;
  if p_photo_path is not null and p_photo_path not like 'jobs/' || j.id::text || '/problem/%' then
    raise exception 'Photo is not stored with this job';
  end if;
  insert into public.problem_reports (job_id, reported_by, reason, note, photo_path, after_release)
  values (j.id, me, trim(p_reason), coalesce(p_note, ''), p_photo_path, after)
  returning id into rid;
  insert into public.resolution_events (report_id, job_id, actor_id, kind, note)
  values (rid, j.id, me, 'reported', trim(p_reason));
  if after then
    perform public._audit(me, 'job.problem_reported_after_release', j.id, j.total_cents, trim(p_reason),
      jsonb_build_object('payment', 'already_released', 'photo', p_photo_path is not null));
  else
    update public.jobs set status = 'disputed', updated_at = now() where id = j.id;
    perform public._audit(me, 'job.problem_reported', j.id, j.total_cents, trim(p_reason),
      jsonb_build_object('payment', 'held', 'photo', p_photo_path is not null));
  end if;
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

create or replace function public.settle_dispute(p_job uuid, p_decision text, p_reason text) returns public.jobs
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
     set decision = p_decision, decided_by = me, decided_at = now(), decision_reason = trim(p_reason), case_status = 'resolved'
   where job_id = j.id and decision is null;
  insert into public.resolution_events (report_id, job_id, actor_id, kind, note)
  select r.id, j.id, me, 'decided', p_decision || ': ' || trim(p_reason)
    from public.problem_reports r where r.job_id = j.id and r.decided_at is not null and r.decided_by = me
     and not exists (select 1 from public.resolution_events e where e.report_id = r.id and e.kind = 'decided');
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

-- Cases opened after payment was released: HBI records what it decided. No money moves automatically.
create or replace function public.resolve_after_release_case(p_report uuid, p_decision text, p_reason text) returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.problem_reports;
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can resolve cases' using errcode = 'insufficient_privilege';
  end if;
  if p_decision not in ('no_action', 'follow_up_with_pro', 'handled_outside_app') then
    raise exception 'Pick a decision';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Write down why';
  end if;
  select * into r from public.problem_reports where id = p_report for update;
  if not found or not r.after_release or r.case_status = 'resolved' then
    raise exception 'This case cannot be resolved here';
  end if;
  update public.problem_reports
     set decision = p_decision, decided_by = auth.uid(), decided_at = now(), decision_reason = trim(p_reason), case_status = 'resolved'
   where id = p_report;
  insert into public.resolution_events (report_id, job_id, actor_id, kind, note)
  values (p_report, r.job_id, auth.uid(), 'decided', p_decision || ': ' || trim(p_reason));
end;
$$;

create or replace function public.case_add_note(p_report uuid, p_note text, p_internal boolean default false) returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.problem_reports;
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can add case notes' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(trim(p_note), '') = '' or char_length(p_note) > 2000 then
    raise exception 'Write a note with 1 to 2000 characters';
  end if;
  select * into r from public.problem_reports where id = p_report;
  if not found then raise exception 'Case not found'; end if;
  insert into public.resolution_events (report_id, job_id, actor_id, kind, note, visibility)
  values (p_report, r.job_id, auth.uid(), 'note', trim(p_note), case when p_internal then 'staff' else 'all' end);
end;
$$;

create or replace function public.case_set_status(p_report uuid, p_status text, p_note text default '') returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.problem_reports;
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can change a case' using errcode = 'insufficient_privilege';
  end if;
  if p_status not in ('in_review', 'awaiting_pro') then
    raise exception 'Pick a case status';
  end if;
  select * into r from public.problem_reports where id = p_report for update;
  if not found or r.case_status = 'resolved' then raise exception 'This case is closed'; end if;
  update public.problem_reports set case_status = p_status, assigned_to = coalesce(assigned_to, auth.uid()) where id = p_report;
  insert into public.resolution_events (report_id, job_id, actor_id, kind, note)
  values (p_report, r.job_id, auth.uid(), 'status', p_status || case when coalesce(trim(p_note), '') = '' then '' else ': ' || trim(p_note) end);
end;
$$;

------------------------------------------------------------------ 5. credential expiry
alter table public.pro_profiles
  add column if not exists license_expires_on date,
  add column if not exists insured_expires_on date;

create or replace function public.set_pro_credential_expiry(p_pro uuid, p_license date, p_insured date) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can record expiry dates' using errcode = 'insufficient_privilege';
  end if;
  update public.pro_profiles set license_expires_on = p_license, insured_expires_on = p_insured where user_id = p_pro;
end;
$$;

create or replace function public.pro_verification_for_owner(p_pro uuid)
returns table(business_name text, trades text[], license_checked_at timestamptz, license_expires_on date,
              insured_checked_at timestamptz, insured_expires_on date, background_checked_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (
       public.is_job_staff()
       or auth.uid() = p_pro
       or exists (select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'owner')
     ) then
    raise exception 'Not allowed' using errcode = 'insufficient_privilege';
  end if;
  return query
    select pp.business_name, pp.trades, pp.license_checked_at, pp.license_expires_on,
           pp.insured_checked_at, pp.insured_expires_on, pp.background_checked_at
      from public.pro_profiles pp where pp.user_id = p_pro;
end;
$$;

create or replace function public.credentials_expiring(p_days integer default 30)
returns table(user_id uuid, full_name text, business_name text, kind text, expires_on date)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can see this' using errcode = 'insufficient_privilege';
  end if;
  return query
    select x.user_id, coalesce(nullif(p.full_name, ''), 'Unnamed pro'), x.business_name, x.kind, x.expires_on
      from (
        select pp.user_id, pp.business_name, 'License'::text as kind, pp.license_expires_on as expires_on from public.pro_profiles pp
         where pp.license_expires_on is not null and pp.license_expires_on <= current_date + p_days
        union all
        select pp.user_id, pp.business_name, 'Insurance'::text, pp.insured_expires_on from public.pro_profiles pp
         where pp.insured_expires_on is not null and pp.insured_expires_on <= current_date + p_days
      ) x
      left join public.profiles p on p.id = x.user_id
     order by x.expires_on;
end;
$$;

------------------------------------------------------------------ 6. who may call what
revoke execute on function
  public.job_messages_for(uuid, text), public.send_job_message(uuid, text, text),
  public.ask_clarification(uuid, text), public.set_auto_approve_reviews(boolean),
  public.complete_followup(uuid, text), public.resolve_after_release_case(uuid, text, text),
  public.case_add_note(uuid, text, boolean), public.case_set_status(uuid, text, text),
  public.set_pro_credential_expiry(uuid, date, date), public.pro_verification_for_owner(uuid),
  public.credentials_expiring(integer), public._can_use_channel(uuid, text), public._clean_message(text)
  from public, anon;
grant execute on function
  public.job_messages_for(uuid, text), public.send_job_message(uuid, text, text),
  public.ask_clarification(uuid, text), public.set_auto_approve_reviews(boolean),
  public.complete_followup(uuid, text), public.resolve_after_release_case(uuid, text, text),
  public.case_add_note(uuid, text, boolean), public.case_set_status(uuid, text, text),
  public.set_pro_credential_expiry(uuid, date, date), public.pro_verification_for_owner(uuid),
  public.credentials_expiring(integer)
  to authenticated;
revoke execute on function public.expire_reviews() from public, anon, authenticated;
