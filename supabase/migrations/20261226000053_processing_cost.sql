-- Estimated card processing cost per owner payment, shown to Admin and Bookkeeper only.
-- TEST ESTIMATE (2.9% + 30 cents) until Stripe test mode supplies real fees.

alter table public.app_settings
  add column if not exists processing_percent numeric(5, 2) not null default 2.90 check (processing_percent between 0 and 100),
  add column if not exists processing_fixed_cents integer not null default 30 check (processing_fixed_cents >= 0);

-- Every owner payment that is held also records its estimated processing cost.
create or replace function public._record_processing_cost()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare pct numeric; fixed integer;
begin
  if new.kind = 'hold' then
    select processing_percent, processing_fixed_cents into pct, fixed
      from public.app_settings where id = 1;
    insert into public.ledger_entries (job_id, kind, amount_cents, actor_id, reason)
    values (new.job_id, 'processing_cost',
            round(new.amount_cents * pct / 100.0)::integer + fixed,
            null, 'Estimated card processing cost (test estimate)');
  end if;
  return null;
end;
$$;
revoke all on function public._record_processing_cost() from public, anon, authenticated;

create trigger ledger_entries_processing_cost
  after insert on public.ledger_entries
  for each row execute function public._record_processing_cost();

-- Owners and pros must never see HBI's processing cost.
drop policy "ledger: owner, paid pro, or money staff" on public.ledger_entries;
create policy "ledger: owner, paid pro, or money staff" on public.ledger_entries
  for select to authenticated
  using (
    public.is_money_staff()
    or exists (select 1 from public.jobs j where j.id = ledger_entries.job_id
               and ((j.owner_id = (select auth.uid()) and ledger_entries.kind <> 'processing_cost')
                    or (j.pro_id = (select auth.uid()) and ledger_entries.kind in ('pay_pro', 'trip_fee_to_pro'))))
  );

-- Period totals now include processing cost and HBI net (fees minus processing cost).
drop function public.money_summary_for(timestamptz, timestamptz);
create function public.money_summary_for(p_from timestamptz default null, p_to timestamptz default null)
returns table (
  owner_funds_in bigint,
  hbi_fees bigint,
  paid_to_pros bigint,
  refunds bigint,
  trip_fees bigint,
  held_at_end bigint,
  processing_costs bigint,
  hbi_net bigint
)
language plpgsql stable security definer set search_path = ''
as $$
declare end_at timestamptz := coalesce(p_to, now());
begin
  if not public.is_money_staff() then
    raise exception 'Only HBI Admin or the Bookkeeper can see money' using errcode = 'insufficient_privilege';
  end if;
  if p_from is not null and p_from >= end_at then
    raise exception 'Choose a valid reporting period';
  end if;

  return query
    select
      coalesce(sum(l.amount_cents) filter (where l.kind = 'hold' and (p_from is null or l.created_at >= p_from) and l.created_at < end_at), 0)::bigint,
      coalesce(sum(l.amount_cents) filter (where l.kind = 'hbi_fee' and (p_from is null or l.created_at >= p_from) and l.created_at < end_at), 0)::bigint,
      coalesce(sum(l.amount_cents) filter (where l.kind = 'pay_pro' and (p_from is null or l.created_at >= p_from) and l.created_at < end_at), 0)::bigint,
      coalesce(sum(l.amount_cents) filter (where l.kind = 'refund_owner' and (p_from is null or l.created_at >= p_from) and l.created_at < end_at), 0)::bigint,
      coalesce(sum(l.amount_cents) filter (where l.kind = 'trip_fee_to_pro' and (p_from is null or l.created_at >= p_from) and l.created_at < end_at), 0)::bigint,
      (coalesce(sum(l.amount_cents) filter (where l.kind = 'hold' and l.created_at < end_at), 0)
        - coalesce(sum(l.amount_cents) filter (where l.kind in ('pay_pro', 'hbi_fee', 'refund_owner', 'trip_fee_to_pro') and l.created_at < end_at), 0))::bigint,
      coalesce(sum(l.amount_cents) filter (where l.kind = 'processing_cost' and (p_from is null or l.created_at >= p_from) and l.created_at < end_at), 0)::bigint,
      (coalesce(sum(l.amount_cents) filter (where l.kind = 'hbi_fee' and (p_from is null or l.created_at >= p_from) and l.created_at < end_at), 0)
        - coalesce(sum(l.amount_cents) filter (where l.kind = 'processing_cost' and (p_from is null or l.created_at >= p_from) and l.created_at < end_at), 0))::bigint
      from public.ledger_entries l;
end;
$$;
revoke execute on function public.money_summary_for(timestamptz, timestamptz) from public, anon;
grant execute on function public.money_summary_for(timestamptz, timestamptz) to authenticated;

-- One row per job: owner charge, pro pay, HBI fee, processing cost, HBI net. Admin and Bookkeeper only.
create function public.job_money_breakdown(p_limit integer default 200)
returns table (
  job_id uuid, job_no bigint, title text, status public.job_status,
  owner_charge_cents integer, pro_pay_cents integer, hbi_fee_cents integer,
  processing_cost_cents bigint, hbi_net_cents bigint, fee_percent numeric
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_money_staff() then
    raise exception 'Only HBI Admin or the Bookkeeper can see money' using errcode = 'insufficient_privilege';
  end if;
  return query
    select j.id, j.job_no, j.title, j.status,
           j.total_cents, j.pro_amount_cents, j.fee_cents,
           coalesce(sum(l.amount_cents) filter (where l.kind = 'processing_cost'), 0)::bigint,
           (j.fee_cents - coalesce(sum(l.amount_cents) filter (where l.kind = 'processing_cost'), 0))::bigint,
           j.fee_percent
    from public.jobs j
    left join public.ledger_entries l on l.job_id = j.id
    where j.paid_at is not null
    group by j.id
    order by j.paid_at desc
    limit least(greatest(coalesce(p_limit, 200), 1), 1000);
end;
$$;
revoke execute on function public.job_money_breakdown(integer) from public, anon;
grant execute on function public.job_money_breakdown(integer) to authenticated;
