-- Step 2: department-based access (additive). One account per person, one
-- team login. Departments are granted to people through membership rows.
-- Existing roles and checks are NOT changed here; screens and policies are
-- connected to departments one at a time in Step 3.

create table public.departments (
  id text primary key,
  name text not null,
  sort integer not null
);
insert into public.departments (id, name, sort) values
  ('property_operations', 'Property Operations', 1),
  ('resident_services', 'Resident Services', 2),
  ('finance', 'Finance', 3),
  ('people_support', 'People & Support', 4),
  ('administration', 'Administration', 5),
  ('reporting', 'Reporting & Intelligence', 6);

-- A dedicated workspace inside a department (not a separate department).
create table public.department_units (
  id text primary key,
  department_id text not null references public.departments (id) on delete restrict,
  name text not null
);
insert into public.department_units (id, department_id, name)
  values ('live_support', 'people_support', 'HBI Live Support & Escalations');

-- Full Access: set only directly in the database, never from a screen.
alter table public.team_members add column full_access boolean not null default false;

create table public.department_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  department_id text not null references public.departments (id) on delete restrict,
  unit_id text references public.department_units (id) on delete restrict,
  level text not null default 'member' check (level in ('member', 'lead')),
  active boolean not null default true,
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, department_id)
);
create index department_members_user_idx on public.department_members (user_id) where active;

alter table public.departments enable row level security;
alter table public.department_units enable row level security;
alter table public.department_members enable row level security;
revoke all on public.departments, public.department_units, public.department_members from anon, authenticated;
grant select on public.departments, public.department_units, public.department_members to authenticated;
grant all on public.departments, public.department_units, public.department_members to service_role;

create function public.is_full_access()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members
                 where user_id = (select auth.uid()) and full_access);
$$;

-- Does the signed-in person have this department (at least this level)?
-- Full Access and Admin reach every department; others need an active membership.
create function public.has_department(p_department text, p_min text default 'member')
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members t
                 where t.user_id = (select auth.uid()) and (t.full_access or t.team_role = 'admin'))
      or exists (select 1 from public.department_members m
                 where m.user_id = (select auth.uid()) and m.department_id = p_department and m.active
                   and (p_min = 'member' or m.level = 'lead'));
$$;

create policy "departments: team members read" on public.departments
  for select to authenticated using (exists (select 1 from public.team_members where user_id = (select auth.uid())));
create policy "units: team members read" on public.department_units
  for select to authenticated using (exists (select 1 from public.team_members where user_id = (select auth.uid())));
create policy "membership: own rows, or Full Access sees all" on public.department_members
  for select to authenticated using (user_id = (select auth.uid()) or public.is_full_access());

-- The department dropdown: only the workspaces this person may open.
create function public.my_departments()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', d.id, 'name', d.name,
           'level', case when (select full_access from public.team_members where user_id = (select auth.uid())) then 'full'
                         when (select team_role from public.team_members where user_id = (select auth.uid())) = 'admin' then 'admin'
                         else m.level end,
           'unit_id', m.unit_id) order by d.sort), '[]'::jsonb)
  from public.departments d
  left join public.department_members m
    on m.department_id = d.id and m.user_id = (select auth.uid()) and m.active
  where public.has_department(d.id);
$$;

-- Full Access only: give a team member a department, or change their level.
create function public.set_department_member(p_user uuid, p_department text, p_level text default 'member', p_unit text default null)
returns public.department_members
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); k public.department_members;
begin
  if not public.is_full_access() then
    raise exception 'Only Full Access can manage department membership' using errcode = 'insufficient_privilege';
  end if;
  if p_level not in ('member', 'lead') then raise exception 'Level must be member or lead'; end if;
  if not exists (select 1 from public.team_members where user_id = p_user) then
    raise exception 'That person has no HBI Team account yet';
  end if;
  if not exists (select 1 from public.departments where id = p_department) then raise exception 'Unknown department'; end if;
  if p_unit is not null and not exists (select 1 from public.department_units where id = p_unit and department_id = p_department) then
    raise exception 'That workspace is not part of this department';
  end if;
  insert into public.department_members (user_id, department_id, unit_id, level, active, granted_by, granted_at, revoked_at)
  values (p_user, p_department, p_unit, p_level, true, me, now(), null)
  on conflict (user_id, department_id) do update
    set level = excluded.level, unit_id = excluded.unit_id, active = true,
        granted_by = me, granted_at = now(), revoked_at = null
  returning * into k;
  perform public._audit(me, 'department.granted', null, null, '',
    jsonb_build_object('user_id', p_user, 'department', p_department, 'level', p_level, 'unit', p_unit));
  return k;
end;
$$;

-- Full Access only: turn off one department for a person; their others stay.
create function public.revoke_department_member(p_user uuid, p_department text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if not public.is_full_access() then
    raise exception 'Only Full Access can manage department membership' using errcode = 'insufficient_privilege';
  end if;
  update public.department_members set active = false, revoked_at = now()
    where user_id = p_user and department_id = p_department and active;
  if not found then raise exception 'That person does not have this department'; end if;
  perform public._audit(me, 'department.revoked', null, null, '',
    jsonb_build_object('user_id', p_user, 'department', p_department));
end;
$$;

revoke execute on function public.is_full_access(), public.has_department(text, text), public.my_departments(),
  public.set_department_member(uuid, text, text, text), public.revoke_department_member(uuid, text) from public, anon;
grant execute on function public.is_full_access(), public.has_department(text, text), public.my_departments(),
  public.set_department_member(uuid, text, text, text), public.revoke_department_member(uuid, text) to authenticated;

-- Existing team roles carry over (admin already reaches every department).
insert into public.department_members (user_id, department_id)
select user_id, case team_role when 'operations' then 'property_operations'
                               when 'leasing' then 'resident_services'
                               when 'bookkeeper' then 'finance' end
from public.team_members where team_role in ('operations', 'leasing', 'bookkeeper');
