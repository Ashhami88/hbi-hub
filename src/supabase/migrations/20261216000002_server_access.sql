-- New Supabase projects no longer give the server's secret key access to new
-- tables automatically. The server (and only the server) writes accounts,
-- roles, invites and properties, so grant it full access explicitly.
grant usage on schema public to service_role;
grant all on public.profiles, public.user_roles, public.team_members,
  public.invites, public.properties to service_role;
