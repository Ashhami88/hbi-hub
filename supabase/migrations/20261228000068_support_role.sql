-- A "Support" team role for virtual assistants. It opens only Today. Everything
-- else comes from departments (People & Support gives Tickets, Live Support and
-- a view-only Applications list). No other rule in the database names this role,
-- so it gets no money, job, resident or approval access.
alter type public.team_role add value if not exists 'support';
