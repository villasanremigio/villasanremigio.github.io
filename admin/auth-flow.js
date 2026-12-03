import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const config = window.VSR_SUPABASE_CONFIG || {};
const adminEmail = config.accessRequestEmail || 'vsanremigio@gmail.com';
// Recovery links are processed explicitly on reset-password.html. This avoids
// relying on an implicit redirect parser and lets that page validate the link
// type before showing the password form.
const client = config.url && config.publishableKey ? createClient(config.url, config.publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null;
const $ = selector => document.querySelector(selector);
function show(message, success = false) { const box = $('#request-message'); if (!box) return; box.hidden = false; box.classList.toggle('success', success); box.textContent = message; }
function openAdminEmail(subject, body) {
  const query = new URLSearchParams({ view: 'cm', fs: '1', to: adminEmail, su: subject, body });
  const url = `https://mail.google.com/mail/?${query}`;
  const popup = window.open(url, '_blank');
  if (popup) popup.opener = null;
  return { url, opened: Boolean(popup) };
}
function showEmailDraft(form, result) {
  form.hidden = true;
  const box = $('#request-message');
  box.hidden = false;
  box.classList.add('success');
  box.replaceChildren(document.createTextNode(result.opened
    ? 'Gmail ha aperto il messaggio indirizzato agli Admin. Controlla i dati e premi Invia per completare la richiesta.'
    : 'Il browser ha bloccato l’apertura automatica. Apri Gmail con il messaggio già preparato e premi Invia: '));
  if (!result.opened) {
    const link = document.createElement('a');
    link.href = result.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Apri Gmail';
    box.append(link);
  }
}
function unavailable() { show('Gmail non è stato aperto. Riprova oppure contatta gli Admin direttamente.'); }

$('#access-request-form')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
  const result = openAdminEmail(`Richiesta di accesso al catalogo — ${data.first_name} ${data.last_name}`, `Buongiorno,\n\nvorrei richiedere l’accesso all’area riservata del catalogo botanico di Villa San Remigio.\n\nNome: ${data.first_name}\nCognome: ${data.last_name}\nEmail: ${data.email}\nInformazioni aggiuntive: ${data.message || '—'}\n\nGrazie.`);
  if (!result.opened && !result.url) return unavailable();
  showEmailDraft(form, result);
});

$('#recovery-request-form')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
  const result = openAdminEmail('Richiesta di recupero password — Villa San Remigio', `Buongiorno,\n\nho dimenticato la password del mio account del catalogo botanico e chiedo agli Admin di verificare la mia utenza e preparare un link Supabase di recupero, diverso dall’invito iniziale.\n\nEmail dell’account: ${data.email}\n\nGrazie.`);
  if (!result.opened && !result.url) return unavailable();
  showEmailDraft(form, result);
});

$('#new-password-form')?.addEventListener('submit', async event => {
  event.preventDefault(); if (!client) return unavailable();
  const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
  if (data.password !== data.confirm_password) return show('Le password non coincidono.');
  if (data.password.length < 12 || !/[a-z]/.test(data.password) || !/[A-Z]/.test(data.password) || !/[0-9]/.test(data.password)) return show('Usa almeno 12 caratteri, includendo una lettera maiuscola, una minuscola e un numero.');
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError || !session || !window.vsrPasswordLinkVerified) return show('Il link non è valido o è scaduto. Chiedi agli Admin di preparare un nuovo link.');
  const { error } = await client.auth.updateUser({ password: data.password });
  if (error) return show('Supabase non ha accettato la nuova password. Controlla i requisiti e riprova.');
  await client.auth.signOut({ scope: 'local' });
  form.hidden = true; show('Password aggiornata. Ora puoi accedere con la nuova password.', true);
});

async function prepareRecoveryPage() {
  const form = $('#new-password-form');
  if (!form) return;
  form.hidden = true;
  if (!client) return show('Il servizio di accesso non è disponibile. Riprova più tardi.');

  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const type = query.get('type') || hash.get('type') || (query.has('code') ? 'recovery' : '');
  if (query.has('error') || hash.has('error')) return show('Il link di recupero non è valido o è scaduto. Chiedi agli Admin di crearne uno nuovo.');

  let verified = false;
  try {
    // Both first-time invitations and password resets land here, but only
    // Supabase-issued invite/recovery links are accepted.
    if (!['recovery', 'invite'].includes(type)) throw new Error('invalid_link');
    if (query.get('token_hash')) {
      const { data, error } = await client.auth.verifyOtp({ token_hash: query.get('token_hash'), type });
      if (error || !data.session) throw error || new Error('invalid_link');
      verified = true;
    } else if (query.get('code')) {
      const { data, error } = await client.auth.exchangeCodeForSession(query.get('code'));
      if (error || !data.session) throw error || new Error('invalid_link');
      verified = true;
    } else if (hash.get('access_token') && hash.get('refresh_token')) {
      const { data, error } = await client.auth.setSession({ access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token') });
      if (error || !data.session) throw error || new Error('invalid_link');
      verified = true;
    }
    if (!verified) throw new Error('invalid_link');
    const { data: { session }, error } = await client.auth.getSession();
    if (error || !session) throw error || new Error('invalid_link');
    window.vsrPasswordLinkVerified = true;
    // Remove one-time credentials from the visible URL and browser history.
    window.history.replaceState(null, document.title, window.location.pathname);
    form.hidden = false;
    show(type === 'invite' ? 'Invito verificato. Scegli la password per attivare il tuo account.' : 'Link verificato. Scegli una nuova password per il tuo account.', true);
  } catch {
    show('Il link di recupero non è valido, è già stato usato o è scaduto. Chiedi agli Admin di crearne uno nuovo.');
  }
}

prepareRecoveryPage();
