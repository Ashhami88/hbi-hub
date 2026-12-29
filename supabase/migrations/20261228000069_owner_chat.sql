-- Owner "Ask HBI" chat, piece 1: saved chat history only.
-- Each owner can read and add their own messages. Nobody can edit or delete
-- them (the history is a record), and no owner can see another owner's chat.
-- Answers come from the owner's own data through their own sign-in, so the
-- existing database rules still decide what the assistant can see.

create table public.owner_chat_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) between 1 and 8000),
  created_at timestamptz not null default now()
);
create index owner_chat_messages_owner_idx on public.owner_chat_messages (owner_id, created_at desc);

alter table public.owner_chat_messages enable row level security;
create policy "owner_chat: own messages read" on public.owner_chat_messages
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner_chat: own messages add" on public.owner_chat_messages
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.has_role('owner'::public.app_role));
revoke update, delete, truncate on public.owner_chat_messages from authenticated, anon, public;
grant select, insert on public.owner_chat_messages to authenticated;
grant all on public.owner_chat_messages to service_role;
