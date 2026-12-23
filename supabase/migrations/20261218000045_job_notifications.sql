-- In-app alerts for the people already allowed to work on a repair.
-- Notification rows contain no message body or address details.
create table public.job_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  event_type text not null check (event_type in ('message', 'status')),
  from_status text,
  to_status text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index job_notifications_recipient_time_idx
  on public.job_notifications (recipient_id, created_at desc);
create index job_notifications_unread_idx
  on public.job_notifications (recipient_id, created_at desc)
  where read_at is null;

alter table public.job_notifications enable row level security;
revoke all on public.job_notifications from anon, authenticated;
grant all on public.job_notifications to service_role;

create function public._notify_job_participants(
  p_job uuid, p_event text, p_from_status text default null, p_to_status text default null,
  p_actor uuid default null
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.job_notifications (recipient_id, job_id, event_type, from_status, to_status)
  select distinct recipients.user_id, p_job, p_event, p_from_status, p_to_status
    from (
      select j.owner_id as user_id from public.jobs j where j.id = p_job
      union all
      select j.pro_id from public.jobs j where j.id = p_job and j.pro_id is not null
      union all
      select r.user_id
        from public.jobs j
        join public.residents r on r.unit_id = j.unit_id
       where j.id = p_job and r.user_id is not null and r.moved_out_at is null
      union all
      select tm.user_id from public.team_members tm
       where tm.team_role in ('admin', 'operations')
    ) recipients
   where recipients.user_id is not null
     and recipients.user_id is distinct from p_actor;
$$;

create function public._job_message_notification()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public._notify_job_participants(new.job_id, 'message', null, null, new.sender_id);
  return new;
end;
$$;
create trigger job_messages_notify_participants
  after insert on public.job_messages
  for each row execute function public._job_message_notification();

create function public._job_status_notification()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform public._notify_job_participants(
      new.id, 'status', old.status::text, new.status::text, auth.uid()
    );
  end if;
  return new;
end;
$$;
create trigger jobs_notify_status_change
  after update of status on public.jobs
  for each row execute function public._job_status_notification();

create function public.my_job_notifications(p_limit integer default 100)
returns table (
  id uuid, job_id uuid, job_title text, event_type text,
  from_status text, to_status text, created_at timestamptz, read_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select n.id, n.job_id, j.title, n.event_type,
         n.from_status, n.to_status, n.created_at, n.read_at
    from public.job_notifications n
    join public.jobs j on j.id = n.job_id
   where auth.uid() is not null
     and n.recipient_id = auth.uid()
     and (
       public.tenant_can_see_job(n.job_id)
       or exists (select 1 from public.jobs pj where pj.id = n.job_id and pj.pro_id = auth.uid())
       or exists (select 1 from public.jobs oj where oj.id = n.job_id and oj.owner_id = auth.uid())
       or public.is_job_staff()
     )
   order by n.created_at desc, n.id desc
   limit least(greatest(coalesce(p_limit, 100), 1), 100);
$$;

create function public.my_job_notification_count()
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.job_notifications n
   where auth.uid() is not null and n.recipient_id = auth.uid() and n.read_at is null
     and (
       public.tenant_can_see_job(n.job_id)
       or exists (select 1 from public.jobs j where j.id = n.job_id and j.pro_id = auth.uid())
       or exists (select 1 from public.jobs j where j.id = n.job_id and j.owner_id = auth.uid())
       or public.is_job_staff()
     );
$$;

create function public.mark_my_job_notifications_read()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare changed integer;
begin
  if auth.uid() is null then
    raise exception 'Sign in to update notifications' using errcode = 'insufficient_privilege';
  end if;
  update public.job_notifications n set read_at = now()
   where n.recipient_id = auth.uid() and n.read_at is null
     and (
       public.tenant_can_see_job(n.job_id)
       or exists (select 1 from public.jobs j where j.id = n.job_id and j.pro_id = auth.uid())
       or exists (select 1 from public.jobs j where j.id = n.job_id and j.owner_id = auth.uid())
       or public.is_job_staff()
     );
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke execute on function public._notify_job_participants(uuid, text, text, text, uuid),
  public._job_message_notification(), public._job_status_notification(),
  public.my_job_notifications(integer), public.my_job_notification_count(),
  public.mark_my_job_notifications_read() from public, anon;
grant execute on function public.my_job_notifications(integer),
  public.my_job_notification_count(), public.mark_my_job_notifications_read()
  to authenticated;
