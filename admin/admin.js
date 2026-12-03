import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const loginView = $('#login-view');
const appView = $('#app-view');
const pageContent = $('#page-content');
const modalRoot = $('#modal-root');
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const label = value => ({ DRAFT: 'Bozza', PUBLISHED: 'Pubblicata', ARCHIVED: 'Archiviata', ACTIVE: 'Attiva', INACTIVE: 'Inattiva', PENDING: 'In attesa', COMPLETED: 'Completata', DECLINED: 'Rifiutata', ADMIN: 'Admin', EDITOR: 'Editor', EXCELLENT: 'Eccellente', GOOD: 'Buona', FAIR: 'Discreta', POOR: 'Scarsa', DEAD: 'Morta', UNKNOWN: 'Non specificata', CREATE: 'Creazione', UPDATE: 'Modifica', ROLE_CHANGE: 'Cambio ruolo', PLANT: 'Pianta', SPECIES: 'Specie', USER: 'Utente' }[value] || value || '—');
const statusClass = value => `status-${String(value || '').toLowerCase()}`;

let client = null;
let currentUser = null;
let currentProfile = null;
let currentPage = 'overview';
let plants = [];
let species = [];
let profiles = [];
let logs = [];
let accessRequests = [];
let pageSearch = '';
let pageFilter = 'ALL';
const pageNames = { overview: 'Panoramica', plants: 'Piante', species: 'Specie', team: 'Utenti', requests: 'Richieste', activity: 'Registro attività' };

const plantFields = [
  { name: 'species_id', title: 'Specie associata', type: 'select', options: () => species.map(item => [item.species_id, `${item.scientific_name} · ${item.species_code}${item.species_status === 'INACTIVE' ? ' · inattiva' : ''}`]), full: true },
  { name: 'description', title: 'Descrizione', type: 'textarea', full: true },
  { name: 'latitude', title: 'Latitudine', type: 'number', step: '0.000001' }, { name: 'longitude', title: 'Longitudine', type: 'number', step: '0.000001' },
  { name: 'height_m', title: 'Altezza (m)', type: 'number', step: '0.01' }, { name: 'dbh_cm', title: 'Diametro a petto d’uomo (cm)', type: 'number', step: '0.01' },
  { name: 'trunk_circumference_cm', title: 'Circonferenza del tronco (cm)', type: 'number', step: '0.01' }, { name: 'crown_base_height_m', title: 'Altezza inizio chioma (m)', type: 'number', step: '0.01' },
  { name: 'condition', title: 'Condizione', type: 'select', options: [['EXCELLENT','Eccellente'],['GOOD','Buona'],['FAIR','Discreta'],['POOR','Scarsa'],['DEAD','Morta'],['UNKNOWN','Non specificata']] },
  { name: 'census_date', title: 'Data censimento', type: 'date' },
  { name: 'notes', title: 'Note interne', type: 'textarea', full: true, help: 'Visibili solo agli utenti autenticati.' },
  { name: 'publication_status', title: 'Stato pubblicazione', type: 'select', options: [['DRAFT','Bozza'],['PUBLISHED','Pubblicata'],['ARCHIVED','Archiviata']] },
  { name: 'is_public', title: 'Visibile al pubblico', type: 'select', options: [['false','No'],['true','Sì']] }
];
const speciesFields = [
  { name: 'scientific_name', title: 'Nome scientifico', required: true }, { name: 'scientific_author', title: 'Autore botanico' },
  { name: 'common_name_it', title: 'Nome comune italiano' }, { name: 'common_name_en', title: 'Nome comune inglese' },
  { name: 'family_name', title: 'Famiglia' }, { name: 'genus_name', title: 'Genere' }, { name: 'order_name', title: 'Ordine' }, { name: 'tribe_name', title: 'Tribù' },
  { name: 'growth_form', title: 'Forma biologica', type: 'select', options: [['TREE','Albero'],['SHRUB','Arbusto'],['HERB','Erbacea'],['CLIMBER','Rampicante'],['PALM','Palma'],['OTHER','Altro']] },
  { name: 'foliage_type', title: 'Fogliame', type: 'select', options: [['EVERGREEN','Sempreverde'],['DECIDUOUS','Deciduo'],['SEMI_EVERGREEN','Semisempreverde'],['UNKNOWN','Non specificato']] },
  { name: 'flowering_period', title: 'Periodo di fioritura' }, { name: 'typical_height_min_m', title: 'Altezza minima tipica (m)', type: 'number', step: '0.01' }, { name: 'typical_height_max_m', title: 'Altezza massima tipica (m)', type: 'number', step: '0.01' },
  { name: 'origin', title: 'Origine' }, { name: 'distribution_status', title: 'Distribuzione', type: 'select', options: [['ENDEMIC','Endemica'],['NATIVE','Autoctona'],['NON_NATIVE','Alloctona'],['UNKNOWN','Non specificata']] },
  { name: 'distribution_area', title: 'Area di distribuzione' }, { name: 'invasive_status', title: 'Stato invasività', type: 'select', options: [['INVASIVE','Invasiva'],['NOT_INVASIVE','Non invasiva'],['UNKNOWN','Non specificato']] },
  { name: 'conservation_status', title: 'Stato di conservazione', type: 'select', options: ['NE','DD','LC','NT','VU','EN','CR','EW','EX'].map(code => [code, code]) },
  { name: 'protection_level', title: 'Livello di protezione' },
  { name: 'description_it', title: 'Descrizione (italiano)', type: 'textarea', full: true }, { name: 'description_en', title: 'Descrizione (inglese)', type: 'textarea', full: true },
  { name: 'etymology', title: 'Etimologia', type: 'textarea', full: true }, { name: 'habitat', title: 'Habitat', type: 'textarea', full: true }, { name: 'uses', title: 'Usi', type: 'textarea', full: true },
  { name: 'conservation_source', title: 'Fonte conservazione' }, { name: 'acta_plantarum_url', title: 'Link Acta Plantarum', type: 'url' },
  { name: 'species_status', title: 'Stato scheda', type: 'select', options: [['DRAFT','Bozza'],['ACTIVE','Attiva'],['INACTIVE','Inattiva']] }
];

