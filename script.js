const CONFIG = {
  brand: "VetaShop",
  whatsapp: "5491124597726",
  greeting: "Hola VetaShop! Quiero hacer una recarga.",
  // Verificación real vía backend local (/api/validate -> FiruShop). No expone la API key.
  verifyEndpoint: "/api/validate",
  supabaseUrl: "",
  supabasePublishableKey: "",
};

let supabaseClient = null;
let currentUser = null;
let currentProfile = null;
let ecoLoadedFor = '';

const CURRENCIES = {
  ARS: { prefix: "$", suffix: " ARS", locale: "es-AR", decimals: 0 },
  PYG: { prefix: "Gs ", locale: "es-PY", decimals: 0 },
  USD: { prefix: "US$ ", locale: "es-AR", decimals: 2 },
};

const GAMES = [
  {
    id: "mlbb",
    name: "Mobile Legends",
    regions: [
      {
        id: "ar",
        label: "Argentina",
        currency: "ARS",
        groups: [
          {
            name: "Pases y paquetes",
            kind: "pass",
            items: [
              { name: "Pase Semanal", price: 3210 },
              { name: "Pase Semanal x3", price: 9570 },
              { name: "Pase VIP Básico", price: 6790 },
              { name: "Pase VIP Plus", price: 13930 },
              { name: "Pase Crepuscular", price: 13610 },
              { name: "Paquete Élite Semanal", price: 1800 },
              { name: "Paquete Épico Mensual", price: 9560 },
            ],
          },
          {
            name: "Diamantes",
            kind: "diamond",
            unit: "diamantes",
            items: [
              { qty: 95, price: 1750 },
              { qty: 192, price: 3490 },
              { qty: 288, price: 5230 },
              { qty: 575, price: 10450, featured: true },
              { qty: 971, price: 17400 },
              { qty: 1494, price: 26100 },
              { qty: 3064, price: 52190 },
              { qty: 6210, price: 104370 },
              { qty: 9274, price: 154500 },
            ],
          },
          {
            name: "Promo suministros",
            kind: "diamond",
            items: [
              { name: "Pase Semanal x3", price: 9510 },
              { name: "95 diamantes + 2 Pases", price: 8090 },
              { name: "192 diamantes + 1 Pase", price: 6660 },
            ],
          },
        ],
      },
      {
        id: "py",
        label: "Paraguay",
        currency: "PYG",
        groups: [
          {
            name: "Pases y paquetes",
            kind: "pass",
            items: [
              { name: "Pase Semanal", price: 12000 },
              { name: "Pase Semanal x3", price: 35000 },
              { name: "Pase VIP Básico", price: 33000 },
              { name: "Pase VIP Plus", price: 79000 },
              { name: "Pase Crepuscular", price: 52000 },
              { name: "Paquete Elite Semanal", price: 6000 },
              { name: "Paquete Épico Mensual", price: 35000 },
            ],
          },
          {
            name: "Diamantes",
            kind: "diamond",
            unit: "diamantes",
            items: [
              { qty: 55, price: 6000 },
              { qty: 86, price: 9000 },
              { qty: 165, price: 18000 },
              { qty: 172, price: 18000 },
              { qty: 257, price: 27000 },
              { qty: 565, price: 59000, featured: true },
              { qty: 706, price: 73000 },
              { qty: 1050, price: 110000 },
              { qty: 1412, price: 146000 },
              { qty: 2195, price: 214000 },
              { qty: 3688, price: 369000 },
              { qty: 5532, price: 556000 },
              { qty: 9288, price: 924000 },
            ],
          },
          {
            name: "Promo suministros",
            kind: "diamond",
            items: [
              { name: "Pase Semanal x3", price: 34000 },
              { name: "55 diamantes + 2 Pases", price: 29000 },
              { name: "86 diamantes + 2 Pases", price: 32000 },
              { name: "165 diamantes + 1 Pase", price: 29000 },
              { name: "172 diamantes + 1 Pase", price: 30000 },
            ],
          },
        ],
      },
      {
        id: "global",
        label: "Global",
        currency: "USD",
        groups: [
          {
            name: "Pases y paquetes",
            kind: "pass",
            items: [
              { name: "Pase Semanal", price: 1.8 },
              { name: "Pase Semanal x3", price: 5.39 },
              { name: "Pase VIP Básico", price: 5.15 },
              { name: "Pase VIP Plus", price: 12.3 },
              { name: "Pase Crepuscular", price: 8.14 },
              { name: "Paquete Elite Semanal", price: 0.93 },
              { name: "Paquete Épico Mensual", price: 5.38 },
            ],
          },
          {
            name: "Diamantes",
            kind: "diamond",
            unit: "diamantes",
            items: [
              { qty: 55, price: 0.97 },
              { qty: 86, price: 1.46 },
              { qty: 165, price: 2.77 },
              { qty: 172, price: 2.88 },
              { qty: 257, price: 4.23 },
              { qty: 565, price: 9.16, featured: true },
              { qty: 706, price: 11.38 },
              { qty: 1050, price: 17.17 },
              { qty: 1412, price: 22.77 },
              { qty: 2195, price: 33.36 },
              { qty: 3688, price: 57.44 },
              { qty: 5532, price: 86.63 },
              { qty: 9288, price: 143.94 },
            ],
          },
          {
            name: "Promo suministros",
            kind: "diamond",
            items: [
              { name: "Pase Semanal x3", price: 5.37 },
              { name: "55 diamantes + 2 Pases", price: 4.53 },
              { name: "86 diamantes + 2 Pases", price: 5.01 },
              { name: "165 diamantes + 1 Pase", price: 4.51 },
              { name: "172 diamantes + 1 Pase", price: 4.62 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "freefire",
    name: "Free Fire",
    regions: [
      {
        id: "ar",
        label: "Argentina",
        currency: "ARS",
        groups: [
          {
            name: "Pases y paquetes",
            kind: "pass",
            items: [
              { name: "Pase Semanal Básico", price: 1390 },
              { name: "Pase Semanal", price: 5380 },
              { name: "Pase Booyah", price: 7890 },
              { name: "Pase Mensual", price: 24980 },
            ],
          },
          {
            name: "Diamantes",
            kind: "diamond",
            unit: "diamantes",
            items: [
              { qty: 110, price: 1420 },
              { qty: 341, price: 4250 },
              { qty: 572, price: 7090, featured: true },
              { qty: 1166, price: 13260 },
              { qty: 2398, price: 27500 },
              { qty: 6160, price: 67890 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "cod",
    name: "COD Mobile",
    regions: [
      {
        id: "ar",
        label: "Argentina",
        currency: "ARS",
        groups: [
          {
            name: "Pases de batalla",
            kind: "pass",
            items: [
              { name: "Battle Pass", price: 4390 },
              { name: "Battle Pass Bundle", price: 8790 },
            ],
          },
          {
            name: "COD Points",
            kind: "coin",
            unit: "CP",
            items: [
              { qty: 420, price: 4690 },
              { qty: 880, price: 9390, featured: true },
              { qty: 1300, price: 13990 },
              { qty: 2400, price: 23490 },
              { qty: 5000, price: 46990 },
              { qty: 7400, price: 69890 },
              { qty: 10800, price: 98490 },
              { qty: 15800, price: 144590 },
              { qty: 21600, price: 193990 },
              { qty: 32400, price: 288990 },
              { qty: 54000, price: 476990 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "bloodstrike",
    name: "Blood Strike",
    regions: [
      {
        id: "ar",
        label: "Argentina",
        currency: "ARS",
        groups: [
          {
            name: "Pases de batalla",
            kind: "pass",
            items: [
              { name: "Strike Pass Elite", price: 6890 },
              { name: "Strike Pass Premium", price: 15490 },
            ],
          },
          {
            name: "Oro",
            kind: "coin",
            unit: "Oro",
            items: [
              { qty: 105, price: 1490 },
              { qty: 320, price: 4490 },
              { qty: 540, price: 7490, featured: true },
              { qty: 1100, price: 14890 },
              { qty: 2260, price: 29590 },
              { qty: 3360, price: 43990 },
              { qty: 5800, price: 73990 },
              { qty: 8060, price: 102490 },
              { qty: 11600, price: 145990 },
              { qty: 17400, price: 216990 },
              { qty: 29000, price: 358990 },
            ],
          },
        ],
      },
    ],
  },
];


const GAME_ICONS = {
  mlbb: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4.5 7 12 21l7.5-14L12 3Z"/><path d="M4.5 7h15M9 7l3 14 3-14"/></svg>`,
  freefire: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c2.5 2.2 4 4.7 4 7.2A4 4 0 1 1 8 10c0-1.1.3-2.2.8-3.2C9.4 9 10.5 10.6 12 12c0-2.8 0-5.5 0-9Z"/><path d="M8.5 14.5c.7 1.8 2 3 3.5 3.5 1.5-.5 2.8-1.7 3.5-3.5"/></svg>`,
  cod: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`,
  bloodstrike: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3 4 14h7l-1 7 9-11h-7l1-7Z"/></svg>`,
};
const ICONS = {
  diamond: `<svg class="pack-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><path d="M6 3h12l4 6-10 12L2 9Z" fill="currentColor" fill-opacity=".08"/><path d="M2 9h20"/><path d="M11 3 8 9l4 12 4-12-3-6"/></svg>`,
  pass: `<svg class="pack-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18" stroke-dasharray="2 3"/></svg>`,
  coin: `<svg class="pack-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.6"/></svg>`,
};

const QTY_FMT = new Intl.NumberFormat("es-AR");
const PRICE_FMT = Object.fromEntries(
  Object.entries(CURRENCIES).map(([code, cfg]) => [
    code,
    new Intl.NumberFormat(cfg.locale, { minimumFractionDigits: cfg.decimals, maximumFractionDigits: cfg.decimals }),
  ])
);

let CATALOG_DATA = null;
let PRICING_TIERS = null;
const state = { game: (GAMES[0]&&GAMES[0].id)||'mlbb', region: (GAMES[0]&&GAMES[0].regions[0]&&GAMES[0].regions[0].id)||'ar', pack: null };
const $ = (sel) => document.querySelector(sel);

function tierKey(item) { return item && item.qty != null ? String(item.qty) : String(item.name || ''); }
function activeRole() { return (typeof userRole==='function' ? userRole() : 'public'); }
function priceFor(item, gameId, regionId, role) {
  const base = Number(item?.price || 0);
  const r = role || activeRole();
  try {
    const byRole = (((PRICING_TIERS||{})[gameId]||{})[regionId]||{})[r] || (((PRICING_TIERS||{})[gameId]||{})[regionId]||{}).public;
    const k = tierKey(item);
    if (byRole && Object.prototype.hasOwnProperty.call(byRole, k)) {
      const v = Number(byRole[k]); if (Number.isFinite(v) && v>0) return v;
    }
  } catch {}
  return base;
}
function fmtPrice(value, code) {
  return CURRENCIES[code].prefix + PRICE_FMT[code].format(value) + (CURRENCIES[code].suffix || "");
}

function waLink(message) {
  return `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(message)}`;
}

function getCatalog() { return (CATALOG_DATA && CATALOG_DATA.length) ? CATALOG_DATA : GAMES; }
function currentGame() {
  const games = getCatalog();
  return games.find((g) => g.id === state.game) || games[0];
}

function currentRegion() {
  const game = currentGame();
  return game.regions.find((r) => r.id === state.region) || game.regions[0];
}

function describeItem(item, group) {
  return item.qty != null ? `${QTY_FMT.format(item.qty)} ${group.unit}` : item.name;
}

function packCard(item, group, game, region, gi, ii) {
  const selected = state.game === game.id && state.region === region.id && state.pack && state.pack.gi === gi && state.pack.ii === ii;
  const isQty = item.qty != null;
  const amount = isQty
    ? `<div class="pack-amount"><span class="pack-qty">${QTY_FMT.format(item.qty)}</span><small>${group.unit}</small></div>`
    : `<div class="pack-amount pack-amount-name"><span class="pack-qty">${item.name}</span></div>`;
  const price = priceFor(item, game.id, region.id, activeRole());
  return `<article class="pack ${item.featured ? "featured" : ""} ${selected ? "selected" : ""} reveal">
    ${item.featured ? '<span class="pack-badge">Más elegido</span>' : ""}
    <div class="pack-top">
      <span class="pack-icon-wrap">${ICONS[group.kind] || ICONS.diamond}</span>
      <span class="pack-type">${group.name}</span>
    </div>
    ${amount}
    <div class="pack-price">${fmtPrice(price, region.currency)}</div>
    <button type="button" class="btn ${selected ? "btn-primary" : "btn-outline"} pack-pick" data-pick-game="${game.id}" data-pick-region="${region.id}" data-pick-group="${gi}" data-pick-item="${ii}">${selected ? "Elegido" : "Elegir"}</button>
  </article>`;
}

async function loadPromos() {
  try {
    const r = await fetch("assets/promos.json?ts=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    if (j && j.games) window.__VETA_PROMOS = j.games;
  } catch (e) { /* fallback banners locales */ }
}
let turnstileWidgetId = null;
let turnstileToken = '';
function ensureTurnstile() {
  const key = String(CONFIG.turnstileSiteKey || '').trim();
  if (!key) return;
  if (document.querySelector('script[data-turnstile]')) return;
  window.__vetashopTurnstileCb = function () {
    const box = document.getElementById('turnstile-box');
    if (!box || !window.turnstile) return;
    box.style.display = 'block';
    turnstileWidgetId = window.turnstile.render(box, {
      sitekey: key,
      theme: 'dark',
      callback: (t) => { turnstileToken = t || ''; },
      'expired-callback': () => { turnstileToken = ''; },
      'error-callback': () => { turnstileToken = ''; },
    });
  };
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=__vetashopTurnstileCb&render=explicit';
  s.async = true; s.defer = true; s.dataset.turnstile = '1';
  document.head.appendChild(s);
}

async function loadConfig() {
  try {
    const r = await fetch("assets/config.json?ts=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    if (j && typeof j === "object") Object.assign(CONFIG, j);
    if (CONFIG.turnstileSiteKey) ensureTurnstile();
  } catch (e) { /* same-origin /api/validate */ }
}

async function loadCatalog() {
  try {
    const r = await fetch("assets/catalog.json?ts=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    if (Array.isArray(j) && j.length) CATALOG_DATA = j;
  } catch (e) { /* fallback GAMES */ }
  try {
    const r = await fetch("assets/pricing-tiers.json?ts=" + Date.now(), { cache: "no-store" });
    if (r.ok) {
      const j = await r.json();
      if (j && typeof j === 'object') PRICING_TIERS = j;
    }
  } catch (e) { /* base catalog prices */ }
  // Live prices from Firu base + % (server calculates). Fallback: static tiers.
  try {
    const endpoint = (CONFIG.productsEndpoint || '/api/products');
    const url = new URL(endpoint, window.location.href);
    url.searchParams.set('game', state.game || 'mlbb');
    url.searchParams.set('pricing', '1');
    const r = await fetch(url.toString(), { headers: { 'Accept': 'application/json' }, cache: 'no-store' });
    const j = await r.json().catch(()=>null);
    if (r.ok && j && j.ok && j.tiers && typeof j.tiers === 'object') {
      PRICING_TIERS = { ...(PRICING_TIERS||{}), ...j.tiers };
      window.__VETA_PRICING_META = { updatedAt: j.updatedAt, usdArsRate: j.usdArsRate, source: j.source || 'firu_live' };
    }
  } catch (e) { /* keep static */ }
}

function setAuthMsg(text, kind) {
  const el = document.getElementById('auth-msg');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'form-note ' + (kind || '');
}
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function safeHttpUrl(u) {
  try {
    const x = new URL(String(u||''), window.location.origin);
    return (x.protocol === 'https:') ? x.href : '';
  } catch { return ''; }
}
async function syncCreatorRole() {
  if (!supabaseClient || !currentUser) return;
  try { await supabaseClient.rpc('sync_creator_role'); } catch {}
}

async function loadEcosystem() {
  const teamsEl = document.getElementById('teams-list');
  const tournEl = document.getElementById('tournaments-list');
  const liveEl = document.getElementById('live-list');
  if (!supabaseClient) return;

  // public blocks
  try {
    const { data, error } = await supabaseClient.from('tournaments').select('id,title,game,status,starts_at,prize,prize_status').neq('status','draft').order('starts_at', { ascending:true }).limit(20);
    if (!error && tournEl) {
      tournEl.innerHTML = (data && data.length)
        ? data.map(t => `<div class="eco-item"><strong>${escapeHtml(t.title)}</strong><span>${escapeHtml((t.game||'Multi').toUpperCase())} · ${escapeHtml(t.status||'')}${t.prize ? ' · Premio: '+escapeHtml(t.prize):''}${t.prize_status ? ' · '+escapeHtml(t.prize_status):''}</span></div>`).join('')
        : '<div class="eco-empty">Todavía no hay torneos publicados.</div>';
    }
  } catch { if (tournEl) tournEl.innerHTML = '<div class="eco-empty">No se pudieron cargar torneos (ejecutá SQL de Supabase).</div>'; }

  try {
    const { data, error } = await supabaseClient.from('live_streams').select('id,title,platform,channel,channel_url,is_live,starts_at').order('is_live', {ascending:false}).order('created_at', {ascending:false}).limit(20);
    if (!error) {
      const anyLive = !!(data || []).some(s => s.is_live);
      const dot = document.getElementById('live-page-dot');
      const pill = document.getElementById('live-page-pill');
      const note = document.getElementById('live-page-note');
      const navDot = document.getElementById('nav-live-dot');
      const navLink = document.querySelector('.nav-live-link');
      if (dot) { dot.classList.toggle('is-live', anyLive); dot.classList.toggle('is-off', !anyLive); }
      if (pill) { pill.textContent = anyLive ? 'EN VIVO' : 'OFFLINE'; pill.classList.toggle('is-live', anyLive); }
      if (note) note.textContent = anyLive ? 'Hay una transmisión en vivo ahora mismo.' : 'Cuando haya una transmisión en vivo, aparece acá.';
      if (navDot) { navDot.classList.toggle('is-live', anyLive); navDot.classList.toggle('is-off', !anyLive); }
      if (navLink) navLink.classList.toggle('is-live-now', anyLive);
      if (liveEl) liveEl.innerHTML = (data && data.length)
        ? data.map(s => {
            const url = safeHttpUrl(s.channel_url || (s.platform === 'twitch' && s.channel ? `https://twitch.tv/${encodeURIComponent(String(s.channel||'').replace(/[^a-zA-Z0-9_]/g,''))}` : ''));
            const live = !!s.is_live;
            return `<div class="eco-item live-item ${live ? 'is-live' : ''}">
              <div class="live-item-head">
                <strong>${escapeHtml(s.title || s.channel || 'Stream')}</strong>
                <span class="live-status ${live ? 'is-live':'is-off'}"><span class="live-dot ${live ? 'is-live':'is-off'}" aria-hidden="true"></span>${live ? 'EN VIVO' : 'OFFLINE'}</span>
              </div>
              <span class="meta">${escapeHtml((s.platform||'Twitch').toUpperCase())}${s.channel ? ' · '+escapeHtml(s.channel):''}</span>
              ${url ? `<div class="eco-actions"><a class="btn ${live ? 'btn-primary':'btn-outline'} btn-sm" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Ver en Twitch</a></div>`:''}
            </div>`;
          }).join('')
        : '<div class="eco-empty">No hay transmisiones cargadas por ahora.</div>';
    }
  } catch { if (liveEl) liveEl.innerHTML = '<div class="eco-empty">No se pudieron cargar transmisiones (ejecutá SQL de Supabase).</div>'; }

  if (!currentUser) {
    currentProfile = null;
    if (teamsEl) teamsEl.innerHTML = '<div class="eco-empty">Iniciá sesión para ver tus equipos.</div>';
    const pmsg = document.getElementById('eco-profile-msg'); if (pmsg) pmsg.textContent = 'Iniciá sesión para editar tu perfil.';
    return;
  }
  if (ecoLoadedFor === currentUser.id) return;
  ecoLoadedFor = currentUser.id;

  try {
    let prof = await supabaseClient.from('profiles').select('id,email,display_name,whatsapp,favorite_game,role').eq('id', currentUser.id).maybeSingle();
    if (prof.error || !prof.data) {
      const payload = { id: currentUser.id, email: currentUser.email || null, display_name: currentUser.user_metadata?.full_name || currentUser.user_metadata?.name || '' };
      await supabaseClient.from('profiles').upsert(payload, { onConflict: 'id' });
    }
    await syncCreatorRole();
    prof = await supabaseClient.from('profiles').select('id,email,display_name,whatsapp,favorite_game,avatar_url,role').eq('id', currentUser.id).maybeSingle();
    if (prof.error) prof = await supabaseClient.from('profiles').select('id,email,display_name,whatsapp,favorite_game,role').eq('id', currentUser.id).maybeSingle();
    if (!prof.error && prof.data) {
      currentProfile = prof.data;
      const n = document.getElementById('eco-name'); if (n) n.value = prof.data.display_name || '';
      const w = document.getElementById('eco-whatsapp'); if (w) w.value = prof.data.whatsapp || '';
      const g = document.getElementById('eco-game'); if (g) g.value = prof.data.favorite_game || '';
      const av = document.getElementById('profile-avatar-preview');
      if (av) av.src = prof.data.avatar_url || 'assets/logo-icon-dark.png';
      updateAuthUI();
      const h = (location.hash || '').replace('#','').toLowerCase();
      if (h === 'admin' && isOwnerRole()) loadAdminPanel();
    }
  } catch {}
  try {
    const { data, error } = await supabaseClient.from('teams').select('id,name,game,tag,created_at').eq('owner_id', currentUser.id).order('created_at', { ascending:false }).limit(20);
    if (!error && teamsEl) {
      teamsEl.innerHTML = (data && data.length)
        ? data.map(t => `<div class="eco-item"><strong>${escapeHtml(t.name)}</strong><span>${escapeHtml((t.game||'Juego').toUpperCase())}${t.tag ? ' · '+escapeHtml(t.tag):''}</span></div>`).join('')
        : '<div class="eco-empty">Todavía no creaste equipos.</div>';
    }
  } catch { if (teamsEl) teamsEl.innerHTML = '<div class="eco-empty">No se pudieron cargar equipos (ejecutá SQL de Supabase).</div>'; }
}
async function resizeAvatarFile(file) {
  const img = await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => { URL.revokeObjectURL(url); resolve(i); };
    i.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    i.src = url;
  });
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  const min = Math.min(img.width, img.height);
  const sx = (img.width - min) / 2;
  const sy = (img.height - min) / 2;
  ctx.fillStyle = '#111'; ctx.fillRect(0,0,size,size);
  ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  if (!blob) throw new Error('avatar_encode_failed');
  return blob;
}

function wireEcosystem() {
  document.getElementById('profile-avatar')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { showToast('Usá JPG, PNG o WebP.'); e.target.value=''; return; }
    const url = URL.createObjectURL(file);
    const av = document.getElementById('profile-avatar-preview');
    if (av) av.src = url;
    const note = document.getElementById('profile-avatar-note'); if (note) note.textContent = 'Foto lista para guardar.';
  });
  document.getElementById('suggestion-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = document.getElementById('suggestion-text')?.value.trim();
    const name = document.getElementById('suggestion-name')?.value.trim() || null;
    const contact = document.getElementById('suggestion-contact')?.value.trim() || null;
    const out = document.getElementById('suggestion-msg');
    if (!message || message.length < 3) { if (out) { out.textContent = 'Escribí una sugerencia (mínimo 3 caracteres).'; out.className='form-note warn'; } return; }
    if (!supabaseClient) { if (out) { out.textContent = 'No se pudo enviar ahora. Escribinos por WhatsApp.'; out.className='form-note err'; } return; }
    if (out) { out.textContent = 'Enviando...'; out.className='form-note'; }
    const { error } = await supabaseClient.from('suggestions').insert({ message, name, contact, user_id: currentUser?.id || null });
    if (error) {
      console.warn('suggestion', error);
      if (out) { out.textContent = 'No se pudo enviar (falta configurar tabla suggestions en Supabase).'; out.className='form-note err'; }
      return;
    }
    document.getElementById('suggestion-form')?.reset();
    if (out) { out.textContent = '¡Gracias! Recibimos tu sugerencia.'; out.className='form-note ok'; }
    showToast('Sugerencia enviada.');
  });
  document.getElementById('profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!requireAuth('Iniciá sesión para guardar tu perfil.')) return;
    const payload = {
      id: currentUser.id,
      email: currentUser.email || null,
      display_name: document.getElementById('eco-name')?.value.trim() || null,
      whatsapp: document.getElementById('eco-whatsapp')?.value.trim() || null,
      favorite_game: document.getElementById('eco-game')?.value || null,
    };
    const avatarFile = document.getElementById('profile-avatar')?.files?.[0];
    const note = document.getElementById('profile-avatar-note');
    if (avatarFile) {
      try {
        if (note) note.textContent = 'Subiendo foto...';
        const blob = await resizeAvatarFile(avatarFile);
        const path = `${currentUser.id}/avatar.jpg`;
        const up = await supabaseClient.storage.from('avatars').upload(path, blob, { upsert:true, contentType:'image/jpeg', cacheControl:'3600' });
        if (up.error) throw up.error;
        const pub = supabaseClient.storage.from('avatars').getPublicUrl(path);
        payload.avatar_url = (pub?.data?.publicUrl || '') ? `${pub.data.publicUrl}?v=${Date.now()}` : undefined;
      } catch (err) {
        console.warn('avatar upload', err);
        if (note) note.textContent = 'No se pudo subir la foto (creá bucket "avatars" público en Supabase).';
        showToast('No se pudo subir la foto.');
        return;
      }
    }
    const { data, error } = await supabaseClient.from('profiles').upsert(payload, { onConflict:'id' }).select().maybeSingle();
    if (error) { showToast('No se pudo guardar el perfil.'); console.warn('profile save', error); return; }
    currentProfile = data || payload;
    const av = document.getElementById('profile-avatar-preview');
    if (av && (currentProfile?.avatar_url || payload.avatar_url)) av.src = currentProfile.avatar_url || payload.avatar_url;
    const inp = document.getElementById('profile-avatar'); if (inp) inp.value = '';
    if (note) note.textContent = 'Foto actualizada.';
    updateAuthUI();
    showToast('Perfil guardado.');
  });
  document.getElementById('team-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!requireAuth('Iniciá sesión para crear un equipo.')) return;
    if (!canManageTeams()) { showToast('Solo admins o capitanes designados pueden crear equipos.'); return; }
    const name = document.getElementById('team-name')?.value.trim();
    const game = document.getElementById('team-game')?.value || null;
    if (!name) { showToast('Poné un nombre para el equipo.'); return; }
    const { error } = await supabaseClient.from('teams').insert({ name, game, owner_id: currentUser.id });
    if (error) { showToast('No se pudo crear el equipo.'); console.warn('team create', error); return; }
    document.getElementById('team-name').value = '';
    ecoLoadedFor = '';
    await loadEcosystem();
    showToast('Equipo creado.');
  });

  document.getElementById('admin-refresh-suggestions')?.addEventListener('click', () => loadAdminPanel());
  document.getElementById('admin-refresh-users')?.addEventListener('click', () => loadAdminUsers());
  document.getElementById('admin-user-search-form')?.addEventListener('submit', (e)=>{ e.preventDefault(); loadAdminUsers(document.getElementById('admin-user-email')?.value.trim() || ''); });
  document.getElementById('admin-user-sort')?.addEventListener('change', ()=> loadAdminUsers(document.getElementById('admin-user-email')?.value.trim() || ''));
  document.getElementById('admin-creator-form')?.addEventListener('submit', adminAddCreator);
  document.getElementById('admin-live-form')?.addEventListener('submit', adminAddLive);
  document.getElementById('admin-tournament-form')?.addEventListener('submit', adminCreateTournament);
  document.getElementById('admin-ban-form')?.addEventListener('submit', adminAddBan);
}

async function getAccessToken() {
  if (!supabaseClient) return null;
  try {
    const { data } = await supabaseClient.auth.getSession();
    return data?.session?.access_token || null;
  } catch { return null; }
}

async function adminApi(action, opts={}) {
  const token = await getAccessToken();
  if (!token) throw new Error('auth_required');
  const base = (CONFIG.adminEndpoint || '/api/admin');
  const u = new URL(base, window.location.href);
  const params = opts.params || {};
  if ((opts.method || 'GET') !== 'POST') {
    u.searchParams.set('action', action);
    Object.entries(params).forEach(([k,v]) => { if (v != null && v !== '') u.searchParams.set(k, String(v)); });
  }
  const r = await fetch(u.toString(), {
    method: opts.method || 'GET',
    headers: { 'Accept':'application/json', 'Content-Type':'application/json', 'Authorization': `Bearer ${token}` },
    body: (opts.method === 'POST') ? JSON.stringify({ action, ...(opts.body||{}) }) : undefined
  });
  const j = await r.json().catch(()=>null);
  if (!r.ok || !j?.ok) throw new Error(j?.error || 'admin_error');
  return j;
}

async function loadAdminPanel() {
  const gate = () => {
    const ok = isOwnerRole();
    const el = document.getElementById('admin-suggestions');
    if (!ok && el) el.innerHTML = '<div class="eco-empty">Acceso solo para Owner/Co-Owner/Admin.</div>';
    return ok;
  };
  if (!supabaseClient) return;
  if (!gate()) return;
  await loadAdminPerms();
  await Promise.all([loadAdminSuggestions(), loadAdminUsers(), loadAdminBans(), loadAdminCreators(), loadAdminLive(), loadAdminTournaments()]);
}

async function loadAdminUsers(emailFilter='') {
  const el = document.getElementById('admin-users'); if (!el) return;
  try {
    const f = (emailFilter||'').trim().toLowerCase();
    const sortMode = document.getElementById('admin-user-sort')?.value || 'rank';
    const j = await adminApi('users', { params: f ? { email: f } : {} });
    const data = j.users || [];
    const roles = sortRoles(['public','socio','creador','capitan','admin','programador','coowner','owner']);
    const roleLabel = (r)=>({public:'Público',socio:'Socio',creador:'Creador',capitan:'Capitán',admin:'Admin',coowner:'Co-Owner',owner:'Owner',programador:'Programador'}[r]||r);
    if (sortMode === 'name') data.sort((a,b)=> String(a.display_name||a.email||'').localeCompare(String(b.display_name||b.email||'')));
    else if (sortMode === 'recent') data.sort((a,b)=> String(b.created_at||'').localeCompare(String(a.created_at||'')));
    else data.sort((a,b)=> (roleRank(a.role)-roleRank(b.role)) || String(a.display_name||a.email||'').localeCompare(String(b.display_name||b.email||'')));
    el.innerHTML = (data && data.length) ? data.map(u => `
      <div class="eco-item">
        <strong>${escapeHtml(u.display_name || u.email || u.id)}</strong>
        <span class="meta">${escapeHtml(u.email || 'sin email')} · rol: ${escapeHtml(roleLabel(u.role || 'public'))}</span>
        <div class="eco-actions">
          <div class="role-picker" data-role-picker="${u.id}" data-value="${escapeHtml(u.role || 'public')}">
            <button type="button" class="role-picker-btn" data-role-toggle="${u.id}">
              <span class="role-picker-left"><span class="role-dot role-${escapeHtml(u.role || 'public')}"></span><span class="role-picker-text">${escapeHtml(roleLabel(u.role || 'public'))}</span></span>
              <span class="role-picker-caret">▾</span>
            </button>
            <div class="role-picker-menu">
              ${roles.map(r=>`<button type="button" class="role-option ${u.role===r?'selected':''}" data-role-pick="${u.id}" data-role-value="${r}"><span class="role-dot role-${r}"></span><span>${roleLabel(r)}</span></button>`).join('')}
            </div>
          </div>
          <button class="btn btn-outline btn-sm" data-role-save="${u.id}">Guardar rol</button>
        </div>
      </div>`).join('') : '<div class="eco-empty">No se encontraron usuarios.</div>';

    el.querySelectorAll('[data-role-toggle]').forEach(btn => btn.addEventListener('click', (e) => {
      e.preventDefault();
      const wrap = btn.closest('.role-picker');
      el.querySelectorAll('.role-picker.open').forEach(p => { if (p !== wrap) p.classList.remove('open'); });
      wrap?.classList.toggle('open');
    }));
    el.querySelectorAll('[data-role-pick]').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.rolePick;
      const role = btn.dataset.roleValue;
      const wrap = el.querySelector(`[data-role-picker="${CSS.escape(id)}"]`);
      if (!wrap) return;
      wrap.dataset.value = role;
      wrap.querySelector('.role-picker-text').textContent = roleLabel(role);
      const dot = wrap.querySelector('.role-picker-btn .role-dot');
      if (dot) dot.className = `role-dot role-${role}`;
      wrap.querySelectorAll('.role-option').forEach(o => o.classList.toggle('selected', o.dataset.roleValue === role));
      wrap.classList.remove('open');
    }));
    document.addEventListener('click', (ev) => {
      if (!ev.target.closest('.role-picker')) el.querySelectorAll('.role-picker.open').forEach(p => p.classList.remove('open'));
    }, { once: true });

    el.querySelectorAll('[data-role-save]').forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.roleSave;
      const wrap = el.querySelector(`[data-role-picker="${CSS.escape(id)}"]`);
      const role = wrap?.dataset.value || 'public';
      try {
        await adminApi('set_role', { method:'POST', body:{ user_id:id, role } });
        showToast('Rol actualizado.');
        if (currentUser && currentUser.id === id) { currentProfile = { ...(currentProfile||{}), role }; updateAuthUI(); }
        loadAdminUsers(document.getElementById('admin-user-email')?.value.trim() || '');
      } catch (e) { console.warn(e); const msg = (e?.message || '').toLowerCase(); showToast(msg.includes('cannot_change_own_role') ? 'No podés cambiar tu propio rol.' : (msg.includes('forbidden')||msg.includes('only_owner')||msg.includes('above_yours')) ? 'Solo podés gestionar roles por debajo del tuyo.' : msg.includes('auth') ? 'Sesión inválida, volvé a iniciar sesión.' : 'No se pudo cambiar rol.'); }
    }));
  } catch (e) {
    console.warn(e);
    const msg = (e && e.message) ? e.message : 'error';
    el.innerHTML = `<div class="eco-empty">No se pudieron cargar usuarios (${escapeHtml(msg)}).</div>`;
  }
}

function applyRoleOrder(perms=[]) {
  if (!Array.isArray(perms) || !perms.length) return;
  const sorted = [...perms].sort((a,b)=> (Number(a.rank??999)-Number(b.rank??999)) || String(a.role).localeCompare(String(b.role)));
  const roles = sorted.map(p=>String(p.role||'').toLowerCase()).filter(Boolean);
  if (roles.length) ROLE_ORDER = roles;
}

async function loadAdminPerms() {
  const el = document.getElementById('admin-perms'); if (!el) return;
  const pickerHost = document.getElementById('admin-perms-role-picker');
  try {
    const j = await adminApi('perms');
    const perms = j.perms || [];
    applyRoleOrder(perms);
    const roles = sortRoles(perms.map(p => p.role));
    perms.sort((a,b)=>roleRank(a.role)-roleRank(b.role));
    const roleLabel = (r)=>({public:'Público',socio:'Socio',creador:'Creador',capitan:'Capitán',admin:'Admin',programador:'Programador',coowner:'Co-Owner',owner:'Owner'}[r]||r);
    let selected = (window.__adminPermRole && roles.includes(window.__adminPermRole)) ? window.__adminPermRole : (roles.includes('public') ? 'public' : roles[0]);
    const fields = [
      ['can_buy','Comprar'],
      ['can_create_team','Crear equipos'],
      ['can_manage_tournaments','Gestionar torneos'],
      ['can_manage_live','Gestionar en vivo'],
      ['can_manage_creators','Gestionar creadores'],
      ['can_manage_roles','Gestionar roles'],
      ['can_manage_bans','Gestionar baneos'],
      ['can_view_suggestions','Ver sugerencias'],
    ];
    const render = () => {
      window.__adminPermRole = selected;
      if (pickerHost) {
        pickerHost.innerHTML = `
          <div class="role-picker" id="admin-perms-rolepick" data-value="${escapeHtml(selected||'')}">
            <button type="button" class="role-picker-btn" id="admin-perms-rolebtn">
              <span class="role-picker-left"><span class="role-dot role-${escapeHtml(selected||'public')}"></span><span class="role-picker-text">${escapeHtml(roleLabel(selected||''))}</span></span>
              <span class="role-picker-caret">▾</span>
            </button>
            <div class="role-picker-menu">
              ${roles.map(r=>`<button type="button" class="role-option ${selected===r?'selected':''}" data-perms-role="${escapeHtml(r)}"><span class="role-dot role-${escapeHtml(r)}"></span><span>${escapeHtml(roleLabel(r))}</span></button>`).join('')}
            </div>
          </div>`;
        const wrap = pickerHost.querySelector('#admin-perms-rolepick');
        pickerHost.querySelector('#admin-perms-rolebtn')?.addEventListener('click', (e)=>{ e.preventDefault(); e.stopPropagation(); wrap?.classList.toggle('open'); });
        pickerHost.querySelectorAll('[data-perms-role]').forEach(btn=>btn.addEventListener('click', ()=>{ selected = btn.dataset.permsRole; render(); }));
        if (!window.__adminPermsCloseBound) {
          window.__adminPermsCloseBound = true;
          document.addEventListener('click', (ev) => {
            const w = document.getElementById('admin-perms-rolepick');
            if (w && !w.contains(ev.target)) w.classList.remove('open');
          });
        }
      }
      const p = perms.find(x => x.role === selected);
      if (!p) { el.innerHTML = '<div class="eco-empty">No hay permisos para ese rol.</div>'; return; }
      el.innerHTML = `
        <div class="eco-item">
          <strong>Jerarquía de roles</strong>
          <span class="meta">Arriba = más importante. Subí/bajá y guardá el orden.</span>
          <div class="role-order-list" id="role-order-list">
            ${roles.map((r,idx)=>`
              <div class="role-order-row" data-role-order="${escapeHtml(r)}" draggable="true">
                <span class="role-order-name"><span class="role-dot role-${escapeHtml(r)}"></span>${escapeHtml(roleLabel(r))}</span>
                <div class="role-order-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-role-move="${escapeHtml(r)}" data-dir="up" ${idx===0?'disabled':''}>↑</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-role-move="${escapeHtml(r)}" data-dir="down" ${idx===roles.length-1?'disabled':''}>↓</button>
                </div>
              </div>`).join('')}
          </div>
          <div class="eco-actions"><button class="btn btn-outline btn-sm" id="admin-role-order-save">Guardar orden</button></div>
        </div>
        <div class="eco-item">
          <strong>${escapeHtml(roleLabel(p.role))}</strong>
          <span class="meta">Permisos del rol: ${escapeHtml(p.role)}</span>
          <div class="perm-grid">
            ${fields.map(([k,label]) => `<label class="perm-toggle"><input type="checkbox" data-perm-role="${escapeHtml(p.role)}" data-perm-key="${k}" ${p[k]?'checked':''}> <span>${label}</span></label>`).join('')}
          </div>
          <div class="eco-actions"><button class="btn btn-outline btn-sm" id="admin-perms-save">Guardar permisos</button></div>
        </div>`;
      el.querySelectorAll('[data-role-move]').forEach(btn => btn.addEventListener('click', () => {
        const role = btn.dataset.roleMove;
        const dir = btn.dataset.dir;
        const i = roles.indexOf(role);
        if (i < 0) return;
        const j = dir === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= roles.length) return;
        [roles[i], roles[j]] = [roles[j], roles[i]];
        render();
      }));
      let dragRole = null;
      el.querySelectorAll('[data-role-order]').forEach(row => {
        row.addEventListener('dragstart', ()=>{ dragRole = row.dataset.roleOrder; row.classList.add('dragging'); });
        row.addEventListener('dragend', ()=>{ row.classList.remove('dragging'); dragRole = null; });
        row.addEventListener('dragover', (e)=>{ e.preventDefault(); });
        row.addEventListener('drop', (e)=>{
          e.preventDefault();
          const target = row.dataset.roleOrder;
          if (!dragRole || !target || dragRole === target) return;
          const from = roles.indexOf(dragRole); const to = roles.indexOf(target);
          if (from < 0 || to < 0) return;
          roles.splice(to, 0, roles.splice(from,1)[0]);
          render();
        });
      });
      el.querySelector('#admin-role-order-save')?.addEventListener('click', async () => {
        try {
          const ranks = roles.map((role, idx) => ({ role, rank: (idx + 1) * 10 }));
          await adminApi('set_role_ranks', { method:'POST', body:{ ranks } });
          ROLE_ORDER = [...roles];
          showToast('Orden de roles guardado.');
          await loadAdminPerms();
          loadAdminUsers(document.getElementById('admin-user-email')?.value.trim() || '');
        } catch (e) { console.warn(e); showToast('No se pudo guardar el orden: ' + (e?.message || 'error')); }
      });
      el.querySelector('#admin-perms-save')?.addEventListener('click', async () => {
        const body = { role: p.role };
        el.querySelectorAll(`[data-perm-role="${CSS.escape(p.role)}"]`).forEach(i => { body[i.dataset.permKey] = !!i.checked; });
        try { await adminApi('set_perm', { method:'POST', body }); showToast('Permisos guardados.'); }
        catch (e) { console.warn(e); showToast('No se pudieron guardar permisos.'); }
      });
    };
    render();
  } catch (e) { console.warn(e); el.innerHTML = '<div class="eco-empty">No se pudieron cargar permisos (falta schema-roles-bans.sql o secrets).</div>'; }
}

async function loadAdminBans() {
  const el = document.getElementById('admin-bans'); if (!el) return;
  try {
    const j = await adminApi('bans');
    const bans = (j.bans||[]).filter(b => b.active !== false);
    el.innerHTML = bans.length ? bans.map(b => `
      <div class="eco-item">
        <strong>${escapeHtml(b.ip || b.email || 'Ban')}</strong>
        <span class="meta">${escapeHtml([b.email,b.reason].filter(Boolean).join(' · ') || 'Sin detalle')}</span>
        <div class="eco-actions"><button class="btn btn-ghost btn-sm" data-ban-remove="${b.id}">Quitar</button></div>
      </div>`).join('') : '<div class="eco-empty">No hay baneos activos.</div>';
    el.querySelectorAll('[data-ban-remove]').forEach(btn => btn.addEventListener('click', async () => {
      try { await adminApi('remove_ban', { method:'POST', body:{ id:Number(btn.dataset.banRemove) } }); loadAdminBans(); }
      catch (e) { console.warn(e); showToast('No se pudo quitar baneo.'); }
    }));
  } catch (e) { console.warn(e); el.innerHTML = '<div class="eco-empty">No se pudieron cargar baneos (falta schema-roles-bans.sql o secrets).</div>'; }
}

async function adminAddBan(e) {
  e.preventDefault();
  const ip = document.getElementById('admin-ban-ip')?.value.trim() || null;
  const email = document.getElementById('admin-ban-email')?.value.trim() || null;
  const reason = document.getElementById('admin-ban-reason')?.value.trim() || null;
  if (!ip && !email) { showToast('Poné IP o email.'); return; }
  try {
    await adminApi('add_ban', { method:'POST', body:{ ip, email, reason } });
    e.target.reset();
    showToast('Baneo agregado.');
    loadAdminBans();
  } catch (e2) { console.warn(e2); showToast('No se pudo agregar baneo.'); }
}

async function loadAdminSuggestions() {
  const el = document.getElementById('admin-suggestions'); if (!el) return;
  const { data, error } = await supabaseClient.from('suggestions').select('id,name,contact,message,created_at').order('created_at', { ascending:false }).limit(50);
  if (error) { el.innerHTML = '<div class="eco-empty">No se pudieron cargar sugerencias (ejecutá SQL admin/suggestions).</div>'; return; }
  el.innerHTML = (data && data.length) ? data.map(s => `
    <div class="eco-item">
      <strong>${escapeHtml(s.name || 'Anónimo')}</strong>
      <span class="meta">${escapeHtml(new Date(s.created_at).toLocaleString('es-AR'))}${s.contact ? ' · '+escapeHtml(s.contact):''}</span>
      <span class="meta">${escapeHtml(s.message)}</span>
      <div class="eco-actions"><button class="btn btn-ghost btn-sm" data-admin-del-suggestion="${s.id}">Borrar</button></div>
    </div>`).join('') : '<div class="eco-empty">No hay sugerencias todavía.</div>';
  el.querySelectorAll('[data-admin-del-suggestion]').forEach(btn => btn.addEventListener('click', async () => {
    const id = Number(btn.dataset.adminDelSuggestion);
    await supabaseClient.from('suggestions').delete().eq('id', id);
    loadAdminSuggestions();
  }));
}

async function loadAdminCreators() {
  const el = document.getElementById('admin-creators'); if (!el) return;
  const { data, error } = await supabaseClient.from('creator_whitelist').select('id,twitch_login,display_name,twitch_url,active,created_at').order('created_at',{ascending:false}).limit(50);
  if (error) { el.innerHTML = '<div class="eco-empty">No se pudo cargar la lista (ejecutá supabase/schema-admin-live.sql).</div>'; return; }
  el.innerHTML = (data && data.length) ? data.map(c => `
    <div class="eco-item">
      <strong>${escapeHtml(c.display_name || c.twitch_login)}</strong>
      <span class="meta">${escapeHtml(c.twitch_login)} · ${c.active ? 'activo' : 'inactivo'}</span>
      ${safeHttpUrl(c.twitch_url) ? `<span class="meta">${escapeHtml(c.twitch_url)}</span>`:''}
      <div class="eco-actions">
        <button class="btn btn-ghost btn-sm" data-admin-toggle-creator="${c.id}" data-active="${c.active ? '1':'0'}">${c.active ? 'Desactivar':'Activar'}</button>
        <button class="btn btn-ghost btn-sm" data-admin-del-creator="${c.id}">Borrar</button>
      </div>
    </div>`).join('') : '<div class="eco-empty">No hay creadores cargados.</div>';
  el.querySelectorAll('[data-admin-toggle-creator]').forEach(btn => btn.addEventListener('click', async () => {
    await supabaseClient.from('creator_whitelist').update({ active: btn.dataset.active !== '1' }).eq('id', Number(btn.dataset.adminToggleCreator));
    loadAdminCreators();
  }));
  el.querySelectorAll('[data-admin-del-creator]').forEach(btn => btn.addEventListener('click', async () => {
    await supabaseClient.from('creator_whitelist').delete().eq('id', Number(btn.dataset.adminDelCreator));
    loadAdminCreators();
  }));
}
async function adminAddCreator(e) {
  e.preventDefault();
  if (!isOwnerRole()) return;
  const twitch_login = document.getElementById('admin-creator-login')?.value.trim().toLowerCase().replace(/^@/,'');
  const display_name = document.getElementById('admin-creator-name')?.value.trim() || null;
  const twitch_url = document.getElementById('admin-creator-url')?.value.trim() || (twitch_login ? `https://twitch.tv/${twitch_login}` : null);
  if (!twitch_login) return;
  const { error } = await supabaseClient.from('creator_whitelist').insert({ twitch_login, display_name, twitch_url, active:true, created_by: currentUser.id });
  if (error) { showToast('No se pudo agregar creador.'); console.warn(error); return; }
  e.target.reset();
  showToast('Creador agregado.');
  loadAdminCreators();
}

async function loadAdminLive() {
  const el = document.getElementById('admin-live-list'); if (!el) return;
  const { data, error } = await supabaseClient.from('live_streams').select('id,title,channel,channel_url,is_live,platform').order('created_at',{ascending:false}).limit(30);
  if (error) { el.innerHTML = '<div class="eco-empty">No se pudieron cargar streams (ejecutá supabase/schema-admin-live.sql).</div>'; return; }
  el.innerHTML = (data && data.length) ? data.map(s => `
    <div class="eco-item">
      <strong>${escapeHtml(s.title)}</strong>
      <span class="meta">${s.is_live ? '🔴 EN VIVO' : 'offline'} · ${escapeHtml(s.channel||'')}</span>
      <div class="eco-actions">
        <button class="btn btn-ghost btn-sm" data-admin-live-toggle="${s.id}" data-live="${s.is_live?'1':'0'}">${s.is_live?'Marcar offline':'Marcar en vivo'}</button>
        <button class="btn btn-ghost btn-sm" data-admin-live-del="${s.id}">Borrar</button>
      </div>
    </div>`).join('') : '<div class="eco-empty">No hay streams cargados.</div>';
  el.querySelectorAll('[data-admin-live-toggle]').forEach(btn => btn.addEventListener('click', async () => {
    await supabaseClient.from('live_streams').update({ is_live: btn.dataset.live !== '1' }).eq('id', Number(btn.dataset.adminLiveToggle));
    loadAdminLive(); ecoLoadedFor=''; loadEcosystem();
  }));
  el.querySelectorAll('[data-admin-live-del]').forEach(btn => btn.addEventListener('click', async () => {
    await supabaseClient.from('live_streams').delete().eq('id', Number(btn.dataset.adminLiveDel));
    loadAdminLive(); ecoLoadedFor=''; loadEcosystem();
  }));
}
async function adminAddLive(e) {
  e.preventDefault();
  if (!isOwnerRole()) return;
  const title = document.getElementById('admin-live-title')?.value.trim();
  const channel = document.getElementById('admin-live-channel')?.value.trim().replace(/^@/,'');
  const channel_url = document.getElementById('admin-live-url')?.value.trim() || (channel ? `https://twitch.tv/${channel}` : null);
  const is_live = !!document.getElementById('admin-live-islive')?.checked;
  if (!title || !channel) return;
  const { error } = await supabaseClient.from('live_streams').insert({ title, platform:'twitch', channel, channel_url, is_live, created_by: currentUser.id });
  if (error) { showToast('No se pudo guardar stream.'); console.warn(error); return; }
  e.target.reset(); showToast('Stream guardado.'); loadAdminLive(); ecoLoadedFor=''; loadEcosystem();
}

async function loadAdminTournaments() {
  const el = document.getElementById('admin-tournaments'); if (!el) return;
  const { data, error } = await supabaseClient.from('tournaments').select('id,title,game,status,prize,prize_status,organizer_name,starts_at').order('created_at',{ascending:false}).limit(30);
  if (error) { el.innerHTML = '<div class="eco-empty">No se pudieron cargar torneos (ejecutá supabase/schema-admin-live.sql).</div>'; return; }
  el.innerHTML = (data && data.length) ? data.map(t => `
    <div class="eco-item">
      <strong>${escapeHtml(t.title)}</strong>
      <span class="meta">${escapeHtml(t.game||'Multi')} · torneo: ${escapeHtml(t.status)} · premio: ${escapeHtml(t.prize_status||'pending')}</span>
      <span class="meta">${escapeHtml(t.organizer_name||'Sin organizador')}${t.prize ? ' · '+escapeHtml(t.prize):''}</span>
      <div class="eco-actions">
        <button class="btn btn-ghost btn-sm" data-tour-prize-paid="${t.id}">Premio pagado</button>
        <button class="btn btn-ghost btn-sm" data-tour-open="${t.id}">Publicar</button>
        <button class="btn btn-ghost btn-sm" data-tour-finish="${t.id}">Finalizar</button>
      </div>
    </div>`).join('') : '<div class="eco-empty">No hay torneos cargados.</div>';
  el.querySelectorAll('[data-tour-prize-paid]').forEach(btn => btn.addEventListener('click', async () => {
    await supabaseClient.from('tournaments').update({ prize_status:'paid' }).eq('id', Number(btn.dataset.tourPrizePaid));
    loadAdminTournaments(); ecoLoadedFor=''; loadEcosystem();
  }));
  el.querySelectorAll('[data-tour-open]').forEach(btn => btn.addEventListener('click', async () => {
    const { error } = await supabaseClient.from('tournaments').update({ status:'open' }).eq('id', Number(btn.dataset.tourOpen));
    if (error) showToast('No se puede publicar: el premio debe estar pagado.');
    loadAdminTournaments(); ecoLoadedFor=''; loadEcosystem();
  }));
  el.querySelectorAll('[data-tour-finish]').forEach(btn => btn.addEventListener('click', async () => {
    await supabaseClient.from('tournaments').update({ status:'finished', prize_status:'released' }).eq('id', Number(btn.dataset.tourFinish));
    loadAdminTournaments(); ecoLoadedFor=''; loadEcosystem();
  }));
}
async function adminCreateTournament(e) {
  e.preventDefault();
  if (!isOwnerRole()) return;
  const msg = document.getElementById('admin-tour-msg');
  const payload = {
    title: document.getElementById('admin-tour-title')?.value.trim(),
    game: document.getElementById('admin-tour-game')?.value.trim() || null,
    organizer_name: document.getElementById('admin-tour-organizer')?.value.trim() || null,
    prize: document.getElementById('admin-tour-prize')?.value.trim() || null,
    prize_status: document.getElementById('admin-tour-prize-status')?.value || 'pending',
    status: document.getElementById('admin-tour-status')?.value || 'draft',
  };
  if (!payload.title) return;
  const { error } = await supabaseClient.from('tournaments').insert(payload);
  if (error) { if (msg) { msg.textContent = error.message || 'No se pudo crear torneo.'; msg.className='form-note err'; } showToast('No se pudo crear torneo.'); return; }
  if (msg) { msg.textContent = 'Torneo creado.'; msg.className='form-note ok'; }
  e.target.reset(); loadAdminTournaments(); ecoLoadedFor=''; loadEcosystem();
}
function userRole() {
  const r = (currentProfile?.role || currentUser?.app_metadata?.role || currentUser?.user_metadata?.role || 'public').toString().toLowerCase();
  return ['public','socio','creador','capitan','admin','programador','coowner','owner'].includes(r) ? r : 'public';
}
function isOwnerRole(role = userRole()) { return ['owner','coowner','programador','admin'].includes(role); }
function canManageTeams(role = userRole()) { return ['owner','coowner','programador','admin','capitan'].includes(role); }
function openAuthGate(msg) {
  const g = document.getElementById('auth-gate');
  if (g) g.classList.add('show');
  if (msg) setAuthMsg(msg);
  g?.scrollIntoView({behavior:'smooth', block:'start'});
}
function closeAuthGate() {
  const g = document.getElementById('auth-gate');
  if (g) g.classList.remove('show');
}
function requireAuth(msg) {
  if (currentUser) return true;
  showToast(msg || 'Iniciá sesión para continuar.');
  openAuthGate(msg || 'Iniciá sesión para continuar.');
  return false;
}
let ROLE_ORDER = ['owner','coowner','programador','admin','capitan','creador','socio','public'];
function roleLabel(role = userRole()) {
  return ({public:'Público', socio:'Socio', creador:'Creador', capitan:'Capitán', admin:'Admin', coowner:'Co-Owner', owner:'Owner', programador:'Programador'})[role] || 'Público';
}
function roleRank(role){ const i = ROLE_ORDER.indexOf(String(role||'').toLowerCase()); return i === -1 ? 999 : i; }
function sortRoles(list){ return [...list].sort((a,b)=>roleRank(a)-roleRank(b)); }
function updateAuthUI() {
  const authed = !!currentUser;
  document.body.classList.toggle('authed', authed);
  const pill = document.getElementById('user-pill');
  const out = document.getElementById('auth-logout');
  const openBtn = document.getElementById('auth-open');
  const role = userRole();
  const rlabel = roleLabel(role);
  if (pill) { pill.style.display = authed ? '' : 'none'; pill.textContent = authed ? `${(currentUser.email || currentUser.user_metadata?.full_name || 'Cuenta')} · ${rlabel}` : ''; }
  if (out) out.style.display = authed ? '' : 'none';
  if (openBtn) { openBtn.style.display = authed ? 'none' : ''; openBtn.textContent = 'Ingresar'; }
  const note = document.getElementById('tier-note');
  if (note) note.textContent = authed ? `Precio aplicado: ${rlabel}.` : 'Podés comprar sin cuenta. Iniciá sesión si querés guardar perfil y ver tu nivel.';
  const ecoRole = document.getElementById('eco-role'); if (ecoRole) ecoRole.textContent = rlabel;
  const ecoMsg = document.getElementById('eco-profile-msg'); if (ecoMsg) ecoMsg.textContent = authed ? 'Perfil de tu cuenta VetaShop.' : 'Iniciá sesión para editar tu perfil.';
  const adminNav = document.getElementById('nav-admin');
  if (adminNav) adminNav.style.display = isOwnerRole(role) ? '' : 'none';
  const teamForm = document.getElementById('team-form');
  if (teamForm) teamForm.style.display = canManageTeams(role) ? '' : 'none';
  const teamMsg = document.getElementById('team-create-msg');
  if (teamMsg) teamMsg.textContent = canManageTeams(role) ? 'Creá un equipo (solo admins/capitanes designados).' : 'Solo admins o capitanes designados pueden crear equipos.';
  if (authed) {
    closeAuthGate();
    const pe = document.getElementById('profile-email');
    if (pe && !pe.value && currentUser.email) pe.value = currentUser.email;
  }
  if (document.getElementById('packs-grid') && document.getElementById('order-pack')) {
    try { renderCatalog(); fillForm(); } catch {}
  }
  /* Fase 2: avisa a la tienda nueva (assets/js/app) quién inició sesión y con qué rol */
  try { window.dispatchEvent(new CustomEvent('veta:auth', { detail: { authed, role, email: (currentUser && currentUser.email) || '' } })); } catch {}
}

/* Fase 2: puente para assets/js/app. Expone lo que ya existe; no agrega lógica nueva. */
window.VetaLegacy = {
  goPage: (page) => goPage(page),
  openAuthGate: (msg) => openAuthGate(msg),
  showToast: (msg) => showToast(msg),
  role: () => userRole(),
  user: () => currentUser,
  catalog: () => getCatalog(),
  sb: () => supabaseClient,
  reloadEcosystem: () => { ecoLoadedFor = ''; return loadEcosystem(); },
  profile: () => currentProfile,
  token: async () => { try { return (await supabaseClient?.auth.getSession())?.data?.session?.access_token || ''; } catch { return ''; } },
  turnstileToken: () => turnstileToken,
  resetTurnstile: () => { if (window.turnstile && turnstileWidgetId !== null) { try { window.turnstile.reset(turnstileWidgetId); } catch {} turnstileToken = ''; } },
};
async function initAuth() {
  document.body.classList.remove('needs-auth');
  if (!CONFIG.supabaseUrl || !CONFIG.supabasePublishableKey || !window.supabase) {
    setAuthMsg('Login no configurado. Avisá al administrador.', 'err');
    updateAuthUI();
    return;
  }
  supabaseClient = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const applySession = async (session) => {
    currentUser = session?.user || null;
    ecoLoadedFor = '';
    updateAuthUI();
    if (currentUser) await loadEcosystem();
    else {
      currentProfile = null;
      const teamsEl = document.getElementById('teams-list');
      if (teamsEl) teamsEl.innerHTML = '<div class="eco-empty">Iniciá sesión para ver tus equipos.</div>';
    }
  };

  const { data } = await supabaseClient.auth.getSession();
  applySession(data?.session || null);

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    applySession(session);
    if (session?.user) setAuthMsg('');
  });

  document.getElementById('auth-google')?.addEventListener('click', async () => {
    setAuthMsg('Redirigiendo a Google...');
    const { error } = await supabaseClient.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + window.location.pathname } });
    if (error) setAuthMsg(error.message || 'No se pudo iniciar con Google.', 'err');
  });
  document.getElementById('auth-twitch')?.addEventListener('click', async () => {
    setAuthMsg('Redirigiendo a Twitch...');
    const { error } = await supabaseClient.auth.signInWithOAuth({ provider: 'twitch', options: { redirectTo: window.location.origin + window.location.pathname } });
    if (error) setAuthMsg(error.message || 'No se pudo iniciar con Twitch.', 'err');
  });
  document.getElementById('auth-email-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('auth-email')?.value.trim();
    const password = document.getElementById('auth-password')?.value || '';
    if (!email || !password) { setAuthMsg('Completá email y contraseña.', 'warn'); return; }
    setAuthMsg('Ingresando...');
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('invalid login') || msg.includes('invalid credentials')) {
        setAuthMsg('Email o contraseña incorrectos. ¿No tenés cuenta? Tocá “Crear cuenta”.', 'err');
        const box = document.getElementById('auth-signup-box');
        if (box) box.style.display = '';
        const show = document.getElementById('auth-show-signup'); if (show?.parentElement) show.parentElement.style.display = 'none';
        const login = document.getElementById('auth-login'); if (login) login.style.display = 'none';
      } else {
        setAuthMsg(error.message || 'No se pudo iniciar sesión.', 'err');
      }
    } else setAuthMsg('');
  });
  document.getElementById('auth-signup')?.addEventListener('click', async () => {
    const email = document.getElementById('auth-email')?.value.trim();
    const password = document.getElementById('auth-password')?.value || '';
    if (!email || !password) { setAuthMsg('Completá email y contraseña (mínimo 6 caracteres).', 'warn'); return; }
    if (password.length < 6) { setAuthMsg('La contraseña debe tener al menos 6 caracteres.', 'warn'); return; }
    setAuthMsg('Creando cuenta...');
    const { data, error } = await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname } });
    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('already registered') || msg.includes('already exists')) setAuthMsg('Ese email ya tiene cuenta. Iniciá sesión.', 'err');
      else if (msg.includes('password')) setAuthMsg('La contraseña no cumple los requisitos. Probá con 8+ caracteres.', 'err');
      else if (msg.includes('rate') || msg.includes('limit')) setAuthMsg('Demasiados intentos. Esperá un minuto y probá de nuevo.', 'err');
      else if (msg.includes('email')) setAuthMsg('Revisá el email (formato) o usá otro correo.', 'err');
      else setAuthMsg(error.message || 'No se pudo crear la cuenta.', 'err');
      return;
    }
    if (data?.session) setAuthMsg('Cuenta creada.', 'ok');
    else setAuthMsg('Cuenta creada. Revisá tu email para confirmar la cuenta (si no llega, revisá spam o desactivá confirmación en Supabase).', 'ok');
  });
  document.getElementById('auth-logout')?.addEventListener('click', async () => {
    await supabaseClient.auth.signOut();
    currentUser = null;
    currentProfile = null;
    ecoLoadedFor = '';
    updateAuthUI();
    const teamsEl = document.getElementById('teams-list');
    if (teamsEl) teamsEl.innerHTML = '<div class="eco-empty">Iniciá sesión para ver tus equipos.</div>';
    setAuthMsg('Sesión cerrada.');
  });
  document.getElementById('auth-show-signup')?.addEventListener('click', () => {
    const box = document.getElementById('auth-signup-box');
    if (box) box.style.display = '';
    document.getElementById('auth-show-signup')?.parentElement?.style && (document.getElementById('auth-show-signup').parentElement.style.display = 'none');
    document.getElementById('auth-login') && (document.getElementById('auth-login').style.display = 'none');
    setAuthMsg('Completá email y contraseña y tocá “Crear cuenta”.');
  });
  document.getElementById('auth-show-login')?.addEventListener('click', () => {
    const box = document.getElementById('auth-signup-box');
    if (box) box.style.display = 'none';
    const show = document.getElementById('auth-show-signup'); if (show?.parentElement) show.parentElement.style.display = '';
    const login = document.getElementById('auth-login'); if (login) login.style.display = '';
    setAuthMsg('');
  });
  document.getElementById('auth-open')?.addEventListener('click', () => openAuthGate('')); 
  document.getElementById('auth-close')?.addEventListener('click', () => closeAuthGate());
}

