-- Tickets Center, piece 1: who has each ticket, which department it sits in,
-- and whether it was escalated. This is NOT a second ticket list: the tickets
-- stay in tenant_reports, problem_reports and followup_tasks. This table only
-- records handling. LATE (over 1 hour) and ESCALATING (over 4 hours) are
-- worked out when the list is read, so no timers are needed.

create table public.ticket_handling (
  source text not null check (source in ('tenant_report', 'problem_report', 'followup_task')),
  source_id uuid not null,
  department_id text not null references public.departments (id),
  routed_by uuid references public.profiles (id) on delete restrict,
  routed_at timestamptz,
  claimed_by uuid references public.profiles (id) on delete restrict,
  claimed_at timestamptz,
  escalated_by uuid references public.profiles (id) on delete restrict,
  escalated_at timestamptz,
  primary key (source, source_id)
);
create index ticket_handling_claimed_by_idx on public.ticket_handling (claimed_by);
create index ticket_handling_routed_by_idx on public.ticket_handling (routed_by);
create index ticket_handling_escalated_by_idx on public.ticket_handling (escalated_by);
create index ticket_handling_department_idx on public.ticket_handling (department_id);

alter table public.ticket_handling enable row level security;
-- Read: people in that ticket's department (Admin and Full Access count as in every department).
create policy "ticket_handling: department members read" on public.ticket_handling
  for select to authenticated using (public.has_department(department_id));
-- Everything is written through the functions below, never directly.
revoke insert, update, delete, truncate on public.ticket_handling from authenticated, anon, public;
grant select on public.ticket_handling to authenticated;
grant all on public.ticket_handling to service_role;

-- Where a ticket goes when nobody has routed it: repairs and cases go to
-- Property Operations. (Money or other kinds will route elsewhere later.)
create function public._ticket_default_department(p_source text)
returns text language sql immutable set search_path = ''
as $$ select 'property_operations'::text $$;

-- The open tickets this person may see: unclaimed first, then oldest first.
create function public.tickets_list(p_department text default null)
returns table (
  source text, source_id uuid, ref text, title text, place text, department_id text,
  created_at timestamptz, claimed_by uuid, claimed_by_name text, claimed_at timestamptz,
  escalated_at timestamptz, waiting_minutes integer, flag text
)
language sql stable security definer set search_path = ''
as $$
  with raw as (
    select 'tenant_report'::text as source, t.id as source_id, ('#' || t.ticket_no)::text as ref,
           initcap(replace(t.issue::text, '_', ' ')) as title,
           (select p.name || ' · ' || u.label from public.units u join public.properties p on p.id = u.property_id where u.id = t.unit_id) as place,
           t.created_at
      from public.tenant_reports t where t.status = 'with_hbi'
    union all
    select 'problem_report', r.id, ('Case on job #' || j.job_no)::text, r.reason,
           (select p.name from public.properties p where p.id = j.property_id), r.created_at
      from public.problem_reports r join public.jobs j on j.id = r.job_id
     where r.case_status <> 'resolved'
    union all
    select 'followup_task', f.id, ('Follow-up on job #' || j.job_no)::text,
           case f.kind when 'review_expired' then 'Owner review expired' else 'Question unanswered' end,
           (select p.name from public.properties p where p.id = j.property_id), f.created_at
      from public.followup_tasks f join public.jobs j on j.id = f.job_id
     where f.status = 'open'
  ), t as (
    select raw.*, coalesce(h.department_id, public._ticket_default_department(raw.source)) as dept,
           h.claimed_by, h.claimed_at, h.escalated_at,
           floor(extract(epoch from (now() - raw.created_at)) / 60)::integer as mins
      from raw
      left join public.ticket_handling h on h.source = raw.source and h.source_id = raw.source_id
  )
  select t.source, t.source_id, t.ref, t.title, t.place, t.dept, t.created_at,
         t.claimed_by, (select pr.full_name from public.profiles pr where pr.id = t.claimed_by),
         t.claimed_at, t.escalated_at, t.mins,
         case when t.mins >= 240 or t.escalated_at is not null then 'escalating'
              when t.mins >= 60 then 'late' end
    from t
   where public.has_department(t.dept)
     and (p_department is null or t.dept = p_department)
   order by (t.claimed_by is null) desc, t.created_at;
