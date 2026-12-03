import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const config = window.VSR_SUPABASE_CONFIG || {};
const adminEmail = config.accessRequestEmail || 'vsanremigio@gmail.com';
const client = config.url && config.publishableKey ? createClient(config.url, config.publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
const $ = selector => document.querySelector(selector);
function show(message, success = false) { const box = $('#request-message'); if (!box) return; box.hidden = false; box.classList.toggle('success', success); box.textContent = message; }
function openAdminEmail(subject, body) { const query = new URLSearchParams({ view: 'cm', fs: '1', to: adminEmail, su: subject, body }); window.open(`https://mail.google.com/mail/?${query}`, '_blank', 'noopener,noreferrer'); }
function unavailable() { show('La solicitud no se ha guardado en la consola porque la conexión Supabase no está configurada. Gmail está abierto con el mensaje: revísalo y pulsa Invia.'); }

$('#access-request-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
  openAdminEmail(`Richiesta di accesso al catalogo — ${data.first_name} ${data.last_name}`, `Buongiorno,\n\nvorrei richiedere l’accesso all’area riservata del catalogo botanico di Villa San Remigio.\n\nNome: ${data.first_name}\nCognome: ${data.last_name}\nEmail: ${data.email}\nInformazioni aggiuntive: ${data.message || '—'}\n\nGrazie.`);
  if (!client) return unavailable();
  const { data: result, error } = await client.functions.invoke('admin-workflow', { body: { action: 'submit-request', request_type: 'ACCESS', ...data } });
  if (error || result?.error) return show(result?.error || 'No se pudo enviar la solicitud.');
  form.hidden = true;
  show(result?.notified ? 'Richiesta registrata e notificata agli Admin.' : 'Richiesta registrata. Gli Admin la vedranno nella console e potranno risponderti; non è stata inviata un’email automatica.', true);
});

$('#recovery-request-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
  openAdminEmail('Richiesta di recupero password — Villa San Remigio', `Buongiorno,\n\nho dimenticato la password del mio account del catalogo botanico e chiedo agli Admin di verificare la mia utenza e preparare un link Supabase di recupero, diverso dall’invito iniziale.\n\nEmail dell’account: ${data.email}\n\nGrazie.`);
  if (!client) return unavailable();
  const { data: result, error } = await client.functions.invoke('admin-workflow', { body: { action: 'submit-request', request_type: 'RECOVERY', ...data } });
  if (error || result?.error) return show(result?.error || 'No se pudo enviar la solicitud.');
  form.hidden = true;
  show(result?.notified ? 'Richiesta registrata e notificata agli Admin. Ti invieranno il link dopo l’approvazione.' : 'Richiesta registrata. Gli Admin la vedranno nella console e potranno preparare un link da inviarti manualmente.', true);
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
