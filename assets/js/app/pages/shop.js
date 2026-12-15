/* Tienda con el diseño de la maqueta: 1) pack, 2) cómo pagar, 3) ID y servidor → pagar.
 * Precios, verificación y pedido usan los mismos datos y contratos que el sitio anterior. */
import { $, h, toast, stateBox } from '../core/dom.js';
import * as store from '../core/store.js';
import * as bridge from '../services/bridge.js';
import * as cat from '../services/catalog.js';
import * as orders from '../services/orders.js';
import { recordOrder } from '../services/account.js';
import { loadBuyer, saveBuyer } from '../services/buyer.js';
import { GAMES, ID_RULES, gameById, gameByCatalogId } from '../services/games.js';
import { packCard } from '../components/packCard.js';

const TABS = [['all', 'Todos'], ['Diamantes', '💎 Monedas / Puntos'], ['Pases', '🎟️ Pases'], ['Combos', '📦 Combos']];
const S = () => store.get();
const game = () => gameById(S().gameId) || GAMES[0];
const isOnline = m => m === 'Mercado Pago' || /tarjeta/i.test(m);
const payLabel = () => (S().method === 'Otros' ? S().otherMethod : S().method);
const rule = g => (g.catalogId ? ID_RULES[g.catalogId] : { quote: true, idLabel: g.field[0], idPh: g.field[1] });

/* ---------- packs del juego actual ---------- */
function currentPacks() {
  const g = game();
  if (g.quote) return [
    { quote: true, key: 'coin', name: g.coin, kind: 'Diamantes', groupName: 'Decinos la cantidad', priceLabel: 'A cotizar' },
    { quote: true, key: 'pass', name: 'Pase o membresía', kind: 'Pases', groupName: 'Te confirmamos disponibilidad', priceLabel: 'A cotizar' }];
  return cat.packsFor(g.catalogId, S().regionId, S().role);
}
const samePack = (a, b) => !!a && !!b && (a.quote ? a.key === b.key : a.gi === b.gi && a.ii === b.ii);
function selectedPack() { const p = S().pack; return p ? currentPacks().find(x => samePack(x, p)) || null : null; }

/* ---------- render ---------- */
function renderHeader() {
  const g = game();
  $('shopGameTitle').textContent = g.name;
  $('shopGameSub').textContent = g.sub + (g.quote ? ' · Sin precio fijo: te cotizamos por WhatsApp.' : ' · Elegí el pack y cómo querés pagar.');
  const sla = $('shopSlaBadge'); sla.textContent = g.quote ? 'Cotización por WhatsApp' : g.sla; sla.className = 'badge ' + (g.badge === 'PC' ? 'violet' : 'blue');
  const regions = g.catalogId ? cat.regionsOf(g.catalogId) : [];
  const sel = $('shopRegion');
  sel.hidden = regions.length < 2;
  sel.replaceChildren(...regions.map(r => h('option', { value: r.id }, `${r.label} · ${r.currency}`)));
  if (regions.length) { if (!regions.some(r => r.id === S().regionId)) store.set({ regionId: regions[0].id }); sel.value = S().regionId; }
  const reg = g.catalogId ? cat.regionOf(g.catalogId, S().regionId) : null;
  $('activeCurrencyLabel').textContent = reg ? reg.currency : 'a cotizar';
}

function renderTabs(packs) {
  const box = $('packTabs');
  const have = new Set(packs.map(p => p.kind));
  if (S().tab !== 'all' && !have.has(S().tab)) store.set({ tab: 'all' });
  box.replaceChildren(...TABS.filter(([k]) => k === 'all' || have.has(k)).map(([k, t]) =>
    h('button', { type: 'button', class: 'pack-tab' + (S().tab === k ? ' active' : ''), dataset: { packTab: k }, onclick: () => { store.set({ tab: k }); renderPacks(); } }, t)));
}

