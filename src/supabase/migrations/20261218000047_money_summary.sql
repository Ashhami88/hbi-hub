-- Exact period totals for Bookkeeper/Admin, independent of the paged activity log.
create function public.money_summary_for(p_from timestamptz default null, p_to timestamptz default null)
returns table (
  owner_funds_in bigint,
  hbi_fees bigint,
  paid_to_pros bigint,
  refunds bigint,
  trip_fees bigint,
  held_at_end bigint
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
      coalesce(sum(l.amount_cents) filter (where l.kind = 'hold' and l.created_at < end_at), 0)
        - coalesce(sum(l.amount_cents) filter (where l.kind in ('pay_pro', 'hbi_fee', 'refund_owner', 'trip_fee_to_pro') and l.created_at < end_at), 0)::bigint
      from public.ledger_entries l;
end;
$$;

revoke execute on function public.money_summary_for(timestamptz, timestamptz) from public, anon;
grant execute on function public.money_summary_for(timestamptz, timestamptz) to authenticated;
