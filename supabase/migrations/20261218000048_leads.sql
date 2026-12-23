-- New rental leads from Hemlane (docs/plans/lead-alerts.md), simple version.
-- Every Hemlane email lands as "Being nurtured" (Hemlane's auto-reply is
-- working the renter). After 1 hour with no showing booked it counts as
-- "Needs a person" and Admin and Leasing get the alert. One person claims it
-- and calls within 15 minutes; if nobody claims it, it shows as overdue.
-- Only Team Admin and Team Leasing can read or change leads. The inbound
-- email route saves leads with the server key through record_inbound_lead.
-- Times are worked out when the list is read, so no timer service is needed.

create function public.is_leads_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members
                 where user_id = (select auth.uid()) and team_role in ('admin', 'leasing'));
$$;

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'hemlane' check (source in ('hemlane')),
  message_id text not null,                       -- the email's own id, so repeats are saved once
  subject text not null default '' check (length(subject) <= 500),
  renter_name text check (length(renter_name) <= 200),
  renter_phone text check (length(renter_phone) <= 40),
  renter_email text check (length(renter_email) <= 320),
  listing text check (length(listing) <= 300),
  message text not null default '' check (length(message) <= 5000),
  received_at timestamptz not null default now(),
  status text not null default 'nurturing'
    check (status in ('nurturing', 'showing_booked', 'claimed', 'closed')),
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz,
  showing_marked_by uuid references public.profiles (id) on delete set null,
  showing_marked_at timestamptz,
  outcome text check (outcome in ('showing_booked', 'no_answer', 'not_a_fit', 'closed')),
  closed_by uuid references public.profiles (id) on delete set null,
  closed_at timestamptz
);
create unique index leads_one_per_email on public.leads (source, message_id);
create index leads_received_idx on public.leads (received_at desc);

alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;
grant all on public.leads to service_role;

-- How long a lead waits before it needs a person, and how long to call back.
create function public._lead_nurture_window() returns interval
language sql immutable set search_path = '' as $$ select interval '1 hour' $$;
create function public._lead_call_window() returns interval
language sql immutable set search_path = '' as $$ select interval '15 minutes' $$;

