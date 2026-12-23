-- Phase 2, Step A: the records behind the repair loop (fake money only).
--
-- Nobody writes these tables directly from a phone or browser. Every change
-- goes through the job actions in the next migration, which check who is
-- asking, move the job one step, and write the ledger and audit log in the
-- same transaction. Signed-in people may only READ, and only their own rows.

-- ---------------------------------------------------------------------------
-- Kinds
-- ---------------------------------------------------------------------------
create type public.owner_plan as enum ('standard', 'premium');
create type public.repair_issue as enum ('leak', 'no_heat', 'lock', 'appliance', 'electrical', 'other');
create type public.timing_tier as enum ('urgent', 'standard', 'premium');
create type public.job_route as enum ('open_call', 'name_price'); -- Pick a pro and Take bids come later
create type public.job_status as enum (
  'awaiting_payment', -- owner must approve and pay
  'open',             -- paid; offered to pros
  'accepted',         -- a pro took it
  'checked_in',       -- pro is on site
  'in_review',        -- closed with photos; owner has the review window
  'disputed',         -- owner reported a problem (or HBI held payment); HBI decides
  'approved',         -- owner approved or the window ran out; pro paid
  'refunded',         -- HBI refunded the owner after a dispute
  'cancelled'
);
create type public.photo_kind as enum ('before', 'after');
create type public.ledger_kind as enum (
  'hold',            -- owner's money held (fake)
  'pay_pro',         -- released to the pro
  'hbi_fee',         -- HBI keeps its fee
  'refund_owner',    -- returned to the owner
  'trip_fee_to_pro'  -- owner cancelled after accept
);

-- ---------------------------------------------------------------------------
-- Settings: one row. Test values until the founder sets real ones.
-- ---------------------------------------------------------------------------
create table public.app_settings (
  id smallint primary key default 1 check (id = 1),
  repair_fee_percent numeric(5, 2) not null default 10 check (repair_fee_percent between 0 and 100), -- TEST VALUE (open question 3)
  trip_fee_cents integer not null default 0 check (trip_fee_cents >= 0),                              -- $0 until decided (open question 4)
  review_window_minutes integer not null default 2880 check (review_window_minutes > 0),             -- 48 hours; shortened only for testing
  offer_expiry_seconds integer not null default 120 check (offer_expiry_seconds > 0),
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1);

-- Open call prices: what the pro earns for an issue. SAMPLE values.
create table public.repair_prices (
  issue public.repair_issue primary key,
  pro_amount_cents integer not null check (pro_amount_cents > 0)
);

-- ---------------------------------------------------------------------------
-- Owners, properties, units, pros
-- ---------------------------------------------------------------------------
create table public.owner_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  plan public.owner_plan not null default 'standard',
  auto_approve_limit_cents integer not null default 7500
    check (auto_approve_limit_cents >= 0 and auto_approve_limit_cents % 2500 = 0),
  created_at timestamptz not null default now()
);

alter table public.properties
  add column area text not null default '',    -- what a pro sees before accepting, e.g. "Sample area · Sample block"
  add column address text not null default ''; -- shown to the pro only after they accept (placeholders only until launch)

create table public.units (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  label text not null,
  created_at timestamptz not null default now(),
  unique (property_id, label)
);
create index units_property_id_idx on public.units (property_id);

-- Entry details kept apart so pros can never read them directly; the
-- check-in action hands the lockbox code to the assigned pro only.
create table public.unit_access (
  unit_id uuid primary key references public.units (id) on delete cascade,
  lockbox_code text not null default '',
  entry_note text not null default ''
);

