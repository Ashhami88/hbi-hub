-- Phase 2 Step D: the HBI team side and the 48-hour timer.

-- 1. The timer: every minute the database approves reviews whose 48 hours ran
--    out (no answer counts as approval). It runs inside the database, so
--    nobody's phone or browser has to be open.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;

select cron.schedule('expire-reviews', '* * * * *', $cron$select public.expire_reviews();$cron$);

-- 2. Names for the Control center: Admin and Operations see who the owner and
--    the pro are on jobs. Nobody else gets names from this.
create function public.people_names_for_staff(p_ids uuid[])
returns table (id uuid, full_name text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_job_staff() then
    raise exception 'Only HBI Admin or Operations see names here' using errcode = 'insufficient_privilege';
  end if;
  return query select p.id, p.full_name from public.profiles p where p.id = any (p_ids);
end;
$$;
revoke execute on function public.people_names_for_staff(uuid[]) from public, anon;
grant execute on function public.people_names_for_staff(uuid[]) to authenticated;
