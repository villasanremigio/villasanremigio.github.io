-- Initial schema for Villa San Remigio Catalogue.
-- Apply through local Supabase migrations only.

begin;

create extension if not exists pgcrypto;

create type public.plant_condition as enum (
  'EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'DEAD', 'UNKNOWN'
);

create type public.publication_status as enum (
  'DRAFT', 'PUBLISHED', 'ARCHIVED'
);

create type public.species_status as enum (
  'DRAFT', 'ACTIVE', 'INACTIVE'
);

create type public.growth_form as enum (
  'TREE', 'SHRUB', 'HERB', 'CLIMBER', 'PALM', 'OTHER'
);

create type public.foliage_type as enum (
  'EVERGREEN', 'DECIDUOUS', 'SEMI_EVERGREEN', 'UNKNOWN'
);

create type public.distribution_status as enum (
  'ENDEMIC', 'NATIVE', 'NON_NATIVE', 'UNKNOWN'
);

create type public.invasive_status as enum (
  'INVASIVE', 'NOT_INVASIVE', 'UNKNOWN'
);

create type public.conservation_status as enum (
  'NE', 'DD', 'LC', 'NT', 'VU', 'EN', 'CR', 'EW', 'EX'
);

create type public.app_role as enum ('ADMIN', 'EDITOR');
create type public.user_status as enum ('ACTIVE', 'INACTIVE');
create type public.log_entity_type as enum ('PLANT', 'SPECIES', 'USER');
create type public.log_action as enum ('CREATE', 'UPDATE', 'ARCHIVED', 'ROLE_CHANGE');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete restrict,
  email text not null unique,
  first_name varchar(150) not null,
  last_name varchar(150) not null,
  role public.app_role not null default 'EDITOR',
  user_status public.user_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(user_id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(user_id) on delete restrict,
  constraint profiles_email_normalized check (email = lower(trim(email))),
  constraint profiles_first_name_nonempty check (length(trim(first_name)) > 0),
  constraint profiles_last_name_nonempty check (length(trim(last_name)) > 0)
);

create table public.species (
  species_id uuid primary key default gen_random_uuid(),
  species_code varchar(5) not null unique
    check (species_code ~ '^S[0-9]{4}$'),
  scientific_name varchar(255) not null,
  scientific_author varchar(255),
  common_name_en varchar(150),
  common_name_it varchar(150),
  family_name varchar(150),
  genus_name varchar(150),
  order_name varchar(150),
  tribe_name varchar(150),
  description_en text,
  description_it text,
  etymology text,
  origin varchar(255),
  growth_form public.growth_form,
  foliage_type public.foliage_type,
  flowering_period varchar(100),
  typical_height_min_m numeric(6,2),
  typical_height_max_m numeric(6,2),
  habitat text,
  uses text,
  distribution_status public.distribution_status default 'UNKNOWN',
  distribution_area varchar(255),
  invasive_status public.invasive_status default 'UNKNOWN',
  protection_level varchar(255),
  conservation_status public.conservation_status default 'NE',
  conservation_source varchar(500),
  acta_plantarum_url text unique,
  species_status public.species_status not null default 'DRAFT',
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(user_id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(user_id) on delete restrict,
  constraint species_height_range check (
    (typical_height_min_m is null or typical_height_min_m >= 0)
    and (typical_height_max_m is null or typical_height_max_m >= 0)
    and (
      typical_height_min_m is null
      or typical_height_max_m is null
      or typical_height_min_m <= typical_height_max_m
    )
  ),
  constraint species_acta_url_https check (
    acta_plantarum_url is null
    or acta_plantarum_url ~ '^https://(www\.)?actaplantarum\.org/'
  )
);

create unique index species_scientific_name_unique_ci
  on public.species (lower(trim(scientific_name)));

create table public.plants (
  plant_id uuid primary key default gen_random_uuid(),
  plant_code varchar(5) not null unique
    check (plant_code ~ '^P[0-9]{4}$'),
  species_id uuid references public.species(species_id) on delete restrict,
  description text,
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  height_m numeric(6,2) check (height_m > 0),
  dbh_cm numeric(7,2) check (dbh_cm > 0),
  trunk_circumference_cm numeric(8,2) check (trunk_circumference_cm > 0),
  crown_base_height_m numeric(6,2)
    check (
      crown_base_height_m >= 0
      and (height_m is null or crown_base_height_m <= height_m)
    ),
  condition public.plant_condition,
  notes text,
  qr_url text not null unique,
  publication_status public.publication_status not null default 'DRAFT',
  is_public boolean not null default false,
  census_date date,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(user_id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(user_id) on delete restrict,
  constraint plants_qr_url_matches_code check (
    qr_url = 'https://villasanremigio.github.io/p/' || plant_code || '/'
  ),
  constraint plants_public_flag_requires_published check (
    not is_public or publication_status = 'PUBLISHED'
  )
);

create table public.logs (
  log_id uuid primary key default gen_random_uuid(),
  change_group_id uuid not null,
  entity_type public.log_entity_type not null,
  record_id uuid not null,
  action public.log_action not null,
  field_name varchar(150),
  old_value jsonb,
  new_value jsonb,
  changed_at timestamptz not null default now(),
  -- Nullable only for the first administrator provisioned outside a user session.
  changed_by uuid references public.profiles(user_id) on delete restrict,
  constraint logs_update_requires_field check (
    action not in ('UPDATE', 'ROLE_CHANGE') or field_name is not null
  )
);

create index plants_species_id_idx on public.plants(species_id);
create index plants_public_lookup_idx
  on public.plants(plant_code)
  where publication_status = 'PUBLISHED' and is_public = true;
create index logs_record_lookup_idx
  on public.logs(entity_type, record_id, changed_at desc);
create index logs_changed_by_idx
  on public.logs(changed_by, changed_at desc);

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.user_status = 'ACTIVE'::public.user_status
  );
$$;

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'ADMIN'::public.app_role
      and p.user_status = 'ACTIVE'::public.user_status
  );