function showLogin(message = '') {
  loginView.hidden = false; appView.hidden = true;
  if (message) { const box = $('#login-message'); box.hidden = false; box.textContent = message; }
}
function toast(message, error = false) {
  const item = document.createElement('div'); item.className = `toast${error ? ' error' : ''}`; item.textContent = message; $('#toast-region').append(item); setTimeout(() => item.remove(), 3500);
}
function setBusy(button, busy, text = 'Salvataggio…') {
  if (!button) return;
  if (busy) { button.dataset.originalText = button.innerHTML; button.disabled = true; button.textContent = text; }
  else { button.disabled = false; button.innerHTML = button.dataset.originalText || button.innerHTML; }
}
function fail(error) { console.error(error); toast(error?.message || 'Operazione non riuscita.', true); }
async function functionError(error) {
  const response = error?.context;
  if (response && typeof response.clone === 'function') {
    try {
      const body = await response.clone().json();
      if (body?.error) return new Error(body.error);
    } catch { /* fall back to the Functions client message */ }
  }
  return new Error(error?.message || 'Impossibile completare l’operazione. Riprova o controlla il deployment della funzione Supabase.');
}

async function connectAndLogin(event) {
  event.preventDefault();
  const button = $('button[type="submit"]', event.currentTarget); setBusy(button, true, 'Accesso…');
  const { url, publishableKey } = window.VSR_SUPABASE_CONFIG || {};
  if (!url || !publishableKey) {
    $('#login-message').hidden = false;
    $('#login-message').textContent = 'L’accesso non è ancora configurato per questo sito. Contatta chi gestisce il catalogo.';
    setBusy(button, false);
    return;
  }
  const email = $('#login-email').value.trim().toLowerCase();
  const password = $('#login-password').value;
  try {
    client = createClient(url, publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    localStorage.setItem('vsr-project-url', url);
    const { error } = await client.auth.signInWithPassword({ email, password }); if (error) throw error;
    await startApp();
  } catch (error) { $('#login-message').hidden = false; $('#login-message').textContent = error.message || 'Impossibile accedere.'; }
  finally { setBusy(button, false); }
}

async function startApp() {
  const { data: { user }, error } = await client.auth.getUser(); if (error || !user) throw error || new Error('Sessione non valida.');
  currentUser = user;
  const { data: profile, error: profileError } = await client.from('profiles').select('*').eq('user_id', user.id).maybeSingle();
  if (profileError) throw profileError;
  if (!profile || profile.user_status !== 'ACTIVE') { await client.auth.signOut(); throw new Error('Il tuo profilo non è attivo. Contatta un amministratore.'); }
  currentProfile = profile;
  loginView.hidden = true; appView.hidden = false;
  const fullName = `${profile.first_name} ${profile.last_name}`.trim();
  $('#user-name').textContent = fullName || profile.email; $('#user-role').textContent = label(profile.role); $('#user-avatar').textContent = `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase() || 'V';
  $$('.admin-only').forEach(item => item.hidden = profile.role !== 'ADMIN');
  await loadData(); renderPage();
  const pendingRequests=accessRequests.filter(request=>request.request_status==='PENDING').length;
  if(profile.role==='ADMIN'&&pendingRequests)toast(`${pendingRequests} ${pendingRequests===1?'richiesta in attesa':'richieste in attesa'} da esaminare.`);
}

async function loadData() {
  const requests = [client.from('plants').select('*').order('plant_code'), client.from('species').select('*').order('scientific_name')];
  if (currentProfile?.role === 'ADMIN') requests.push(client.from('profiles').select('*').order('last_name'), client.from('logs').select('*').order('changed_at', { ascending: false }).limit(500), client.from('access_requests').select('*').order('created_at', { ascending: false }).limit(500));
  const results = await Promise.all(requests);
  results.forEach(result => { if (result.error) throw result.error; });
  plants = results[0].data || []; species = results[1].data || []; profiles = results[2]?.data || []; logs = results[3]?.data || []; accessRequests = results[4]?.data || [];
  $('#plant-nav-count').textContent = plants.length; $('#species-nav-count').textContent = species.length;
  const pendingCount = accessRequests.filter(request => request.request_status === 'PENDING').length;
  if ($('#request-nav-count')) $('#request-nav-count').textContent = pendingCount;
}

function go(page) {
  currentPage = page; pageSearch = ''; pageFilter = 'ALL';
  $$('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.page === page));
  $('#breadcrumb-page').textContent = pageNames[page] || pageNames.overview;
  $('#sidebar').classList.remove('open'); $('.mobile-overlay')?.classList.remove('visible');
  renderPage();
}
function renderPage() {
  if (!pageContent) return;
  ({ overview: renderOverview, plants: renderPlants, species: renderSpecies, team: renderTeam, requests: renderRequests, activity: renderActivity }[currentPage] || renderOverview)();
}
function heading(kicker, title, description, actions = '') {
  return `<div class="page-heading"><div><div class="kicker">${kicker}</div><h1>${title}</h1><p>${description}</p></div><div class="heading-actions">${actions}</div></div>`;
}
function stat(title, value, note, icon) { return `<article class="stat-card"><div class="stat-top"><span>${title}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></article>`; }
function recentActivity(limit = 6) {
  if (!logs.length) return `<div class="empty-state"><strong>Nessuna attività</strong>Le modifiche appariranno qui.</div>`;
  return `<div class="activity-list">${logs.slice(0, limit).map(log => activityRow(log)).join('')}</div>`;
}
function activityRow(log) {
  const actor = profiles.find(profile => profile.user_id === log.changed_by);
  const who = actor ? `${actor.first_name} ${actor.last_name}` : 'Admin';
  const subject = log.entity_type === 'PLANT' ? `pianta ${plantCode(log.record_id)}` : log.entity_type === 'SPECIES' ? `scheda specie ${speciesCode(log.record_id)}` : 'profilo utente';
  const action = log.action === 'CREATE' ? 'ha creato' : log.action === 'ROLE_CHANGE' ? 'ha aggiornato il ruolo di' : log.action === 'ARCHIVED' ? 'ha archiviato' : 'ha modificato';
  const when = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(log.changed_at));
  return `<div class="activity-row"><span class="activity-mark">${log.action === 'CREATE' ? '+' : log.action === 'ARCHIVED' ? '−' : '↻'}</span><div class="activity-text"><strong>${escapeHtml(who)}</strong> ${action} ${escapeHtml(subject)}${log.field_name ? ` · ${escapeHtml(label(log.field_name))}` : ''}<div class="activity-meta">${when}</div></div></div>`;
}
function plantCode(id) { return plants.find(item => item.plant_id === id)?.plant_code || 'pianta'; }
function speciesCode(id) { return species.find(item => item.species_id === id)?.species_code || 'specie'; }

function renderOverview() {
  const published = plants.filter(plant => plant.publication_status === 'PUBLISHED').length;
  const drafts = plants.filter(plant => plant.publication_status === 'DRAFT').length;
  const activeSpecies = species.filter(item => item.species_status === 'ACTIVE').length;
  const title = currentProfile.first_name ? `Buongiorno, ${escapeHtml(currentProfile.first_name)}` : 'Benvenuto';
  pageContent.innerHTML = `${heading('IL TUO PARCO, IN UN UNICO SPAZIO', title, 'Panoramica aggiornata del catalogo botanico.')}
    <section class="stats-grid">${stat('Piante censite', plants.length, `${published} pubblicate`, '♧')}${stat('Schede da completare', drafts, 'Piante in bozza', '◷')}${stat('Specie attive', activeSpecies, `su ${species.length} schede totali`, '❋')}${stat('Visibili al pubblico', plants.filter(item => item.is_public && item.publication_status === 'PUBLISHED').length, 'Schede pubblicate online', '◎')}</section>
    <section class="overview-grid"><article class="panel"><div class="panel-head"><h2>Attività recente</h2>${currentProfile.role === 'ADMIN' ? '<a href="#" data-goto="activity">Tutto il registro →</a>' : ''}</div>${recentActivity(7)}</article><article class="panel welcome-panel"><div class="kicker">COLLEZIONE BOTANICA</div><h2>Un patrimonio da custodire.</h2><p>Gestisci le piante censite e le informazioni botaniche che raccontano il parco di Villa San Remigio.</p><div class="welcome-chip">${plants.length} piante · ${activeSpecies} specie attive</div></article></section>`;
  $$('[data-goto]', pageContent).forEach(item => item.addEventListener('click', event => { event.preventDefault(); go(item.dataset.goto); }));
}

function statusPill(value) { return `<span class="status-pill ${statusClass(value)}">${escapeHtml(label(value))}</span>`; }
function filterOptions(type) {
  const values = type === 'plant' ? [['ALL','Tutti gli stati'],['DRAFT','Bozza'],['PUBLISHED','Pubblicata'],['ARCHIVED','Archiviata']] : [['ALL','Tutti gli stati'],['DRAFT','Bozza'],['ACTIVE','Attiva'],['INACTIVE','Inattiva']];
  return values.map(([value, name]) => `<option value="${value}" ${pageFilter === value ? 'selected' : ''}>${name}</option>`).join('');
}
function renderPlants() {
  pageContent.innerHTML = `${heading('INVENTARIO DEL PARCO', 'Piante', 'Consulta e aggiorna le piante censite.', '<button class="button primary" data-action="create">＋ Creare nuova</button>')}
    <div class="toolbar"><div class="search-wrap"><input id="record-search" type="search" value="${escapeHtml(pageSearch)}" placeholder="Cerca per codice o specie…" aria-label="Cerca piante"></div><select id="species-filter" aria-label="Filtra per specie"><option value="ALL">Tutte le specie</option>${species.map(item=>`<option value="${item.species_id}">${escapeHtml(item.common_name_it || item.scientific_name)}</option>`).join('')}</select><select id="condition-filter" aria-label="Filtra per condizione"><option value="ALL">Tutte le condizioni</option>${[['EXCELLENT','Eccellente'],['GOOD','Buona'],['FAIR','Discreta'],['POOR','Scarsa'],['DEAD','Morta'],['UNKNOWN','Non specificata']].map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select><select id="status-filter" aria-label="Filtra per stato">${filterOptions('plant')}</select><span class="result-count" id="result-count"></span></div><div id="records-table"></div>`;
  $$('[data-action="create"]', pageContent).forEach(button => button.addEventListener('click', () => openRecordForm('plant')));
  $('#record-search').addEventListener('input', event => { pageSearch = event.target.value; renderPlantRows(); });
  ['species-filter','condition-filter'].forEach(id=>$('#'+id).addEventListener('change',renderPlantRows));
  $('#status-filter').addEventListener('change', event => { pageFilter = event.target.value; renderPlantRows(); }); renderPlantRows();
}
function renderPlantRows() {
  const query = pageSearch.toLocaleLowerCase('it');
  const rows = plants.filter(plant => {
    const taxon = species.find(item => item.species_id === plant.species_id);
    return (pageFilter === 'ALL' || plant.publication_status === pageFilter) && ($('#species-filter')?.value === 'ALL' || plant.species_id === $('#species-filter')?.value) && ($('#condition-filter')?.value === 'ALL' || plant.condition === $('#condition-filter')?.value) && `${plant.plant_code} ${taxon?.scientific_name || ''} ${taxon?.common_name_it || ''}`.toLocaleLowerCase('it').includes(query);
  });
  $('#result-count').textContent = `${rows.length} ${rows.length === 1 ? 'risultato' : 'risultati'}`;
  if (!rows.length) { $('#records-table').innerHTML = `<div class="table-card empty-state"><strong>Nessuna pianta trovata</strong>Prova a cambiare i filtri di ricerca.</div>`; return; }
  $('#records-table').innerHTML = `<div class="table-card"><div class="table-scroll"><table><thead><tr><th>PLANT CODE</th><th>SPECIE ASSOCIATA</th><th>CONDITION</th><th aria-label="Visibilità"></th><th></th></tr></thead><tbody>${rows.map(plant => { const taxon = species.find(item => item.species_id === plant.species_id); return `<tr><td><strong class="record-name">${escapeHtml(plant.plant_code)}</strong></td><td>${escapeHtml(taxon?.common_name_it || '—')}</td><td>${statusPill(plant.condition || 'UNKNOWN')}</td><td><button class="icon-button visibility-toggle ${plant.is_public?'is-public':'is-private'}" data-toggle-plant="${plant.plant_id}" aria-label="${plant.is_public?'Rendi privata':'Rendi pubblica'}" title="${plant.is_public?'Pubblica':'Privata'}">${plant.is_public?'◎':'◉̸'}</button></td><td><button class="icon-button" data-edit="${plant.plant_id}" aria-label="Modifica pianta" title="Modifica">✎</button></td></tr>`; }).join('')}</tbody></table></div></div>`;
  $$('[data-edit]', $('#records-table')).forEach(button => button.addEventListener('click', () => openRecordForm('plant', button.dataset.edit)));
  $$('[data-toggle-plant]', $('#records-table')).forEach(button => button.addEventListener('click', async () => { const row=plants.find(item=>item.plant_id===button.dataset.togglePlant); if(!row)return; const next=!row.is_public; if(next&&(row.publication_status!=='PUBLISHED'||!species.find(item=>item.species_id===row.species_id&&item.species_status==='ACTIVE'))){toast('Per renderla pubblica, pubblica la pianta e seleziona una specie attiva.',true);return;} const {error}=await client.from('plants').update({is_public:next}).eq('plant_id',row.plant_id); if(error)return fail(error); await loadData();renderPlants();toast(next?'Pianta resa pubblica.':'Pianta resa privata.'); }));
}
function renderSpecies() {
  const canEdit = currentProfile.role === 'ADMIN';
  pageContent.innerHTML = `${heading('ARCHIVIO BOTANICO', 'Specie', 'Gestisci le schede tassonomiche della collezione.', '<button class="button primary" data-action="create">＋ Creare nuova</button>')}
    <div class="toolbar"><div class="search-wrap"><input id="record-search" type="search" value="${escapeHtml(pageSearch)}" placeholder="Cerca per nome, famiglia o codice…" aria-label="Cerca specie"></div><select id="family-filter" aria-label="Filtra per famiglia"><option value="ALL">Tutte le famiglie</option>${[...new Set(species.map(x=>x.family_name).filter(Boolean))].sort().map(x=>`<option>${escapeHtml(x)}</option>`).join('')}</select><select id="status-filter" aria-label="Filtra per stato">${filterOptions('species')}</select><span class="result-count" id="result-count"></span></div><div id="records-table"></div>`;
  $('[data-action="create"]', pageContent)?.addEventListener('click', () => openRecordForm('species'));
  $('#record-search').addEventListener('input', event => { pageSearch = event.target.value; renderSpeciesRows(); });
  $('#family-filter').addEventListener('change',renderSpeciesRows);
  $('#status-filter').addEventListener('change', event => { pageFilter = event.target.value; renderSpeciesRows(); }); renderSpeciesRows();
}
function renderSpeciesRows() {
  const canEdit = currentProfile?.role === 'ADMIN';
  const query = pageSearch.toLocaleLowerCase('it');
  const rows = species.filter(item => (pageFilter === 'ALL' || item.species_status === pageFilter) && ($('#family-filter')?.value==='ALL'||item.family_name===$('#family-filter')?.value) && `${item.species_code} ${item.scientific_name} ${item.common_name_it || ''} ${item.common_name_en || ''} ${item.family_name || ''}`.toLocaleLowerCase('it').includes(query));
  $('#result-count').textContent = `${rows.length} ${rows.length === 1 ? 'risultato' : 'risultati'}`;
  if (!rows.length) { $('#records-table').innerHTML = `<div class="table-card empty-state"><strong>Nessuna specie trovata</strong>Prova a cambiare i filtri di ricerca.</div>`; return; }
  $('#records-table').innerHTML = `<div class="table-card"><div class="table-scroll"><table><thead><tr><th>CODICE</th><th>NOME SCIENTIFICO</th><th>NOME COMUNE</th><th aria-label="Permesso"></th><th></th></tr></thead><tbody>${rows.map(item => `<tr><td><strong class="record-name">${escapeHtml(item.species_code)}</strong></td><td><i>${escapeHtml(item.scientific_name)}</i></td><td>${escapeHtml(item.common_name_it || '—')}</td><td><button class="icon-button permission-toggle ${item.species_status==='ACTIVE'?'is-public':'is-private'}" data-toggle-species="${item.species_id}" aria-label="${item.species_status==='ACTIVE'?'Revoca':'Concedi'} permesso d’uso" title="${item.species_status==='ACTIVE'?'Permesso attivo':'Permesso non attivo'}" ${canEdit?'':'disabled'}>${item.species_status==='ACTIVE'?'🔓':'🔒'}</button></td><td><button class="icon-button" data-edit="${item.species_id}" aria-label="Modifica specie" title="Modifica">✎</button></td></tr>`).join('')}</tbody></table></div></div>`;
  $$('[data-edit]', $('#records-table')).forEach(button => button.addEventListener('click', () => openRecordForm('species', button.dataset.edit)));
  $$('[data-toggle-species]', $('#records-table')).forEach(button=>button.addEventListener('click',async()=>{if(currentProfile.role!=='ADMIN')return;const row=species.find(x=>x.species_id===button.dataset.toggleSpecies);const next=row.species_status==='ACTIVE'?'INACTIVE':'ACTIVE';const {error}=await client.from('species').update({species_status:next}).eq('species_id',row.species_id);if(error)return fail(error);await loadData();renderSpecies();toast(next==='ACTIVE'?'Permesso d’uso attivato.':'Permesso d’uso revocato.');}));
}

function nextCode(records, field, prefix) {
  const max = records.reduce((value, row) => Math.max(value, Number(String(row[field]).slice(1)) || 0), 0);
  if (max >= 9999) throw new Error('Non ci sono altri codici disponibili.');
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}
function buildField(field, record) {
  const value = record?.[field.name] ?? '';
  let control;
  if (field.type === 'textarea') control = `<textarea id="field-${field.name}" name="${field.name}" ${field.required ? 'required' : ''}>${escapeHtml(value)}</textarea>`;
  else if (field.type === 'select') {
    const options = typeof field.options === 'function' ? field.options() : field.options;
    control = `<select id="field-${field.name}" name="${field.name}"><option value="">— Seleziona —</option>${options.map(([val, text]) => `<option value="${escapeHtml(val)}" ${String(value) === String(val) ? 'selected' : ''}>${escapeHtml(text)}</option>`).join('')}</select>`;
  } else control = `<input id="field-${field.name}" name="${field.name}" type="${field.type || 'text'}" value="${escapeHtml(value)}" ${field.type === 'number' ? `step="${field.step || 'any'}"` : ''} ${field.required ? 'required' : ''}>`;
  return `<div class="field${field.full ? ' full-row' : ''}"><label for="field-${field.name}">${field.title}${field.required ? ' *' : ''}${control}${field.help ? `<span class="help">${field.help}</span>` : ''}</label></div>`;
}
function openModal(title, code, body, saveText = 'Salva modifiche') {
  modalRoot.innerHTML = `<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><div class="kicker">${code}</div><h2 id="modal-title">${title}</h2></div><button class="modal-close" aria-label="Chiudi">×</button></header>${body}<footer class="modal-footer"><div class="modal-error" role="alert"></div><div><button type="button" class="button secondary modal-cancel">Annulla</button> <button type="submit" form="record-form" class="button primary modal-save">${saveText}</button></div></footer></section></div>`;
  $('.modal-close', modalRoot).addEventListener('click', closeModal); $('.modal-cancel', modalRoot).addEventListener('click', closeModal);
  $('.modal-backdrop', modalRoot).addEventListener('click', event => { if (event.target === event.currentTarget) closeModal(); });
  document.addEventListener('keydown', escapeModal, { once: true });
  // Put keyboard focus inside the modal so Enter/Tab work predictably for all users.
  $('.modal input, .modal select, .modal button', modalRoot)?.focus();
}
function escapeModal(event) { if (event.key === 'Escape') closeModal(); }
function closeModal() { modalRoot.innerHTML = ''; }
function formValues(fields, form) {
  const values = {};
  for (const field of fields) {
    const raw = new FormData(form).get(field.name);
    if (raw === null) continue;
    if (field.type === 'number') values[field.name] = raw.trim() === '' ? null : Number(raw);
    else if (field.name === 'is_public') values[field.name] = raw === 'true';
    else values[field.name] = raw.trim() === '' ? null : raw.trim();
  }
  if (values.publication_status !== 'PUBLISHED') values.is_public = false;
  return values;
}
async function openRecordForm(type, id = null) {
  const isPlant = type === 'plant';
  const source = isPlant ? plants : species;
  const record = id ? source.find(item => (isPlant ? item.plant_id : item.species_id) === id) : null;
  const isNew = !record;
  const editable = isPlant || currentProfile.role === 'ADMIN' || (type === 'species' && isNew);
  const code = record?.[isPlant ? 'plant_code' : 'species_code'] || nextCode(source, isPlant ? 'plant_code' : 'species_code', isPlant ? 'P' : 'S');
  const fields = isPlant ? plantFields : speciesFields;
  const title = isNew ? (isPlant ? 'Nuova pianta' : 'Nuova scheda specie') : `${isPlant ? 'Pianta' : 'Specie'} ${code}`;
  const readOnlyNotice = !editable ? `<div class="notice" style="margin:0 0 18px">Solo gli amministratori possono modificare le schede specie.</div>` : '';
  const publicControls = isPlant && !isNew ? `<div class="subsection full-row">IDENTIFICATIVO PERMANENTE</div><div class="field"><label>Codice pianta<input value="${escapeHtml(record.plant_code)}" disabled></label></div><div class="field"><label>URL QR code<input value="${escapeHtml(record.qr_url)}" disabled></label></div>` : '';
  const form = `<form id="record-form"><div class="modal-body">${readOnlyNotice}<div class="form-grid">${publicControls}${fields.map(field => buildField(field, record)).join('')}</div></div></form>`;
  openModal(title, `${isPlant ? 'INVENTARIO PIANTE' : 'ARCHIVIO SPECIE'} · ${code}`, form, editable ? (isNew ? 'Crea scheda' : 'Salva modifiche') : 'Chiudi');
  if (!editable) { $$('input, textarea, select', modalRoot).forEach(control => control.disabled = true); $('.modal-save', modalRoot).textContent = 'Chiudi'; $('.modal-save', modalRoot).type = 'button'; $('.modal-save', modalRoot).removeAttribute('form'); $('.modal-save', modalRoot).addEventListener('click', closeModal); return; }
  if (type === 'species' && isNew && currentProfile.role !== 'ADMIN') {
    const status = $('[name="species_status"]', modalRoot);
    if (status) { status.value = 'DRAFT'; [...status.options].forEach(option => { if (option.value && option.value !== 'DRAFT') option.disabled = true; }); }
  }
  $('#record-form').addEventListener('submit', event => saveRecord(event, type, record, code, fields));
}
async function saveRecord(event, type, record, code, fields) {
  event.preventDefault();
  const form = event.currentTarget; const button = $('.modal-save', modalRoot); setBusy(button, true);
  const errorBox = $('.modal-error', modalRoot); errorBox.textContent = '';
  try {
    const values = formValues(fields, form);
    if (type === 'plant') {
      if (!record) { values.plant_code = code; values.qr_url = `https://villasanremigio.github.io/p/${code}/`; values.publication_status ||= 'DRAFT'; values.is_public = false; }
      if (values.publication_status === 'PUBLISHED' && values.species_id && !species.find(item => item.species_id === values.species_id && item.species_status === 'ACTIVE')) throw new Error('Per pubblicare la pianta, seleziona una specie attiva.');
    } else if (!record) { values.species_code = code; values.species_status = currentProfile.role === 'ADMIN' ? (values.species_status || 'DRAFT') : 'DRAFT'; values.distribution_status ||= 'UNKNOWN'; values.invasive_status ||= 'UNKNOWN'; values.conservation_status ||= 'NE'; }
    const table = type === 'plant' ? 'plants' : 'species';
    const idField = type === 'plant' ? 'plant_id' : 'species_id';
    const result = record ? await client.from(table).update(values).eq(idField, record[idField]) : await client.from(table).insert(values);
    if (result.error) throw result.error;
    closeModal(); await loadData(); renderPage(); toast(record ? 'Modifiche salvate.' : 'Scheda creata.');
  } catch (error) { errorBox.textContent = error.message || 'Impossibile salvare la scheda.'; }
  finally { setBusy(button, false); }
}

