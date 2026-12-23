-- Phase 6, Step B: the team sends announcements, notices and forms (spec 3.6 Updates).
-- Admin and Leasing send (spec 2.2). A sent update can never be edited or
-- deleted (updates_locked), so the app asks "Send to N residents?" first.

create function public.is_updates_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members
                 where user_id = (select auth.uid()) and team_role in ('admin', 'leasing'));
$$;

-- Current residents with an account who would get this update.
create function public._update_recipients(p_audience public.update_audience, p_property uuid, p_unit uuid)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select r.user_id
  from public.residents r join public.units u on u.id = r.unit_id
  where r.moved_out_at is null and r.user_id is not null
    and (p_audience = 'everyone'
         or (p_audience = 'property' and u.property_id = p_property)
         or (p_audience = 'unit' and r.unit_id = p_unit));
$$;
revoke execute on function public._update_recipients(public.update_audience, uuid, uuid) from public, anon, authenticated;

create function public.update_recipient_count(p_audience public.update_audience, p_property uuid default null, p_unit uuid default null)
returns integer
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_updates_staff() then
    raise exception 'Only HBI Admin or Leasing can send updates' using errcode = 'insufficient_privilege';
  end if;
  return (select count(*) from public._update_recipients(p_audience, p_property, p_unit));
end;
$$;

create function public.send_update(
  p_kind public.update_kind, p_audience public.update_audience,
  p_property uuid, p_unit uuid, p_title text, p_body text
) returns public.updates
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); u public.updates;
begin
  if not public.is_updates_staff() then
    raise exception 'Only HBI Admin or Leasing can send updates' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'Type a title'; end if;
  if length(trim(p_title)) > 120 then raise exception 'Keep the title under 120 characters'; end if;
  if coalesce(trim(p_body), '') = '' then raise exception 'Type the message'; end if;
  if length(p_body) > 8000 then raise exception 'Keep the message under 8,000 characters'; end if;
  if p_audience = 'property' and not exists (select 1 from public.properties where id = p_property) then
    raise exception 'Pick the building';
  end if;
  if p_audience = 'unit' and not exists (select 1 from public.units where id = p_unit) then
    raise exception 'Pick the unit';
  end if;
  if p_kind = 'form' and p_audience <> 'unit' then
    raise exception 'Forms to sign go to one unit at a time';
  end if;

  insert into public.updates (kind, audience, property_id, unit_id, title, body, created_by)
  values (p_kind, p_audience,
          case when p_audience = 'property' then p_property end,
          case when p_audience = 'unit' then p_unit end,
          trim(p_title), trim(p_body), me)
  returning * into u;
  perform public._audit(me, 'update.sent', null, null, '',
    jsonb_build_object('update_id', u.id, 'kind', p_kind, 'audience', p_audience,
                       'recipients', (select count(*) from public._update_recipients(p_audience, p_property, p_unit))));
  return u;
end;
$$;

-- The Sent list (spec 3.6: "seen by 3 of 4").
create function public.sent_updates()
returns table (
  id uuid, kind public.update_kind, audience public.update_audience, title text, body text,
  place text, created_at timestamptz, sent_by text,
  recipients integer, seen integer, acknowledged integer, signed integer
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_updates_staff() then
    raise exception 'Only HBI Admin or Leasing can see sent updates' using errcode = 'insufficient_privilege';
  end if;
  return query
    select x.id, x.kind, x.audience, x.title, x.body,
           case x.audience
             when 'everyone' then 'Everyone'
             when 'property' then (select p.name from public.properties p where p.id = x.property_id)
             else (select p.name || ' · ' || un.label from public.units un join public.properties p on p.id = un.property_id where un.id = x.unit_id)
           end,
           x.created_at,
           (select pr.full_name from public.profiles pr where pr.id = x.created_by),
           rc.n, rc.seen, rc.ack, rc.signed
    from public.updates x
    cross join lateral (
      select count(*)::int as n,
             count(*) filter (where exists (select 1 from public.update_receipts ur where ur.update_id = x.id and ur.user_id = t.uid))::int as seen,
             count(*) filter (where exists (select 1 from public.update_receipts ur where ur.update_id = x.id and ur.user_id = t.uid and ur.acknowledged_at is not null))::int as ack,
             count(*) filter (where exists (select 1 from public.signatures s where s.update_id = x.id and s.user_id = t.uid))::int as signed
      from public._update_recipients(x.audience, x.property_id, x.unit_id) as t(uid)
    ) rc
    order by x.created_at desc
    limit 200;
end;
$$;

revoke execute on function public.is_updates_staff(), public.update_recipient_count(public.update_audience, uuid, uuid),
  public.send_update(public.update_kind, public.update_audience, uuid, uuid, text, text), public.sent_updates() from public, anon;
grant execute on function public.is_updates_staff(), public.update_recipient_count(public.update_audience, uuid, uuid),
  public.send_update(public.update_kind, public.update_audience, uuid, uuid, text, text), public.sent_updates() to authenticated;