function renderPacks() {
  const grid = $('packsGrid');
  if (!game().quote && !cat.hasCatalog()) { grid.replaceChildren(stateBox('error', 'No pudimos cargar los packs. Recargá la página o escribinos por WhatsApp.')); return; }
  const all = currentPacks(); renderTabs(all);
  const q = S().search.toLowerCase().trim();
  const list = all.filter(p => (S().tab === 'all' || p.kind === S().tab) && (!q || (p.name + ' ' + (p.groupName || '')).toLowerCase().includes(q)));
  const sel = S().pack;
  grid.replaceChildren(...(list.length ? list.map(p => packCard(p, samePack(p, sel), choosePack)) : [stateBox('empty', 'No hay packs en esta categoría.')]));
  renderSummary();
}

function renderMethods() {
  const grid = $('paymentMethodsGrid');
  grid.replaceChildren(...orders.METHODS.map(m => h('button', { type: 'button', class: 'method-pill' + (m === S().method ? ' active' : ''), dataset: { method: m },
    onclick: () => { store.set({ method: m }); renderMethods(); renderSummary(); persist(); } }, h('span', null, m), h('span', null, m === S().method ? '✓' : ''))));
  const box = $('otherPay');
  box.hidden = S().method !== 'Otros';
  if (!box.hidden) {
    if (!orders.OTHER_METHODS.includes(S().otherMethod)) store.set({ otherMethod: orders.OTHER_METHODS[0] });
    box.replaceChildren(h('b', null, 'Elegí cómo pagar'), h('div', { class: 'pf-other-row' }, ...orders.OTHER_METHODS.map(m =>
      h('button', { type: 'button', class: 'method-pill' + (m === S().otherMethod ? ' active' : ''), dataset: { other: m },
        onclick: () => { store.set({ otherMethod: m }); renderMethods(); renderSummary(); persist(); } }, m + (m === S().otherMethod ? ' ✓' : '')))));
  }
}

function renderFields() {
  const g = game(), r = rule(g), buyer = loadBuyer();
  const same = buyer.game === g.catalogId;
  const fields = [h('div', { class: 'field' }, h('label', { for: 'gfId' }, r.idLabel), h('input', { class: 'input', id: 'gfId', 'data-game-field': 'id', inputmode: r.quote ? 'text' : 'numeric', autocomplete: 'off', placeholder: r.idPh, value: same && buyer.id ? buyer.id : '' }))];
  if (r.server) fields.push(h('div', { class: 'field' }, h('label', { for: 'gfServer' }, r.serverLabel), h('input', { class: 'input', id: 'gfServer', 'data-game-field': 'server', inputmode: 'numeric', autocomplete: 'off', placeholder: r.serverPh, value: same && buyer.server ? buyer.server : '' })));
  $('dynamicGameFields').replaceChildren(...fields);
  $('autofillBtn').hidden = !g.catalogId;
  $('verifyBtn').hidden = !g.catalogId;
  $('dynamicGameFields').querySelectorAll('input').forEach(i => i.addEventListener('input', () => { resetVerify(); persist(); }));
  resetVerify();
}

function renderSummary() {
  const p = selectedPack(), g = game();
  $('checkoutSummary').textContent = p ? `${g.name} · ${p.name} — ${p.priceLabel} (${payLabel()})` : 'Ningún pack elegido';
  const badge = $('vetaCartCount'); if (badge) badge.textContent = p ? '1' : '0';
  const btn = $('confirmOrderBtn');
  if (S().paying) return;
  btn.disabled = false;
  btn.textContent = !S().idStepOpen ? 'COMPRAR PRODUCTO >'
    : g.quote ? 'PEDIR COTIZACIÓN POR WHATSAPP >'
    : isOnline(payLabel()) ? 'CONTINUAR Y PAGAR CON ' + (/tarjeta/i.test(payLabel()) ? 'TARJETA' : 'MERCADO PAGO') + ' >'
    : 'CONTINUAR POR WHATSAPP >';
}

export function renderShop() { renderHeader(); renderPacks(); renderMethods(); renderSummary(); }

/* ---------- acciones ---------- */
function choosePack(p) {
  store.set({ pack: p.quote ? { quote: true, key: p.key } : { gi: p.gi, ii: p.ii } });
  renderPacks(); persist();
}