create table public.pro_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  trades text[] not null default '{}',
  late_cancels_30d integer not null default 0, -- kept for the cancellation rules (open question 5)
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Jobs
-- ---------------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  property_id uuid not null references public.properties (id) on delete restrict,
  unit_id uuid references public.units (id) on delete restrict,
  issue public.repair_issue not null,
  tier public.timing_tier not null,
  route public.job_route not null,
  title text not null,
  owner_note text not null default '',
  tenant_note text not null default '',
  status public.job_status not null default 'awaiting_payment',
  pro_id uuid references public.profiles (id) on delete restrict,

  -- Money, fixed when the job is requested so later setting changes don't move it.
  pro_amount_cents integer not null check (pro_amount_cents > 0),
  fee_percent numeric(5, 2) not null,
  fee_cents integer not null check (fee_cents >= 0),
  total_cents integer not null,
  auto_approved boolean not null default false,
  constraint total_is_pro_plus_fee check (total_cents = pro_amount_cents + fee_cents),

  requested_at timestamptz not null default now(),
  paid_at timestamptz,
  accepted_at timestamptz,
  checked_in_at timestamptz,
  closed_at timestamptz,
  review_deadline timestamptz,
  reviewed_at timestamptz,
  review_outcome text check (review_outcome in ('approved', 'timed_out')),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index jobs_owner_id_idx on public.jobs (owner_id);
create index jobs_pro_id_idx on public.jobs (pro_id);
create index jobs_status_idx on public.jobs (status);
create index jobs_review_deadline_idx on public.jobs (review_deadline) where status = 'in_review';

-- A pro who passed on an offer is not shown it again.
create table public.job_declines (
  job_id uuid not null references public.jobs (id) on delete cascade,
  pro_id uuid not null references public.profiles (id) on delete cascade,
  declined_at timestamptz not null default now(),
  primary key (job_id, pro_id)
);

create table public.job_photos (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  kind public.photo_kind not null,
  storage_path text not null,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);
create index job_photos_job_id_idx on public.job_photos (job_id);

create table public.problem_reports (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  reported_by uuid not null references public.profiles (id) on delete restrict,
  reason text not null,
  note text not null default '',
  photo_path text,
  created_at timestamptz not null default now(),
  decision text check (decision in ('pay_pro', 'refund_owner')),
  decided_by uuid references public.profiles (id) on delete restrict,
  decided_at timestamptz,
  decision_reason text
);
create index problem_reports_job_id_idx on public.problem_reports (job_id);

-- ---------------------------------------------------------------------------
-- Fake money ledger and audit log: written once, never edited or deleted.
-- ---------------------------------------------------------------------------
create table public.ledger_entries (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.jobs (id) on delete restrict,
  kind public.ledger_kind not null,
  amount_cents integer not null check (amount_cents >= 0),
  actor_id uuid references public.profiles (id) on delete restrict, -- null = the system (timer)
  reason text not null,
  created_at timestamptz not null default now()
);
create index ledger_entries_job_id_idx on public.ledger_entries (job_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid references public.profiles (id) on delete restrict, -- null = the system (timer)
  action text not null,
  job_id uuid references public.jobs (id) on delete restrict,
  amount_cents integer,
  reason text not null default '',
  details jsonb not null default '{}'
);
create index audit_log_job_id_idx on public.audit_log (job_id);

create function public.refuse_change()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception '% rows can never be edited or deleted', tg_table_name
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger ledger_entries_locked before update or delete on public.ledger_entries
  for each row execute function public.refuse_change();
create trigger ledger_entries_no_truncate before truncate on public.ledger_entries
  for each statement execute function public.refuse_change();
create trigger audit_log_locked before update or delete on public.audit_log
  for each row execute function public.refuse_change();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function public.refuse_change();

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- Team members who run jobs (spec 2.2: Admin and Operations).
create function public.is_job_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where user_id = (select auth.uid()) and team_role in ('admin', 'operations')
  );
$$;

-- Team members who may see money (Admin and Bookkeeper).
create function public.is_money_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where user_id = (select auth.uid()) and team_role in ('admin', 'bookkeeper')
  );
$$;

revoke execute on function public.is_job_staff(), public.is_money_staff() from public, anon;
grant execute on function public.is_job_staff(), public.is_money_staff() to authenticated;

-- Can the signed-in person see this job? (Owner, assigned pro, or job staff.)
create function public.can_see_job(check_job uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.jobs j
    where j.id = check_job
      and (j.owner_id = (select auth.uid()) or j.pro_id = (select auth.uid()))
  ) or public.is_job_staff();
