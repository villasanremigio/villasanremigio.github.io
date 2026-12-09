-- Allow active Editors to see only their own activity on the overview.
-- Administrators retain the existing policy that grants access to the full log.
create policy "Active users read own activity"
on public.logs for select to authenticated
using (
  changed_by = (select auth.uid())
  and public.is_active_user()
);
