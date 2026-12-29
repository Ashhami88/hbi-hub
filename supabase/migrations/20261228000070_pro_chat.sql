-- Pro "Ask HBI" chat, piece 1: saved chat history only.
-- Each pro can read and add their own messages. Nobody can edit or delete
-- them (the history is a record), and no pro can see another pro's chat.
-- Answers come from the pro's own data through their own sign-in, so the
-- existing database rules still decide what the assistant can see.

create table public.pro_chat_messages (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles (id) on delete restrict,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) between 1 and 8000),
  created_at timestamptz not null default now()
);
create index pro_chat_messages_pro_idx on public.pro_chat_messages (pro_id, created_at desc);

alter table public.pro_chat_messages enable row level security;
create policy "pro_chat: own messages read" on public.pro_chat_messages
  for select to authenticated using (pro_id = (select auth.uid()));
create policy "pro_chat: own messages add" on public.pro_chat_messages
  for insert to authenticated
  with check (pro_id = (select auth.uid()) and public.has_role('pro'::public.app_role));
revoke update, delete, truncate on public.pro_chat_messages from authenticated, anon, public;
grant select, insert on public.pro_chat_messages to authenticated;
grant all on public.pro_chat_messages to service_role;