function renderTeam() {
  if (currentProfile.role !== 'ADMIN') return go('overview');
  const pendingCount=accessRequests.filter(r=>r.request_status==='PENDING').length;
  const notifications=pendingCount?`<div class="notice" style="margin:0 0 20px"><strong>${pendingCount} ${pendingCount===1?'richiesta in attesa':'richieste in attesa'}</strong> · accesso o recupero password. <button class="button secondary small" data-open-requests>Esamina richieste</button></div>`:'';
  pageContent.innerHTML = `${heading('ACCESSI ALLA CONSOLE', 'Utenti', 'Gestisci ruoli e accessi degli utenti.', '<button class="button primary" data-add-profile>＋ Invita utente</button>')}${notifications}<div class="toolbar"><div class="search-wrap"><input id="record-search" type="search" placeholder="Cerca per nome o email…" aria-label="Cerca utenti"></div><span class="result-count" id="result-count"></span></div><div id="records-table"></div>`;
  $('#record-search').addEventListener('input', event => { pageSearch = event.target.value; renderTeamRows(); });
  $('[data-add-profile]').addEventListener('click', () => openNewProfileForm());
  $('[data-open-requests]')?.addEventListener('click',()=>go('requests'));
  renderTeamRows();
}
function renderTeamRows() {
  const query = pageSearch.toLocaleLowerCase('it');
  const rows = profiles.filter(profile => `${profile.first_name} ${profile.last_name} ${profile.email}`.toLocaleLowerCase('it').includes(query));
  $('#result-count').textContent = `${rows.length} ${rows.length === 1 ? 'utente' : 'utenti'}`;
  if (!rows.length) { $('#records-table').innerHTML = `<div class="table-card empty-state"><strong>Nessun utente trovato</strong></div>`; return; }
  $('#records-table').innerHTML = `<div class="table-card"><div class="table-scroll"><table><thead><tr><th>UTENTE</th><th>EMAIL</th><th>RUOLO</th><th>STATO</th><th></th></tr></thead><tbody>${rows.map(profile => `<tr><td><span class="record-name">${escapeHtml(profile.first_name)} ${escapeHtml(profile.last_name)}</span></td><td>${escapeHtml(profile.email)}</td><td>${escapeHtml(label(profile.role))}</td><td>${statusPill(profile.user_status)}</td><td><button class="button secondary small" data-edit-profile="${profile.user_id}">Dettagli</button></td></tr>`).join('')}</tbody></table></div></div>`;
  $$('[data-edit-profile]', $('#records-table')).forEach(button => button.addEventListener('click', () => openProfileForm(button.dataset.editProfile)));
}
function openProfileForm(id) {
  const profile = profiles.find(item => item.user_id === id); if (!profile) return;
  const body = `<form id="profile-form"><div class="modal-body"><div class="form-grid"><div class="field"><label>Nome<input name="first_name" required value="${escapeHtml(profile.first_name)}"></label></div><div class="field"><label>Cognome<input name="last_name" required value="${escapeHtml(profile.last_name)}"></label></div><div class="field full-row"><label>Email<input value="${escapeHtml(profile.email)}" disabled></label></div><div class="field"><label>Ruolo<select name="role"><option value="EDITOR" ${profile.role === 'EDITOR' ? 'selected' : ''}>Editor</option><option value="ADMIN" ${profile.role === 'ADMIN' ? 'selected' : ''}>Admin</option></select></label></div><div class="field"><label>Stato accesso<select name="user_status"><option value="ACTIVE" ${profile.user_status === 'ACTIVE' ? 'selected' : ''}>Attivo</option><option value="INACTIVE" ${profile.user_status === 'INACTIVE' ? 'selected' : ''}>Inattivo</option></select></label></div><section class="auth-recovery full-row"><h3>Autenticazione</h3><p>La password non si visualizza né si modifica qui. Questo crea un link Supabase di recupero, diverso dall’invito iniziale; copialo e invialo via Gmail.</p><button class="button secondary" type="button" id="copy-recovery-link">Copia link di recupero</button></section></div></div></form>`;
  openModal(`${escapeHtml(profile.first_name)} ${escapeHtml(profile.last_name)}`, 'PROFILO UTENTE', body);
  $('.modal-save', modalRoot).setAttribute('form', 'profile-form');
  $('#copy-recovery-link').addEventListener('click',async()=>{const button=$('#copy-recovery-link');button.disabled=true;button.textContent='Preparazione…';try{const {data,error}=await client.functions.invoke('admin-workflow',{body:{action:'create-recovery-link',email:profile.email}});if(error)throw error;if(data?.error)throw new Error(data.error);try{await navigator.clipboard.writeText(data.action_link);toast('Link copiato. Apri Gmail e invialo a '+profile.email+'.');}catch{openActionLinkModal('Link di recupero pronto',profile.email,data.action_link,'Copia questo link e invialo manualmente via Gmail al titolare dell’account.');}}catch(error){$('.modal-error',modalRoot).textContent=error.message;}finally{button.disabled=false;button.textContent='Copia link di recupero';}});
  $('#profile-form').addEventListener('submit', async event => {
    event.preventDefault(); const button = $('.modal-save', modalRoot); setBusy(button, true); $('.modal-error', modalRoot).textContent = '';
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try { const { error } = await client.from('profiles').update(data).eq('user_id', id); if (error) throw error; closeModal(); await loadData(); renderTeam(); toast('Profilo aggiornato.'); }
    catch (error) { $('.modal-error', modalRoot).textContent = error.message; }
    finally { setBusy(button, false); }
  });
}
function openNewProfileForm(request = null) {
  const body = `<form id="profile-form"><div class="modal-body"><p>Verrà creato il profilo e preparato un link Supabase per impostare la password. Se non è configurato l’invio automatico, potrai copiare il link e inviarlo dal tuo Gmail.</p><div class="form-grid"><div class="field"><label>Nome<input name="first_name" required value="${escapeHtml(request?.first_name||'')}"></label></div><div class="field"><label>Cognome<input name="last_name" required value="${escapeHtml(request?.last_name||'')}"></label></div><div class="field full-row"><label>Email<input name="email" type="email" required value="${escapeHtml(request?.requester_email||request?.email||'')}"></label></div><div class="field"><label>Ruolo<select name="role"><option value="EDITOR">Editor</option><option value="ADMIN">Admin</option></select></label></div></div></div></form>`;
  openModal('Crea un utente', 'NUOVO UTENTE', body, 'Crea e prepara link');
  $('.modal-save', modalRoot).setAttribute('form', 'profile-form');
  const inviteForm = $('#profile-form');
  const inviteButton = $('.modal-save', modalRoot);
  inviteForm.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      inviteForm.requestSubmit();
    }
  });
  inviteButton.type = 'button';
  inviteButton.removeAttribute('form');
  inviteButton.addEventListener('click', () => inviteForm.requestSubmit());
  inviteForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = inviteButton;
    setBusy(button, true, 'Preparazione…');
    $('.modal-error', modalRoot).textContent = '';
    const values = Object.fromEntries(new FormData(event.currentTarget));
    values.email = values.email.trim().toLowerCase();
    let response;
    let requestError = null;
    try {
      if (profiles.some(profile => profile.email.toLowerCase() === values.email)) {
        throw new Error('Questa email è già associata a un utente. Apri il profilo esistente per preparare un link di recupero.');
      }
      const { data, error } = await client.functions.invoke('admin-workflow', {
        body: { action: 'invite-user', ...values }
      });
      if (error) throw await functionError(error);
      if (data?.error) throw new Error(data.error);
      if (!data?.user_id) throw new Error('Supabase ha risposto senza un ID utente. Riprova e, se continua, controlla il deployment di admin-workflow.');
      response = data;

      if (!data.profile_created) {
        const { error: insertError } = await client.from('profiles').insert({
          user_id: data.user_id,
          email: values.email,
          first_name: values.first_name,
          last_name: values.last_name,
          role: values.role,
          user_status: 'ACTIVE'
        });
        if (insertError) {
          if (insertError.code === '23505') {
            const { data: existingUserProfile, error: profileError } = await client.from('profiles').select('user_id').eq('user_id', data.user_id).maybeSingle();
            if (profileError || !existingUserProfile) throw new Error('Supabase ha creato l’account ma il profilo non è stato salvato. Dettaglio: ' + insertError.message);
          } else {
            throw new Error(`Supabase ha preparato l’account, ma non ha salvato il profilo: ${insertError.message}. Non ripetere subito la creazione: controlla se l’utente appare nell’elenco e, se necessario, usa “Copia link di recupero”.`);
          }
        }
      }

      if (request) {
        const result = await client.from('access_requests').update({
          request_status: 'COMPLETED',
          handled_at: new Date().toISOString(),
          handled_by: currentUser.id
        }).eq('request_id', request.request_id);
        requestError = result.error;
      }

      closeModal();
      try { await loadData(); renderTeam(); }
      catch (refreshError) { console.error(refreshError); toast('Utente creato. Aggiorna la pagina per ricaricare l’elenco.', true); }

      if (response.action_link) {
        const isRecovery = response.link_type === 'recovery';
        openActionLinkModal(
          isRecovery ? 'Link per impostare la password' : 'Invito pronto',
          values.email,
          response.action_link,
          isRecovery
            ? 'Questo account esiste già in Supabase Auth. Copia il link di recupero e invialo all’utente: potrà impostare la password per il profilo appena creato.'
            : 'Copia il link di invito e invialo all’utente. Lo aprirà per confermare l’indirizzo email e impostare la password iniziale.'
        );
      } else if (response.email_sent) {
        toast('Invito inviato via email.');
      } else {
        toast('Utente creato, ma Supabase non ha restituito un link da mostrare. Controlla la funzione admin-workflow.', true);
      }
      if (requestError) toast('Utente creato; la richiesta resta da completare nella sezione Richieste.', true);
    } catch (error) {
      const errorMessage = error.message || 'Impossibile creare l’utente.';
      $('.modal-error', modalRoot).textContent = errorMessage;
      $('.modal-error', modalRoot).scrollIntoView({ block: 'nearest' });
    } finally {
      setBusy(button, false);
    }
  });
}
function openActionLinkModal(title,email,link,instructions){openModal(title,'LINK SUPABASE',`<div class="modal-body"><p>${escapeHtml(instructions)}</p><p><strong>Destinatario:</strong> ${escapeHtml(email)}</p><div class="field full-row"><label for="action-link-value">Link da copiare</label><textarea id="action-link-value" readonly rows="4">${escapeHtml(link)}</textarea></div><button type="button" class="button secondary" id="copy-action-link">Copia link</button><p class="help" id="copy-link-help">Se la copia automatica viene bloccata dal browser, seleziona il testo del link qui sopra e premi Ctrl+C.</p></div>`, 'Chiudi');$('.modal-save',modalRoot).type='button';$('.modal-save',modalRoot).removeAttribute('form');$('.modal-save',modalRoot).addEventListener('click',closeModal);$('#copy-action-link').addEventListener('click',async()=>{const field=$('#action-link-value');field.focus();field.select();field.setSelectionRange(0,field.value.length);try{await navigator.clipboard.writeText(link);toast('Link copiato. Apri Gmail e incollalo nel messaggio.');}catch{try{if(document.execCommand('copy'))toast('Link copiato. Apri Gmail e incollalo nel messaggio.');else toast('Il link è selezionato: premi Ctrl+C per copiarlo.',true);}catch{toast('Il link è selezionato: premi Ctrl+C per copiarlo.',true);}}});}
function renderActivity() {
  if (currentProfile.role !== 'ADMIN') return go('overview');
  pageContent.innerHTML = `${heading('TRASPARENZA DEL CATALOGO', 'Registro attività', 'Cronologia delle modifiche apportate al catalogo e agli accessi.')}<div class="toolbar"><input id="group-filter" type="search" placeholder="Filtra per change group ID" aria-label="Filtra per change group ID"><select id="entity-filter"><option value="ALL">Tutte le entità</option><option value="PLANT">Piante</option><option value="SPECIES">Specie</option><option value="USER">Utenti</option></select><select id="action-filter"><option value="ALL">Tutte le azioni</option><option value="CREATE">Creazione</option><option value="UPDATE">Modifica</option><option value="ROLE_CHANGE">Cambio ruolo</option></select><span class="result-count" id="result-count"></span></div><div id="activity-panel"></div>`;
  ['group-filter','entity-filter','action-filter'].forEach(id=>$('#'+id).addEventListener(id==='group-filter'?'input':'change',renderActivityRows)); renderActivityRows();
}
function renderActivityRows() {
  const q=$('#group-filter').value.trim().toLowerCase(),entity=$('#entity-filter').value,action=$('#action-filter').value;
  const rows = logs.filter(log => (!q||String(log.change_group_id||'').toLowerCase().includes(q))&&(entity==='ALL'||log.entity_type===entity)&&(action==='ALL'||log.action===action));
  $('#result-count').textContent = `${rows.length} eventi recenti`;
  $('#activity-panel').innerHTML = rows.length ? `<div class="table-card"><div class="table-scroll"><table><thead><tr><th>DATA</th><th>UTENTE</th><th>ENTITÀ</th><th>AZIONE</th><th>CHANGE GROUP ID</th><th></th></tr></thead><tbody>${rows.map(log=>{const actor=profiles.find(p=>p.user_id===log.changed_by);return `<tr><td>${new Intl.DateTimeFormat('it-IT',{dateStyle:'medium',timeStyle:'short'}).format(new Date(log.changed_at))}</td><td>${escapeHtml(actor?`${actor.first_name} ${actor.last_name}`:'Admin')}</td><td>${escapeHtml(label(log.entity_type))}</td><td>${escapeHtml(label(log.action))}</td><td>${escapeHtml(log.change_group_id||'—')}</td><td><button class="button secondary small" data-log-detail="${log.log_id}">Dettagli</button></td></tr>`}).join('')}</tbody></table></div></div>` : `<div class="table-card empty-state"><strong>Nessuna attività registrata</strong></div>`;
  $$('[data-log-detail]',$('#activity-panel')).forEach(button=>button.addEventListener('click',()=>openLogDetail(rows.find(log=>log.log_id===button.dataset.logDetail))));
}
function openLogDetail(log){if(!log)return;const actor=profiles.find(p=>p.user_id===log.changed_by);const lines=[['Data',new Intl.DateTimeFormat('it-IT',{dateStyle:'full',timeStyle:'short'}).format(new Date(log.changed_at))],['Change group ID',log.change_group_id],['Utente',actor?`${actor.first_name} ${actor.last_name}`:log.changed_by],['Entità',label(log.entity_type)],['Azione',label(log.action)],['Campo',label(log.field_name)],['Valore precedente',log.old_value],['Nuovo valore',log.new_value]];openModal('Dettagli attività','REGISTRO · SOLA LETTURA',`<div class="modal-body"><dl class="detail-list">${lines.map(([k,v])=>`<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v??'—')}</dd></div>`).join('')}</dl></div>`,'Chiudi');$('.modal-save',modalRoot).type='button';$('.modal-save',modalRoot).removeAttribute('form');$('.modal-save',modalRoot).addEventListener('click',closeModal);}

