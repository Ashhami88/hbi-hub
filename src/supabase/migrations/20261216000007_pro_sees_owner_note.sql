-- Step C: the pro's job screen also needs the owner's note ("Anything the pro
-- should know?"), the timing tier and when they accepted. Same rules as before:
-- only the assigned pro, the address after accepting, the lockbox code only
-- after check-in. The return shape changes, so the function is replaced.
drop function public.job_details_for_pro(uuid);

create function public.job_details_for_pro(p_job uuid)
returns table (
  job_id uuid, title text, status public.job_status, tier public.timing_tier, pro_amount_cents integer,
  address text, area text, unit_label text, owner_note text, tenant_note text, entry_note text,
  lockbox_code text, accepted_at timestamptz, checked_in_at timestamptz, closed_at timestamptz,
  review_deadline timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.jobs where id = p_job and pro_id = auth.uid()) then
    raise exception 'This is not your job' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.title, j.status, j.tier, j.pro_amount_cents, p.address, p.area, u.label,
           j.owner_note, j.tenant_note, coalesce(ua.entry_note, ''),
           case when j.checked_in_at is not null then coalesce(ua.lockbox_code, '') else null end,
           j.accepted_at, j.checked_in_at, j.closed_at, j.review_deadline
      from public.jobs j
      join public.properties p on p.id = j.property_id
      left join public.units u on u.id = j.unit_id
      left join public.unit_access ua on ua.unit_id = j.unit_id
     where j.id = p_job;
end;
$$;

revoke execute on function public.job_details_for_pro(uuid) from public, anon;
grant execute on function public.job_details_for_pro(uuid) to authenticated;
