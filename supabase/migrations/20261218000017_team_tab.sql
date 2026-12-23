-- Phase 6, Step C: the Team tab (spec 3.6). Admin only (spec 2.2: Operations
-- "cannot see team"). Accounts and invite links are made on the server with
-- the secret key, only after the database says the person asking is an Admin.

create function public.team_list()
returns table (user_id uuid, full_name text, email text, team_role public.team_role, status text, added_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_team_role('admin') then
    raise exception 'Only HBI Admins can see the team' using errcode = 'insufficient_privilege';
  end if;
  return query
    select tm.user_id, p.full_name, u.email::text, tm.team_role,
           case when u.last_sign_in_at is not null
                  or exists (select 1 from public.invites i where i.user_id = tm.user_id and i.accepted_at is not null)
                then 'Active' else 'Invited' end,
           tm.created_at
    from public.team_members tm
    join public.profiles p on p.id = tm.user_id
    join auth.users u on u.id = tm.user_id
    order by tm.created_at;
end;
$$;
revoke execute on function public.team_list() from public, anon;
grant execute on function public.team_list() to authenticated;
