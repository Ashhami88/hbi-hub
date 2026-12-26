-- Pro picture or logo: one file per pro at pro-avatars/<pro id>/avatar.<ext>.
-- Private bucket. A pro manages only their own folder; HBI staff can see them all.
-- (Showing it to owners and tenants on their jobs is a later step.)

alter table public.pro_profiles add column if not exists avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pro-avatars', 'pro-avatars', false, 3145728,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "pro avatars: own folder or staff can read"
  on storage.objects for select to authenticated
  using (bucket_id = 'pro-avatars'
         and ((storage.foldername(name))[1] = (select auth.uid())::text
              or public.is_job_staff()));

create policy "pro avatars: pro adds to own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'pro-avatars'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "pro avatars: pro replaces own file"
  on storage.objects for update to authenticated
  using (bucket_id = 'pro-avatars'
         and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'pro-avatars'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "pro avatars: pro removes own file"
  on storage.objects for delete to authenticated
  using (bucket_id = 'pro-avatars'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Saves (or clears) the picture's file path on the signed-in pro's own profile.
create or replace function public.set_my_pro_avatar(p_path text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'pro'
  ) then
    raise exception 'Only a pro can set a picture' using errcode = '42501';
  end if;
  if p_path is not null
     and split_part(p_path, '/', 1) <> (select auth.uid())::text then
    raise exception 'Picture must be in your own folder' using errcode = '42501';
  end if;
  update public.pro_profiles set avatar_path = p_path
  where user_id = (select auth.uid());
end;
$$;
revoke all on function public.set_my_pro_avatar(text) from public, anon;
grant execute on function public.set_my_pro_avatar(text) to authenticated;
