-- Agent portal: renter leads (v1, entered by hand). An agent sees only their own
-- leads; showings staff see all. Licensed agents only (license checked by HBI).
-- No showing date or time is ever sent to a lead from here (pre-qualify first).

create table public.agent_leads (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  contact text not null default '' check (length(contact) <= 120),
  bedrooms text not null default '' check (length(bedrooms) <= 20),
  budget_min_cents integer check (budget_min_cents is null or budget_min_cents >= 0),
  budget_max_cents integer check (budget_max_cents is null or budget_max_cents >= 0),
  interested_in text not null default '' check (length(interested_in) <= 120),
  status text not null default 'new' check (status in ('new', 'contacted', 'showing_scheduled', 'needs_followup')),
  nurture boolean not null default false,
  note text not null default '' check (length(note) <= 1000),
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index agent_leads_agent_idx on public.agent_leads (agent_id, created_at desc);
alter table public.agent_leads enable row level security;
revoke all on public.agent_leads from anon, authenticated;
grant select on public.agent_leads to authenticated;
grant select, insert, update on public.agent_leads to service_role;
create policy "agent leads: own, or showings staff" on public.agent_leads
  for select to authenticated using (agent_id = (select auth.uid()) or public.is_showings_staff());

create function public._require_checked_agent()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public._require_agent();
  if not exists (select 1 from public.agent_profiles a where a.user_id = (select auth.uid()) and a.license_checked_at is not null) then
    raise exception 'HBI is still checking your license' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke execute on function public._require_checked_agent() from public, anon, authenticated;

create function public.add_agent_lead(
  p_name text, p_contact text, p_bedrooms text, p_budget_min_cents integer,
  p_budget_max_cents integer, p_interested_in text, p_note text, p_test boolean default false
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare new_id uuid;
begin
  perform public._require_checked_agent();
  if p_budget_min_cents is not null and p_budget_max_cents is not null and p_budget_min_cents > p_budget_max_cents then
    raise exception 'Budget: the low number is higher than the high number';
  end if;
  insert into public.agent_leads (agent_id, name, contact, bedrooms, budget_min_cents, budget_max_cents, interested_in, note, is_test)
  values ((select auth.uid()), btrim(p_name), coalesce(btrim(p_contact), ''), coalesce(btrim(p_bedrooms), ''),
          p_budget_min_cents, p_budget_max_cents, coalesce(btrim(p_interested_in), ''), coalesce(p_note, ''), coalesce(p_test, false))
  returning id into new_id;
  return new_id;
end;
$$;

create function public.update_agent_lead(p_id uuid, p_status text, p_nurture boolean, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public._require_checked_agent();
  update public.agent_leads
     set status = coalesce(p_status, status), nurture = coalesce(p_nurture, nurture),
         note = coalesce(p_note, note), updated_at = now()
   where id = p_id and agent_id = (select auth.uid());
  if not found then
    raise exception 'That lead was not found';
  end if;
end;
$$;

revoke execute on function public.add_agent_lead(text, text, text, integer, integer, text, text, boolean) from public, anon;
revoke execute on function public.update_agent_lead(uuid, text, boolean, text) from public, anon;
grant execute on function public.add_agent_lead(text, text, text, integer, integer, text, text, boolean) to authenticated;
grant execute on function public.update_agent_lead(uuid, text, boolean, text) to authenticated;
