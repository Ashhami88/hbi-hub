-- Phase 2, Step B: private photo storage for jobs.
--
-- Files live at jobs/<job id>/<before|after|problem>/<file>. Nobody outside
-- the job (owner, assigned pro, HBI Admin or Operations) can open them, and
-- each person may only add the kind of photo their step allows.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('job-photos', 'job-photos', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

-- The job id from a storage path, or null if the path isn't a job path.
create function public.job_id_from_path(p_path text)
returns uuid
language plpgsql immutable set search_path = ''
as $$
declare parts text[] := string_to_array(p_path, '/');
begin
  if array_length(parts, 1) < 4 or parts[1] <> 'jobs' then
    return null;
  end if;
  return parts[2]::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

-- May the signed-in person add a file at this path right now?
create function public.can_upload_job_photo(p_path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.jobs j
    where j.id = public.job_id_from_path(p_path)
      and (
        (split_part(p_path, '/', 3) in ('before', 'after')
           and j.pro_id = (select auth.uid()) and j.status = 'checked_in')
        or
        (split_part(p_path, '/', 3) = 'problem'
           and j.owner_id = (select auth.uid()) and j.status = 'in_review')
      )
  );
$$;

revoke execute on function public.job_id_from_path(text), public.can_upload_job_photo(text) from public, anon;
grant execute on function public.job_id_from_path(text), public.can_upload_job_photo(text) to authenticated;

create policy "job photos: people on the job can view"
  on storage.objects for select to authenticated
  using (bucket_id = 'job-photos' and public.can_see_job(public.job_id_from_path(name)));

create policy "job photos: add at your step"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'job-photos' and public.can_upload_job_photo(name));

-- No updates or deletes from the app: photos are evidence.

-- The owner's problem photo must be stored with the job, in its problem folder.
create or replace function public.report_problem(p_job uuid, p_reason text, p_note text default '', p_photo_path text default null)
returns public.jobs
language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); j public.jobs;
begin
  j := public._lock_job(p_job);
  if j.owner_id is distinct from me then
    raise exception 'Only the owner can report a problem on this job' using errcode = 'insufficient_privilege';
  end if;
  if j.status <> 'in_review' or j.review_deadline <= now() then
    raise exception 'The review window for this job has closed';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Pick a reason';
  end if;
  if p_photo_path is not null and p_photo_path not like 'jobs/' || j.id::text || '/problem/%' then
    raise exception 'Photo is not stored with this job';
  end if;
  insert into public.problem_reports (job_id, reported_by, reason, note, photo_path)
  values (j.id, me, trim(p_reason), coalesce(p_note, ''), p_photo_path);
  update public.jobs set status = 'disputed', updated_at = now() where id = j.id;
  perform public._audit(me, 'job.problem_reported', j.id, j.total_cents, trim(p_reason),
    jsonb_build_object('payment', 'held', 'photo', p_photo_path is not null));
  select * into j from public.jobs where id = p_job;
  return j;
end;
$$;
