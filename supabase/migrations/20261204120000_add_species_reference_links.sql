begin;

alter table public.species
  add column if not exists world_flora_online_url text,
  add column if not exists powo_url text;

alter table public.species
  drop constraint if exists species_world_flora_online_url_https,
  drop constraint if exists species_powo_url_https;

alter table public.species
  add constraint species_world_flora_online_url_https
    check (
      world_flora_online_url is null
      or world_flora_online_url ~ '^https://([[:alnum:]-]+\.)*worldfloraonline\.org(/|$)'
    ),
  add constraint species_powo_url_https
    check (
      powo_url is null
      or powo_url ~ '^https://powo\.science\.kew\.org(/|$)'
    );

grant insert (world_flora_online_url, powo_url)
  on public.species to authenticated;
grant update (world_flora_online_url, powo_url)
  on public.species to authenticated;
grant select (world_flora_online_url, powo_url)
  on public.species to anon;

create or replace view public.public_species
with (security_invoker = true)
as
select
  species_id, species_code, scientific_name, scientific_author,
  common_name_en, common_name_it, family_name, genus_name, order_name,
  tribe_name, description_en, description_it, etymology, origin,
  growth_form, foliage_type, flowering_period, typical_height_min_m,
  typical_height_max_m, habitat, uses, distribution_status,
  distribution_area, invasive_status, protection_level,
  conservation_status, conservation_source, acta_plantarum_url,
  world_flora_online_url, powo_url
from public.species
where species_status = 'ACTIVE';

commit;