$$;

grant execute on function public.is_active_user() to authenticated;
grant execute on function public.is_active_admin() to authenticated;

create or replace function public.set_record_audit_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.created_by := coalesce(new.created_by, (select auth.uid()));
  else
    new.updated_at := now();
    new.updated_by := (select auth.uid());
  end if;

  return new;
end;
$$;

create trigger profiles_set_audit_fields
before insert or update on public.profiles
for each row execute function public.set_record_audit_fields();

create trigger species_set_audit_fields
before insert or update on public.species
for each row execute function public.set_record_audit_fields();

create trigger plants_set_audit_fields
before insert or update on public.plants
for each row execute function public.set_record_audit_fields();

create or replace function public.prevent_last_active_admin_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(741258, 1);

  if tg_op = 'INSERT' then
    if not exists (
      select 1
      from public.profiles p
      where p.role = 'ADMIN'::public.app_role
        and p.user_status = 'ACTIVE'::public.user_status
    )
    and (
      new.role <> 'ADMIN'::public.app_role
      or new.user_status <> 'ACTIVE'::public.user_status
    ) then
      raise exception 'The first user profile must be an active ADMIN.';
    end if;

    return new;
  end if;

  if old.role = 'ADMIN'::public.app_role
     and old.user_status = 'ACTIVE'::public.user_status
     and (
       new.role <> 'ADMIN'::public.app_role
       or new.user_status <> 'ACTIVE'::public.user_status
     )
     and not exists (
       select 1
       from public.profiles p
       where p.user_id <> old.user_id
         and p.role = 'ADMIN'::public.app_role
         and p.user_status = 'ACTIVE'::public.user_status
     )
  then
    raise exception 'At least one active ADMIN user must remain.';
  end if;

  return new;
end;
$$;

create trigger profiles_require_active_admin
before insert or update of role, user_status on public.profiles
for each row execute function public.prevent_last_active_admin_removal();

create or replace function public.prevent_plant_identity_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.plant_code is distinct from old.plant_code
     or new.qr_url is distinct from old.qr_url then
    raise exception 'Plant code and QR URL are permanent identifiers.';
  end if;

  return new;
end;
$$;

create trigger plants_identity_immutable
before update of plant_code, qr_url on public.plants
for each row execute function public.prevent_plant_identity_change();

create or replace function public.enforce_plant_publication_species()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.publication_status = 'PUBLISHED'::public.publication_status then
    if new.species_id is null then
      raise exception 'A plant must have a species before publication.';
    end if;

    if not exists (
      select 1
      from public.species s
      where s.species_id = new.species_id
        and s.species_status = 'ACTIVE'::public.species_status
    ) then
      raise exception 'A plant can only be published with an active species.';
    end if;
  end if;

  return new;
