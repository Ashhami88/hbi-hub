-- Private conversation for the tenant, assigned pro, and Admin/Operations on
-- one repair job. Owners and other pros cannot read or send in this thread.
create table public.job_messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index job_messages_job_time_idx
  on public.job_messages (job_id, created_at desc);
create index job_messages_sender_time_idx
  on public.job_messages (sender_id, created_at desc);

alter table public.job_messages enable row level security;
revoke all on public.job_messages from anon, authenticated;
grant all on public.job_messages to service_role;

-- Read the latest 100 messages, oldest first, after checking the participant.
create function public.job_messages_for(p_job uuid)
returns table (
  id uuid,
  sender_id uuid,
  sender_name text,
  sender_role text,
  body text,
  created_at timestamptz,
  is_mine boolean
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (
    public.tenant_can_see_job(p_job)
    or exists (
      select 1 from public.jobs j
      where j.id = p_job and j.pro_id = auth.uid()
    )
    or public.is_job_staff()
  ) then
    raise exception 'Only this job''s tenant, assigned pro, or HBI job staff can read messages'
      using errcode = 'insufficient_privilege';
  end if;

  return query
    select recent.id, recent.sender_id,
           coalesce(nullif(p.full_name, ''), 'Removed person'),
           case
             when tm.user_id is not null then 'HBI'
             when exists (
               select 1 from public.user_roles ur
               where ur.user_id = recent.sender_id and ur.role = 'tenant'
             ) then 'Tenant'
             when exists (
               select 1 from public.user_roles ur
               where ur.user_id = recent.sender_id and ur.role = 'pro'
             ) then 'Pro'
             else 'Former member'
           end,
           recent.body, recent.created_at,
           coalesce(recent.sender_id = auth.uid(), false)
      from (
        select m.id, m.sender_id, m.body, m.created_at
          from public.job_messages m
         where m.job_id = p_job
         order by m.created_at desc, m.id desc
         limit 100
      ) recent
      left join public.profiles p on p.id = recent.sender_id
      left join public.team_members tm on tm.user_id = recent.sender_id
     order by recent.created_at, recent.id;
end;
$$;

-- Text only, with basic protections against contact-detail and entry-code
-- sharing. Limit each sender to 10 messages per minute across all jobs.
create function public.send_job_message(p_job uuid, p_body text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  clean text := btrim(coalesce(p_body, ''));
  new_id uuid;
  recent_count integer;
begin
  if me is null then
    raise exception 'Sign in before sending a message'
      using errcode = 'insufficient_privilege';
  end if;
  if not (
    public.tenant_can_see_job(p_job)
    or exists (
      select 1 from public.jobs j
      where j.id = p_job and j.pro_id = me
    )
    or public.is_job_staff()
  ) then
    raise exception 'Only this job''s tenant, assigned pro, or HBI job staff can send messages'
      using errcode = 'insufficient_privilege';
  end if;
  if clean = '' or char_length(clean) > 2000 then
    raise exception 'Write a message with 1 to 2000 characters';
  end if;
  if clean ~ '(^|[^0-9])([+]?[1][ .()-]*)?([(][0-9]{3}[)]|[0-9]{3})[ .-]*[0-9]{3}[ .-]*[0-9]{4}([^0-9]|$)' then
    raise exception 'For privacy, send the message without a phone number';
  end if;
  if clean ~* '((lockbox|door|gate|entry|keypad|access)[[:space:]_-]*(code|pin)|(code|pin)[[:space:]_-]*(for[[:space:]]+)?(lockbox|door|gate|entry|keypad|access)).{0,16}[0-9]{3,8}' then
    raise exception 'Never send an entry or lockbox code in a message';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  select count(*)::integer into recent_count
    from public.job_messages m
   where m.sender_id = me and m.created_at > now() - interval '1 minute';
  if recent_count >= 10 then
    raise exception 'Please wait a moment before sending another message';
  end if;

  insert into public.job_messages (job_id, sender_id, body)
  values (p_job, me, clean)
  returning id into new_id;
  return new_id;
end;
$$;

revoke execute on function public.job_messages_for(uuid), public.send_job_message(uuid, text)
  from public, anon;
grant execute on function public.job_messages_for(uuid), public.send_job_message(uuid, text)
  to authenticated;
