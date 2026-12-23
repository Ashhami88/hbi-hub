-- US wording on the signing screen: "check the box", not "tick the box".
create or replace function public.sign_form(p_update uuid, p_typed_name text, p_agreed boolean)
returns public.signatures
language plpgsql security definer set search_path = ''
as $$
declare
  r public.residents; u public.updates; s public.signatures;
  agree_text constant text := 'I read this form and agree to sign it electronically';
  norm_typed text := lower(regexp_replace(trim(coalesce(p_typed_name, '')), '\s+', ' ', 'g'));
  norm_name text;
begin
  r := public._require_residency();
  select * into u from public.updates where id = p_update;
  if not found or u.kind <> 'form' or not public.can_see_update(u.audience, u.property_id, u.unit_id) then
    raise exception 'Form not found' using errcode = 'no_data_found';
  end if;
  if not coalesce(p_agreed, false) then
    raise exception 'Check the box to agree first';
  end if;
  norm_name := lower(regexp_replace(trim(r.full_name), '\s+', ' ', 'g'));
  if norm_typed = '' or norm_typed <> norm_name then
    raise exception 'Type your full name exactly as it shows: %', r.full_name;
  end if;
  if exists (select 1 from public.signatures where update_id = u.id and user_id = r.user_id) then
    raise exception 'You already signed this form';
  end if;
  insert into public.signatures (update_id, user_id, typed_name, agreed_text, form_title, form_body)
  values (u.id, r.user_id, trim(p_typed_name), agree_text, u.title, u.body)
  returning * into s;
  insert into public.update_receipts (update_id, user_id, acknowledged_at) values (u.id, r.user_id, now())
  on conflict (update_id, user_id) do update set acknowledged_at = now();
  perform public._audit(r.user_id, 'form.signed', null, null, '',
    jsonb_build_object('update_id', u.id, 'signature_id', s.id, 'typed_name', s.typed_name));
  return s;
end;
$$;