end;
$$;

create trigger plants_require_active_species_for_publication
before insert or update of species_id, publication_status on public.plants
for each row execute function public.enforce_plant_publication_species();

create or replace function public.prevent_managed_record_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Managed records must be archived or deactivated, not deleted.';
end;
$$;

create trigger profiles_prevent_delete
before delete on public.profiles
for each row execute function public.prevent_managed_record_delete();

create trigger species_prevent_delete
before delete on public.species
for each row execute function public.prevent_managed_record_delete();

create trigger plants_prevent_delete
before delete on public.plants
for each row execute function public.prevent_managed_record_delete();

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Audit logs are immutable.';
end;
$$;

create trigger logs_immutable
before update or delete on public.logs
for each row execute function public.prevent_audit_log_mutation();

create or replace function public.audit_managed_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_data jsonb;
  new_data jsonb;
  actor_id uuid;
  record_uuid uuid;
  group_uuid uuid := gen_random_uuid();
  item record;
  event_action public.log_action;
begin
  actor_id := (select auth.uid());

  -- The first ADMIN profile is provisioned outside a user session.
  if actor_id is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new_data := to_jsonb(new);
    record_uuid := (new_data ->> tg_argv[1])::uuid;

    insert into public.logs (
      change_group_id, entity_type, record_id, action,
      field_name, old_value, new_value, changed_by
    ) values (
      group_uuid, tg_argv[0]::public.log_entity_type, record_uuid,
      'CREATE', null, null, new_data, actor_id
    );

    return new;
  end if;

  old_data := to_jsonb(old);
  new_data := to_jsonb(new);
  record_uuid := (new_data ->> tg_argv[1])::uuid;

  for item in
    select n.key, o.value as old_value, n.value as new_value
    from jsonb_each(new_data) n
    left join jsonb_each(old_data) o on o.key = n.key
    where n.value is distinct from o.value
      and n.key not in ('updated_at', 'updated_by')
  loop
    event_action := case
      when item.key = 'role' then 'ROLE_CHANGE'::public.log_action
      when item.key = 'publication_status'
           and item.new_value = '"ARCHIVED"'::jsonb
        then 'ARCHIVED'::public.log_action
      else 'UPDATE'::public.log_action
    end;

    insert into public.logs (
      change_group_id, entity_type, record_id, action,
      field_name, old_value, new_value, changed_by
    ) values (
      group_uuid, tg_argv[0]::public.log_entity_type, record_uuid,
      event_action, item.key, item.old_value, item.new_value, actor_id
    );
  end loop;

  return new;
end;
$$;

create trigger profiles_audit
after insert or update on public.profiles
for each row execute function public.audit_managed_record('USER', 'user_id');

create trigger species_audit
after insert or update on public.species
for each row execute function public.audit_managed_record('SPECIES', 'species_id');

create trigger plants_audit
after insert or update on public.plants
for each row execute function public.audit_managed_record('PLANT', 'plant_id');

alter table public.profiles enable row level security;
alter table public.species enable row level security;
alter table public.plants enable row level security;
alter table public.logs enable row level security;

revoke all on public.profiles, public.species, public.plants, public.logs
  from anon, authenticated;

-- Profiles: private to the authenticated administration interface.
grant select on public.profiles to authenticated;
grant insert (
  user_id, email, first_name, last_name, role, user_status
) on public.profiles to authenticated;
grant update (
  email, first_name, last_name, role, user_status
) on public.profiles to authenticated;

grant select on public.species to authenticated;
grant insert (
  species_code, scientific_name, scientific_author, common_name_en,
  common_name_it, family_name, genus_name, order_name, tribe_name,
  description_en, description_it, etymology, origin, growth_form,
  foliage_type, flowering_period, typical_height_min_m,
  typical_height_max_m, habitat, uses, distribution_status,
  distribution_area, invasive_status, protection_level,
  conservation_status, conservation_source, acta_plantarum_url,
  species_status
) on public.species to authenticated;
grant update (
  scientific_name, scientific_author, common_name_en, common_name_it,
  family_name, genus_name, order_name, tribe_name, description_en,
  description_it, etymology, origin, growth_form, foliage_type,
  flowering_period, typical_height_min_m, typical_height_max_m,
  habitat, uses, distribution_status, distribution_area,
  invasive_status, protection_level, conservation_status,
  conservation_source, acta_plantarum_url, species_status
) on public.species to authenticated;