$$;

-- Internal: the department a ticket sits in right now, and whether it exists and is open.
create function public._ticket_dept(p_source text, p_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select coalesce((select h.department_id from public.ticket_handling h where h.source = p_source and h.source_id = p_id),
                  public._ticket_default_department(p_source))
   where case p_source
     when 'tenant_report' then exists (select 1 from public.tenant_reports where id = p_id and status = 'with_hbi')
     when 'problem_report' then exists (select 1 from public.problem_reports where id = p_id and case_status <> 'resolved')
     when 'followup_task' then exists (select 1 from public.followup_tasks where id = p_id and status = 'open')
     else false end;
$$;

-- First person to claim it owns it. Only people in that department.
create function public.claim_ticket(p_source text, p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); dept text; got integer;
begin
  dept := public._ticket_dept(p_source, p_id);
  if dept is null then raise exception 'That ticket is closed or does not exist'; end if;
  if me is null or not public.has_department(dept) then
    raise exception 'Only people in this ticket''s department can claim it' using errcode = 'insufficient_privilege';
  end if;
  insert into public.ticket_handling (source, source_id, department_id)
    values (p_source, p_id, dept) on conflict do nothing;
  update public.ticket_handling set claimed_by = me, claimed_at = now()
   where source = p_source and source_id = p_id and claimed_by is null;
  get diagnostics got = row_count;
  if got = 0 then raise exception 'Someone already has this ticket'; end if;
  perform public._audit(me, 'ticket.claimed', null, null, '',
    jsonb_build_object('source', p_source, 'ticket_id', p_id, 'department', dept));
end;
$$;

-- Send a ticket to another department. Leads of the current department, Admin and Full Access only.
create function public.route_ticket(p_source text, p_id uuid, p_department text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); dept text;
begin
  dept := public._ticket_dept(p_source, p_id);
  if dept is null then raise exception 'That ticket is closed or does not exist'; end if;
  if me is null or not public.has_department(dept, 'lead') then
    raise exception 'Only a Lead of this department, or Admin, can route a ticket' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.departments where id = p_department) then raise exception 'Unknown department'; end if;
  insert into public.ticket_handling (source, source_id, department_id, routed_by, routed_at)
    values (p_source, p_id, p_department, me, now())
  on conflict (source, source_id) do update
    set department_id = excluded.department_id, routed_by = me, routed_at = now(),
        claimed_by = null, claimed_at = null;
  perform public._audit(me, 'ticket.routed', null, null, '',
    jsonb_build_object('source', p_source, 'ticket_id', p_id, 'from', dept, 'to', p_department));
end;
$$;

-- Hand it to Live Support & Escalations (People & Support). Anyone in the ticket's department can.
create function public.escalate_ticket(p_source text, p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); dept text;
begin
  dept := public._ticket_dept(p_source, p_id);
  if dept is null then raise exception 'That ticket is closed or does not exist'; end if;
  if me is null or not public.has_department(dept) then
    raise exception 'Only people in this ticket''s department can escalate it' using errcode = 'insufficient_privilege';
  end if;
  insert into public.ticket_handling (source, source_id, department_id, escalated_by, escalated_at)
    values (p_source, p_id, 'people_support', me, now())
  on conflict (source, source_id) do update
    set department_id = 'people_support', escalated_by = me, escalated_at = now(),
        claimed_by = null, claimed_at = null;
  perform public._audit(me, 'ticket.escalated', null, null, '',
    jsonb_build_object('source', p_source, 'ticket_id', p_id, 'from', dept));
end;
$$;

revoke execute on function public._ticket_default_department(text), public._ticket_dept(text, uuid) from public, anon, authenticated;
revoke execute on function public.tickets_list(text), public.claim_ticket(text, uuid),
  public.route_ticket(text, uuid, text), public.escalate_ticket(text, uuid) from public, anon;
grant execute on function public.tickets_list(text), public.claim_ticket(text, uuid),
  public.route_ticket(text, uuid, text), public.escalate_ticket(text, uuid) to authenticated;
