-- Marketing department (Phase 1). Two small, additive changes:
-- 1) Marketing is added to the department list, so it can be given to a person.
-- 2) marketing_summary(): COUNTS ONLY, no names, phones or emails, so a
--    Marketing person can see the funnel without being able to read leads or
--    applications themselves. Admin and Full Access pass has_department().
-- Nothing existing changes. Nobody loses access.

insert into public.departments (id, name, sort) values ('marketing', 'Marketing', 7)
  on conflict (id) do nothing;

create function public.marketing_summary()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select case when public.has_department('marketing') then jsonb_build_object(
    'leads_needs_person', (select count(*) from public.leads l where public._lead_stage(l) = 'needs_person'),
    'leads_claimed',      (select count(*) from public.leads l where l.status = 'claimed'),
    'leads_nurturing',    (select count(*) from public.leads l where public._lead_stage(l) = 'nurturing'),
    'leads_showing',      (select count(*) from public.leads l where l.status = 'showing_booked'),
    'leads_closed',       (select count(*) from public.leads l where l.status = 'closed'),
    'owner_waiting',      (select count(*) from public.applications a where a.role = 'owner' and a.status = 'pending'),
    'owner_approved',     (select count(*) from public.applications a where a.role = 'owner' and a.status = 'approved')
  ) else null end;
$$;
revoke all on function public.marketing_summary() from public, anon;
grant execute on function public.marketing_summary() to authenticated;