function gameShortName(name) {
  return ({ "Mobile Legends": "MLBB", "Free Fire": "Free Fire", "COD Mobile": "COD", "Blood Strike": "Blood" })[name] || name;
}

function applyPromosToBanner() {
  const game = currentGame();
  const bannerTitle = document.getElementById("shop-banner-title");
  const bannerSub = document.getElementById("shop-banner-sub");
  const bannerImg = document.getElementById("shop-banner-img");
  const banner = document.getElementById("shop-banner");
  if (!banner && !bannerTitle && !bannerSub && !bannerImg) return;
  const GAME_BANNERS = {
    mlbb: { img: "assets/mlbb-promo.jpg", pos: "center 35%", sub: "Recargás diamantes y pases de Mobile Legends al mejor precio.", kicker: "Promo actual", title:"Mobile Legends" },
    freefire: { img: "assets/ff-banner.webp", pos: "center 25%", sub: "Collab del momento (Ben 10). Recargás diamantes y pases por WhatsApp.", kicker: "Collab actual", title:"Free Fire" },
    cod: { img: "assets/cod-banner.webp", pos: "center 35%", sub: "Temporada actual (S11 Winter Wasteland / Fallout). Recargás CP y pases por WhatsApp.", kicker: "Temporada actual", title:"Call of Duty: Mobile" },
    bloodstrike: { img: "assets/bloodstrike-banner.webp", pos: "center 35%", sub: "Collab/evento del momento (Tokyo Ghoul). Recargás oro y pases por WhatsApp.", kicker: "Evento actual", title:"Blood Strike" },
  };
  const b = (window.__VETA_PROMOS && window.__VETA_PROMOS[game.id]) || GAME_BANNERS[game.id] || GAME_BANNERS.mlbb;
  const kicker = document.querySelector("#shop-banner .eyebrow");
  if (bannerTitle) bannerTitle.textContent = b.title || game.name;
  if (bannerSub) bannerSub.textContent = b.sub;
  if (kicker) kicker.textContent = b.kicker || "Catálogo";
  if (bannerImg) { bannerImg.src = b.img; bannerImg.alt = (b.title || game.name) + " promo"; bannerImg.style.objectPosition = b.pos || "center"; }
  if (banner) banner.dataset.game = game.id;
}

