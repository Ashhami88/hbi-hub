-- Phase 5, Step A: the tenant side (spec 3.4, 3.8, 4.5).
--
-- Same pattern as the repair loop: signed-in people may only READ their own
-- rows; every change goes through an action below that checks who is asking
-- and writes the audit log. Signatures and sent updates can never be edited.
--
-- Rent stays in Hemlane for now (open question 8), so there are no rent
-- charges or payments here: only the monthly rent and due day for the card.

-- ---------------------------------------------------------------------------
-- Kinds
-- ---------------------------------------------------------------------------
create type public.update_kind as enum ('announcement', 'notice', 'form');
create type public.update_audience as enum ('everyone', 'property', 'unit');
create type public.tenant_report_status as enum (
  'with_hbi',       -- the HBI team is looking at it
  'sent_to_owner',  -- the team made it a repair job for the owner
  'closed'          -- the team closed it with a note, no job
);

-- ---------------------------------------------------------------------------
-- Residents (a tenant living in a unit) and their startup checklist
-- ---------------------------------------------------------------------------
create table public.residents (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete restrict,
  user_id uuid references public.profiles (id) on delete restrict, -- set when they sign up from the invite
  full_name text not null,
  email text not null,
  monthly_rent_cents integer not null check (monthly_rent_cents > 0),
  due_day integer not null check (due_day between 1 and 28),
  invite_id uuid references public.invites (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  signed_up_at timestamptz,
  -- Startup checklist (spec 3.8 item 3)
  details_confirmed_at timestamptz,
  notices_email boolean not null default false,
  notices_set_at timestamptz,
  emergency_seen_at timestamptz,
  setup_done_at timestamptz,
  moved_out_at timestamptz
);
create index residents_unit_id_idx on public.residents (unit_id);
-- One current home per person.
create unique index residents_one_current_home on public.residents (user_id) where moved_out_at is null;

-- ---------------------------------------------------------------------------
-- Tenant problem reports ("Send to HBI"). The team sends one to the owner as a
-- repair job, or closes it (founder's decision 2026-12-17).
-- ---------------------------------------------------------------------------
create table public.tenant_reports (
  id uuid primary key default gen_random_uuid(),
  ticket_no bigint generated always as identity (start with 1001) unique,
  resident_id uuid not null references public.residents (id) on delete restrict,
  unit_id uuid not null references public.units (id) on delete restrict,
  reported_by uuid not null references public.profiles (id) on delete restrict,
  issue public.repair_issue not null,
  details text not null default '',
  photo_path text,
  came_back_job_id uuid references public.jobs (id) on delete restrict, -- "This problem came back"
  status public.tenant_report_status not null default 'with_hbi',
  job_id uuid references public.jobs (id) on delete restrict,
  hbi_note text not null default '',
  handled_by uuid references public.profiles (id) on delete restrict,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index tenant_reports_unit_id_idx on public.tenant_reports (unit_id);
create index tenant_reports_reported_by_idx on public.tenant_reports (reported_by);
create index tenant_reports_status_idx on public.tenant_reports (status);

alter table public.jobs
  add column tenant_report_id uuid references public.tenant_reports (id) on delete restrict;

-- ---------------------------------------------------------------------------
-- Updates from HBI: announcements, notices and forms to sign
-- ---------------------------------------------------------------------------
create table public.updates (
  id uuid primary key default gen_random_uuid(),
  kind public.update_kind not null,
  title text not null,
  body text not null,
  audience public.update_audience not null,
  property_id uuid references public.properties (id) on delete restrict,
  unit_id uuid references public.units (id) on delete restrict,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint audience_target check (
    (audience = 'everyone' and property_id is null and unit_id is null)
    or (audience = 'property' and property_id is not null and unit_id is null)
    or (audience = 'unit' and unit_id is not null)
  )
);
create index updates_created_at_idx on public.updates (created_at desc);

-- Seen and "Got it", per person (the Sent list shows "seen by 3 of 4").
create table public.update_receipts (
  update_id uuid not null references public.updates (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  seen_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  primary key (update_id, user_id)
);

-- A signed form keeps its own copy of the text it was signed on.
create table public.signatures (
  id uuid primary key default gen_random_uuid(),
  update_id uuid not null references public.updates (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  typed_name text not null,
  agreed_text text not null,  -- the checkbox sentence they ticked
  form_title text not null,
  form_body text not null,
  signed_at timestamptz not null default now(),
  unique (update_id, user_id)
);

-- "How are we doing?"
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);

-- Sent updates and signatures are records: never edited or deleted.
create trigger updates_locked before update or delete on public.updates
  for each row execute function public.refuse_change();
create trigger signatures_locked before update or delete on public.signatures
  for each row execute function public.refuse_change();
create trigger signatures_no_truncate before truncate on public.signatures
  for each statement execute function public.refuse_change();

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- Team members who handle residents (spec 2.2: Admin, Operations, Leasing).
create function public.is_resident_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where user_id = (select auth.uid()) and team_role in ('admin', 'operations', 'leasing')
  );
$$;

-- The signed-in person's current home, if they are a tenant living somewhere.
create function public.my_residency()
returns public.residents
language sql stable security definer set search_path = ''
as $$
  select r.* from public.residents r
  where r.user_id = (select auth.uid()) and r.moved_out_at is null
    and public.has_role('tenant')
  limit 1;
$$;

-- May the signed-in tenant see this job? Only jobs on their own unit,
-- requested since they moved in (not the last tenant's history).
create function public.tenant_can_see_job(check_job uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.jobs j, public.my_residency() r
    where j.id = check_job and r.id is not null
      and j.unit_id = r.unit_id and j.requested_at >= r.created_at
  );
$$;

-- May the signed-in person see this update?
create function public.can_see_update(p_audience public.update_audience, p_property uuid, p_unit uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_resident_staff() or exists (
    select 1 from public.my_residency() r join public.units u on u.id = r.unit_id
    where r.id is not null and (
      p_audience = 'everyone'
      or (p_audience = 'property' and p_property = u.property_id)
      or (p_audience = 'unit' and p_unit = r.unit_id)
    )
  );
$$;

-- May the signed-in person see this tenant report? The tenant who sent it,
-- HBI job staff, and the owner once it became a job on their property.
create function public.can_see_tenant_report(check_report uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_job_staff() or exists (
    select 1 from public.tenant_reports t
    left join public.jobs j on j.id = t.job_id
    where t.id = check_report
      and (t.reported_by = (select auth.uid()) or j.owner_id = (select auth.uid()))
  );
$$;

revoke execute on function public.is_resident_staff(), public.my_residency(),
  public.tenant_can_see_job(uuid),
  public.can_see_update(public.update_audience, uuid, uuid),
  public.can_see_tenant_report(uuid)
from public, anon;
grant execute on function public.is_resident_staff(), public.my_residency(),
  public.tenant_can_see_job(uuid),
  public.can_see_update(public.update_audience, uuid, uuid),
  public.can_see_tenant_report(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Read access
-- ---------------------------------------------------------------------------
alter table public.residents enable row level security;
alter table public.tenant_reports enable row level security;
alter table public.updates enable row level security;
alter table public.update_receipts enable row level security;
alter table public.signatures enable row level security;
alter table public.feedback enable row level security;

revoke all on public.residents, public.tenant_reports, public.updates,
  public.update_receipts, public.signatures, public.feedback
  from anon, authenticated;
grant select on public.residents, public.tenant_reports, public.updates,
  public.update_receipts, public.signatures, public.feedback
  to authenticated;
grant all on public.residents, public.tenant_reports, public.update_receipts, public.feedback to service_role;
grant select, insert on public.updates, public.signatures to service_role;

create policy "residents: own, or resident staff" on public.residents
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_resident_staff());

create policy "tenant_reports: sender, owner of its job, or job staff" on public.tenant_reports
  for select to authenticated
  using (public.can_see_tenant_report(id));

create policy "updates: the people it was sent to, or resident staff" on public.updates
  for select to authenticated
  using (public.can_see_update(audience, property_id, unit_id));

create policy "update_receipts: own, or resident staff" on public.update_receipts
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_resident_staff());

create policy "signatures: own, or resident staff" on public.signatures
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_resident_staff());

create policy "feedback: own, or admins" on public.feedback
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_team_role('admin'));

-- Tenants see the before and after photos of jobs on their unit.
create policy "job_photos: tenant of the unit" on public.job_photos
  for select to authenticated
  using (public.tenant_can_see_job(job_id));

-- ---------------------------------------------------------------------------
-- Photo storage for tenant reports: reports/<report id>/<file>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create function public.report_id_from_path(p_path text)
returns uuid
language plpgsql immutable set search_path = ''
as $$
declare parts text[] := string_to_array(p_path, '/');
begin
  if array_length(parts, 1) < 3 or parts[1] <> 'reports' then
    return null;
  end if;
  return parts[2]::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;
revoke execute on function public.report_id_from_path(text) from public, anon;
grant execute on function public.report_id_from_path(text) to authenticated;

create function public.can_upload_report_photo(p_path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.tenant_reports t
    where t.id = public.report_id_from_path(p_path)
      and t.reported_by = (select auth.uid())
      and t.status = 'with_hbi' and t.photo_path is null
  );
$$;
revoke execute on function public.can_upload_report_photo(text) from public, anon;
grant execute on function public.can_upload_report_photo(text) to authenticated;

create policy "report photos: people who can see the report"
  on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and public.can_see_tenant_report(public.report_id_from_path(name)));

create policy "report photos: the tenant adds one"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and public.can_upload_report_photo(name));

-- Before and after job photos for the tenant of the unit (not the owner's problem photos).
create policy "job photos: tenant of the unit sees before and after"
  on storage.objects for select to authenticated
  using (bucket_id = 'job-photos'
         and split_part(name, '/', 3) in ('before', 'after')
         and public.tenant_can_see_job(public.job_id_from_path(name)));

-- ---------------------------------------------------------------------------
-- Tenant actions
-- ---------------------------------------------------------------------------
create function public._require_residency()
returns public.residents
language plpgsql stable security definer set search_path = ''
as $$
declare r public.residents;
begin
  r := public.my_residency();
  if r.id is null then
    raise exception 'Only a signed-up tenant can do this' using errcode = 'insufficient_privilege';
  end if;
  return r;
end;
$$;
revoke execute on function public._require_residency() from public, anon, authenticated;

create function public.report_tenant_problem(
  p_issue public.repair_issue, p_details text default '', p_came_back_job uuid default null
) returns public.tenant_reports
language plpgsql security definer set search_path = ''
as $$
declare r public.residents; t public.tenant_reports;
begin
  r := public._require_residency();
  if p_came_back_job is not null and not public.tenant_can_see_job(p_came_back_job) then
    raise exception 'That earlier repair is not on your unit';
  end if;
  insert into public.tenant_reports (resident_id, unit_id, reported_by, issue, details, came_back_job_id)
  values (r.id, r.unit_id, r.user_id, p_issue, coalesce(trim(p_details), ''), p_came_back_job)
  returning * into t;
  perform public._audit(r.user_id, 'report.created', null, null, '',
    jsonb_build_object('report_id', t.id, 'ticket_no', t.ticket_no, 'issue', p_issue,
                       'came_back_job_id', p_came_back_job));
  return t;
end;
$$;

create function public.add_tenant_report_photo(p_report uuid, p_path text)
returns public.tenant_reports
language plpgsql security definer set search_path = ''
as $$
declare t public.tenant_reports;
begin
  select * into t from public.tenant_reports where id = p_report for update;
  if not found or t.reported_by is distinct from auth.uid() then
    raise exception 'That report is not yours' using errcode = 'insufficient_privilege';
  end if;
  if t.status <> 'with_hbi' or t.photo_path is not null then
    raise exception 'A photo can no longer be added to this report';
  end if;
  if p_path not like 'reports/' || t.id::text || '/%' then
    raise exception 'Photo is not stored with this report';
  end if;
  update public.tenant_reports set photo_path = p_path where id = t.id returning * into t;
  return t;
end;
$$;

-- Jobs on the tenant's unit, without money, lockbox or the owner's notes.
create function public.tenant_jobs()
returns table (
  job_id uuid, title text, status public.job_status, tier public.timing_tier,
  requested_at timestamptz, paid_at timestamptz, accepted_at timestamptz,
  checked_in_at timestamptz, closed_at timestamptz, pro_name text,
  tenant_report_id uuid, ticket_no bigint
)
language sql stable security definer set search_path = ''
as $$
  select j.id, j.title, j.status, j.tier, j.requested_at, j.paid_at, j.accepted_at,
         j.checked_in_at, j.closed_at,
         case when j.accepted_at is not null then p.full_name end,
         j.tenant_report_id, t.ticket_no
  from public.jobs j
  left join public.profiles p on p.id = j.pro_id
  left join public.tenant_reports t on t.id = j.tenant_report_id
  where public.tenant_can_see_job(j.id)
  order by j.requested_at desc;
$$;

create function public.mark_update_seen(p_update uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare u public.updates;
begin
  select * into u from public.updates where id = p_update;
  if not found or not public.can_see_update(u.audience, u.property_id, u.unit_id) then
    raise exception 'Update not found' using errcode = 'no_data_found';
  end if;
  insert into public.update_receipts (update_id, user_id) values (u.id, auth.uid())
  on conflict (update_id, user_id) do nothing;
end;
$$;

create function public.acknowledge_notice(p_update uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.residents; u public.updates;
begin
  r := public._require_residency();
  select * into u from public.updates where id = p_update;
  if not found or u.kind <> 'notice' or not public.can_see_update(u.audience, u.property_id, u.unit_id) then
    raise exception 'Notice not found' using errcode = 'no_data_found';
  end if;
  insert into public.update_receipts (update_id, user_id, acknowledged_at) values (u.id, r.user_id, now())
  on conflict (update_id, user_id) do update
    set acknowledged_at = coalesce(public.update_receipts.acknowledged_at, now());
  perform public._audit(r.user_id, 'notice.acknowledged', null, null, '', jsonb_build_object('update_id', u.id));
end;
$$;

-- Typed-name e-signature (spec 3.4). ATTORNEY: confirm this meets the
-- Maryland and federal e-signature rules before real forms.
create function public.sign_form(p_update uuid, p_typed_name text, p_agreed boolean)
returns public.signatures
language plpgsql security definer set search_path = ''
as $$
declare
  r public.residents; u public.updates; s public.signatures;
  agree_text constant text := 'I read this form and agree to sign it electronically';
  norm_typed text := lower(regexp_replace(trim(coalesce(p_typed_name, '')), '\s+', ' ', 'g'));
  norm_name text;
begin
  r := public._require_residency();
  select * into u from public.updates where id = p_update;
  if not found or u.kind <> 'form' or not public.can_see_update(u.audience, u.property_id, u.unit_id) then
    raise exception 'Form not found' using errcode = 'no_data_found';
  end if;
  if not coalesce(p_agreed, false) then
    raise exception 'Tick the box to agree first';
  end if;
  norm_name := lower(regexp_replace(trim(r.full_name), '\s+', ' ', 'g'));
  if norm_typed = '' or norm_typed <> norm_name then
    raise exception 'Type your full name exactly as it shows: %', r.full_name;
  end if;
  if exists (select 1 from public.signatures where update_id = u.id and user_id = r.user_id) then
    raise exception 'You already signed this form';
  end if;
  insert into public.signatures (update_id, user_id, typed_name, agreed_text, form_title, form_body)
  values (u.id, r.user_id, trim(p_typed_name), agree_text, u.title, u.body)
  returning * into s;
  insert into public.update_receipts (update_id, user_id, acknowledged_at) values (u.id, r.user_id, now())
  on conflict (update_id, user_id) do update set acknowledged_at = now();
  perform public._audit(r.user_id, 'form.signed', null, null, '',
    jsonb_build_object('update_id', u.id, 'signature_id', s.id, 'typed_name', s.typed_name));
  return s;
end;
$$;

create function public.give_feedback(p_rating integer, p_comment text default '')
returns public.feedback
language plpgsql security definer set search_path = ''
as $$
declare r public.residents; f public.feedback;
begin
  r := public._require_residency();
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Pick 1 to 5 stars';
  end if;
  insert into public.feedback (user_id, rating, comment)
  values (r.user_id, p_rating, left(coalesce(trim(p_comment), ''), 2000))
  returning * into f;
  return f;
end;
$$;

-- Startup checklist steps: details, notices_email_on, notices_email_off, emergency.
create function public.tenant_checklist_step(p_step text)
returns public.residents
language plpgsql security definer set search_path = ''
as $$
declare r public.residents;
begin
  r := public._require_residency();
  if p_step = 'details' then
    update public.residents set details_confirmed_at = coalesce(details_confirmed_at, now()) where id = r.id;
  elsif p_step in ('notices_email_on', 'notices_email_off') then
    update public.residents set notices_email = (p_step = 'notices_email_on'), notices_set_at = now() where id = r.id;
  elsif p_step = 'emergency' then
    update public.residents set emergency_seen_at = coalesce(emergency_seen_at, now()) where id = r.id;
  else
    raise exception 'Unknown checklist step';
  end if;
  update public.residents
     set setup_done_at = coalesce(setup_done_at, now())
   where id = r.id and details_confirmed_at is not null and notices_set_at is not null
     and emergency_seen_at is not null
  returning * into r;
  if r.id is null then
    select * into r from public.residents where id = (public.my_residency()).id;
  end if;
  return r;
end;
$$;

-- ---------------------------------------------------------------------------
-- HBI team actions on tenant reports (Admin and Operations)
-- ---------------------------------------------------------------------------
-- Make the report a repair job for the property's owner (Open call at the
-- SAMPLE price). The owner's auto-approve limit applies as for their own requests.
create function public.send_report_to_owner(p_report uuid, p_tier public.timing_tier, p_owner_note text default '')
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  t public.tenant_reports;
  prop public.properties;
  owner_plan public.owner_plan;
  owner_limit integer;
  pro_cents integer;
  pct numeric(5, 2);
  fee integer;
  j public.jobs;
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can send a report to the owner' using errcode = 'insufficient_privilege';
  end if;
  select * into t from public.tenant_reports where id = p_report for update;
  if not found then
    raise exception 'Report not found' using errcode = 'no_data_found';
  end if;
  if t.status <> 'with_hbi' then
    raise exception 'This report was already handled';
  end if;
  select p.* into prop from public.properties p join public.units u on u.property_id = p.id where u.id = t.unit_id;

  select coalesce(op.plan, 'standard'), coalesce(op.auto_approve_limit_cents, 7500)
    into owner_plan, owner_limit
    from (select 1) one left join public.owner_profiles op on op.user_id = prop.owner_id;
  if p_tier = 'premium' and owner_plan <> 'premium' then
    raise exception 'Premium timing needs the owner to be on the Premium plan';
  end if;

  select pro_amount_cents into pro_cents from public.repair_prices where issue = t.issue;
  if pro_cents is null then
    raise exception 'No price is set for this issue yet';
  end if;
  select repair_fee_percent into pct from public.app_settings where id = 1;
  fee := round(pro_cents * pct / 100.0);

  insert into public.jobs (owner_id, property_id, unit_id, issue, tier, route, title,
                           owner_note, tenant_note, pro_amount_cents, fee_percent, fee_cents, total_cents,
                           tenant_report_id)
  values (prop.owner_id, prop.id, t.unit_id, t.issue, p_tier, 'open_call',
          initcap(replace(t.issue::text, '_', ' ')) || ' repair (tenant report #' || t.ticket_no || ')',
          coalesce(p_owner_note, ''), t.details, pro_cents, pct, fee, pro_cents + fee, t.id)
  returning * into j;

  update public.tenant_reports
     set status = 'sent_to_owner', job_id = j.id, handled_by = me, handled_at = now(),
         hbi_note = coalesce(p_owner_note, '')
   where id = t.id;

  perform public._audit(me, 'report.sent_to_owner', j.id, j.total_cents, '',
    jsonb_build_object('report_id', t.id, 'ticket_no', t.ticket_no, 'tier', p_tier,
                       'pro_amount_cents', pro_cents, 'hbi_fee_cents', fee));
  perform public._audit(me, 'job.requested', j.id, j.total_cents, 'From tenant report #' || t.ticket_no,
    jsonb_build_object('issue', t.issue, 'tier', p_tier, 'route', 'open_call',
                       'pro_amount_cents', pro_cents, 'hbi_fee_cents', fee));

  if j.total_cents <= owner_limit then
    perform public._hold_and_open(j, me, true);
  end if;

  select * into j from public.jobs where id = j.id;
  return j;
end;
$$;

create function public.close_tenant_report(p_report uuid, p_note text)
returns public.tenant_reports
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); t public.tenant_reports;
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations can close a report' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'Say why it is closed; the tenant sees this note';
  end if;
  update public.tenant_reports
     set status = 'closed', hbi_note = trim(p_note), handled_by = me, handled_at = now()
   where id = p_report and status = 'with_hbi'
  returning * into t;
  if t.id is null then
    raise exception 'Report not found or already handled';
  end if;
  perform public._audit(me, 'report.closed', null, null, trim(p_note),
    jsonb_build_object('report_id', t.id, 'ticket_no', t.ticket_no));
  return t;
end;
$$;

revoke execute on function
  public.report_tenant_problem(public.repair_issue, text, uuid),
  public.add_tenant_report_photo(uuid, text),
  public.tenant_jobs(),
  public.mark_update_seen(uuid),
  public.acknowledge_notice(uuid),
  public.sign_form(uuid, text, boolean),
  public.give_feedback(integer, text),
  public.tenant_checklist_step(text),
  public.send_report_to_owner(uuid, public.timing_tier, text),
  public.close_tenant_report(uuid, text)
from public, anon;
grant execute on function
  public.report_tenant_problem(public.repair_issue, text, uuid),
  public.add_tenant_report_photo(uuid, text),
  public.tenant_jobs(),
  public.mark_update_seen(uuid),
  public.acknowledge_notice(uuid),
  public.sign_form(uuid, text, boolean),
  public.give_feedback(integer, text),
  public.tenant_checklist_step(text),
  public.send_report_to_owner(uuid, public.timing_tier, text),
  public.close_tenant_report(uuid, text)
to authenticated;
