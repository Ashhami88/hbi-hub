-- Showing block entries carry property_id, so Today can leave out test runs.
create or replace function public._audit_property(a public.audit_log)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select j.property_id from public.jobs j where j.id = a.job_id),
    (a.details ->> 'property_id')::uuid,
    (select u.property_id from public.units u where u.id = (a.details ->> 'unit_id')::uuid),
    (select u.property_id from public.residents r join public.units u on u.id = r.unit_id where r.id = (a.details ->> 'resident_id')::uuid),
    (select coalesce(x.property_id, u.property_id) from public.updates x left join public.units u on u.id = x.unit_id where x.id = (a.details ->> 'update_id')::uuid),
    (select u.property_id from public.tenant_reports t join public.units u on u.id = t.unit_id where t.id = (a.details ->> 'report_id')::uuid)
  );
$$;
