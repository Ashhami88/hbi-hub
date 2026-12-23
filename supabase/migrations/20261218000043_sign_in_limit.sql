-- Wrong-password limit per person (Phase 8 security review; founder OK 2026-12-17).
-- Supabase limits tries by internet address, but every sign-in passes through our
-- server, so we also count wrong tries per email: 5 wrong tries within 15 minutes,
-- then that email waits 15 minutes. Emails are stored only as a SHA-256 hash.
-- Only the server (secret key) can read or call any of this.

create table public.sign_in_tries (
  key_hash text not null,
  tried_at timestamptz not null default now()
);
create index sign_in_tries_key on public.sign_in_tries (key_hash, tried_at desc);
alter table public.sign_in_tries enable row level security;
revoke all on public.sign_in_tries from public, anon, authenticated;
grant all on public.sign_in_tries to service_role;

-- Seconds this email must still wait (0 = may try now).
create function public.sign_in_wait(p_key text)
returns integer
language sql stable security definer set search_path = ''
as $$
  -- Locked for 15 minutes after the 5th wrong try within 15 minutes.
  select case when count(*) < 5 then 0
    else greatest(0, ceil(extract(epoch from (max(tried_at) + interval '15 minutes' - now())))::int)
  end
  from public.sign_in_tries
  where key_hash = p_key and tried_at > now() - interval '15 minutes';
$$;

-- A wrong password: count it, and clear out rows older than a day.
create function public.sign_in_failed(p_key text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.sign_in_tries (key_hash) values (p_key);
  delete from public.sign_in_tries where tried_at < now() - interval '1 day';
end;
$$;

-- A right password: start fresh.
create function public.sign_in_ok(p_key text)
returns void
language sql security definer set search_path = ''
as $$ delete from public.sign_in_tries where key_hash = p_key; $$;

revoke execute on function public.sign_in_wait(text), public.sign_in_failed(text), public.sign_in_ok(text)
  from public, anon, authenticated;
grant execute on function public.sign_in_wait(text), public.sign_in_failed(text), public.sign_in_ok(text)
  to service_role;
