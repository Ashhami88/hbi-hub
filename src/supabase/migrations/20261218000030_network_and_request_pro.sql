-- Phase 7, Step E: the HBI Network (spec 3.7) and "Request this pro".
-- A requested pro gets the offer first. If they pass, or don't accept within
-- the window (test values: 2 hours for Urgent, 12 hours otherwise, from
-- payment), it goes out to all fitting pros (founder's decision B).

alter table public.jobs
  add column requested_pro_id uuid references public.profiles (id) on delete set null,
  add column request_ended_at timestamptz,   -- when the requested pro passed (the window end is computed)
  add column request_end_reason text check (request_end_reason in ('declined'));

-- When the "first look" for the requested pro ends (null while unpaid).
create function public.pro_request_ends_at(j public.jobs)
returns timestamptz
language sql stable set search_path = ''
as $$
  select case when j.requested_pro_id is null or j.paid_at is null then null
              else least(coalesce(j.request_ended_at, 'infinity'::timestamptz),
                         j.paid_at + case when j.tier = 'urgent' then interval '2 hours' else interval '12 hours' end)
         end;
$$;

-- True while only the requested pro may take the job.
create function public._pro_request_live(j public.jobs)
returns boolean
language sql stable set search_path = ''
as $$
  select j.requested_pro_id is not null and j.request_ended_at is null
     and (j.paid_at is null or now() < public.pro_request_ends_at(j));
$$;
revoke execute on function public._pro_request_live(public.jobs) from public, anon, authenticated;

drop function public.request_repair(uuid, uuid, public.repair_issue, public.timing_tier, public.job_route, integer, text, text, text);
create function public.request_repair(
  p_property uuid,
  p_unit uuid,
  p_issue public.repair_issue,
  p_tier public.timing_tier,
  p_route public.job_route,
  p_named_price_cents integer default null,
  p_title text default null,
  p_owner_note text default '',
  p_tenant_note text default '',
  p_pro uuid default null
) returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_plan public.owner_plan;
  my_limit integer;
  pro_cents integer;
  pct numeric(5, 2);
  fee integer;
  j public.jobs;
begin
  if me is null or not public.has_role('owner') then
    raise exception 'Only owners can request repairs' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.properties where id = p_property and owner_id = me) then
    raise exception 'That property is not yours' using errcode = 'insufficient_privilege';
  end if;
  if p_unit is not null and not exists (select 1 from public.units where id = p_unit and property_id = p_property) then
    raise exception 'That unit is not on this property';
  end if;

  select coalesce(op.plan, 'standard'), coalesce(op.auto_approve_limit_cents, 7500)
    into my_plan, my_limit
    from (select 1) one left join public.owner_profiles op on op.user_id = me;

  if p_tier = 'premium' and my_plan <> 'premium' then
    raise exception 'Premium timing needs the Premium plan';
  end if;

  if p_route = 'name_price' then
    if p_named_price_cents is null or p_named_price_cents <= 0 or p_named_price_cents % 100 <> 0 then
      raise exception 'Name a price in whole dollars';
    end if;
    pro_cents := p_named_price_cents;
  else
    select pro_amount_cents into pro_cents from public.repair_prices where issue = p_issue;
    if pro_cents is null then
      raise exception 'No price is set for this issue yet';
    end if;
  end if;

  -- "Request this pro" (spec 3.7): the pro must be on the HBI Network.
  if p_pro is not null and not exists (select 1 from public.user_roles r where r.user_id = p_pro and r.role = 'pro') then
    raise exception 'That pro is not on the HBI Network';
  end if;

  select repair_fee_percent into pct from public.app_settings where id = 1;
  fee := round(pro_cents * pct / 100.0);

  insert into public.jobs (owner_id, property_id, unit_id, issue, tier, route, title,
                           owner_note, tenant_note, pro_amount_cents, fee_percent, fee_cents, total_cents, requested_pro_id)
  values (me, p_property, p_unit, p_issue, p_tier, p_route,
          coalesce(nullif(trim(p_title), ''), initcap(replace(p_issue::text, '_', ' ')) || ' repair'),
          coalesce(p_owner_note, ''), coalesce(p_tenant_note, ''), pro_cents, pct, fee, pro_cents + fee, p_pro)
  returning * into j;

  perform public._audit(me, 'job.requested', j.id, j.total_cents, '',
    jsonb_build_object('issue', p_issue, 'tier', p_tier, 'route', p_route,
                       'pro_amount_cents', pro_cents, 'hbi_fee_cents', fee, 'requested_pro', p_pro));

  if j.total_cents <= my_limit then
    perform public._hold_and_open(j, me, true);
  end if;

  select * into j from public.jobs where id = j.id;
  return j;
