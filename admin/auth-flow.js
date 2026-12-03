import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const config = window.VSR_SUPABASE_CONFIG || {};
const adminEmail = config.accessRequestEmail || 'vsanremigio@gmail.com';
const client = config.url && config.publishableKey ? createClient(config.url, config.publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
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
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError || !session) return show('Il link non è valido o è scaduto. Richiedi un nuovo recupero agli Admin.');
  const { error } = await client.auth.updateUser({ password: data.password });
  if (error) return show(error.message);
  form.hidden = true; show('Password aggiornata. Ora puoi accedere al catalogo.', true);
});
