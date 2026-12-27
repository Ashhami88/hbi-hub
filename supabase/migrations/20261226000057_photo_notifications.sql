-- Owners (and the others already on a job) get a notice when before/after photos are added.
-- Adds one allowed notice type, 'photo', and one trigger. No new tables, no new access.
alter table public.job_notifications drop constraint if exists job_notifications_event_type_check;
alter table public.job_notifications
  add constraint job_notifications_event_type_check check (event_type in ('message', 'status', 'photo'));

create or replace function public._job_photo_notification()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.kind in ('before', 'after') then
    perform public._notify_job_participants(new.job_id, 'photo', null, null, new.uploaded_by);
  end if;
  return new;
end;
$$;

drop trigger if exists job_photos_notify_participants on public.job_photos;
create trigger job_photos_notify_participants
  after insert on public.job_photos
  for each row execute function public._job_photo_notification();

revoke execute on function public._job_photo_notification() from public, anon, authenticated;