const GAME_COVERS = {
  mlbb: "assets/mlbb-promo.jpg",
  freefire: "assets/ff-banner.webp",
  cod: "assets/cod-banner.webp",
  bloodstrike: "assets/bloodstrike-banner.webp",
};

function renderTabs() {
  const games = getCatalog();
  if (!games.some((g) => g.id === state.game)) state.game = games[0].id;
  const game = currentGame();
  if (!game.regions.some((r) => r.id === state.region)) state.region = game.regions[0].id;

  const tabs = document.getElementById('game-tabs');
  if (tabs) {
    tabs.innerHTML = games.map(
      (g) => `<button type="button" class="game-slide ${g.id === state.game ? "active" : ""}" data-game="${g.id}" role="tab" aria-selected="${g.id === state.game}" title="${g.name}">
      <span class="game-slide-media"><img src="${GAME_COVERS[g.id] || "assets/mlbb-promo.jpg"}" alt="${g.name}" loading="lazy"></span>
      <span class="game-slide-name">${gameShortName(g.name)}</span>
    </button>`
    ).join("");
  }

  applyPromosToBanner();


  const regionRow = document.getElementById("region-tabs");
  if (game.regions.length > 1) {
    regionRow.style.display = "";
    regionRow.innerHTML = game.regions.map(
      (r) => `<button type="button" class="tab ${r.id === state.region ? "active" : ""}" data-region="${r.id}" role="tab" aria-selected="${r.id === state.region}">${r.label}</button>`
    ).join("");
  } else {
    regionRow.style.display = "none";
    regionRow.innerHTML = "";
  }
}

