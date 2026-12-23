-- Phase 5, Step D: the HBI team adds a resident and invites them (spec 3.6, 3.8).
--
-- Admin, Operations and Leasing handle residents (spec 2.2). The account and
-- its single-use invite link are made on the server with the secret key,
-- right after add_resident() says yes; the link itself is never stored.

-- Leasing also needs to see which units exist to place a resident.
-- (Entry notes and lockbox codes stay with job staff in unit_access.)
create policy "units: resident staff read" on public.units
  for select to authenticated
  using (public.is_resident_staff());
create policy "properties: resident staff read" on public.properties
  for select to authenticated
  using (public.is_resident_staff());

-- Resident staff may read resident invites (Admins already read all invites).
create policy "invites: resident staff read tenant invites" on public.invites
  for select to authenticated
  using (role = 'tenant' and public.is_resident_staff());

create function public.add_resident(
  p_unit uuid, p_full_name text, p_email text, p_rent_cents integer, p_due_day integer
) returns public.residents
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); r public.residents; clean_email text := lower(trim(coalesce(p_email, '')));
begin
  if not public.is_resident_staff() then
    raise exception 'Only HBI Admin, Operations or Leasing can add residents' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(trim(p_full_name), '') = '' then
    raise exception 'Type the resident''s full name';
  end if;
  if clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Type a real email address';
  end if;
  if not exists (select 1 from public.units where id = p_unit) then
    raise exception 'Pick the unit';
  end if;
  if p_rent_cents is null or p_rent_cents <= 0 then
    raise exception 'Type the monthly rent';
  end if;
  if p_due_day is null or p_due_day not between 1 and 28 then
    raise exception 'Rent due day must be 1 to 28';
  end if;
  if exists (select 1 from public.residents where lower(email) = clean_email and moved_out_at is null) then
    raise exception 'This email already belongs to a current resident';
  end if;
  insert into public.residents (unit_id, full_name, email, monthly_rent_cents, due_day, created_by)
  values (p_unit, trim(p_full_name), clean_email, p_rent_cents, p_due_day, me)
  returning * into r;
  perform public._audit(me, 'resident.added', null, null, '',
    jsonb_build_object('resident_id', r.id, 'unit_id', p_unit));
  return r;
end;
$$;

-- The tenant finished "Create your password" from their invite.
create function public.tenant_signed_up()
returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.residents;
begin
  r := public.my_residency();
  if r.id is null then
    return;
  end if;
  update public.residents set signed_up_at = coalesce(signed_up_at, now()) where id = r.id;
end;
$$;

revoke execute on function public.add_resident(uuid, text, text, integer, integer), public.tenant_signed_up() from public, anon;
grant execute on function public.add_resident(uuid, text, text, integer, integer), public.tenant_signed_up() to authenticated;