export function selectGame(id, opts = {}) {
  const g = gameById(id) || gameByCatalogId(id); if (!g) return;
  const changed = g.id !== S().gameId;
  store.set({ gameId: g.id, pack: opts.pack || (changed ? null : S().pack), tab: 'all', search: changed ? '' : S().search, idStepOpen: changed ? false : S().idStepOpen });
  if (opts.regionId) store.set({ regionId: opts.regionId });
  if (changed || opts.force) { $('searchPack').value = S().search; $('idStep').hidden = !S().idStepOpen; renderFields(); }
  renderShop();
  if (g.catalogId) cat.loadLivePricing(g.catalogId).then(updated => { if (updated && S().gameId === g.id) renderPacks(); });
}

function persist() {
  const v = id => (($(id) || {}).value || '').trim();
  saveBuyer({ name: v('orderName'), dni: v('orderDni'), email: v('orderEmail'), phone: v('orderPhone'), creatorCode: v('creatorCode'),
    game: game().catalogId || game().id, region: S().regionId, id: v('gfId'), server: v('gfServer'), payment: payLabel() });
}

/* ---------- verificación de la cuenta (mismas reglas y mensajes que el sitio anterior) ---------- */
const verifyKey = () => [S().gameId, (($('gfId') || {}).value || '').trim(), (($('gfServer') || {}).value || '').trim()].join('|');
function setMsg(kind, text) { const m = $('verifyMsg'); m.className = 'verify-msg' + (kind === 'ok' ? ' ok' : kind === 'err' ? ' err' : ''); m.textContent = text; }
function resetVerify() {
  store.set({ verify: { key: '', status: '', nick: '' } });
  $('verifySkip').hidden = true;
  const vb = $('verifyBtn'); vb.textContent = '🔍 Revisar ID'; vb.disabled = false;
  const g = game(), r = rule(g);
  setMsg('', g.quote ? 'Ingresá tu ' + r.idLabel.toLowerCase() + ' para que te pasemos la cotización.' : 'Obligatorio: verificá la cuenta. ' + r.hint);
}

function checkFormat(focus) {
  const g = game(), r = rule(g);
  const id = (($('gfId') || {}).value || '').trim(), server = (($('gfServer') || {}).value || '').trim();
  const fail = (msg, el) => { setMsg('err', msg); toast(msg); if (focus && el) el.focus(); return false; };
  if (r.quote) return id.length >= 3 ? true : fail('Completá ' + r.idLabel.toLowerCase() + '.', $('gfId'));
  if (!id) return fail('Ingresá tu ID y tocá “Revisar ID”.', $('gfId'));
  if (!/^\d+$/.test(id) || id.length < r.id[0] || id.length > r.id[1]) return fail(`El ID debe ser numérico y tener entre ${r.id[0]} y ${r.id[1]} dígitos.`, $('gfId'));
  if (r.needServer && !server) return fail('Ingresá el server/zone ID para este juego.', $('gfServer'));
  if (r.server && server && (!/^\d+$/.test(server) || server.length < r.server[0] || server.length > r.server[1])) return fail(`El server debe ser numérico y tener entre ${r.server[0]} y ${r.server[1]} dígitos.`, $('gfServer'));
  return true;
}