$$;
revoke execute on function public.can_see_job(uuid) from public, anon;
grant execute on function public.can_see_job(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Read access (row-level security). No direct writes for anyone signed in.
-- ---------------------------------------------------------------------------
alter table public.app_settings enable row level security;
alter table public.repair_prices enable row level security;
alter table public.owner_profiles enable row level security;
alter table public.units enable row level security;
alter table public.unit_access enable row level security;
alter table public.pro_profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.job_declines enable row level security;
alter table public.job_photos enable row level security;
alter table public.problem_reports enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.audit_log enable row level security;

revoke all on public.app_settings, public.repair_prices, public.owner_profiles,
  public.units, public.unit_access, public.pro_profiles, public.jobs,
  public.job_declines, public.job_photos, public.problem_reports,
  public.ledger_entries, public.audit_log
  from anon, authenticated;

grant select on public.app_settings, public.repair_prices, public.owner_profiles,
  public.units, public.unit_access, public.pro_profiles, public.jobs,
  public.job_declines, public.job_photos, public.problem_reports,
  public.ledger_entries, public.audit_log
  to authenticated;

-- The server's secret key manages everything (see 20261216000002).
grant all on public.app_settings, public.repair_prices, public.owner_profiles,
  public.units, public.unit_access, public.pro_profiles, public.jobs,
  public.job_declines, public.job_photos, public.problem_reports
  to service_role;
-- Ledger and audit log: the server may add rows and read them; the lock
-- triggers above stop edits and deletes even for the secret key.
grant select, insert on public.ledger_entries, public.audit_log to service_role;

create policy "settings: everyone signed in reads" on public.app_settings
  for select to authenticated using (true);
create policy "prices: everyone signed in reads" on public.repair_prices
  for select to authenticated using (true);

create policy "owner_profiles: own, or staff" on public.owner_profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_job_staff() or public.is_money_staff());

create policy "units: owner of the property, or staff" on public.units
  for select to authenticated
  using (
    exists (select 1 from public.properties p
            where p.id = units.property_id and p.owner_id = (select auth.uid()))
    or public.is_job_staff()
  );

create policy "unit_access: owner of the property, or staff" on public.unit_access
  for select to authenticated
  using (
    exists (select 1 from public.units u join public.properties p on p.id = u.property_id
            where u.id = unit_access.unit_id and p.owner_id = (select auth.uid()))
    or public.is_job_staff()
  );

create policy "pro_profiles: own, or staff" on public.pro_profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_job_staff());

-- Properties: Operations also needs them to run jobs (Admins already covered).
create policy "properties: job staff read" on public.properties
  for select to authenticated
  using (public.is_job_staff());

-- Jobs: the owner, the assigned pro, or job staff. Open offers reach pros
-- only through list_open_offers(), which shows the area and never the address.
create policy "jobs: owner, assigned pro, or staff" on public.jobs
  for select to authenticated
  using (owner_id = (select auth.uid()) or pro_id = (select auth.uid()) or public.is_job_staff());

create policy "job_declines: own" on public.job_declines
  for select to authenticated
  using (pro_id = (select auth.uid()) or public.is_job_staff());

create policy "job_photos: people on the job" on public.job_photos
  for select to authenticated
  using (public.can_see_job(job_id));

create policy "problem_reports: people on the job" on public.problem_reports
  for select to authenticated
  using (public.can_see_job(job_id));

-- Ledger: the owner sees their jobs' lines; the pro sees what they were paid;
-- Admin and Bookkeeper see all.
create policy "ledger: owner, paid pro, or money staff" on public.ledger_entries
  for select to authenticated
  using (
    public.is_money_staff()
    or exists (select 1 from public.jobs j where j.id = ledger_entries.job_id
               and (j.owner_id = (select auth.uid())
                    or (j.pro_id = (select auth.uid()) and ledger_entries.kind in ('pay_pro', 'trip_fee_to_pro'))))
  );

-- Audit log: Admins only.
create policy "audit_log: admins read" on public.audit_log
  for select to authenticated
  using (public.has_team_role('admin'));
