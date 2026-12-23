-- Phase 6, Step D: the Money tab (Admin and Bookkeeper, spec 2.2). Test money
-- only. Rent is still collected in Hemlane (OPEN_QUESTIONS 8), so rent here is
-- the expected monthly rent per building, with no resident names.

create function public.money_log(p_limit integer default 500)
returns table (
  id bigint, created_at timestamptz, kind public.ledger_kind, amount_cents integer, reason text,
  job_id uuid, job_title text, property_name text, owner_id uuid, owner_name text,
  pro_id uuid, pro_name text, by_name text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_money_staff() then
    raise exception 'Only HBI Admin or the Bookkeeper can see money' using errcode = 'insufficient_privilege';
  end if;
  return query
    select l.id, l.created_at, l.kind, l.amount_cents, l.reason,
           j.id, j.title, p.name, j.owner_id, o.full_name, j.pro_id, pr.full_name,
           coalesce(a.full_name, 'Automatic')
    from public.ledger_entries l
    join public.jobs j on j.id = l.job_id
    join public.properties p on p.id = j.property_id
    left join public.profiles o on o.id = j.owner_id
    left join public.profiles pr on pr.id = j.pro_id
    left join public.profiles a on a.id = l.actor_id
    order by l.created_at desc, l.id desc
    limit least(greatest(coalesce(p_limit, 500), 1), 2000);
end;
$$;

create function public.rent_roll()
returns table (property_id uuid, property_name text, owner_name text, units integer, occupied integer, expected_rent_cents bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_money_staff() then
    raise exception 'Only HBI Admin or the Bookkeeper can see money' using errcode = 'insufficient_privilege';
  end if;
  return query
    select p.id, p.name, o.full_name,
           (select count(*)::int from public.units u where u.property_id = p.id),
           (select count(distinct r.unit_id)::int from public.residents r join public.units u on u.id = r.unit_id
             where u.property_id = p.id and r.moved_out_at is null),
           (select coalesce(sum(r.monthly_rent_cents), 0) from public.residents r join public.units u on u.id = r.unit_id
             where u.property_id = p.id and r.moved_out_at is null)
    from public.properties p
    left join public.profiles o on o.id = p.owner_id
    order by p.name;
end;
$$;

revoke execute on function public.money_log(integer), public.rent_roll() from public, anon;
grant execute on function public.money_log(integer), public.rent_roll() to authenticated;