async function verify() {
  const g = game(); if (!g.catalogId) return true;
  const v = S().verify, key = verifyKey();
  if (v.key === key && (v.status === 'ok' || v.status === 'unverified')) return true;
  if (v.key === key && v.status === 'found') {   // segundo toque: confirma que es su cuenta
    store.set({ verify: { ...v, status: 'ok' } });
    $('verifyBtn').textContent = '✓ Cuenta confirmada'; setMsg('ok', 'Cuenta confirmada: ' + v.nick); toast('Cuenta confirmada.');
    return true;
  }
  if (!checkFormat(true)) return false;
  const btn = $('verifyBtn'); btn.disabled = true; setMsg('', 'Verificando cuenta...');
  try {
    const r = await orders.validateAccount({ gameId: g.catalogId, regionId: S().regionId, id: $('gfId').value.trim(), server: (($('gfServer') || {}).value || '').trim() });
    if (key !== verifyKey()) return false;
    if (r.valid && !r.nick) { store.set({ verify: { key, status: 'ok', nick: '' } }); setMsg('ok', 'Cuenta validada. El proveedor no devolvió nick, pero el ID es válido.'); return true; }
    if (!r.valid || !r.nick) {
      store.set({ verify: { key, status: '', nick: '' } }); $('verifySkip').hidden = false;
      setMsg('err', 'No encontramos esa cuenta con el proveedor. Revisá ID/Server. Si estás seguro, podés continuar igual bajo tu responsabilidad.');
      return false;
    }
    store.set({ verify: { key, status: 'found', nick: r.nick } });
    btn.textContent = '✓ Es mi cuenta'; setMsg('ok', `Cuenta encontrada: ${r.nick} — tocá “Es mi cuenta” si es la tuya.`);
    return false;
  } catch (e) {
    $('verifySkip').hidden = false;
    setMsg('err', (e && e.message && e.message !== 'Failed to fetch' ? `No se pudo verificar (${e.message}). ` : 'No se pudo verificar la cuenta ahora. ') + 'Podés reintentar o continuar igual.');
    return false;
  } finally { btn.disabled = false; }
}

function skipVerify() {
  if (!checkFormat(true)) return;
  store.set({ verify: { key: verifyKey(), status: 'unverified', nick: '' } });
  $('verifySkip').hidden = true;
  setMsg('', 'Continuás sin confirmación automática. Revisá bien tu ID/Server antes de pagar.');
  toast('Podés continuar, pero verificá bien el ID/Server.'); persist();
}

function autofill() {
  const b = loadBuyer();
  if (b.game !== game().catalogId || !b.id) return toast('No hay un ID guardado para este juego en este dispositivo.');
  $('gfId').value = b.id; if ($('gfServer') && b.server) $('gfServer').value = b.server;
  resetVerify(); toast('ID autocompletado.');
}