function observeReveal(root) {
  const items = Array.from(root.querySelectorAll(".reveal")).filter((el) => !el.classList.contains("visible"));
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("visible"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const siblings = Array.from(el.parentElement.children).filter((c) => c.classList.contains("reveal"));
        const idx = Math.max(0, siblings.indexOf(el));
        el.style.transitionDelay = `${Math.min(idx * 45, 300)}ms`;
        el.classList.add("visible");
        io.unobserve(el);
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -30px 0px" }
  );
  items.forEach((el) => io.observe(el));
}

function renderCatalog() {
  const game = currentGame();
  const region = currentRegion();
  const grid = document.getElementById("packs-grid");
  if (!grid) return;
  grid.innerHTML = region.groups
    .map(
      (group, gi) => `<details class="pack-group" ${gi === 0 ? "open" : ""}>
        <summary class="group-head">
          <div class="group-head-left"><h3>${group.name}</h3><span>${group.items.length} ${group.items.length === 1 ? "opción" : "opciones"}</span></div>
          <span class="group-toggle" aria-hidden="true"></span>
        </summary>
        <div class="group-grid">
          ${group.items.map((item, ii) => packCard(item, group, game, region, gi, ii)).join("")}
        </div>
      </details>`
    )
    .join("");
  observeReveal(grid);
}

