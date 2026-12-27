-- Agent profile: bio, phone, service areas and a picture. An agent edits only their own.
-- HBI showings staff can read them. Pictures: private bucket agent-avatars/<agent id>/...

alter table public.agent_profiles
  add column if not exists bio text not null default '' check (length(bio) <= 600),
  add column if not exists phone text not null default '' check (length(phone) <= 30),
  add column if not exists service_areas text[] not null default '{}' check (cardinality(service_areas) <= 12),
  add column if not exists avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('agent-avatars', 'agent-avatars', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "agent avatars: own folder or staff can read"
  on storage.objects for select to authenticated
  using (bucket_id = 'agent-avatars'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_showings_staff()));
create policy "agent avatars: agent adds to own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'agent-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "agent avatars: agent replaces own file"
  on storage.objects for update to authenticated
  using (bucket_id = 'agent-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'agent-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "agent avatars: agent removes own file"
  on storage.objects for delete to authenticated
  using (bucket_id = 'agent-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create function public.save_my_agent_profile(p_bio text, p_phone text, p_areas text[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public._require_agent();
  insert into public.agent_profiles (user_id, bio, phone, service_areas)
  values ((select auth.uid()), coalesce(btrim(p_bio), ''), coalesce(btrim(p_phone), ''), coalesce(p_areas, '{}'))
  on conflict (user_id) do update
    set bio = excluded.bio, phone = excluded.phone, service_areas = excluded.service_areas;
end;
$$;

create function public.set_my_agent_avatar(p_path text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public._require_agent();
  if p_path is not null and split_part(p_path, '/', 1) <> (select auth.uid())::text then
    raise exception 'Picture must be in your own folder' using errcode = '42501';
  end if;
  insert into public.agent_profiles (user_id, avatar_path) values ((select auth.uid()), p_path)
  on conflict (user_id) do update set avatar_path = excluded.avatar_path;
end;
$$;

revoke all on function public.save_my_agent_profile(text, text, text[]) from public, anon;
revoke all on function public.set_my_agent_avatar(text) from public, anon;
grant execute on function public.save_my_agent_profile(text, text, text[]) to authenticated;
grant execute on function public.set_my_agent_avatar(text) to authenticated;