/* ---------- compra ---------- */
async function buy() {
  if (S().paying) return;
  const g = game(), p = selectedPack();
  if (!p) { toast('Elegí un pack primero.'); $('packsGrid').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (S().method === 'Otros' && !S().otherMethod) { toast('Elegí cómo querés pagar.'); $('paymentSection').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (!S().idStepOpen) {
    store.set({ idStepOpen: true }); $('idStep').hidden = false; renderSummary();
    $('idStep').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('gfId') && $('gfId').focus({ preventScroll: true }), 350);
    return;
  }
  const v = id => (($(id) || {}).value || '').trim();
  const email = v('orderEmail'), name = v('orderName'), dni = v('orderDni'), phone = v('orderPhone'), creatorCode = v('creatorCode').slice(0, 40);
  if (dni && !/^[0-9A-Za-z.\- ]{4,20}$/.test(dni)) { toast('El DNI no es válido.'); $('orderDni').focus(); return; }
  if (phone && !/^[0-9+() \-]{6,25}$/.test(phone)) { toast('El número de teléfono no es válido.'); $('orderPhone').focus(); return; }
  persist();

  if (g.quote) {
    if (!checkFormat(true)) return;
    orders.openWhatsApp(orders.quoteLines({ gameName: g.name, product: p.name, idLabel: rule(g).idLabel, id: v('gfId'), name, email, phone, payment: payLabel(), creatorCode }));
    toast('Te abrimos WhatsApp para cotizar.');
    return;
  }
  if (!checkFormat(true)) return;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('Poné un email válido para recibir la confirmación.'); $('orderEmail').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('orderEmail').focus({ preventScroll: true }); return; }
  const vs = S().verify;
  if (!(vs.key === verifyKey() && (vs.status === 'ok' || vs.status === 'unverified'))) {
    const ok = await verify();
    if (!ok) { if (S().verify.status !== 'found') toast('Antes de pagar tenés que verificar la cuenta (o tocar “Continuar igual” si aparece).'); else toast('Confirmá que es tu cuenta tocando “Es mi cuenta”.'); $('verifyBtn').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  }

  const region = cat.regionOf(g.catalogId, S().regionId);
  const payment = payLabel();
  const currency = /binance/i.test(payment) ? 'USDT' : region.currency;
  const info = { gameName: g.name, regionLabel: region.label, packName: p.name, priceLabel: p.priceLabel, id: v('gfId'), server: v('gfServer'), nick: S().verify.nick,
    name, dni, email, phone, country: orders.COUNTRY[region.id] || region.label, currency, payment, creatorCode };

  store.set({ paying: true });
  const btn = $('confirmOrderBtn'); btn.disabled = true; btn.textContent = 'Generando pedido...';
  let res;
  try {
    res = await orders.createOrder({ name, dni, email, phone, country: info.country, payment, gameId: g.catalogId, regionId: region.id, gi: p.gi, ii: p.ii, id: info.id, server: info.server, nick: info.nick, creatorCode });
  } catch { res = { ok: false, error: 'network_error' }; }
  store.set({ paying: false }); renderSummary();
  /* con sesión iniciada, copia del pedido en "Mis compras" (no frena el pago si falla) */
  if (res.ok) await recordOrder({ order_id: res.orderId || null, game: g.name, pack: p.name, player_id: info.id + (info.server ? ' (' + info.server + ')' : ''), method: payment, total: res.priceLabel || p.priceLabel });

  const manual = orders.isManual(payment);
  if (res.ok && res.checkoutUrl) { location.href = res.checkoutUrl; return; }   // igual que el sitio anterior
  if (res.ok && manual) {
    toast(`Orden ${res.orderId} creada. Te abro WhatsApp para coordinar el pago.`);
    orders.openWhatsApp(orders.orderLines({ ...info, orderId: res.orderId })); return;
  }
  if (!res.ok && manual) {
    toast('No se pudo crear la orden automática. Te abro WhatsApp para no perder el pedido.');
    orders.openWhatsApp(orders.orderLines(info)); return;
  }
  if (res.ok) { toast(`Orden ${res.orderId} creada, pero el link de pago no está disponible. Escribinos por WhatsApp.`); return; }
  toast(orders.ERRORS[res.error] || 'No se pudo generar la orden automática. Probá de nuevo o escribinos por WhatsApp.');
}

/* ---------- arranque ---------- */
export function initShop() {
  const b = loadBuyer();
  const set = (id, val) => { const el = $(id); if (el && val) el.value = val; };
  set('orderName', b.name); set('orderDni', b.dni); set('orderEmail', b.email || bridge.userEmail()); set('orderPhone', b.phone); set('creatorCode', b.creatorCode);
  if (b.payment) {
    if (orders.METHODS.includes(b.payment)) store.set({ method: b.payment });
    else if (orders.OTHER_METHODS.includes(b.payment)) store.set({ method: 'Otros', otherMethod: b.payment });
  }
  /* juego y región: ?game=&region= (links del sitio anterior) o lo último usado en este dispositivo */
  const q = new URLSearchParams(location.search);
  const start = gameById(q.get('game')) || gameByCatalogId(q.get('game')) || gameByCatalogId(b.game) || GAMES[0];
  const regionId = q.get('region') || (b.game === start.catalogId && b.region) || 'ar';
  store.set({ gameId: start.id, regionId, role: bridge.role() });

  $('searchPack').addEventListener('input', e => { store.set({ search: e.target.value }); renderPacks(); });
  $('shopRegion').addEventListener('change', e => { store.set({ regionId: e.target.value, pack: null }); renderShop(); persist(); });
  $('confirmOrderBtn').addEventListener('click', buy);
  $('verifyBtn').addEventListener('click', verify);
  $('verifySkip').addEventListener('click', skipVerify);
  $('autofillBtn').addEventListener('click', autofill);
  ['orderName', 'orderDni', 'orderEmail', 'orderPhone', 'creatorCode'].forEach(id => $(id).addEventListener('change', persist));
  bridge.onAuth(d => {
    store.set({ role: d.role || 'public', authed: !!d.authed });
    if (d.email && !$('orderEmail').value) $('orderEmail').value = d.email;
    renderPacks();
  });
  renderFields();
  selectGame(start.id, { force: true, regionId });
}