function fillForm() {
  const games = getCatalog();
  const game = currentGame();
  const region = currentRegion();

  const gameSel = document.getElementById('order-game');
  if (gameSel) gameSel.innerHTML = games.map(
    (g) => `<option value="${g.id}" ${g.id === state.game ? "selected" : ""}>${g.name}</option>`
  ).join("");

  const regionSel = document.getElementById('order-region');
  if (regionSel) regionSel.innerHTML = game.regions.map(
    (r) => `<option value="${r.id}" ${r.id === state.region ? "selected" : ""}>${r.label}</option>`
  ).join("");

  const packSelect = document.getElementById('order-pack');
  if (!packSelect) return;
  packSelect.innerHTML = region.groups
    .map((group, gi) =>
      group.items
        .map((item, ii) => {
          const value = `${gi}:${ii}`;
          const price = priceFor(item, game.id, region.id, activeRole());
          const label = `${group.name} · ${describeItem(item, group)} — ${fmtPrice(price, region.currency)}`;
          return `<option value="${value}">${label}</option>`;
        })
        .join("")
    )
    .join("");

  const target = state.pack ? `${state.pack.gi}:${state.pack.ii}` : "";
  if (target && packSelect.querySelector(`option[value="${target}"]`)) {
    packSelect.value = target;
  } else if (packSelect.options.length) {
    const [gi, ii] = packSelect.value.split(":").map(Number);
    state.pack = { gi, ii };
  } else {
    state.pack = null;
  }
  const disp = document.getElementById('order-pack-display');
  if (disp) disp.value = (packSelect.selectedOptions[0]?.textContent || '').trim();
}

