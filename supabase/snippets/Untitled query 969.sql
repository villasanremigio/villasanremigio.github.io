SELECT
  has_table_privilege('anon', 'public.plants', 'INSERT') AS anon_insert_plants,
  has_table_privilege('anon', 'public.plants', 'UPDATE') AS anon_update_plants,
  has_table_privilege('anon', 'public.public_plants', 'SELECT') AS anon_select_public_plants,
  has_table_privilege('anon', 'public.public_plants', 'INSERT') AS anon_insert_public_plants,
  has_table_privilege('anon', 'public.public_plants', 'UPDATE') AS anon_update_public_plants,
  has_table_privilege('anon', 'public.public_species', 'SELECT') AS anon_select_public_species,
  has_table_privilege('anon', 'public.public_species', 'INSERT') AS anon_insert_public_species,
  has_table_privilege('anon', 'public.public_species', 'UPDATE') AS anon_update_public_species;



  INSERT INTO public.profiles (
  user_id, email, first_name, last_name, role, user_status
)
SELECT
  id, lower(email), 'Test', 'Administrator',
  'ADMIN'::public.app_role, 'ACTIVE'::public.user_status
FROM auth.users
WHERE id = 'dd95258e-0297-466e-ae46-b3edd64f9b70'
RETURNING user_id, role, user_status;



INSERT INTO public.profiles (
  user_id, email, first_name, last_name, role, user_status
)
SELECT
  id, lower(email), 'Test', 'Editor',
  'EDITOR'::public.app_role, 'ACTIVE'::public.user_status
FROM auth.users
WHERE id = 'be7e39d1-7f19-4cdf-b721-bd491596b87c'
RETURNING user_id, role, user_status;


BEGIN;

SET LOCAL request.jwt.claim.sub = 'be7e39d1-7f19-4cdf-b721-bd491596b87c';
SET LOCAL request.jwt.claims =
  '{"sub":"be7e39d1-7f19-4cdf-b721-bd491596b87c","role":"authenticated"}';
SET LOCAL ROLE authenticated;

SELECT
  count(*) FILTER (
    WHERE user_id = 'be7e39d1-7f19-4cdf-b721-bd491596b87c'
  ) AS editor_can_see_own_profile,
  count(*) FILTER (
    WHERE user_id = 'dd95258e-0297-466e-ae46-b3edd64f9b70'
  ) AS editor_can_see_admin_profile
FROM public.profiles;

ROLLBACK;




BEGIN;

SET LOCAL request.jwt.claim.sub = 'be7e39d1-7f19-4cdf-b721-bd491596b87c';
SET LOCAL request.jwt.claims =
  '{"sub":"be7e39d1-7f19-4cdf-b721-bd491596b87c","role":"authenticated"}';
SET LOCAL ROLE authenticated;

WITH new_species AS (
  INSERT INTO public.species (species_code, scientific_name)
  VALUES ('S9998', 'Local Permission Test Species')
  RETURNING species_id
),
new_plant AS (
  INSERT INTO public.plants (plant_code, qr_url)
  VALUES ('P9998', 'https://villasanremigio.github.io/p/P9998/')
  RETURNING plant_id
)
SELECT 'Editor creates species' AS check_name,
       (SELECT count(*) FROM new_species) AS rows_created
UNION ALL
SELECT 'Editor creates draft plant',
       (SELECT count(*) FROM new_plant);

ROLLBACK;




BEGIN;

-- Temporary fixtures created as the local database owner.
INSERT INTO public.species (species_code, scientific_name)
VALUES ('S9997', 'Local Admin-Only Update Test');

INSERT INTO public.logs (
  change_group_id, entity_type, record_id, action, changed_by
)
VALUES (
  gen_random_uuid(), 'PLANT', gen_random_uuid(), 'CREATE',
  'dd95258e-0297-466e-ae46-b3edd64f9b70'
);

SET LOCAL request.jwt.claim.sub = 'be7e39d1-7f19-4cdf-b721-bd491596b87c';
SET LOCAL request.jwt.claims =
  '{"sub":"be7e39d1-7f19-4cdf-b721-bd491596b87c","role":"authenticated"}';
SET LOCAL ROLE authenticated;

WITH denied_species_update AS (
  UPDATE public.species
  SET scientific_author = 'Editor should not change this'
  WHERE species_code = 'S9997'
  RETURNING species_id
),
denied_profile_update AS (
  UPDATE public.profiles
  SET role = 'EDITOR'
  WHERE user_id = 'dd95258e-0297-466e-ae46-b3edd64f9b70'
  RETURNING user_id
),
editor_visible_logs AS (
  SELECT log_id FROM public.logs
)
SELECT 'Editor updated species' AS check_name,
       (SELECT count(*) FROM denied_species_update) AS rows_affected
UNION ALL
SELECT 'Editor updated user profile',
       (SELECT count(*) FROM denied_profile_update)
UNION ALL
SELECT 'Logs visible to Editor',
       (SELECT count(*) FROM editor_visible_logs);

ROLLBACK;




BEGIN;

-- Temporary fixtures created as the local database owner.
INSERT INTO public.species (species_code, scientific_name)
VALUES ('S9996', 'Local Admin Permission Test');

INSERT INTO public.logs (
  change_group_id, entity_type, record_id, action, changed_by
)
VALUES (
  gen_random_uuid(), 'PLANT', gen_random_uuid(), 'CREATE',
  'dd95258e-0297-466e-ae46-b3edd64f9b70'
);

SET LOCAL request.jwt.claim.sub = 'dd95258e-0297-466e-ae46-b3edd64f9b70';
SET LOCAL request.jwt.claims =
  '{"sub":"dd95258e-0297-466e-ae46-b3edd64f9b70","role":"authenticated"}';
SET LOCAL ROLE authenticated;

WITH admin_species_update AS (
  UPDATE public.species
  SET scientific_author = 'Admin test'
  WHERE species_code = 'S9996'
  RETURNING species_id
),
admin_user_update AS (
  UPDATE public.profiles
  SET user_status = 'INACTIVE'
  WHERE user_id = 'be7e39d1-7f19-4cdf-b721-bd491596b87c'
  RETURNING user_id
)
SELECT 'Admin updated species' AS check_name,
       (SELECT count(*) FROM admin_species_update) AS rows_affected
UNION ALL
SELECT 'Admin updated Editor status',
       (SELECT count(*) FROM admin_user_update)
UNION ALL
SELECT 'Logs visible to Admin',
       (SELECT count(*) FROM public.logs);

ROLLBACK;



BEGIN;

SET LOCAL request.jwt.claim.sub = 'dd95258e-0297-466e-ae46-b3edd64f9b70';
SET LOCAL request.jwt.claims =
  '{"sub":"dd95258e-0297-466e-ae46-b3edd64f9b70","role":"authenticated"}';
SET LOCAL ROLE authenticated;

UPDATE public.profiles
SET user_status = 'INACTIVE'
WHERE user_id = 'dd95258e-0297-466e-ae46-b3edd64f9b70';

ROLLBACK;


ROLLBACK;