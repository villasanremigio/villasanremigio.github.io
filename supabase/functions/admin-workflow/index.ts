import { createClient } from 'npm:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
// Supabase injects the project's secret API key into Edge Functions. Do not
// create a custom SUPABASE_* secret or put a service key in the browser.
const secretKeys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const serviceKey = secretKeys.default;
if (!serviceKey) throw new Error('Supabase secret API key is unavailable to this function.');
const service = createClient(supabaseUrl, serviceKey!, { auth: { persistSession: false, autoRefreshToken: false } });
const siteUrl = (Deno.env.get('SITE_URL') || 'https://villasanremigio.github.io').replace(/\/$/, '');
const resendKey = Deno.env.get('RESEND_API_KEY');
const fromAddress = Deno.env.get('RESEND_FROM_EMAIL');
const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') || `${siteUrl},http://localhost:8000,http://127.0.0.1:8000`).split(',').map(value => value.trim());

const headersFor = (origin: string | null) => ({
  'Access-Control-Allow-Origin': origin && allowedOrigins.includes(origin) ? origin : siteUrl,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin'
});
const json = (origin: string | null, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headersFor(origin), 'Content-Type': 'application/json' } });
const html = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function sendMail(to: string[], subject: string, body: string) {
  if (!resendKey || !fromAddress || !to.length) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: fromAddress, to, subject, html: body })
  });
  if (!response.ok) {
    console.warn(`Optional email delivery failed (${response.status}).`);
    return false;
  }
  return true;
}

async function requireAdmin(request: Request) {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new Error('Admin authentication required.');
  const { data: { user }, error } = await service.auth.getUser(token);
  if (error || !user) throw new Error('Admin authentication required.');
  // Use the caller's public API key and verified access token for this lookup.
  // This avoids relying on server-key RLS bypass behavior and keeps profile
  // access subject to the database's authenticated-user policy.
  const apiKey = request.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY');
  if (!apiKey) throw new Error('Supabase public API key is unavailable for profile verification.');
  const caller = createClient(supabaseUrl, apiKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: profile, error: profileError } = await caller.from('profiles')
    .select('user_id,first_name,last_name,email,role,user_status')
    .eq('user_id', user.id).maybeSingle();
  if (profileError) throw new Error(`Unable to read the signed-in profile: ${profileError.message}`);
  if (!profile) throw new Error('The signed-in account has no active profile in the catalogue.');
  if (profile.role !== 'ADMIN') throw new Error(`Admin role required; current role is ${profile.role}.`);
  if (profile.user_status !== 'ACTIVE') throw new Error(`Admin profile is ${profile.user_status}; activate it before inviting users.`);
  return { profile, caller };
}

async function findAuthUserByEmail(email: string) {
  const perPage = 100;
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`Impossibile verificare l’account email in Supabase Auth: ${error.message}`);
    const match = data.users.find(user => user.email?.trim().toLowerCase() === email);
    if (match) return match;
    if (data.users.length < perPage) return null;
  }
  throw new Error('Impossibile completare la ricerca degli account Auth. Controlla gli utenti nel progetto Supabase.');
}