function paymentMethods() { return ["Mercado Pago", "Tarjeta (crédito/débito)", "Transferencia", "Binance", "Efectivo / acordar por WhatsApp"]; }
function currencyLabel(c){ return ({ARS:"ARS (pesos argentinos)",PYG:"PYG (guaraníes)",USD:"USD (dólares)",USDT:"USDT (cripto)"})[c]||c; }
function syncPaymentOptions() {
  const region = currentRegion();
  const cur = document.getElementById("order-currency");
  const pay = document.getElementById("order-payment");
  if (pay) {
    const prev = pay.value;
    const opts = paymentMethods();
    pay.innerHTML = opts.map(o => `<option value="${o}">${o}</option>`).join("");
    if ([...pay.options].some(o=>o.value===prev)) pay.value = prev;
  }
  if (cur) {
    const isBinance = /binance/i.test(String(pay?.value || ''));
    const codes = isBinance ? ["USDT"] : ["ARS","PYG","USD"];
    cur.innerHTML = codes.map(c => `<option value="${c}">${currencyLabel(c)}</option>`).join("");
    const wanted = isBinance ? 'USDT' : ((region && region.currency) || 'ARS');
    if ([...cur.options].some(o=>o.value===wanted)) cur.value = wanted;
    cur.disabled = isBinance;
  }
}
function syncCountryFromRegion() {
  const region = currentRegion();
  const country = document.getElementById("order-country");
  if (!country) return;
  const map = { ar: "Argentina", py: "Paraguay", global: "Otro país" };
  country.value = map[region.id] || region.label || "Argentina";
}

function refresh(opts = {}) {
  syncUrl();
  renderTabs();
  renderCatalog();
  fillForm();
  syncCountryFromRegion();
  syncPaymentOptions();
  if (opts.syncVerify !== false) {
    try { window.__applyVerifyUi && window.__applyVerifyUi(); } catch {}
  }
  syncFaq();
}

function syncUrl() {
  const params = new URLSearchParams();
  params.set("game", state.game);
  if (currentGame().regions.length > 1) params.set("region", state.region);
  const hash = location.hash || '';
  history.replaceState(null, "", `${window.location.pathname}?${params}${hash}`);
}

function initTabs() {
  const gameTabs = document.getElementById("game-tabs");
  if (!gameTabs) return;
  gameTabs.addEventListener("click", async (event) => {
    const btn = event.target.closest("[data-game]");
    if (!btn || btn.dataset.game === state.game) return;
    state.game = btn.dataset.game;
    state.region = currentGame().regions[0].id;
    state.pack = null;
    refresh();
    try {
      const endpoint = (CONFIG.productsEndpoint || '/api/products');
      const url = new URL(endpoint, window.location.href);
      url.searchParams.set('game', state.game);
      url.searchParams.set('pricing', '1');
      const r = await fetch(url.toString(), { headers: { 'Accept': 'application/json' }, cache: 'no-store' });
      const j = await r.json().catch(()=>null);
      if (r.ok && j && j.ok && j.tiers && typeof j.tiers === 'object') {
        PRICING_TIERS = { ...(PRICING_TIERS||{}), ...j.tiers };
        renderCatalog(); fillForm();
      }
    } catch {}
  });

  const regionTabs = document.getElementById("region-tabs");
  if (regionTabs) regionTabs.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-region]");
    if (!btn || btn.dataset.region === state.region) return;
    state.region = btn.dataset.region;
    state.pack = null;
    refresh();
  });
}

function wireLinks() {
  const hero = `${CONFIG.greeting} Quiero ver los packs disponibles.`;
  const custom = `${CONFIG.greeting} Necesito un pack que no está en la lista.`;
  const heroWa = document.getElementById('hero-wa'); if (heroWa) heroWa.href = waLink(hero);
  const footerWa = document.getElementById('footer-wa'); if (footerWa) footerWa.href = waLink(hero);
  const floatWa = document.getElementById('wa-float'); if (floatWa) floatWa.href = waLink(hero);
  const customWa = document.getElementById('custom-wa'); if (customWa) customWa.href = waLink(custom);
  ["#hero-wa","#footer-wa","#wa-float","#custom-wa"].forEach(sel => {
    const el = document.querySelector(sel); if (!el) return;
    // compra/contacto permitido sin cuenta
  });
}

function goPage(page, pushHash = true) {
  const allowed = new Set(['home','shop','torneos','equipos','perfil','faq','en-vivo','admin','arena','jugadores','scrims','ranking','comunidad','dashboard','notificaciones','mis-compras','mis-inscripciones','mis-equipos','mis-usuarios','novedades','soporte','reglamento','panel-superadmin','panel-admin','panel-staff','panel-creador']);
  let target = allowed.has(page) ? page : 'home';
  if (target === 'admin' && !isOwnerRole()) target = 'home';
  document.querySelectorAll('[data-page-view]').forEach(p => p.classList.toggle('active', p.dataset.pageView === target));
  document.querySelectorAll('.nav-links [data-page]').forEach(a => a.classList.toggle('active', a.dataset.page === target));
  document.querySelectorAll(`[data-page-view="${target}"] .reveal`).forEach(el => el.classList.add('show'));
  if (pushHash) {
    const hash = target === 'home' ? '#inicio' : (target === 'shop' ? '#tienda' : '#' + target);
    history.replaceState(null, '', hash);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  if (target === 'perfil' || target === 'equipos' || target === 'torneos' || target === 'en-vivo') loadEcosystem();
  if (target === 'admin') loadAdminPanel();
  try { window.dispatchEvent(new CustomEvent('veta:page', { detail: { page: target } })); } catch {}
}
function initPages() {
  document.querySelectorAll('.nav-links [data-page]').forEach(a => {
    a.addEventListener('click', (e) => { e.preventDefault(); goPage(a.dataset.page, true); });
  });
  document.querySelectorAll('a[href="#en-vivo"]').forEach(a => {
    if (a.closest('.nav-links')) return;
    a.addEventListener('click', (e) => { e.preventDefault(); goPage('en-vivo'); });
  });
  const map = { inicio:'home', '':'home', tienda:'shop', packs:'shop', pedido:'shop', comprar:'shop', torneos:'torneos', equipos:'equipos', perfil:'perfil', 'mi-cuenta':'perfil', ecosistema:'perfil', faq:'faq', 'en-vivo':'en-vivo', envivo:'en-vivo', live:'en-vivo', admin:'admin', arena:'arena', playoff:'arena', llave:'arena', teams:'equipos', jugadores:'jugadores', players:'jugadores', scrims:'scrims', ranking:'ranking', comunidad:'comunidad', community:'comunidad', rosters:'comunidad', dashboard:'dashboard', notificaciones:'notificaciones', 'mis-compras':'mis-compras', orders:'mis-compras', compras:'mis-compras', 'historial-pagos':'mis-compras', carrito:'mis-compras', 'mis-inscripciones':'mis-inscripciones', 'mis-equipos':'mis-equipos', 'mis-usuarios':'mis-usuarios', novedades:'novedades', soporte:'soporte', ayuda:'soporte', reglamento:'reglamento', 'panel-superadmin':'panel-superadmin', 'panel-admin':'panel-admin', 'panel-staff':'panel-staff', 'panel-creador':'panel-creador' };
  document.querySelectorAll('a[href="#pedido"], a[href="#packs"]').forEach(a => {
    if (a.closest('.nav-links')) return;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      goPage('shop', false);
      const id = a.getAttribute('href').replace('#','');
      history.replaceState(null, '', '#'+id);
      requestAnimationFrame(() => {
        const el = document.getElementById(id);
        if (id === 'packs') scrollToPacks();
        else if (el) el.scrollIntoView({behavior:'smooth', block:'start'});
      });
    });
  });
  document.querySelectorAll('a[href="#inicio"]').forEach(a => {
    if (a.closest('.nav-links')) return;
    a.addEventListener('click', (e) => { e.preventDefault(); goPage('home'); });
  });
  const hash = (location.hash || '').replace('#','').toLowerCase();
  goPage(map[hash] || 'home', false);
  window.addEventListener('hashchange', () => {
    const h = (location.hash || '').replace('#','').toLowerCase();
    if (map[h]) goPage(map[h], false);
  });
  // no auto-scroll interno al cargar
}
function initNav() {
  const nav = document.querySelector(".nav");
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}


let toastTimer;

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function scrollToOrder() {
  const section = document.getElementById("pedido");
  if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => {
    const input = document.getElementById("order-id");
    if (input) input.focus({ preventScroll: true });
  }, 500);
}
function scrollToPacks() {
  const section = document.getElementById("packs") || document.getElementById("pedido") || document.getElementById("game-tabs");
  if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
}

