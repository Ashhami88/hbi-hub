-- Step 3e: People & Support can READ applications (Admin still reads them
-- all, applicants still read their own). Approve and Decline stay Admin-only:
-- approving hands out a side (Owner, Pro, Agent), so it is not opened to the
-- department yet.
drop policy "applications: own, or team admin" on public.applications;
create policy "applications: own, admin, or People & Support" on public.applications
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.my_team_role()) = 'admin'
    or public.has_department('people_support')
  );