Deno.serve(async request => {
  const origin = request.headers.get('Origin');
  if (request.method === 'OPTIONS') return new Response('ok', { headers: headersFor(origin) });
  if (request.method !== 'POST') return json(origin, { error: 'Method not allowed.' }, 405);

  try {
    const body = await request.json();

    const { profile: admin, caller } = await requireAdmin(request);

    if (body.action === 'create-recovery-link') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) return json(origin, { error: 'Email utente mancante.' }, 400);
      const { data, error } = await service.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: `${siteUrl}/admin/reset-password.html` } });
      if (error || !data?.properties?.action_link) return json(origin, { error: error?.message || 'Impossibile creare il link di recupero.' }, 400);
      return json(origin, { ok: true, email, action_link: data.properties.action_link, prepared_by: admin.user_id });
    }

    if (body.action === 'invite-user') {
      const email = String(body.email || '').trim().toLowerCase();
      const firstName = String(body.first_name || '').trim().slice(0, 150);
      const lastName = String(body.last_name || '').trim().slice(0, 150);
      const role = body.role === 'ADMIN' ? 'ADMIN' : body.role === 'EDITOR' ? 'EDITOR' : null;
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !firstName || !lastName || !role) {
        return json(origin, { error: 'Inserisci un indirizzo email valido, nome, cognome e un ruolo consentito.' }, 400);
      }

      // Check duplicates as the authenticated admin so the query obeys the
      // existing SELECT grant and RLS policy instead of depending on service
      // key bypass behavior for the profiles table.
      const { data: existingProfile, error: profileLookupError } = await caller.from('profiles')
        .select('user_id').eq('email', email).maybeSingle();
      if (profileLookupError) {
        console.error('Admin invitation profile lookup failed:', profileLookupError.code, profileLookupError.message);
        return json(origin, { error: `Supabase non ha potuto controllare il registro utenti (${profileLookupError.code || 'errore database'}). Verifica i permessi di lettura profili per gli admin attivi.` }, 500);
      }
      if (existingProfile) return json(origin, { error: 'Questa email è già associata a un utente.' }, 409);
      const existingAuthUser = await findAuthUserByEmail(email);
      const linkType = existingAuthUser ? 'recovery' : 'invite';
      if (existingAuthUser) {
        const { error } = await service.auth.admin.updateUserById(existingAuthUser.id, {
          user_metadata: { ...existingAuthUser.user_metadata, first_name: firstName, last_name: lastName }
        });
        if (error) return json(origin, { error: `L’account Auth esiste già ma non è possibile aggiornarne i dati: ${error.message}` }, 400);
      }

      const { data, error } = await service.auth.admin.generateLink({
        type: linkType,
        email,
        options: { data: { first_name: firstName, last_name: lastName }, redirectTo: `${siteUrl}/admin/reset-password.html` }
      });
      if (error || !data?.user || !data?.properties?.action_link) {
        const detail = error?.message || 'Supabase non ha restituito un link valido.';
        return json(origin, { error: `Impossibile preparare il link per ${email}: ${detail}` }, 400);
      }

      const { error: profileInsertError } = await caller.from('profiles').insert({
        user_id: data.user.id,
        email,
        first_name: firstName,
        last_name: lastName,
        role,
        user_status: 'ACTIVE'
      });
      if (profileInsertError) {
        if (!existingAuthUser) {
          const { error: rollbackError } = await service.auth.admin.deleteUser(data.user.id);
          if (rollbackError) console.error('Could not roll back newly created Auth user after profile insert failure:', rollbackError.message);
        }
        if (profileInsertError.code === '23505') {
          return json(origin, { error: 'Questa email è stata appena associata a un utente. Aggiorna la pagina e controlla la lista Utenti.' }, 409);
        }
        console.error('Admin invitation profile insert failed:', profileInsertError.code, profileInsertError.message);
        return json(origin, { error: `Supabase ha preparato l’account ma non ha potuto salvare il profilo (${profileInsertError.code || 'errore database'}). Verifica i permessi RLS degli admin attivi. Dettaglio: ${profileInsertError.message}` }, 500);
      }

      const displayRole = role === 'ADMIN' ? 'Admin' : 'Editor';
      const emailSent = await sendMail(
        [email],
        existingAuthUser ? 'Imposta una nuova password — Villa San Remigio' : 'Invito al catalogo botanico — Villa San Remigio',
        `<p>Ciao ${html(firstName)} ${html(lastName)},</p><p>${existingAuthUser ? 'Il tuo accesso al catalogo botanico di Villa San Remigio è stato predisposto.' : 'Sei stato invitato al catalogo botanico di Villa San Remigio.'}</p><p><a href="${html(data.properties.action_link)}">${existingAuthUser ? 'Imposta la password' : 'Accetta l’invito e imposta la password'}</a></p><p>Ruolo assegnato: ${displayRole}.</p>`
      );
      return json(origin, {
        ok: true,
        user_id: data.user.id,
        email,
        first_name: firstName,
        last_name: lastName,
        role,
        profile_created: true,
        link_type: linkType,
        email_sent: emailSent,
        action_link: emailSent ? null : data.properties.action_link,
        invited_by: admin.user_id
      });
    }

    return json(origin, { error: 'Unknown action.' }, 400);
  } catch (error) {
    return json(origin, { error: error instanceof Error ? error.message : 'Unexpected error.' }, 500);
  }
});