function initPackPicks() {
  document.addEventListener("click", (event) => {
    const pick = event.target.closest("[data-pick-game]");
    const pack = event.target.closest(".pack");
    const target = pick || (pack ? pack.querySelector("[data-pick-game]") : null);
    if (!target) return;
    if (event.target.closest("a, input, select, textarea, label, summary")) return;
    state.game = target.dataset.pickGame;
    state.region = target.dataset.pickRegion;
    state.pack = { gi: Number(target.dataset.pickGroup), ii: Number(target.dataset.pickItem) };
    refresh();
    const packSel = document.getElementById("order-pack");
    const val = `${state.pack.gi}:${state.pack.ii}`;
    if (packSel && packSel.querySelector(`option[value="${val}"]`)) packSel.value = val;
    const disp = document.getElementById('order-pack-display');
    if (disp && packSel && packSel.selectedOptions[0]) disp.value = packSel.selectedOptions[0].textContent.trim();
    syncCountryFromRegion();
    syncPaymentOptions();
    scrollToOrder();
    showToast("Pack seleccionado.");
  });
}

function syncFaq() {
  const g = currentGame();
  const r = currentRegion();
  const delivery = document.getElementById('faq-delivery');
  const data = document.getElementById('faq-data');
  const pay = document.getElementById('faq-pay');
  const currency = document.getElementById('faq-currency');
  const del = ({ mlbb:'Suele ser instantánea después de confirmar el pago.', freefire:'Normalmente entre 5 y 15 minutos después de confirmar el pago.', cod:'Normalmente entre 2 y 10 minutos después de confirmar el pago.', bloodstrike:'Normalmente entre 2 y 10 minutos después de confirmar el pago.' })[g.id] || 'Normalmente entre 2 y 10 minutos después de confirmar el pago.';
  const dat = ({ mlbb:'Solo tu ID y Server/Zone ID. Nunca te pedimos contraseña.', freefire:'Solo tu ID de jugador (Player ID). Nunca te pedimos contraseña.', cod:'Solo tu UID. Nunca te pedimos contraseña.', bloodstrike:'Solo tu ID de usuario (User ID). Nunca te pedimos contraseña.' })[g.id] || 'Solo tu ID de jugador y, si aplica, el server. Nunca te pedimos contraseña.';
  const money = ({ ARS:'pesos argentinos (ARS)', PYG:'guaraníes (PYG)', USD:'dólares (USD)' })[r.currency] || `la moneda de la región (${r.currency})`;
  const payTxt = ({ ARS:'Podés pagar con transferencia o Mercado Pago (y también Binance/USDT si coordinamos).', PYG:'Coordinamos pago local en PYG o Binance/USDT según disponibilidad.', USD:'Coordinamos pago en USD o Binance/USDT según disponibilidad.' })[r.currency] || 'Coordinamos el método de pago según tu país antes de la recarga.';
  if (delivery) delivery.textContent = del + ' En horarios de alta demanda puede demorar un poco más.';
  if (data) data.textContent = dat;
  if (pay) pay.textContent = payTxt;
  if (currency) currency.textContent = `Los precios se muestran en ${money}. Si no encontrás la moneda de tu país, escribinos por WhatsApp.`;
}

function initOrderForm() {
  const VERIFY = {
    mlbb: { label: "Mobile Legends", id: [5, 12], server: [2, 6], serverLabel: "Server / Zone ID", idPh: "Ej: 123456789", serverPh: "Ej: 2001", needServer: true, hint: "ID + Server (Zone ID). Ambos numéricos, como aparecen en el perfil del juego." },
    freefire: { label: "Free Fire", id: [5, 12], server: null, serverLabel: "Server (no aplica)", idPh: "Ej: 123456789", serverPh: "No aplica", needServer: false, hint: "ID numérico (Player ID)." },
    cod: { label: "COD Mobile", id: [5, 20], server: null, serverLabel: "Server (no aplica)", idPh: "Ej: 1234567890", serverPh: "No aplica", needServer: false, hint: "UID numérico." },
    bloodstrike: { label: "Blood Strike", id: [5, 20], server: null, serverLabel: "Server (no aplica)", idPh: "Ej: 12345678", serverPh: "No aplica", needServer: false, hint: "ID numérico (User ID)." },
  };

  function verifyRule() { return VERIFY[state.game] || { id: [4, 20], server: [2, 8], serverLabel: "Server (si aplica)", idPh: "Tu ID", serverPh: "Server", needServer: false, hint: "Ingresá tu ID para verificar el formato." }; }

  function setVerifyStatus(kind, text) {
    const el = document.getElementById("verify-status");
    if (!el) return;
    el.className = "verify-status " + (kind || "");
    el.textContent = text;
  }

  function clearNick() {
    const nick = document.getElementById("order-nick");
    const box = document.getElementById("nick-box");
    const display = document.getElementById("nick-display");
    const skip = document.getElementById("verify-skip");
    if (nick) { nick.value = ""; nick.dataset.verified = ""; }
    if (display) display.textContent = "";
    if (box) box.style.display = "none";
    if (skip) skip.style.display = "none";
  }

  function applyVerifyUi() {
    const r = verifyRule();
    const serverWrap = document.getElementById("server-wrap");
    const server = document.getElementById("order-server");
    const id = document.getElementById("order-id");
    id.placeholder = r.idPh;
    server.placeholder = r.serverPh;
    serverWrap.childNodes[0].textContent = r.serverLabel + "\n              ";
    server.required = !!r.needServer;
    server.disabled = r.server === null;
    server.value = r.server === null ? "" : server.value;
    serverWrap.style.opacity = r.server === null ? "0.55" : "";
    clearNick();
    setVerifyStatus("", "Obligatorio: verificá la cuenta. " + r.hint);
  }
  window.__applyVerifyUi = applyVerifyUi;

  function validatePlayerData(showToastOnError) {
    const r = verifyRule();
    const id = document.getElementById("order-id").value.trim();
    const server = document.getElementById("order-server").value.trim();
    const idOk = /^\d+$/.test(id) && id.length >= r.id[0] && id.length <= r.id[1];
    const serverOk = r.server === null || !server || (/^\d+$/.test(server) && server.length >= r.server[0] && server.length <= r.server[1]);
    const serverMissing = r.needServer && !server;

    if (!id) {
      setVerifyStatus("warn", "Obligatorio: ingresá tu ID y tocá “Verificar cuenta”.");
      if (showToastOnError) { showToast("Ingresá tu ID y tocá “Verificar cuenta”."); document.getElementById("order-id").focus(); }
      return { ok: false, reason: "id-missing" };
    }
    if (!idOk) {
      const msg = `El ID debe ser numérico y tener entre ${r.id[0]} y ${r.id[1]} dígitos.`;
      setVerifyStatus("err", msg);
      if (showToastOnError) { showToast(msg); document.getElementById("order-id").focus(); }
      return { ok: false, reason: "id-invalid" };
    }
    if (serverMissing) {
      const msg = "Ingresá el server/zone ID para este juego.";
      setVerifyStatus("err", msg);
      if (showToastOnError) { showToast(msg); document.getElementById("order-server").focus(); }
      return { ok: false, reason: "server-missing" };
    }
    if (!serverOk) {
      const msg = `El server debe ser numérico y tener entre ${r.server[0]} y ${r.server[1]} dígitos.`;
      setVerifyStatus("err", msg);
      if (showToastOnError) { showToast(msg); document.getElementById("order-server").focus(); }
      return { ok: false, reason: "server-invalid" };
    }
    return { ok: true };
  }

  async function lookupNick() {
    const check = validatePlayerData(true);
    if (!check.ok) return false;
    const game = currentGame();
    const region = currentRegion();
    const id = document.getElementById("order-id").value.trim();
    const server = document.getElementById("order-server").value.trim();
    const nickInput = document.getElementById("order-nick");

    if (!CONFIG.verifyEndpoint) {
      setVerifyStatus("warn", "Falta conectar la verificación en el servidor.");
      nickInput.value = "";
      nickInput.dataset.verified = "";
      const box = document.getElementById('nick-box'); const disp=document.getElementById('nick-display');
      if (disp) disp.textContent=''; if (box) box.style.display='none';
      return false;
    }

    setVerifyStatus("pending", "Verificando cuenta...");
    try {
      const url = new URL(CONFIG.verifyEndpoint, window.location.href);
      url.searchParams.set("game", game.id);
      url.searchParams.set("region", region.id);
      url.searchParams.set("id", id);
      if (server) url.searchParams.set("server", server);
      const res = await fetch(url.toString(), { headers: { "Accept": "application/json" } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = (data && (data.message || data.error)) || ("http-" + res.status);
        throw new Error(msg);
      }
      const nick = (data.nick || data.nickname || data.username || data.name || "").toString().trim();
      const validFlag = data.valid === true;
      // Algunos juegos/proveedores no devuelven nick pero sí valid:true.
      if (validFlag && !nick) {
        nickInput.value = "";
        nickInput.dataset.verified = "1";
        const box = document.getElementById('nick-box'); const disp=document.getElementById('nick-display');
        if (disp) disp.textContent='ID validado (sin nick disponible)'; if (box) box.style.display='block';
        const skip = document.getElementById('verify-skip');
        if (skip) skip.style.display = 'none';
        setVerifyStatus("ok", "Cuenta validada. El proveedor no devolvió nick, pero el ID es válido.");
        return true;
      }
      const valid = validFlag && !!nick;
      if (!valid) {
        nickInput.value = "";
        nickInput.dataset.verified = "";
        const box = document.getElementById('nick-box'); const disp=document.getElementById('nick-display');
        if (disp) disp.textContent=''; if (box) box.style.display='none';
        const skip = document.getElementById('verify-skip');
        if (skip) skip.style.display = 'inline-flex';
        setVerifyStatus("err", "No encontramos esa cuenta con el proveedor. Revisá ID/Server. Si estás seguro, podés continuar igual bajo tu responsabilidad.");
        return false;
      }
      nickInput.value = nick;
      nickInput.dataset.verified = "1";
      const box = document.getElementById('nick-box'); const disp=document.getElementById('nick-display');
      if (disp) disp.textContent = nick;
      if (box) box.style.display = 'block';
      const skip = document.getElementById('verify-skip');
      if (skip) skip.style.display = 'none';
      setVerifyStatus("ok", `Cuenta encontrada: ${nick}`);
      return true;
    } catch (_err) {
      nickInput.value = "";
      nickInput.dataset.verified = "";
      const box = document.getElementById('nick-box'); const disp=document.getElementById('nick-display');
      if (disp) disp.textContent=''; if (box) box.style.display='none';
      const skip = document.getElementById('verify-skip');
      if (skip) skip.style.display = 'inline-flex';
      const msg = (_err && _err.message && _err.message !== 'Failed to fetch') ? `No se pudo verificar (${_err.message}). ` : "No se pudo verificar la cuenta ahora. ";
      setVerifyStatus("warn", msg + "Revisá ID/Server. Si estás seguro, podés continuar igual.");
      return false;
    }
  }

  const orderGame = document.getElementById('order-game');
  if (orderGame) orderGame.addEventListener("change", (event) => {
    state.game = event.target.value;
    const game = currentGame();
    if (!game.regions.some((r) => r.id === state.region)) state.region = game.regions[0].id;
    state.pack = null;
    refresh();
  });

  const orderRegion = document.getElementById('order-region');
  if (orderRegion) orderRegion.addEventListener("change", (event) => {
    state.region = event.target.value;
    state.pack = null;
    refresh();
  });

  const orderPack = document.getElementById('order-pack');
  if (orderPack) orderPack.addEventListener("change", (event) => {
    const [gi, ii] = event.target.value.split(":").map(Number);
    state.pack = { gi, ii };
    const disp = document.getElementById('order-pack-display');
    if (disp) disp.value = (orderPack.selectedOptions[0]?.textContent || '').trim();
    syncCountryFromRegion();
    syncPaymentOptions();
  });

  const orderCurrency = document.getElementById('order-currency');
  if (orderCurrency) orderCurrency.addEventListener("change", (event) => {
    const wanted = event.target.value;
    const game = currentGame();
    const match = game.regions.find(r => r.currency === wanted);
    if (match) {
      state.region = match.id;
      refresh();
      const cur = document.getElementById("order-currency"); if (cur) cur.value = wanted;
    } else {
      syncPaymentOptions();
      showToast(`No hay precios en ${wanted} para este juego. Elegí otra moneda.`);
    }
  });

  const orderPayment = document.getElementById('order-payment');
  if (orderPayment) orderPayment.addEventListener("change", (event) => {
    const p = String(event.target.value || '');
    const cur = document.getElementById("order-currency");
    if (/binance/i.test(p) && cur) {
      cur.value = 'USDT';
      cur.disabled = true;
      showToast('Método Binance: moneda fijada en USDT.');
    } else if (cur) {
      cur.disabled = false;
      if (cur.value === 'USDT') cur.value = currentRegion().currency;
    }
  });

  const PROFILE_KEY = "vetashop_profile_v1";
  function loadProfile() {
    try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}") || {}; } catch { return {}; }
  }
  function saveProfile() {
    const data = {
      name: document.getElementById("profile-name")?.value.trim() || "",
      dni: document.getElementById("profile-dni")?.value.trim() || "",
      email: document.getElementById("profile-email")?.value.trim() || "",
      phone: document.getElementById("profile-phone")?.value.trim() || "",
      creatorCode: document.getElementById("order-creator-code")?.value.trim() || "",
      game: state.game,
      region: state.region,
      id: document.getElementById("order-id")?.value.trim() || "",
      server: document.getElementById("order-server")?.value.trim() || "",
      payment: document.getElementById("order-payment")?.value || "",
    };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(data));
  }
  function applyProfile() {
    const d = loadProfile();
    if (document.getElementById("profile-name")) document.getElementById("profile-name").value = d.name || "";
    if (document.getElementById("profile-dni")) document.getElementById("profile-dni").value = d.dni || "";
    if (document.getElementById("profile-email")) document.getElementById("profile-email").value = d.email || "";
    if (document.getElementById("profile-phone")) document.getElementById("profile-phone").value = d.phone || "";
    if (document.getElementById("order-creator-code")) document.getElementById("order-creator-code").value = d.creatorCode || "";
    if (d.game && GAMES.some(g => g.id === d.game)) state.game = d.game;
    const game = currentGame();
    if (d.region && game.regions.some(r => r.id === d.region)) state.region = d.region;
    refresh();
    if (document.getElementById("order-id") && d.id) document.getElementById("order-id").value = d.id;
    if (document.getElementById("order-server") && d.server) document.getElementById("order-server").value = d.server;
    if (document.getElementById("order-payment") && d.payment && [...document.getElementById("order-payment").options].some(o => o.value === d.payment)) document.getElementById("order-payment").value = d.payment;
    syncCountryFromRegion();
    syncPaymentOptions();
    applyVerifyUi();
  }

  const verifyBtn = document.getElementById('verify-btn');
  if (verifyBtn) verifyBtn.addEventListener("click", async () => {
    const ok = await lookupNick();
    if (ok) showToast("Nick verificado.");
    saveProfile();
  });
  document.getElementById("verify-skip")?.addEventListener("click", () => {
    const check = validatePlayerData(true);
    if (!check.ok) return;
    const nickInput = document.getElementById("order-nick");
    nickInput.dataset.verified = "unverified";
    setVerifyStatus("warn", "Continuás sin confirmación automática. Revisá bien tu ID/Server antes de pagar.");
    saveProfile();
    showToast("Podés continuar, pero verificá bien el ID/Server.");
  });
  const orderIdInput = document.getElementById("order-id");
  if (orderIdInput) orderIdInput.addEventListener("input", () => { clearNick(); if (orderIdInput.value.trim()) validatePlayerData(false); else setVerifyStatus("", verifyRule().hint); saveProfile(); });
  const orderServerInput = document.getElementById("order-server");
  if (orderServerInput) orderServerInput.addEventListener("input", () => { clearNick(); if (orderServerInput.value.trim() || (document.getElementById("order-id")?.value.trim()||'')) validatePlayerData(false); saveProfile(); });
  ["profile-name","profile-dni","profile-email","profile-phone","order-payment","order-pack","order-creator-code"].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    el.addEventListener("input", saveProfile); el.addEventListener("change", saveProfile);
  });
  document.getElementById('profile-clear')?.addEventListener("click", () => {
    localStorage.removeItem(PROFILE_KEY);
    ["profile-name","profile-dni","profile-email","profile-phone","order-id","order-server","order-nick","order-creator-code"].forEach(id => { const el=document.getElementById(id); if(el) el.value=""; });
    clearNick(); setVerifyStatus("", verifyRule().hint); showToast("Datos borrados de este dispositivo.");
  });

  applyProfile();
  syncFaq();

  const orderForm = document.getElementById("order-form");
  if (orderForm) orderForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
    // compra permitida sin cuenta
    const check = validatePlayerData(true);
    if (!check.ok) return;
    const nickInput = document.getElementById("order-nick");
    const v = nickInput.dataset.verified;
    if (CONFIG.verifyEndpoint && v !== "1" && v !== "unverified") {
      const ok = await lookupNick();
      if (!ok) { showToast('Antes de pagar tenés que verificar la cuenta (o tocar “Continuar igual” si aparece).'); document.getElementById('verify-btn')?.focus(); return; }
    }
    const id = document.getElementById("order-id").value.trim();

    const game = currentGame();
    const region = currentRegion();
    const [gi, ii] = document.getElementById("order-pack").value.split(":").map(Number);
    const item = region.groups[gi]?.items[ii];
    if (!item) return;

    const shownPrice = priceFor(item, game.id, region.id, activeRole());
    const lines = [
      `Hola VetaShop! Quiero hacer una recarga.`,
      "",
      `Juego: ${game.name}`,
      `País/servidor: ${region.label}`,
      `Pack: ${describeItem(item, region.groups[gi])}`,
      `Precio: ${fmtPrice(shownPrice, region.currency)}`,
      `ID: ${id}`,
    ];
    const server = document.getElementById("order-server").value.trim();
    const nick = nickInput.value.trim();
    const country = document.getElementById("order-country").value.trim();
    const payment = document.getElementById("order-payment").value;
    let currency = document.getElementById("order-currency")?.value || region.currency;
    const isBinance = /binance/i.test(String(payment||''));
    if (isBinance) {
      currency = 'USDT';
      const cur = document.getElementById("order-currency"); if (cur) cur.value = 'USDT';
    } else if (currency !== region.currency) {
      showToast(`El cobro se hace en ${region.currency} para esta región/pack.`);
      document.getElementById("order-currency").value = region.currency;
      currency = region.currency;
    }
    const fullName = document.getElementById("profile-name")?.value.trim();
    const dni = document.getElementById("profile-dni")?.value.trim();
    const email = document.getElementById("profile-email")?.value.trim();
    const phone = document.getElementById("profile-phone")?.value.trim();
    const creatorCode = (document.getElementById("order-creator-code")?.value.trim() || "").slice(0, 40);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast("El email no parece válido.");
      const box=document.getElementById('profile-box'); if(box) box.open=true;
      document.getElementById("profile-email")?.focus();
      return;
    }
    if (server) lines.push(`Server: ${server}`);
    if (nick) lines.push(`Nick: ${nick}`);
    if (fullName) lines.push(`Nombre: ${fullName}`);
    if (dni) lines.push(`DNI: ${dni}`);
    if (email) lines.push(`Email: ${email}`);
    if (phone) lines.push(`Número: ${phone}`);
    if (country) lines.push(`País: ${country}`);
    lines.push(`Moneda: ${currency}`);
    lines.push(`Método de pago: ${payment}`);
    if (creatorCode) lines.push(`Código creador/caster: ${creatorCode}`);
    saveProfile();

    try { window.track && window.track("submit_order", { game: game.id, region: region.id, price: shownPrice, currency: region.currency }); } catch {}
    const btn = orderForm.querySelector('button[type=submit]');
    const oldBtn = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Generando pedido...'; }
    let orderId = '';
    let checkoutUrl = '';
    let orderErr = '';
    try {
      const session = supabaseClient ? (await supabaseClient.auth.getSession())?.data?.session : null;
      const authToken = session?.access_token || '';
      // sesión opcional
      const endpoint = (CONFIG.createOrderEndpoint || '/api/create-order');
      const res = await fetch(endpoint, {
        method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'},
        body: JSON.stringify({
          name: fullName||'', dni:dni||'', email:email||'', phone:phone||'', country:country||'', payment:payment||'',
          gameId: game.id, regionId: region.id, groupIndex: gi, itemIndex: ii,
          id:String(id), server:String(server||''), nick:String(nick||''), creatorCode,
          website: (document.getElementById("website")?.value || ""),
          turnstileToken: turnstileToken || '',
          authToken,
          role: userRole()
        })
      });
      const data = await res.json().catch(()=> ({}));
      if (res.ok && data && data.ok) {
        orderId = data.orderId || '';
        checkoutUrl = data.checkoutUrl || '';
      } else {
        console.warn('create-order failed', res.status, data);
        orderErr = (data && data.error) || 'create_order_failed';
        if (orderErr === 'captcha_failed') showToast('Falló la verificación anti-bot. Recargá e intentá de nuevo.');
        else if (orderErr === 'rate_limited') showToast('Demasiados intentos. Esperá un momento y probá de nuevo.');
        else showToast('No se pudo generar la orden automática. Probá de nuevo o escribinos por WhatsApp.');
      }
      if (window.turnstile && turnstileWidgetId !== null) { try { window.turnstile.reset(turnstileWidgetId); } catch {} turnstileToken=''; }
    } catch (err) {
      console.warn('create-order error', err);
      orderErr = 'network_error';
      showToast('No se pudo conectar para generar la orden. Probá de nuevo.');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = oldBtn || 'Continuar al pago'; }
    }
    if (orderId) {
      lines.unshift(`Orden: ${orderId}`);
      lines.push(`Orden interna: ${orderId}`);
    }
    if (checkoutUrl) {
      lines.push(`Pago: ${checkoutUrl}`);
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      if (isMobile) window.location.href = checkoutUrl;
      else window.location.assign(checkoutUrl);
      return;
    }
    const manual = /transfer|binance|usdt|efectivo|acordar|whats|astropay/i.test(String(payment||''));
    if (orderId && manual) {
      showToast(`Orden ${orderId} creada. Te abro WhatsApp para coordinar el pago.`);
      window.open(waLink(lines.join("\n")), "_blank", "noopener");
      return;
    }
    if (!orderId && manual) {
      showToast('No se pudo crear la orden automática. Te abro WhatsApp para no perder el pedido.');
      window.open(waLink(lines.join("\n")), "_blank", "noopener");
      return;
    }
    // MP seleccionado pero sin checkout: no abrir WhatsApp silenciosamente.
    if (orderId && !checkoutUrl) {
      showToast(`Orden ${orderId} creada, pero el link de pago no está disponible. Escribinos por WhatsApp.`);
    }
    } catch (e) {
      console.error('order submit error', e);
      const msg = (e && e.message) ? `Error al procesar el pedido: ${e.message}` : 'Error al procesar el pedido. Revisá los datos e intentá de nuevo.';
      showToast(msg);
      const btn = orderForm.querySelector('button[type=submit]');
      if (btn) { btn.disabled = false; btn.textContent = 'Continuar al pago'; }
    }
  });

}

