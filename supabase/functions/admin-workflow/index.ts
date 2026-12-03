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
  const { data: profile, error: profileError } = await service.from('profiles').select('user_id,first_name,last_name,email,role,user_status').eq('user_id', user.id).maybeSingle();
  if (profileError || !profile || profile.role !== 'ADMIN' || profile.user_status !== 'ACTIVE') throw new Error('Active Admin access is required.');
  return profile;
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

    if (body.action === 'submit-request') {
      if (body.website) return json(origin, { ok: true }); // honeypot
      const requestType = body.request_type === 'RECOVERY' ? 'RECOVERY' : 'ACCESS';
      const { data: requestId, error } = await service.rpc('submit_access_request', {
        p_request_type: requestType,
        p_first_name: String(body.first_name || '').slice(0, 150),
        p_last_name: String(body.last_name || '').slice(0, 150),
        p_requester_email: String(body.email || '').trim().toLowerCase().slice(0, 320),
        p_message: String(body.message || '').slice(0, 1000)
      });
      if (error) return json(origin, { error: error.message }, 400);
      const { data: admins } = await service.from('profiles').select('email').eq('role', 'ADMIN').eq('user_status', 'ACTIVE');
      const destinations = [...new Set((admins || []).map(admin => admin.email).filter(Boolean))];
      const firstName = html(String(body.first_name || ''));
      const lastName = html(String(body.last_name || ''));
      const email = html(String(body.email || '').trim().toLowerCase());
      const message = html(String(body.message || '')).replace(/\n/g, '<br>');
      let notified = false;
      if (destinations.length && resendKey && fromAddress) {
        notified = await sendMail(destinations,
          requestType === 'ACCESS' ? 'Nuova richiesta di accesso' : 'Richiesta di recupero password',
          `<h2>${requestType === 'ACCESS' ? 'Richiesta di accesso' : 'Richiesta di recupero password'}</h2><p><b>Nome:</b> ${firstName} ${lastName}</p><p><b>Email:</b> ${email}</p><p><b>Dettagli:</b> ${message || '—'}</p><p>Apri la sezione Richieste nella console amministrativa per gestire la richiesta.</p>`
        );
      }
      return json(origin, { ok: true, request_id: requestId, notified });
    }

    const admin = await requireAdmin(request);
    const bearerToken = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    const publishableKey = request.headers.get('apikey');
    if (!bearerToken || !publishableKey) return json(origin, { error: 'Sessione admin non valida. Esci e accedi di nuovo.' }, 401);
    const adminClient = createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${bearerToken}` } }
    });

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
      const role = body.role === 'ADMIN' ? 'ADMIN' : 'EDITOR';
      if (!email || !firstName || !lastName) return json(origin, { error: 'Nome, cognome ed email sono obbligatori.' }, 400);
      const { data: existingProfile, error: profileLookupError } = await service.from('profiles').select('user_id').eq('email', email).maybeSingle();
      if (profileLookupError) return json(origin, { error: 'Impossibile verificare l’email nel registro utenti.' }, 500);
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

      const { error: insertError } = await adminClient.from('profiles').insert({
        user_id: data.user.id,
        email,
        first_name: firstName,
        last_name: lastName,
        role,
        user_status: 'ACTIVE'
      });
      if (insertError) {
        if (!existingAuthUser) await service.auth.admin.deleteUser(data.user.id);
        const detail = insertError.code === '23505'
          ? 'Questa email o questo account è già associato a un profilo.'
          : insertError.message;
        return json(origin, { error: `L’account Auth è stato verificato, ma non è stato possibile creare il profilo: ${detail}` }, 400);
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

    if (body.action === 'send-recovery') {
      const { data: accessRequest, error: requestError } = await service.from('access_requests').select('*').eq('request_id', body.request_id).eq('request_type', 'RECOVERY').eq('request_status', 'PENDING').maybeSingle();
      if (requestError || !accessRequest) return json(origin, { error: 'La richiesta non è più in attesa.' }, 404);
      const { data, error } = await service.auth.admin.generateLink({ type: 'recovery', email: accessRequest.requester_email, options: { redirectTo: `${siteUrl}/admin/reset-password.html` } });
      if (error || !data?.properties?.action_link) return json(origin, { error: error?.message || 'Impossibile generare il link di recupero.' }, 400);
      const emailSent = await sendMail([accessRequest.requester_email], 'Recupero password — Villa San Remigio', `<p>È stato autorizzato il recupero del tuo accesso.</p><p><a href="${html(data.properties.action_link)}">Imposta una nuova password</a></p><p>Se non hai richiesto il recupero, ignora questo messaggio.</p>`);
      await service.from('access_requests').update({ request_status: 'COMPLETED', handled_at: new Date().toISOString(), handled_by: admin.user_id }).eq('request_id', accessRequest.request_id);
      return json(origin, { ok: true, email_sent: emailSent, email: accessRequest.requester_email, action_link: emailSent ? null : data.properties.action_link });
    }

    if (body.action === 'decline-request') {
      const { error } = await service.from('access_requests').update({ request_status: 'DECLINED', handled_at: new Date().toISOString(), handled_by: admin.user_id }).eq('request_id', body.request_id).eq('request_status', 'PENDING');
      if (error) return json(origin, { error: error.message }, 400);
      return json(origin, { ok: true });
    }

    return json(origin, { error: 'Unknown action.' }, 400);
  } catch (error) {
    return json(origin, { error: error instanceof Error ? error.message : 'Unexpected error.' }, 500);
  }
});