end;
$$;
revoke execute on function public.request_repair(uuid, uuid, public.repair_issue, public.timing_tier, public.job_route, integer, text, text, text, uuid) from public, anon;
grant execute on function public.request_repair(uuid, uuid, public.repair_issue, public.timing_tier, public.job_route, integer, text, text, text, uuid) to authenticated;

create or replace function public.list_open_offers()
returns table (
  job_id uuid, title text, issue public.repair_issue, tier public.timing_tier,
  pro_amount_cents integer, area text, paid_at timestamptz, expires_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role('pro') then
    raise exception 'Only pros see offers' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.title, j.issue, j.tier, j.pro_amount_cents, p.area, j.paid_at,
           now() + make_interval(secs => s.offer_expiry_seconds)
      from public.jobs j
      join public.properties p on p.id = j.property_id
      cross join public.app_settings s
     where j.status = 'open' and j.pro_id is null
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
       -- A requested pro gets it first; everyone else once that request has ended.
       and (not public._pro_request_live(j) or j.requested_pro_id = auth.uid())
     order by case j.tier when 'urgent' then 0 when 'premium' then 1 else 2 end, j.paid_at;
end;
$$;

create or replace function public.accept_offer(p_job uuid)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  if me is null or not public.has_role('pro') then
    raise exception 'Only pros can accept offers' using errcode = 'insufficient_privilege';
  end if;
  j := public._lock_job(p_job);
  if j.status <> 'open' or j.pro_id is not null then
    raise exception 'Another pro already took this job';
  end if;
  if public._pro_request_live(j) and j.requested_pro_id <> me then
    raise exception 'The owner asked another pro first. It opens to everyone if they pass';
  end if;
  update public.jobs set status = 'accepted', pro_id = me, accepted_at = now(), updated_at = now()
   where id = j.id;
  perform public._audit(me, 'job.accepted', j.id, j.pro_amount_cents, '');
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;

create or replace function public.decline_offer(p_job uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  if me is null or not public.has_role('pro') then
    raise exception 'Only pros can pass on offers' using errcode = 'insufficient_privilege';
  end if;
  insert into public.job_declines (job_id, pro_id) values (p_job, me) on conflict do nothing;
  perform public._audit(me, 'offer.declined', p_job, null, '');
  -- The requested pro passed: it goes out to all fitting pros now.
  select * into j from public.jobs where id = p_job for update;
  if found and j.requested_pro_id = me and public._pro_request_live(j) then
    update public.jobs set request_ended_at = now(), request_end_reason = 'declined', updated_at = now() where id = p_job;
    perform public._audit(me, 'request.declined', p_job, null, 'Requested pro passed; sent to all fitting pros');
  end if;
end;
$$;

-- For the owner's tracker: where the request to a pro stands.
create function public.pro_request_status(p_job uuid)
returns table (pro_name text, ends_at timestamptz, live boolean, ended_reason text)
language plpgsql stable security definer set search_path = ''
as $$
declare j public.jobs;
begin
  select * into j from public.jobs where id = p_job;
  if not found or not (j.owner_id = auth.uid() or public.is_job_staff()) then
    raise exception 'Job not found' using errcode = 'insufficient_privilege';
  end if;
  if j.requested_pro_id is null then return; end if;
  return query
    select p.full_name, public.pro_request_ends_at(j), public._pro_request_live(j),
           case when j.request_end_reason is not null then j.request_end_reason
                when j.paid_at is not null and not public._pro_request_live(j) and (j.pro_id is null or j.pro_id <> j.requested_pro_id) then 'timed_out'
           end
    from public.profiles p where p.id = j.requested_pro_id;
end;
$$;

-- The Network (spec 3.7): owners and HBI job staff only. Scores show after 5 approved HBI jobs.
create function public._network_rows(p_pro uuid default null)
returns table (user_id uuid, full_name text, trades text[], area text,
               license_checked boolean, insured boolean, background_checked boolean,
               jobs_done integer, hired_by integer, reviews integer, avg_stars numeric, hire_again_pct integer, on_time_pct integer)
language sql stable security definer set search_path = ''
as $$
  select pp.user_id, p.full_name, pp.trades, pp.area,
         pp.license_checked_at is not null, pp.insured_checked_at is not null, pp.background_checked_at is not null,
         d.done, d.owners, r.n, r.stars, r.again, d.on_time
  from public.pro_profiles pp
  join public.profiles p on p.id = pp.user_id
  join public.user_roles ur on ur.user_id = pp.user_id and ur.role = 'pro'
  cross join lateral (
    select count(*)::int as done, count(distinct j.owner_id)::int as owners,
           -- TEMPORARY on-time rule, same as the Control center's Late tile (OPEN_QUESTIONS 5).
           case when count(*) = 0 then null else round(100.0 * count(*) filter (
             where j.checked_in_at <= j.paid_at + case j.tier when 'urgent' then interval '12 hours'
                                                              when 'premium' then interval '36 hours' else interval '120 hours' end)
             / count(*))::int end as on_time
    from public.jobs j
    join public.properties t on t.id = j.property_id
    where j.pro_id = pp.user_id and j.status = 'approved' and t.name <> 'Automated test property'
  ) d
  cross join lateral (
    select count(*)::int as n, round(avg(v.stars), 1) as stars,
           case when count(*) = 0 then null else round(100.0 * count(*) filter (where v.would_hire_again) / count(*))::int end as again
    from public.pro_reviews v
    join public.jobs j on j.id = v.job_id
    join public.properties t on t.id = j.property_id
    where v.pro_id = pp.user_id and t.name <> 'Automated test property'
  ) r
  where p_pro is null or pp.user_id = p_pro;
$$;
revoke execute on function public._network_rows(uuid) from public, anon, authenticated;

create function public.network_pros()
returns table (user_id uuid, full_name text, trades text[], area text,
               license_checked boolean, insured boolean, background_checked boolean,
               jobs_done integer, hired_by integer, reviews integer, avg_stars numeric, hire_again_pct integer, on_time_pct integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (public.has_role('owner') or public.is_job_staff()) then
    raise exception 'The HBI Network is for owners and the HBI team' using errcode = 'insufficient_privilege';
  end if;
  return query select * from public._network_rows(null) order by full_name;
end;
$$;

-- One pro's reviews (verified HBI jobs only), with who wrote them as "Owner, N units".
create function public.network_reviews(p_pro uuid)
returns table (id uuid, who text, stars integer, would_hire_again boolean, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (public.has_role('owner') or public.is_job_staff()) then
    raise exception 'The HBI Network is for owners and the HBI team' using errcode = 'insufficient_privilege';
  end if;
  return query
    select v.id,
           'Owner, ' || n.units || case when n.units = 1 then ' unit' else ' units' end,
           v.stars, v.would_hire_again, v.note, v.created_at
    from public.pro_reviews v
    join public.jobs j on j.id = v.job_id
    join public.properties t on t.id = j.property_id
    cross join lateral (
      select greatest(count(u.id), 1)::int as units
      from public.properties op left join public.units u on u.property_id = op.id
      where op.owner_id = v.owner_id
    ) n
    where v.pro_id = p_pro and t.name <> 'Automated test property'
    order by v.created_at desc
    limit 50;
end;
$$;

revoke execute on function public.pro_request_status(uuid), public.network_pros(), public.network_reviews(uuid) from public, anon;
grant execute on function public.pro_request_status(uuid), public.network_pros(), public.network_reviews(uuid) to authenticated;
