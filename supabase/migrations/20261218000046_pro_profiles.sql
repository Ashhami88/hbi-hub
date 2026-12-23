-- A pro can maintain the public work details shown in the HBI Network.
alter table public.pro_profiles
  add column business_name text not null default '',
  add column bio text not null default '';

create function public.my_pro_profile()
returns table (
  user_id uuid, full_name text, email text, business_name text, area text, bio text,
  trades text[], license_checked boolean, insured boolean, background_checked boolean,
  jobs_done integer, hired_by integer, reviews integer, avg_stars numeric,
  hire_again_pct integer, on_time_pct integer
)
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.has_role('pro') then
    raise exception 'Only pros can view their work profile' using errcode = 'insufficient_privilege';
  end if;
  return query
    select p.id, p.full_name, u.email::text,
           coalesce(pp.business_name, ''), coalesce(pp.area, ''), coalesce(pp.bio, ''),
           coalesce(pp.trades, '{}'::text[]),
           coalesce(pp.license_checked_at is not null, false),
           coalesce(pp.insured_checked_at is not null, false),
           coalesce(pp.background_checked_at is not null, false),
           coalesce(n.jobs_done, 0), coalesce(n.hired_by, 0), coalesce(n.reviews, 0),
           n.avg_stars, n.hire_again_pct, n.on_time_pct
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.pro_profiles pp on pp.user_id = p.id
      left join lateral public._network_rows(p.id) n on true
     where p.id = me;
end;
$$;

create function public.save_my_pro_profile(
  p_full_name text, p_business_name text, p_area text, p_bio text, p_trades text[]
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  clean_name text := btrim(coalesce(p_full_name, ''));
  clean_business text := btrim(coalesce(p_business_name, ''));
  clean_area text := btrim(coalesce(p_area, ''));
  clean_bio text := btrim(coalesce(p_bio, ''));
  clean_trades text[];
begin
  if me is null or not public.has_role('pro') then
    raise exception 'Only pros can update their work profile' using errcode = 'insufficient_privilege';
  end if;
  if char_length(clean_name) not between 2 and 80 then raise exception 'Enter a name between 2 and 80 characters'; end if;
  if char_length(clean_business) > 100 then raise exception 'Business name must be 100 characters or less'; end if;
  if char_length(clean_area) > 120 then raise exception 'Service area must be 120 characters or less'; end if;
  if char_length(clean_bio) > 500 then raise exception 'Introduction must be 500 characters or less'; end if;
  select coalesce(array_agg(item order by item), '{}'::text[]) into clean_trades
    from (
      select distinct btrim(value) as item from unnest(coalesce(p_trades, '{}'::text[])) as t(value)
       where btrim(value) <> ''
    ) choices;
  if cardinality(clean_trades) > 10 or exists (
    select 1 from unnest(clean_trades) item where char_length(item) > 60
  ) then raise exception 'Add up to 10 trades, each 60 characters or less'; end if;

  update public.profiles set full_name = clean_name where id = me;
  insert into public.pro_profiles (user_id, business_name, area, bio, trades)
  values (me, clean_business, clean_area, clean_bio, clean_trades)
  on conflict (user_id) do update
    set business_name = excluded.business_name,
        area = excluded.area,
        bio = excluded.bio,
        trades = excluded.trades;
end;
$$;

create function public.network_pro_bio(p_pro uuid)
returns table (business_name text, bio text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (public.has_role('owner') or public.is_job_staff()) then
    raise exception 'The HBI Network is for owners and the HBI team' using errcode = 'insufficient_privilege';
  end if;
  return query
    select coalesce(pp.business_name, ''), coalesce(pp.bio, '')
      from public.pro_profiles pp
      join public.user_roles ur on ur.user_id = pp.user_id and ur.role = 'pro'
     where pp.user_id = p_pro;
end;
$$;

revoke execute on function public.my_pro_profile(), public.save_my_pro_profile(text, text, text, text, text[]),
  public.network_pro_bio(uuid) from public, anon;
grant execute on function public.my_pro_profile(),
  public.save_my_pro_profile(text, text, text, text, text[]), public.network_pro_bio(uuid)
  to authenticated;
