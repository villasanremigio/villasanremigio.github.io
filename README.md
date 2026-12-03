# Villa San Remigio

Static catalogue of the trees in the Villa San Remigio park. The site root is the Italian welcome page with links to the public catalogue and reserved area. Public browsing lives in `catalogo/`; QR URLs in `p/P####/` load their plant record directly from Supabase.

Public pages read only the `public_plants` and `public_species` views with the publishable client key. Database policies expose records only when a plant is published and marked public, and the views omit internal notes and user/audit fields. The public catalogue can be searched and filtered by species and condition. QR plant pages include a link back to the full catalogue.

When changing public database fields, update the safe public views and their column grants in `supabase/migrations` before displaying them. Never query private notes, profiles or audit logs from public pages.

## Administration

The management interface is available at `/admin/` after the site is published. The project's public URL and publishable client key are configured once in `admin/config.js`; staff do not enter these settings on the sign-in page. The key is public by design; row access and write permissions are enforced by the database policies. Never put a Supabase `service_role` key in this site.

An administrator can manage plant records, species, user profiles, access requests and the audit log. Editors can manage plant records and create draft species records; activating species and user administration are reserved for administrators. Records are archived or deactivated instead of deleted, following the database rules.

People without an account can send an access request from the sign-in page. The form saves the request in the Admin console and opens Gmail with a prepared message to `vsanremigio@gmail.com`; the person must review and send it. Admins can review requests under **Utenti → Richieste**, create an invitation and copy the Supabase invite link into Gmail. Password recovery requests use Supabase's separate `recovery` link type. Admins can also generate a recovery link from a user's profile; they copy and send it manually. This works without a paid email provider or a sending domain. Automatic email delivery remains optional.

Each profile email is normalized to lowercase and unique in the database. Public signups are disabled; the first active Admin must be provisioned before sign-in, and subsequent users are invited by an Admin.

The first active administrator must be provisioned in the database before they can sign in. Apply the migrations in `supabase/migrations`, deploy the `admin-workflow` Edge Function, and configure its Supabase secrets before using the live request and invite flow.

When an Admin creates a user, `admin-workflow` checks both `profiles` and Supabase Auth. It creates a new Auth invitation when the address is new; if an Auth identity already exists without a profile, it creates a recovery link so that identity can set its password. The interface then inserts the profile using the authenticated Admin session so database policies and the activity log record the acting Admin. Without a configured email sender, copy the generated link and send it manually.
