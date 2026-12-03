# Villa San Remigio

Static catalogue of the trees in the Villa San Remigio park. Public plant pages live in `p/P####/`.

## Administration

The management interface is available at `/admin/` after the site is published. The project's public URL and publishable client key are configured once in `admin/config.js`; staff do not enter these settings on the sign-in page. The key is public by design; row access and write permissions are enforced by the database policies. Never put a Supabase `service_role` key in this site.

An administrator can manage plant records, species, user profiles, access requests and the audit log. Editors can manage plant records and create draft species records; activating species and user administration are reserved for administrators. Records are archived or deactivated instead of deleted, following the database rules.

People without an account can send an access request from the sign-in page. The form saves the request in the Admin console and opens Gmail with a prepared message to `vsanremigio@gmail.com`; the person must review and send it. Admins can review requests under **Utenti → Richieste**, create an invitation and copy the Supabase invite link into Gmail. Password recovery requests use Supabase's separate `recovery` link type. Admins can also generate a recovery link from a user's profile; they copy and send it manually. This works without a paid email provider or a sending domain. Automatic email delivery remains optional.

Each profile email is normalized to lowercase and unique in the database. Public signups are disabled; the first active Admin must be provisioned before sign-in, and subsequent users are invited by an Admin.

The first active administrator must be provisioned in the database before they can sign in. Apply the migrations in `supabase/migrations`, deploy the `admin-workflow` Edge Function, and configure its Supabase secrets before using the live request and invite flow.
