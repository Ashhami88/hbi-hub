-- One lead per renter (docs/plans/lead-alerts.md). Hemlane often sends two
-- emails for one inquiry ("New inquiry" with the contact details and "Rental
-- Message" with only a name), then one more for each later message. This keeps
-- every email's id and puts emails from the same renter about the same
-- property into one open lead.

create table public.lead_emails (
  message_id text primary key,                    -- the email's own id, so repeats are saved once
  lead_id uuid not null references public.leads (id) on delete cascade,
  body text not null default '' check (length(body) <= 5000),
  received_at timestamptz not null
);
create index lead_emails_lead_idx on public.lead_emails (lead_id);
alter table public.lead_emails enable row level security;
revoke all on public.lead_emails from anon, authenticated;
grant all on public.lead_emails to service_role;

insert into public.lead_emails (message_id, lead_id, body, received_at)
select message_id, id, message, received_at from public.leads;

-- Phone numbers compared by their last 10 digits; null when there are fewer.
create function public._lead_phone_key(p text) returns text
language sql immutable set search_path = ''
as $$
  select case when length(d) >= 10 then right(d, 10) end
    from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x;
$$;

-- Same signature as before. A renter matches an earlier lead for the same
-- property by email or phone. A name alone counts only when one of the two
-- emails has no contact details, as in Hemlane's "Rental Message".
-- An open lead (nurturing or claimed) gets the new message and keeps its clock.
-- If the earlier lead is finished, a new lead starts, so the message is not
-- missed; it copies the contact details the new email lacks.
create or replace function public.record_inbound_lead(
  p_message_id text, p_subject text, p_renter_name text, p_renter_phone text,
  p_renter_email text, p_listing text, p_message text, p_received_at timestamptz
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_mid text := left(trim(p_message_id), 500);
  v_name text := nullif(left(trim(p_renter_name), 200), '');
  v_phone text := nullif(left(trim(p_renter_phone), 40), '');
  v_email text := nullif(left(trim(p_renter_email), 320), '');
  v_listing text := nullif(left(trim(p_listing), 300), '');
  v_body text := left(coalesce(p_message, ''), 5000);
  v_at timestamptz := least(coalesce(p_received_at, now()), now());
  v_old public.leads;
  v_id uuid;
begin
  if coalesce(v_mid, '') = '' then
    raise exception 'Missing email id' using errcode = 'check_violation';
  end if;
  -- One at a time: Hemlane's two emails can arrive together.
  perform pg_advisory_xact_lock(hashtext('record_inbound_lead'));

  select e.lead_id into v_id from public.lead_emails e where e.message_id = v_mid;
  if found then return v_id; end if;

  select * into v_old from public.leads l
   where lower(l.listing) = lower(v_listing)
     and l.received_at > v_at - interval '60 days'
     and (lower(l.renter_email) = lower(v_email)
          or public._lead_phone_key(l.renter_phone) = public._lead_phone_key(v_phone)
          or (lower(l.renter_name) = lower(v_name)
              and ((v_email is null and v_phone is null)
                   or (l.renter_email is null and l.renter_phone is null))))
   order by (l.status in ('nurturing', 'claimed')) desc, l.received_at desc
   limit 1
   for update;

  if v_old.id is not null and v_old.status in ('nurturing', 'claimed') then
    v_id := v_old.id;
    update public.leads l
       set renter_name = coalesce(l.renter_name, v_name),
           renter_phone = coalesce(l.renter_phone, v_phone),
           renter_email = coalesce(l.renter_email, v_email),
           received_at = least(l.received_at, v_at),
           -- The same words in both emails are shown once. Newest text is kept if it gets long.
           message = case
             when trim(v_body) = '' or exists (
               select 1 from public.lead_emails e
                where e.lead_id = v_id and trim(e.body) = trim(v_body)
                  and abs(extract(epoch from e.received_at - v_at)) < 900) then l.message
             when l.message = '' then v_body
             else right(l.message || E'\n\n' ||
               to_char(v_at at time zone 'America/New_York', 'Mon FMDD, FMHH12:MI AM') ||
               E':\n' || v_body, 5000)
           end
     where l.id = v_id;
  else
    insert into public.leads (message_id, subject, renter_name, renter_phone, renter_email,
                              listing, message, received_at)
    values (v_mid, left(coalesce(p_subject, ''), 500), coalesce(v_name, v_old.renter_name),
            coalesce(v_phone, v_old.renter_phone), coalesce(v_email, v_old.renter_email),
            v_listing, v_body, v_at)
    returning id into v_id;
  end if;

  insert into public.lead_emails (message_id, lead_id, body, received_at)
  values (v_mid, v_id, v_body, v_at);
  return v_id;
end;
$$;

revoke execute on function public._lead_phone_key(text) from public, anon, authenticated;
