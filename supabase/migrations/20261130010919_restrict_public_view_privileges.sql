begin;

revoke all privileges on table public.public_plants, public.public_species
  from public, anon, authenticated;

grant select on table public.public_plants, public.public_species to anon;

commit;