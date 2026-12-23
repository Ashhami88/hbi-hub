-- Spec 3.6: forms to sign may go to Everyone, a Building or One unit, like the other kinds.
create or replace function public.send_update(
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
