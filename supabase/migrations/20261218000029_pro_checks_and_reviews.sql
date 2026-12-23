-- Phase 7, Step D: pro checks (spec 3.7, 6: manual review by HBI in version 1)
-- and owner reviews after approved work (founder's decision C). Reviews come
-- only from approved HBI jobs, so every one is a "Verified HBI job". Reviews
-- can never be edited or deleted.

alter table public.pro_profiles
  add column area text not null default '',
  add column license_checked_at timestamptz,
  add column insured_checked_at timestamptz,
  add column background_checked_at timestamptz;

-- Admin only: every pro with their checks and finished HBI jobs.
create function public.pros_list()
returns table (user_id uuid, full_name text, email text, trades text[], area text,
               license_checked_at timestamptz, insured_checked_at timestamptz, background_checked_at timestamptz,
               jobs_done integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_team_role('admin') then
    raise exception 'Only HBI Admins can see pro checks' using errcode = 'insufficient_privilege';
  end if;
  return query
    select pp.user_id, p.full_name, u.email::text, pp.trades, pp.area,
           pp.license_checked_at, pp.insured_checked_at, pp.background_checked_at,
           (select count(*)::int from public.jobs j where j.pro_id = pp.user_id and j.status = 'approved')
    from public.pro_profiles pp
    join public.profiles p on p.id = pp.user_id
    join auth.users u on u.id = pp.user_id
    order by p.full_name;
end;
$$;

create function public.set_pro_check(p_pro uuid, p_check text, p_on boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if not public.has_team_role('admin') then
    raise exception 'Only HBI Admins can set pro checks' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.pro_profiles where user_id = p_pro) then raise exception 'Pro not found'; end if;
  if p_check = 'license' then
    update public.pro_profiles set license_checked_at = case when p_on then now() end where user_id = p_pro;
  elsif p_check = 'insured' then
    update public.pro_profiles set insured_checked_at = case when p_on then now() end where user_id = p_pro;
  elsif p_check = 'background' then
    update public.pro_profiles set background_checked_at = case when p_on then now() end where user_id = p_pro;
  else
    raise exception 'Unknown check';
  end if;
  perform public._audit(me, case when p_on then 'pro.check_set' else 'pro.check_removed' end, null, null, '',
    jsonb_build_object('user_id', p_pro, 'check', p_check));
end;
$$;

create table public.pro_reviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.jobs (id) on delete restrict,
  pro_id uuid not null references public.profiles (id) on delete restrict,
  owner_id uuid not null references public.profiles (id) on delete restrict,
  stars integer not null check (stars between 1 and 5),
  would_hire_again boolean not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index pro_reviews_pro_idx on public.pro_reviews (pro_id);
create trigger pro_reviews_locked before update or delete on public.pro_reviews
  for each row execute function public.refuse_change();
alter table public.pro_reviews enable row level security;
revoke all on public.pro_reviews from anon, authenticated;
grant select on public.pro_reviews to authenticated;
grant select on public.pro_reviews to service_role;
-- The owner sees their own reviews; HBI job staff see all. (The Network shows them in Step E.)
create policy "pro reviews: own owner, or job staff" on public.pro_reviews
  for select to authenticated using (owner_id = (select auth.uid()) or public.is_job_staff());

-- The owner rates the pro after approved work: within 7 days of approval (or of auto-approval).
create function public.review_pro(p_job uuid, p_stars integer, p_hire_again boolean, p_note text default '')
returns public.pro_reviews
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs; r public.pro_reviews;
begin
  select * into j from public.jobs where id = p_job;
  if not found or j.owner_id is distinct from me then
    raise exception 'Only the owner of this job can rate the pro' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'approved' or j.pro_id is null then raise exception 'You can rate the pro once the work is approved'; end if;
  if j.reviewed_at < now() - interval '7 days' then raise exception 'Ratings are open for 7 days after approval'; end if;
  if exists (select 1 from public.pro_reviews where job_id = p_job) then raise exception 'You already rated this job'; end if;
  if p_stars is null or p_stars not between 1 and 5 then raise exception 'Pick 1 to 5 stars'; end if;
  if p_hire_again is null then raise exception 'Say whether you would hire them again'; end if;

  insert into public.pro_reviews (job_id, pro_id, owner_id, stars, would_hire_again, note)
  values (p_job, j.pro_id, me, p_stars, p_hire_again, left(coalesce(trim(p_note), ''), 500))
  returning * into r;
  perform public._audit(me, 'pro.reviewed', p_job, null, '', jsonb_build_object('review_id', r.id, 'stars', p_stars));
  return r;
end;
$$;

revoke execute on function public.pros_list(), public.set_pro_check(uuid, text, boolean),
  public.review_pro(uuid, integer, boolean, text) from public, anon;
grant execute on function public.pros_list(), public.set_pro_check(uuid, text, boolean),
  public.review_pro(uuid, integer, boolean, text) to authenticated;
