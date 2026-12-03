-- Editors may add draft species, while activation remains an admin action.
drop policy if exists "Active editors and admins create species" on public.species;

create policy "Editors create draft species and admins create species"
on public.species for insert to authenticated
with check (
  public.is_active_admin()
  or (
    species_status = 'DRAFT'::public.species_status
    and exists (
      select 1
      from public.profiles p
      where p.user_id = (select auth.uid())
        and p.user_status = 'ACTIVE'::public.user_status
        and p.role = 'EDITOR'::public.app_role
    )
  )
);
