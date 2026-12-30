-- Marketing Phase 2: three small tables the Marketing team fills in by hand.
-- Campaigns (reach and leads are numbers a person types in), planned posts
-- (the channel is only a label; nothing posts anywhere) and tasks.
-- Only Admin, Full Access and Marketing members can read or change them.
-- Nobody else can see them. No money and no personal data is stored here.

create table public.marketing_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  goal text not null default '' check (length(goal) <= 200),
  status text not null default 'active' check (status in ('active', 'scheduled', 'ended')),
  reach integer not null default 0 check (reach >= 0),
  leads integer not null default 0 check (leads >= 0),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.marketing_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  channel text not null check (channel in ('instagram', 'facebook', 'linkedin', 'tiktok', 'other')),
  post_date date not null,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.marketing_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  due date,
  done boolean not null default false,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.marketing_campaigns enable row level security;
alter table public.marketing_posts enable row level security;
alter table public.marketing_tasks enable row level security;
revoke all on public.marketing_campaigns, public.marketing_posts, public.marketing_tasks from anon, authenticated;
grant select, insert, update, delete on public.marketing_campaigns, public.marketing_posts, public.marketing_tasks to authenticated;
grant all on public.marketing_campaigns, public.marketing_posts, public.marketing_tasks to service_role;

create policy "campaigns: marketing team" on public.marketing_campaigns
  for all to authenticated
  using (public.has_department('marketing')) with check (public.has_department('marketing'));
create policy "posts: marketing team" on public.marketing_posts
  for all to authenticated
  using (public.has_department('marketing')) with check (public.has_department('marketing'));
create policy "tasks: marketing team" on public.marketing_tasks
  for all to authenticated
  using (public.has_department('marketing')) with check (public.has_department('marketing'));
