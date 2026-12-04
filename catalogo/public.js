import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const config = window.VSR_SUPABASE_CONFIG || {};
const client = config.url && config.publishableKey
  ? createClient(config.url, config.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;
const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const conditionLabels = { EXCELLENT: 'Eccellente', GOOD: 'Buona', FAIR: 'Discreta', POOR: 'Scarsa', DEAD: 'Morta', UNKNOWN: 'Non specificata' };
const growthLabels = { TREE: 'Tree', SHRUB: 'Shrub', HERB: 'Herb', CLIMBER: 'Climber', PALM: 'Palm', OTHER: 'Other' };
const foliageLabels = { EVERGREEN: 'Evergreen', DECIDUOUS: 'Deciduous', SEMI_EVERGREEN: 'Semi-evergreen', UNKNOWN: 'Unknown' };
const distributionLabels = { ENDEMIC: 'Endemic', NATIVE: 'Native', NON_NATIVE: 'Non-native', UNKNOWN: 'Unknown' };
const invasiveLabels = { INVASIVE: 'Invasive', NOT_INVASIVE: 'Not invasive', UNKNOWN: 'Unknown' };
const conservationLabels = { NE: 'Not evaluated', DD: 'Data deficient', LC: 'Least concern', NT: 'Near threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically endangered', EW: 'Extinct in the wild', EX: 'Extinct' };
const dateLabel = value => value ? new Intl.DateTimeFormat('it-IT', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`)) : '';
const nice = (value, labels = {}) => value == null || value === '' ? '' : (labels[value] || String(value));

async function loadPublicData() {
  if (!client) throw new Error('Il catalogo non è momentaneamente disponibile.');
  const [plantsResult, speciesResult] = await Promise.all([
    client.from('public_plants').select('*').order('plant_code'),
    client.from('public_species').select('*').order('scientific_name')
  ]);
  if (plantsResult.error || speciesResult.error) throw new Error('Impossibile caricare il catalogo. Riprova tra poco.');
  return { plants: plantsResult.data || [], species: speciesResult.data || [] };
}

function renderCatalog(plants, species) {
  const search = $('#plant-search');
  const speciesFilter = $('#species-filter');
  const conditionFilter = $('#condition-filter');
  const clearFilters = $('#clear-filters');
  const list = $('#plant-list');
  const status = $('#catalog-status');
  const count = $('#result-count');
  const usedSpecies = new Map(species.map(item => [item.species_id, item]));
  const linkedSpecies = [...new Set(plants.map(plant => plant.species_id).filter(Boolean))]
    .map(id => usedSpecies.get(id)).filter(Boolean).sort((a, b) => a.scientific_name.localeCompare(b.scientific_name, 'it'));
  speciesFilter.innerHTML = '<option value="ALL">Tutte le specie</option>' + linkedSpecies.map(item => `<option value="${escapeHtml(item.species_id)}">${escapeHtml(item.common_name_it || item.scientific_name)}</option>`).join('');

  const update = () => {
    const query = search.value.trim().toLocaleLowerCase('it');
    const selectedSpecies = speciesFilter.value;
    const selectedCondition = conditionFilter.value;
    const filtered = plants.filter(plant => {
      const taxon = usedSpecies.get(plant.species_id);
      const terms = `${plant.plant_code} ${taxon?.scientific_name || ''} ${taxon?.common_name_it || ''} ${taxon?.family_name || ''}`.toLocaleLowerCase('it');
      return (!query || terms.includes(query)) && (selectedSpecies === 'ALL' || plant.species_id === selectedSpecies) && (selectedCondition === 'ALL' || (plant.condition || 'UNKNOWN') === selectedCondition);
    });
    count.textContent = `${filtered.length} ${filtered.length === 1 ? 'pianta' : 'piante'}`;
    status.hidden = filtered.length > 0;
    status.classList.remove('error');
    status.textContent = plants.length ? 'Nessuna pianta corrisponde ai filtri selezionati.' : 'Non ci sono ancora piante disponibili nel catalogo pubblico.';
    list.innerHTML = filtered.map(plant => {
      const taxon = usedSpecies.get(plant.species_id);
      const common = taxon?.common_name_it || taxon?.scientific_name || 'Pianta';
      return `<article class="plant-card"><div class="plant-card-top"><span class="plant-card-code">${escapeHtml(plant.plant_code)}</span><span class="condition-tag">${escapeHtml(conditionLabels[plant.condition] || 'Condizione non specificata')}</span></div><h3>${escapeHtml(common)}</h3><p class="scientific">${escapeHtml(taxon?.scientific_name || 'Specie non disponibile')}${taxon?.scientific_author ? ` <span>${escapeHtml(taxon.scientific_author)}</span>` : ''}</p>${taxon?.family_name ? `<p class="family-label">${escapeHtml(taxon.family_name)}</p>` : ''}<a class="plant-card-link" href="../p/${encodeURIComponent(plant.plant_code)}/" aria-label="Apri la scheda ${escapeHtml(plant.plant_code)} — ${escapeHtml(common)}">Consulta la scheda <span aria-hidden="true">→</span></a></article>`;
    }).join('');
  };
  search.addEventListener('input', update);
  speciesFilter.addEventListener('change', update);
  conditionFilter.addEventListener('change', update);
  clearFilters?.addEventListener('click', () => { search.value = ''; speciesFilter.value = 'ALL'; conditionFilter.value = 'ALL'; update(); search.focus(); });
  update();
}

const field = (label, value, options = {}) => {
  if (value == null || value === '') return '';
  const safeHref = options.href && /^https:\/\//i.test(String(options.href)) ? options.href : null;
  const content = safeHref
    ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(value)}</a>`
    : escapeHtml(options.format ? options.format(value) : value);
  return `<div class="detail-item"><dt>${escapeHtml(label)}</dt><dd>${content}</dd></div>`;
};
const block = (label, value) => value ? `<div class="detail-block"><strong>${escapeHtml(label)}</strong><div>${escapeHtml(value)}</div></div>` : '';
const section = (title, items, extra = '') => {
  const visible = items.filter(Boolean).join('');
  if (!visible && !extra) return '';
  return `<section class="detail-section"><h2>${escapeHtml(title)}</h2>${visible ? `<dl class="detail-grid">${visible}</dl>` : ''}${extra}</section>`;
};
// Plant QR templates keep their shared stylesheet and boot scripts at the end
// of the body. Replace only the visual shell so those assets remain attached.
const renderPublicPage = markup => {
  document.body.className = 'public-page';
  const stylesheet = document.querySelector('link[href="../../public.css"]');
  if (stylesheet && stylesheet.parentElement !== document.head) document.head.append(stylesheet);
  const shell = document.querySelector('.container');
  if (shell) shell.outerHTML = markup;
  else document.body.insertAdjacentHTML('afterbegin', markup);
};

function renderPlantPage(plants, species) {
  const codeElement = $('.plant-code');
  const code = codeElement?.textContent.trim().toUpperCase();
  const plant = plants.find(item => item.plant_code === code);
  document.title = `${code || 'Pianta'} · Villa San Remigio`;
  if (!plant) {
    renderPublicPage(`<main class="detail-shell"><nav class="detail-nav"><a href="../../">Home</a><a href="../../catalogo/">Tutte le piante</a></nav><section class="public-message"><h1>Scheda non disponibile</h1><p>Questa pianta non è pubblicata o non è visibile al pubblico.</p><a class="public-button secondary" href="../../catalogo/">Consulta il catalogo</a></section></main>`);
    return;
  }
  const taxon = species.find(item => item.species_id === plant.species_id);
  const speciesName = taxon?.scientific_name || 'Specie non disponibile';
  const commonName = taxon?.common_name_it || '';
  const coords = plant.latitude != null && plant.longitude != null ? `${plant.latitude}, ${plant.longitude}` : '';
  const mapUrl = coords ? `https://www.openstreetmap.org/?mlat=${encodeURIComponent(plant.latitude)}&mlon=${encodeURIComponent(plant.longitude)}#map=18/${encodeURIComponent(plant.latitude)}/${encodeURIComponent(plant.longitude)}` : '';
  const plantFacts = [
    field('Condizione', plant.condition, { format: value => conditionLabels[value] || value }),
    field('Data del censimento', plant.census_date, { format: dateLabel }),
    field('Altezza', plant.height_m, { format: value => `${value} m` }),
    field('Diametro a petto d’uomo', plant.dbh_cm, { format: value => `${value} cm` }),
    field('Circonferenza del tronco', plant.trunk_circumference_cm, { format: value => `${value} cm` }),
    field('Altezza di inizio chioma', plant.crown_base_height_m, { format: value => `${value} m` }),
    field('Coordinate', coords, { href: mapUrl })
  ];
  const taxonFacts = taxon ? [
    field('Species code', taxon.species_code), field('Common name (English)', taxon.common_name_en),
    field('Common name (Italian)', taxon.common_name_it),
    field('Botanical author', taxon.scientific_author), field('Family', taxon.family_name), field('Genus', taxon.genus_name),
    field('Order', taxon.order_name), field('Tribe', taxon.tribe_name), field('Growth form', taxon.growth_form, { format: value => nice(value, growthLabels) }),
    field('Foliage', taxon.foliage_type, { format: value => nice(value, foliageLabels) }), field('Flowering period', taxon.flowering_period),
    field('Typical height', taxon.typical_height_min_m != null || taxon.typical_height_max_m != null ? `${taxon.typical_height_min_m ?? '—'}–${taxon.typical_height_max_m ?? '—'} m` : ''),
    field('Origin', taxon.origin), field('Distribution status', taxon.distribution_status, { format: value => nice(value, distributionLabels) }),
    field('Distribution area', taxon.distribution_area), field('Invasive status', taxon.invasive_status, { format: value => nice(value, invasiveLabels) }),
    field('Conservation status', taxon.conservation_status, { format: value => nice(value, conservationLabels) }),
    field('Protection level', taxon.protection_level), field('Conservation source', taxon.conservation_source),
    ...[
      ['Acta Plantarum', taxon.acta_plantarum_url],
      ['World Flora Online', taxon.world_flora_online_url],
      ['Plants of the World Online (POWO)', taxon.powo_url]
    ].filter(([, url]) => url).map(([name, url]) => field(name, url, { href: url }))
  ] : [];
  renderPublicPage(`<main class="detail-shell">
    <nav class="detail-nav" aria-label="Navigazione"><a href="../../">Home</a><a class="back-to-catalog" href="../../catalogo/" aria-label="Torna all’elenco delle piante">Tutte le piante <span aria-hidden="true">☰</span></a></nav>
    <article class="plant-detail"><header class="detail-heading"><p class="eyebrow">VILLA SAN REMIGIO · SCHEDA BOTANICA</p><p class="detail-taxonomy">${taxon?.family_name ? `<span>${escapeHtml(taxon.family_name)}</span><span aria-hidden="true">›</span>` : ''}${taxon?.genus_name ? `<span><i>${escapeHtml(taxon.genus_name)}</i></span>` : ''}</p><h1>${escapeHtml(commonName || speciesName)}</h1><p class="detail-common"><i>${escapeHtml(speciesName)}</i>${taxon?.scientific_author ? ` <span>${escapeHtml(taxon.scientific_author)}</span>` : ''}</p><span class="detail-code">Esemplare ${escapeHtml(plant.plant_code)}</span></header>
    ${plant.description ? `<section class="detail-section"><h2>Descrizione dell’esemplare</h2><div class="detail-description">${escapeHtml(plant.description)}</div></section>` : ''}
    ${section('Dati dell’esemplare', plantFacts)}
    ${taxon ? `<section class="detail-section"><p class="eyebrow">THE SPECIES</p><h2>Botanical identity</h2><dl class="detail-grid">${taxonFacts.filter(Boolean).join('')}</dl>${taxon.description_en ? block('Description (English)', taxon.description_en) : ''}${taxon.description_it ? block('Description (Italian)', taxon.description_it) : ''}${block('Etymology', taxon.etymology)}${block('Habitat', taxon.habitat)}${block('Distribution', taxon.distribution_area)}${block('Uses', taxon.uses)}</section>` : ''}
    </article><p class="home-footer">Villa San Remigio · Catalogo botanico</p>
  </main>`);
}

async function start() {
  try {
    const data = await loadPublicData();
    if ($('#plant-search')) renderCatalog(data.plants, data.species);
    else if ($('.plant-code')) renderPlantPage(data.plants, data.species);
  } catch (error) {
    const catalogStatus = $('#catalog-status');
    if (catalogStatus) { catalogStatus.hidden = false; catalogStatus.classList.add('error'); catalogStatus.textContent = error.message; }
    else if ($('.plant-code')) {
      const code = $('.plant-code').textContent.trim();
      renderPublicPage(`<main class="detail-shell"><nav class="detail-nav"><a href="../../">Home</a><a href="../../catalogo/">Tutte le piante</a></nav><section class="public-message error"><h1>Scheda non disponibile</h1><p>Non è stato possibile caricare i dati di ${escapeHtml(code)}. Controlla la connessione e riprova.</p></section></main>`);
    }
  }
}

start();