-- Saved by the inbound email route (server key only). Returns the lead id,
-- or the existing id when the same email arrives twice.
create function public.record_inbound_lead(
  p_message_id text, p_subject text, p_renter_name text, p_renter_phone text,
  p_renter_email text, p_listing text, p_message text, p_received_at timestamptz
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare lead_id uuid;
begin
  if coalesce(trim(p_message_id), '') = '' then
    raise exception 'Missing email id' using errcode = 'check_violation';
  end if;
  insert into public.leads (message_id, subject, renter_name, renter_phone, renter_email,
                            listing, message, received_at)
  values (left(trim(p_message_id), 500), left(coalesce(p_subject, ''), 500),
          nullif(left(trim(p_renter_name), 200), ''), nullif(left(trim(p_renter_phone), 40), ''),
          nullif(left(trim(p_renter_email), 320), ''), nullif(left(trim(p_listing), 300), ''),
          left(coalesce(p_message, ''), 5000),
          least(coalesce(p_received_at, now()), now()))
  on conflict (source, message_id) do nothing
  returning id into lead_id;
  if lead_id is null then
    select l.id into lead_id from public.leads l
     where l.source = 'hemlane' and l.message_id = left(trim(p_message_id), 500);
  end if;
  return lead_id;
end;
$$;

-- The stage people see: nurturing becomes needs_person after the window.
create function public._lead_stage(l public.leads) returns text
language sql stable set search_path = ''
as $$
  select case
    when l.status = 'nurturing' and l.received_at <= now() - public._lead_nurture_window()
      then 'needs_person'
    else l.status
  end;
$$;

create function public.leads_for_team(p_limit integer default 200)
returns table (
  id uuid, subject text, renter_name text, renter_phone text, renter_email text,
  listing text, message text, received_at timestamptz, stage text,
  needs_person_at timestamptz, call_by timestamptz, overdue boolean,
  claimed_by_name text, claimed_by_me boolean, claimed_at timestamptz,
  outcome text, closed_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_leads_staff() then
    raise exception 'Only HBI Admin or Leasing can see leads' using errcode = 'insufficient_privilege';
  end if;
  return query
    select l.id, l.subject, l.renter_name, l.renter_phone, l.renter_email,
           l.listing, l.message, l.received_at, public._lead_stage(l),
           l.received_at + public._lead_nurture_window(),
           l.received_at + public._lead_nurture_window() + public._lead_call_window(),
           (public._lead_stage(l) = 'needs_person'
              and now() > l.received_at + public._lead_nurture_window() + public._lead_call_window()),
           p.full_name, l.claimed_by = auth.uid(), l.claimed_at, l.outcome, l.closed_at
      from public.leads l
      left join public.profiles p on p.id = l.claimed_by
     order by (public._lead_stage(l) = 'needs_person') desc,
              (public._lead_stage(l) = 'claimed') desc,
              l.received_at desc
     limit least(greatest(coalesce(p_limit, 200), 1), 500);
end;
$$;

-- The "New lead" badge: leads that need a person and nobody has claimed.
create function public.lead_alert_count()
returns integer
language sql stable security definer set search_path = ''
as $$
  select case when public.is_leads_staff() then (
    select count(*)::integer from public.leads l where public._lead_stage(l) = 'needs_person'
  ) else 0 end;
$$;

create function public.claim_lead(p_lead uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare l public.leads;
begin
  if not public.is_leads_staff() then
    raise exception 'Only HBI Admin or Leasing can claim leads' using errcode = 'insufficient_privilege';
  end if;
  select * into l from public.leads where id = p_lead for update;
  if not found then
    raise exception 'Lead not found' using errcode = 'no_data_found';
  end if;
  if l.status = 'claimed' then
    raise exception 'Someone already claimed this lead' using errcode = 'check_violation';
  end if;
  if l.status <> 'nurturing' then
    raise exception 'This lead is already handled' using errcode = 'check_violation';
  end if;
  update public.leads set status = 'claimed', claimed_by = auth.uid(), claimed_at = now()
   where id = p_lead;
end;
$$;

-- Showing booked (by Hemlane or by the person who called): no alert needed.
create function public.mark_lead_showing_booked(p_lead uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare l public.leads;
begin
  if not public.is_leads_staff() then
    raise exception 'Only HBI Admin or Leasing can update leads' using errcode = 'insufficient_privilege';
  end if;
  select * into l from public.leads where id = p_lead for update;
  if not found then
    raise exception 'Lead not found' using errcode = 'no_data_found';
  end if;
  if l.status in ('showing_booked', 'closed') then
    raise exception 'This lead is already handled' using errcode = 'check_violation';
  end if;
  if l.status = 'claimed' and l.claimed_by is distinct from auth.uid() then
    raise exception 'Only the person who claimed this lead can update it' using errcode = 'insufficient_privilege';
  end if;
  update public.leads
     set status = 'showing_booked', outcome = 'showing_booked',
         showing_marked_by = auth.uid(), showing_marked_at = now()
   where id = p_lead;
end;
$$;

-- After the call: no answer, not a fit, or closed.
create function public.close_lead(p_lead uuid, p_outcome text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare l public.leads;
begin
  if not public.is_leads_staff() then
    raise exception 'Only HBI Admin or Leasing can update leads' using errcode = 'insufficient_privilege';
  end if;
  if p_outcome not in ('no_answer', 'not_a_fit', 'closed') then
    raise exception 'Pick no answer, not a fit, or closed' using errcode = 'check_violation';
  end if;
  select * into l from public.leads where id = p_lead for update;
  if not found then
    raise exception 'Lead not found' using errcode = 'no_data_found';
  end if;
  if l.status <> 'claimed' then
    raise exception 'Claim this lead before marking how the call went' using errcode = 'check_violation';
  end if;
  if l.claimed_by is distinct from auth.uid() then
    raise exception 'Only the person who claimed this lead can update it' using errcode = 'insufficient_privilege';
  end if;
  update public.leads
     set status = 'closed', outcome = p_outcome, closed_by = auth.uid(), closed_at = now()
   where id = p_lead;
end;
$$;

revoke execute on function public.is_leads_staff(), public._lead_nurture_window(),
  public._lead_call_window(),
  public.record_inbound_lead(text, text, text, text, text, text, text, timestamptz),
  public._lead_stage(public.leads), public.leads_for_team(integer),
  public.lead_alert_count(), public.claim_lead(uuid),
  public.mark_lead_showing_booked(uuid), public.close_lead(uuid, text)
  from public, anon, authenticated;
grant execute on function public.record_inbound_lead(text, text, text, text, text, text, text, timestamptz)
  to service_role;
grant execute on function public.is_leads_staff(), public.leads_for_team(integer),
  public.lead_alert_count(), public.claim_lead(uuid),
  public.mark_lead_showing_booked(uuid), public.close_lead(uuid, text)
  to authenticated;
