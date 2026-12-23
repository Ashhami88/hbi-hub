-- Phase 2, Step B: once a pro accepts, the owner sees who (spec 3.3 tracker).
-- Owners can't read other people's profiles, so this returns only the name,
-- and only of a pro working one of the caller's own jobs.
create function public.pro_name_for_owner(p_pro uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select p.full_name
    from public.profiles p
   where p.id = p_pro
     and (exists (select 1 from public.jobs j where j.pro_id = p_pro and j.owner_id = (select auth.uid()))
          or public.is_job_staff());
$$;
revoke execute on function public.pro_name_for_owner(uuid) from public, anon;
grant execute on function public.pro_name_for_owner(uuid) to authenticated;
