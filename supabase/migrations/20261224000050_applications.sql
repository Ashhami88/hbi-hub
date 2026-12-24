-- Sign-up for Owners, Pros and Agents (approved by HBI, Dec 2026).
--
-- A person creates an account on the sign-up screen, but gets NO side (no row
-- in user_roles) until an HBI Admin approves the application. With no side
-- they can open nothing, and every other table already needs a side.
-- Tenants and HBI team stay invite-only and never use this table.
--
-- The sign-up itself is saved by the server with the secret key. The
-- applicant can read only their own application. Only a team Admin can list
-- applications or decide them, and the database checks that, not the screen.

create type public.application_status as enum ('pending', 'approved', 'declined');

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  role public.app_role not null check (role in ('owner', 'pro', 'agent')),
  full_name text not null check (length(full_name) between 1 and 200),
  email text not null check (length(email) <= 320),
  phone text not null default '' check (length(phone) <= 40),
  trade text not null default '' check (length(trade) <= 200),         -- pro
  service_area text not null default '' check (length(service_area) <= 200), -- pro
  license_number text not null default '' check (length(license_number) <= 40), -- agent
  property_note text not null default '' check (length(property_note) <= 500), -- owner
  status public.application_status not null default 'pending',
  created_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz
);
create index applications_status_idx on public.applications (status, created_at desc);

alter table public.applications enable row level security;
revoke all on public.applications from anon, authenticated;
grant select on public.applications to authenticated;
grant all on public.applications to service_role;

create policy "applications: own, or team admin" on public.applications
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.my_team_role()) = 'admin'
  );

-- Admin decides. Approving gives the side and makes the matching profile row,
-- all in one step. Declining only records the decision.
create function public.decide_application(p_id uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  app public.applications;
begin
  if me is null or (select public.my_team_role()) is distinct from 'admin' then
    raise exception 'Only HBI Admins can decide applications'
      using errcode = 'insufficient_privilege';
  end if;

  select * into app from public.applications where id = p_id for update;
  if not found then
    raise exception 'Application not found';
  end if;
  if app.status <> 'pending' then
    raise exception 'This application was already decided';
  end if;

  if p_approve then
    insert into public.user_roles (user_id, role) values (app.user_id, app.role)
      on conflict do nothing;
    if app.role = 'owner' then
      insert into public.owner_profiles (user_id) values (app.user_id)
        on conflict do nothing;
    elsif app.role = 'pro' then
      insert into public.pro_profiles (user_id, trades, area)
        values (app.user_id,
                case when app.trade = '' then '{}'::text[] else array[app.trade] end,
                app.service_area)
        on conflict do nothing;
    elsif app.role = 'agent' then
      -- The license starts unchecked: no showing blocks until an Admin checks it.
      insert into public.agent_profiles (user_id, license_number)
        values (app.user_id, app.license_number)
        on conflict do nothing;
    end if;
  end if;

  update public.applications
     set status = case when p_approve then 'approved' else 'declined' end::public.application_status,
         decided_by = me,
         decided_at = now()
   where id = p_id;
end;
$$;
revoke execute on function public.decide_application(uuid, boolean) from public, anon;
grant execute on function public.decide_application(uuid, boolean) to authenticated;

-- Used at sign-in (server, secret key) to say why an account has no side yet.
create function public.application_status_for(p_user uuid)
returns public.application_status
language sql stable security definer set search_path = ''
as $$
  select status from public.applications where user_id = p_user;
$$;
revoke execute on function public.application_status_for(uuid) from public, anon, authenticated;
grant execute on function public.application_status_for(uuid) to service_role;