function initTilt() {
  if (!window.matchMedia("(pointer: fine)").matches) return;
  const visual = document.querySelector(".hero-visual");
  if (!visual) return;
  const gem = visual.querySelector(".gem");
  visual.addEventListener("mousemove", (event) => {
    const rect = visual.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    gem.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 16}deg) translateY(-6px)`;
  });
  visual.addEventListener("mouseleave", () => {
    gem.style.transform = "";
  });
}

function initFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const games = getCatalog();
  const game = games.find((g) => g.id === params.get("game"));
  if (!game) return;
  state.game = game.id;
  const region = game.regions.find((r) => r.id === params.get("region"));
  state.region = region ? region.id : game.regions[0].id;
}

function handlePaymentReturn() {
  const p = new URLSearchParams(location.search);
  const pago = p.get("pago");
  const orden = p.get("orden");
  if (!pago) return;
  const msg = pago === "ok"
    ? `Pago recibido${orden ? ` (orden ${orden})` : ""}. Te confirmamos por mail.`
    : pago === "pending"
      ? `Pago pendiente${orden ? ` (orden ${orden})` : ""}. Cuando se acredite lo confirmamos.`
      : `El pago no se completó${orden ? ` (orden ${orden})` : ""}. Podés intentar de nuevo.`;
  showToast(msg);
  p.delete("pago"); p.delete("orden");
  const qs = p.toString();
  history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : "") + location.hash);
}

document.addEventListener("DOMContentLoaded", async () => {
  if (location.protocol === 'file:') {
    /* Abierto con doble clic: el navegador bloquea los módulos y la configuración. Se avisa cómo abrirlo bien. */
    const warn = document.createElement('div');
    warn.setAttribute('role', 'alert');
    warn.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;padding:14px 16px;border-radius:14px;background:#1b1240;color:#fff;border:1px solid #ffb020;font:600 14px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4)';
    warn.textContent = 'Así el sitio no funciona completo: abierto con doble clic, el navegador bloquea el carrusel, la tienda y varios botones. Abrilo con tools\\abrir-local.bat (o "python server.py") y entrá a http://127.0.0.1:8099';
    document.body.appendChild(warn);
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0,0);
  initFromUrl();
  handlePaymentReturn();
  closeAuthGate();
  try { await loadConfig(); } catch {}
  try { await loadCatalog(); } catch {}
  /* La navegación arranca antes de conectar con Supabase: si Supabase tarda, el menú y los links directos funcionan igual */
  wireLinks();
  initNav();
  initPages();
  try { await initAuth(); } catch (e) { console.warn('initAuth', e); }
  try { await loadEcosystem(); } catch (e) { console.warn('loadEcosystem', e); }
  wireEcosystem();
  /* Fase 2: la tienda y el pedido nuevos están en assets/js/app/. El formulario anterior solo existe en legacy.html. */
  const legacyShop = !!document.getElementById('order-form');
  if (legacyShop) {
    renderTabs();
    renderCatalog();
    fillForm();
    initTabs();
    initOrderForm();
    initPackPicks();
  }
  /* #admin necesita el rol: se reintenta cuando ya se sabe quién inició sesión */
  if ((location.hash || '').toLowerCase() === '#admin' && isOwnerRole()) goPage('admin', false);
  closeAuthGate();
  initTilt();
  observeReveal(document);
  if (legacyShop) loadPromos().then(() => { applyPromosToBanner(); }).catch(() => {});
  const yearEl = document.getElementById("year"); if (yearEl) yearEl.textContent = new Date().getFullYear();
});
