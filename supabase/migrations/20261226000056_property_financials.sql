-- Owner-entered numbers for each property (purchase, mortgage, value, yearly costs).
-- Kept in its own table so only the owner (and HBI Admin) can read them, not leasing or operations staff.
create table if not exists public.property_financials (
  property_id uuid primary key references public.properties (id) on delete cascade,
  purchase_price_cents bigint check (purchase_price_cents is null or purchase_price_cents >= 0),
  purchase_date date,
  mortgage_balance_cents bigint check (mortgage_balance_cents is null or mortgage_balance_cents >= 0),
  est_value_cents bigint check (est_value_cents is null or est_value_cents >= 0),
  est_value_as_of date,
  est_value_source text not null default 'Owner entered' check (char_length(est_value_source) <= 120),
  other_costs_yearly_cents bigint check (other_costs_yearly_cents is null or other_costs_yearly_cents >= 0),
  updated_at timestamptz not null default now()
);
alter table public.property_financials enable row level security;
drop policy if exists "property_financials: owner reads own" on public.property_financials;
create policy "property_financials: owner reads own" on public.property_financials for select to authenticated
  using (
    exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid()))
    or public.has_team_role('admin')
  );
revoke insert, update, delete, truncate on public.property_financials from authenticated, anon, public;
grant select on public.property_financials to authenticated;

create or replace function public.set_property_financials(
  p_property uuid,
  p_purchase_price_cents bigint,
  p_purchase_date date,
  p_mortgage_balance_cents bigint,
  p_est_value_cents bigint,
  p_est_value_as_of date,
  p_est_value_source text,
  p_other_costs_yearly_cents bigint
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.properties p where p.id = p_property and p.owner_id = auth.uid()
  ) then
    raise exception 'Only the owner of this property can save these numbers' using errcode = 'insufficient_privilege';
  end if;
  if p_est_value_cents is not null and p_est_value_as_of is null then
    raise exception 'Add the date your estimated value is from';
  end if;
  insert into public.property_financials as f (
    property_id, purchase_price_cents, purchase_date, mortgage_balance_cents,
    est_value_cents, est_value_as_of, est_value_source, other_costs_yearly_cents, updated_at)
  values (
    p_property, p_purchase_price_cents, p_purchase_date, p_mortgage_balance_cents,
    p_est_value_cents, p_est_value_as_of, coalesce(nullif(trim(p_est_value_source), ''), 'Owner entered'),
    p_other_costs_yearly_cents, now())
  on conflict (property_id) do update set
    purchase_price_cents = excluded.purchase_price_cents,
    purchase_date = excluded.purchase_date,
    mortgage_balance_cents = excluded.mortgage_balance_cents,
    est_value_cents = excluded.est_value_cents,
    est_value_as_of = excluded.est_value_as_of,
    est_value_source = excluded.est_value_source,
    other_costs_yearly_cents = excluded.other_costs_yearly_cents,
    updated_at = now();
end;
$$;
revoke execute on function public.set_property_financials(uuid, bigint, date, bigint, bigint, date, text, bigint) from public, anon;
grant execute on function public.set_property_financials(uuid, bigint, date, bigint, bigint, date, text, bigint) to authenticated;