grant select on public.logs to authenticated;

-- Editors and admins can create and update plant data, but cannot alter
-- permanent identifiers or audit columns after creation.
grant select on public.plants to authenticated;
grant insert (
  plant_code, species_id, description, latitude, longitude,
  height_m, dbh_cm, trunk_circumference_cm, crown_base_height_m,
  condition, notes, qr_url, publication_status, is_public, census_date
) on public.plants to authenticated;
grant update (
  species_id, description, latitude, longitude, height_m, dbh_cm,
  trunk_circumference_cm, crown_base_height_m, condition, notes,
  publication_status, is_public, census_date
) on public.plants to authenticated;

-- Anonymous visitors receive only public columns. RLS still limits rows.
grant select (
  plant_code, species_id, description, latitude, longitude, height_m,
  dbh_cm, trunk_circumference_cm, crown_base_height_m, condition,
  qr_url, publication_status, is_public, census_date
) on public.plants to anon;

grant select (
  species_id, species_code, scientific_name, scientific_author,
  common_name_en, common_name_it, family_name, genus_name, order_name,
  tribe_name, description_en, description_it, etymology, origin,
  growth_form, foliage_type, flowering_period, typical_height_min_m,
  typical_height_max_m, habitat, uses, distribution_status,
  distribution_area, invasive_status, protection_level,
  conservation_status, conservation_source, acta_plantarum_url,
  species_status
) on public.species to anon;

create policy "Active users read profiles"
on public.profiles for select to authenticated
using (
  public.is_active_admin()
  or (user_id = (select auth.uid()) and public.is_active_user())
);

create policy "Admins create profiles"
on public.profiles for insert to authenticated
with check (public.is_active_admin());

create policy "Admins update profiles"
on public.profiles for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "Active users read species"
on public.species for select to authenticated
using (public.is_active_user());

create policy "Active editors and admins create species"
on public.species for insert to authenticated
with check (
  exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.user_status = 'ACTIVE'::public.user_status
      and p.role in ('ADMIN'::public.app_role, 'EDITOR'::public.app_role)
  )
);

create policy "Admins update species"
on public.species for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "Active users read plants"
on public.plants for select to authenticated
using (public.is_active_user());

create policy "Active editors and admins create plants"
on public.plants for insert to authenticated
with check (
  exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.user_status = 'ACTIVE'::public.user_status
      and p.role in ('ADMIN'::public.app_role, 'EDITOR'::public.app_role)
  )
);

create policy "Active editors and admins update plants"
on public.plants for update to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.user_status = 'ACTIVE'::public.user_status
      and p.role in ('ADMIN'::public.app_role, 'EDITOR'::public.app_role)
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.user_status = 'ACTIVE'::public.user_status
      and p.role in ('ADMIN'::public.app_role, 'EDITOR'::public.app_role)
  )
);

create policy "Public reads published visible plants"
on public.plants for select to anon
using (publication_status = 'PUBLISHED' and is_public = true);

create policy "Public reads active species used by visible plants"
on public.species for select to anon
using (
  species_status = 'ACTIVE'
  and exists (
    select 1
    from public.plants p
    where p.species_id = species.species_id
      and p.publication_status = 'PUBLISHED'
      and p.is_public = true
  )
);

create policy "Admins read logs"
on public.logs for select to authenticated
using (public.is_active_admin());

create view public.public_plants
with (security_invoker = true)
as
select
  plant_code, species_id, description, latitude, longitude,
  height_m, dbh_cm, trunk_circumference_cm, crown_base_height_m,
  condition, qr_url, census_date
from public.plants
where publication_status = 'PUBLISHED' and is_public = true;

create view public.public_species
with (security_invoker = true)
as
select
  species_id, species_code, scientific_name, scientific_author,
  common_name_en, common_name_it, family_name, genus_name, order_name,
  tribe_name, description_en, description_it, etymology, origin,
  growth_form, foliage_type, flowering_period, typical_height_min_m,
  typical_height_max_m, habitat, uses, distribution_status,
  distribution_area, invasive_status, protection_level,
  conservation_status, conservation_source, acta_plantarum_url
from public.species
where species_status = 'ACTIVE';

grant select on public.public_plants, public.public_species to anon;

commit;