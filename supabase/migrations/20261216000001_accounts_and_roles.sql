-- Phase 1: accounts, roles, invites, and the first owner-owned table.
--
-- The rule for every table: row-level security (RLS) is ON, and people can
-- read only rows that belong to them. Writes to roles and invites happen only
-- on the server with the secret key, never from a phone or browser.

-- ---------------------------------------------------------------------------
-- Kinds of people
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('pro', 'owner', 'tenant', 'agent', 'team');
create type public.team_role as enum ('admin', 'operations', 'leasing', 'bookkeeper');

-- One row per person, linked to their sign-in account.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

-- The sides a person may open. One person can have several (spec 2.1).
create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- HBI team members and their team role (spec 2.2).
create table public.team_members (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  team_role public.team_role not null,
  created_at timestamptz not null default now()
);

-- Invites: tenants and team members get accounts by invite only (spec 3.1).
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role public.app_role not null,
  team_role public.team_role,
  invited_by uuid references public.profiles (id) on delete set null,
  user_id uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  constraint team_invite_has_team_role check ((role = 'team') = (team_role is not null))
);

-- Properties belong to one owner. Here so Phase 1 can prove that an owner
-- never sees another owner's rows. Phase 2 adds units, jobs and the rest.
create table public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  name text not null,
  created_at timestamptz not null default now()
);
create index properties_owner_id_idx on public.properties (owner_id);

-- ---------------------------------------------------------------------------
-- Helper checks used by the rules below. "security definer" lets them read
-- the role tables without the rules looping back on themselves.
-- ---------------------------------------------------------------------------
create function public.has_role(check_role public.app_role)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = check_role
  );
$$;

create function public.has_team_role(check_role public.team_role)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where user_id = (select auth.uid()) and team_role = check_role
  );
$$;

revoke execute on function public.has_role(public.app_role) from public, anon;
revoke execute on function public.has_team_role(public.team_role) from public, anon;
grant execute on function public.has_role(public.app_role) to authenticated;
grant execute on function public.has_team_role(public.team_role) to authenticated;

-- Make a profile row automatically when an account is created.
create function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.team_members enable row level security;
alter table public.invites enable row level security;
alter table public.properties enable row level security;

-- Signed-out visitors get nothing from any table.
revoke all on public.profiles, public.user_roles, public.team_members,
  public.invites, public.properties from anon;

-- Signed-in people may only read through the rules below; the only thing
-- they may change is their own name. Everything else is written on the
-- server with the secret key.
revoke all on public.profiles, public.user_roles, public.team_members,
  public.invites, public.properties from authenticated;
grant select on public.profiles, public.user_roles, public.team_members,
  public.invites, public.properties to authenticated;
grant update (full_name) on public.profiles to authenticated;

-- Profiles: your own; HBI Admins see everyone.
create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.has_team_role('admin'));
create policy "profiles: edit own name" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Roles: your own; Admins see everyone's.
create policy "user_roles: read own" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_team_role('admin'));

-- Team roles: your own; Admins see the whole team.
create policy "team_members: read own" on public.team_members
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_team_role('admin'));

-- Invites: Admins only (Phase 6 opens resident invites to Operations and Leasing).
create policy "invites: admins read" on public.invites
  for select to authenticated
  using (public.has_team_role('admin'));

-- Properties: an owner sees only their own; Admins see all.
-- Other team roles get their access in Phase 6.
create policy "properties: owner reads own" on public.properties
  for select to authenticated
  using (owner_id = (select auth.uid()) or public.has_team_role('admin'));