function renderRequests(){if(currentProfile.role!=='ADMIN')return go('overview');pageContent.innerHTML=`${heading('ACCESSI AL CATALOGO','Richieste','Richieste di accesso e recupero password.')}<div class="toolbar"><select id="request-type-filter"><option value="ALL">Tutti i tipi</option><option value="ACCESS">Accesso</option><option value="RECOVERY">Recupero password</option></select><select id="request-status-filter"><option value="PENDING">In attesa</option><option value="ALL">Tutte</option><option value="COMPLETED">Completate</option><option value="DECLINED">Rifiutate</option></select><span class="result-count" id="result-count"></span></div><div id="request-table"></div>`;['request-type-filter','request-status-filter'].forEach(id=>$('#'+id).addEventListener('change',renderRequestRows));renderRequestRows();}
function renderRequestRows(){const type=$('#request-type-filter').value,status=$('#request-status-filter').value;const rows=accessRequests.filter(r=>(type==='ALL'||r.request_type===type)&&(status==='ALL'||r.request_status===status));$('#result-count').textContent=`${rows.length} richieste`;$('#request-table').innerHTML=rows.length?`<div class="table-card"><div class="table-scroll"><table><thead><tr><th>RICHIEDENTE</th><th>TIPO</th><th>DATA</th><th>MESSAGGIO</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeHtml(`${r.first_name||''} ${r.last_name||''}`)}<div class="record-sub">${escapeHtml(r.requester_email)}</div></td><td>${escapeHtml(r.request_type==='ACCESS'?'Accesso':'Recupero password')} · ${escapeHtml(label(r.request_status))}</td><td>${new Intl.DateTimeFormat('it-IT',{dateStyle:'medium'}).format(new Date(r.created_at))}</td><td>${escapeHtml(r.message||'—')}</td><td>${r.request_status==='PENDING'?`${r.request_type==='ACCESS'?`<button class="button primary small" data-invite-request="${r.request_id}">Invita</button>`:`<button class="button primary small" data-recover-request="${r.request_id}">Prepara link</button>`} <button class="button secondary small" data-decline-request="${r.request_id}">Rifiuta</button>`:'—'}</td></tr>`).join('')}</tbody></table></div></div>`:`<div class="table-card empty-state"><strong>Nessuna richiesta</strong></div>`;$$('[data-invite-request]',$('#request-table')).forEach(b=>b.addEventListener('click',()=>openNewProfileForm(accessRequests.find(r=>r.request_id===b.dataset.inviteRequest))));$$('[data-decline-request]',$('#request-table')).forEach(b=>b.addEventListener('click',()=>handleRequestAction('decline-request',b.dataset.declineRequest)));$$('[data-recover-request]',$('#request-table')).forEach(b=>b.addEventListener('click',()=>handleRequestAction('send-recovery',b.dataset.recoverRequest)));}
async function handleRequestAction(action,id){try{const {data,error}=await client.functions.invoke('admin-workflow',{body:{action,request_id:id}});if(error)throw error;if(data?.error)throw new Error(data.error);await loadData();renderRequests();if(action==='send-recovery'&&data.action_link)openActionLinkModal('Recupero autorizzato',data.email,data.action_link,'Copia il link e invialo manualmente da Gmail al richiedente. Consente di impostare una nuova password.');else toast(action==='send-recovery'?'Link di recupero inviato via email.':'Richiesta rifiutata.');}catch(error){fail(error);}}

$('#login-form').addEventListener('submit', connectAndLogin);
$('#sign-out').addEventListener('click', async () => { await client.auth.signOut(); client = null; currentUser = null; currentProfile = null; showLogin(); });
$$('.nav-item').forEach(item => item.addEventListener('click', () => go(item.dataset.page)));
$('#refresh-button')?.addEventListener('click', async () => { try { await loadData(); renderPage(); toast('Catalogo aggiornato.'); } catch (error) { fail(error); } });
$('#menu-toggle').addEventListener('click', () => { $('#sidebar').classList.toggle('open'); $('.mobile-overlay').classList.toggle('visible'); });
const overlay = document.createElement('div'); overlay.className = 'mobile-overlay'; document.body.append(overlay); overlay.addEventListener('click', () => { $('#sidebar').classList.remove('open'); overlay.classList.remove('visible'); });

async function restoreSession() {
  const { url, publishableKey } = window.VSR_SUPABASE_CONFIG || {};
  if (!url || !publishableKey) return;
  try {
    client = createClient(url, publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    const { data: { session } } = await client.auth.getSession();
    if (session) await startApp();
  } catch (error) { console.error(error); showLogin(error.message || 'La sessione non è disponibile.'); }
}
restoreSession();
