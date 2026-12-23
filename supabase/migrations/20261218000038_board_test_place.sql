-- Job board and My quotes say which jobs sit on the automated test property, so screens can hide
-- what the automated tests leave behind (the tests themselves still see those jobs).
drop function public.job_board();
create function public.job_board()
returns table (job_id uuid, job_no bigint, kind text, title text, issue public.repair_issue, tier public.timing_tier,
               pro_amount_cents integer, area text, for_you boolean, quote_count integer, my_quote_cents integer,
               posted_at timestamptz, closes_at timestamptz, test_place boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role('pro') then
    raise exception 'Only pros see the Job board' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.job_no, 'set'::text, j.title, j.issue, j.tier, j.pro_amount_cents, p.area,
           j.requested_pro_id = auth.uid(), 0, null::int, j.paid_at, null::timestamptz,
           p.name = 'Automated test property'
      from public.jobs j
      join public.properties p on p.id = j.property_id
     where j.status = 'open' and j.pro_id is null
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
       and (not public._pro_request_live(j) or j.requested_pro_id = auth.uid())
    union all
    select j.id, j.job_no, 'quote'::text, j.title, j.issue, j.tier, null::int, p.area,
           false, (select count(*)::int from public.job_quotes q where q.job_id = j.id),
           (select q.amount_cents from public.job_quotes q where q.job_id = j.id and q.pro_id = auth.uid()),
           j.requested_at, j.quotes_close_at, p.name = 'Automated test property'
      from public.jobs j
      join public.properties p on p.id = j.property_id
     where j.status = 'quoting' and now() < j.quotes_close_at
       and not exists (select 1 from public.job_declines d where d.job_id = j.id and d.pro_id = auth.uid())
     order by 9 desc, 6, 12;
end;
$$;
revoke execute on function public.job_board() from public, anon;
grant execute on function public.job_board() to authenticated;

drop function public.my_quotes();
create function public.my_quotes()
returns table (job_id uuid, title text, area text, amount_cents integer, outcome text, sent_at timestamptz, test_place boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role('pro') then
    raise exception 'Only pros have quotes' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.title, p.area, q.amount_cents,
           case when j.picked_quote_id = q.id then 'picked'
                when j.status = 'quoting' and now() < j.quotes_close_at then 'waiting'
                when j.status = 'quoting' then 'closed'
                when j.status = 'cancelled' and j.picked_quote_id is null then 'cancelled'
                else 'not_picked' end,
           q.updated_at, p.name = 'Automated test property'
      from public.job_quotes q
      join public.jobs j on j.id = q.job_id
      join public.properties p on p.id = j.property_id
     where q.pro_id = auth.uid() and q.updated_at > now() - interval '14 days'
     order by q.updated_at desc;
end;
$$;
revoke execute on function public.my_quotes() from public, anon;
grant execute on function public.my_quotes() to authenticated;
