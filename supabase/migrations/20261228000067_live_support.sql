-- Live Support & Escalations (Tickets Center, piece 3).
-- 1) A ticket nobody has claimed for 4 hours moves to People & Support by itself.
--    Worked out when the list is read (no timers). A claimed ticket stays with its
--    owner, and a ticket a Lead routed on purpose stays where the Lead put it.
-- 2) People & Support can mark a ticket resolved: closes it in the Tickets Center
--    only and logs who and when. The repair, case or follow-up itself is not changed.

alter table public.ticket_handling
  add column resolved_by uuid references public.profiles (id) on delete restrict,
  add column resolved_at timestamptz;
create index ticket_handling_resolved_by_idx on public.ticket_handling (resolved_by);

-- The raw open tickets from the three source tables (no handling info).
create function public._ticket_raw()
returns table (source text, source_id uuid, ref text, title text, place text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select 'tenant_report'::text, t.id, ('#' || t.ticket_no)::text,
         initcap(replace(t.issue::text, '_', ' ')),
         (select p.name || ' · ' || u.label from public.units u join public.properties p on p.id = u.property_id where u.id = t.unit_id),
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
   where f.status = 'open';
$$;

-- The department a ticket sits in right now (null = closed, resolved or missing).
create or replace function public._ticket_dept(p_source text, p_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
           when h.resolved_at is not null then null
           when h.routed_at is null and h.claimed_by is null and h.escalated_at is null
                and floor(extract(epoch from (now() - r.created_at)) / 60) >= 240 then 'people_support'
           else coalesce(h.department_id, public._ticket_default_department(r.source))
         end
    from public._ticket_raw() r
    left join public.ticket_handling h on h.source = r.source and h.source_id = r.source_id
   where r.source = p_source and r.source_id = p_id
     and h.resolved_at is null;
$$;

drop function public.tickets_list(text);
create function public.tickets_list(p_department text default null)
returns table (
  source text, source_id uuid, ref text, title text, place text, department_id text,
  created_at timestamptz, claimed_by uuid, claimed_by_name text, claimed_at timestamptz,
  escalated_at timestamptz, waiting_minutes integer, flag text, how text
)
language sql stable security definer set search_path = ''
as $$
  with t as (
    select r.*, h.claimed_by, h.claimed_at, h.escalated_at, h.department_id as h_dept, h.routed_at,
           floor(extract(epoch from (now() - r.created_at)) / 60)::integer as mins
      from public._ticket_raw() r
      left join public.ticket_handling h on h.source = r.source and h.source_id = r.source_id
     where h.resolved_at is null
  ), d as (
    select t.*,
           case when t.routed_at is null and t.claimed_by is null and t.escalated_at is null and t.mins >= 240
                then 'people_support'
                else coalesce(t.h_dept, public._ticket_default_department(t.source)) end as dept
      from t
  )
  select d.source, d.source_id, d.ref, d.title, d.place, d.dept, d.created_at,
         d.claimed_by, (select pr.full_name from public.profiles pr where pr.id = d.claimed_by),
         d.claimed_at, d.escalated_at, d.mins,
         case when d.mins >= 240 or d.escalated_at is not null then 'escalating'
              when d.mins >= 60 then 'late' end,
         case when d.escalated_at is not null then 'hand'
              when d.dept = 'people_support' and d.routed_at is null then 'auto' end
    from d
   where public.has_department(d.dept)
     and (p_department is null or d.dept = p_department)
   order by (d.claimed_by is null) desc, d.created_at;
$$;

-- Mark a ticket resolved. Only for tickets in People & Support: the person who
-- claimed it, or a Lead, Admin or Full Access.
create function public.resolve_ticket(p_source text, p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); dept text; owner uuid;
begin
  dept := public._ticket_dept(p_source, p_id);
  if dept is null then raise exception 'That ticket is closed or does not exist'; end if;
  if dept <> 'people_support' then raise exception 'Only tickets in Live Support can be resolved here'; end if;
  select h.claimed_by into owner from public.ticket_handling h where h.source = p_source and h.source_id = p_id;
  if me is null or not (owner = me or public.has_department('people_support', 'lead')) then
    raise exception 'Only the person who has this ticket, or a Lead, can resolve it' using errcode = 'insufficient_privilege';
  end if;
  insert into public.ticket_handling (source, source_id, department_id, resolved_by, resolved_at)
    values (p_source, p_id, dept, me, now())
  on conflict (source, source_id) do update set resolved_by = me, resolved_at = now();
  perform public._audit(me, 'ticket.resolved', null, null, '',
    jsonb_build_object('source', p_source, 'ticket_id', p_id));
end;
$$;

-- Tickets resolved today (New York time) in People & Support, for the tile and the chip.
create function public.tickets_resolved_today()
returns table (source text, source_id uuid, ref text, title text, place text, resolved_at timestamptz, resolved_by_name text)
language sql stable security definer set search_path = ''
as $$
  select h.source, h.source_id, r.ref, r.title, r.place, h.resolved_at,
         (select pr.full_name from public.profiles pr where pr.id = h.resolved_by)
    from public.ticket_handling h
    join public._ticket_raw() r on r.source = h.source and r.source_id = h.source_id
   where h.resolved_at is not null
     and h.department_id = 'people_support'
     and public.has_department('people_support')
     and (h.resolved_at at time zone 'America/New_York')::date = (now() at time zone 'America/New_York')::date
   order by h.resolved_at desc;
$$;

revoke execute on function public._ticket_raw(), public._ticket_dept(text, uuid) from public, anon, authenticated;
revoke execute on function public.tickets_list(text), public.resolve_ticket(text, uuid),
  public.tickets_resolved_today() from public, anon;
grant execute on function public.tickets_list(text), public.resolve_ticket(text, uuid),
  public.tickets_resolved_today() to authenticated;
