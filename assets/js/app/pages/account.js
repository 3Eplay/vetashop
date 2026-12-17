/* Mi cuenta: perfil, mis datos, personalizar, panel de jugador, notificaciones, compras, inscripciones,
 * equipos, IDs de juego, novedades, centro de ayuda. Todo con datos de Supabase. */
import { $, toast } from '../core/dom.js';
import { el, btn, busyBtn, field, inp, sel, ta, modal, closeM, confirmBox, loading, errorBox, emptyBox, teamLogo, fmtDT, fmtDate } from '../core/ui.js';
import { uid, user, profile, can, rawRole, nick, gameName } from '../services/sb.js';
import { GAMES } from '../services/games.js';
import * as acc from '../services/account.js';
import * as es from '../services/esports.js';
import * as images from '../services/images.js';
import * as store from '../core/store.js';
import { waLink, openWhatsApp } from '../services/orders.js';
import { saveBuyer } from '../services/buyer.js';
import * as bridge from '../services/bridge.js';
import { addTeam } from './esports/teams.js';

let wired = false, player = null, hpFilter = '';
const SUPER = ['owner', 'coowner', 'programador'];
export const perms = () => ({ super: SUPER.includes(rawRole()), admin: can('admin'), staff: can('liveStaff'), creator: can('liveStaff') || rawRole() === 'creador' });
const ROLE_NAME = { Jg: 'Jungla', Exp: 'Exp Lane', Roam: 'Roam', Mid: 'Mid Lane', Gold: 'Gold Lane' };
const RANK_TXT = { declarado: 'Rango declarado', pendiente: 'Captura enviada: esperando revisión', verificado: 'Rango verificado', rechazado: 'Captura rechazada: subí otra' };
const needLogin = box => { box.replaceChildren(emptyBox('Iniciá sesión para ver esta sección.')); };

/* ---------- perfil ---------- */
export async function renderProfile() {
  wire();
  const authed = !!uid();
  $('pfGuest').hidden = authed; $('pfAuth').hidden = !authed;
  if (!authed) return;
  const p = perms();
  document.querySelectorAll('#acPanels [data-need]').forEach(b => { b.hidden = !p[b.dataset.need]; });
  $('acPanels').hidden = !(p.super || p.admin || p.staff || p.creator);
  try { player = (await acc.myPlayer()) || {}; } catch (e) { player = {}; if (!e.setup) toast(e.message); }
  paintCard(); paintCustom(); paintLinks(); badge();
}
function paintCard() {
  const pr = profile() || {}, u = user() || {}, pl = player || {};
  $('pfName').textContent = nick();
  $('pfHandle').textContent = (u.email || '') + ' · ' + ({ public: 'Jugador', socio: 'Socio', creador: 'Creador', capitan: 'Capitán', admin: 'Admin', programador: 'Programador', coowner: 'Co-Owner', owner: 'Owner' }[rawRole()] || 'Jugador');
  const av = $('pfAvatar'); av.replaceChildren();
  if (pl.avatar_url) { const i = el('img', 'ph'); i.src = pl.avatar_url; i.alt = ''; av.append(i); } else av.textContent = (Array.from(nick())[0] || '?').toUpperCase();
  const bi = $('pfBimg'); bi.hidden = !pl.banner_url; if (pl.banner_url) bi.src = pl.banner_url;
  $('pfBioView').textContent = pl.bio || 'Todavía no escribiste tu bio.';
  const st = $('pfStats'), box = (k, v, em) => { const d = el('div'); d.append(el('small', null, k), el('b', null, v)); if (em) d.append(em); return d; };
  const rankEm = el('em', pl.rank_status === 'verificado' ? 'ok' : null, RANK_TXT[pl.rank_status || 'declarado']);
  st.replaceChildren(box('Rol principal', ROLE_NAME[pl.main_role] || 'Sin definir'), box('Rango', [pl.rank, pl.division].filter(Boolean).join(' ') || 'Sin definir', pl.rank ? rankEm : null),
    box('Estrellas', pl.stars != null ? '★ ' + pl.stars : '—'), box('Juego principal', pr.favorite_game ? gameName(pr.favorite_game) : 'Sin definir'));
}
function paintCustom() {
  const pl = player || {};
  $('pfBio').value = pl.bio || ''; $('pgRole').value = pl.main_role || ''; $('pgRank').value = pl.rank || ''; $('pgDiv').value = pl.division || ''; $('pgStars').value = pl.stars ?? '';
  $('rkState').textContent = pl.rank ? RANK_TXT[pl.rank_status || 'declarado'] : '';
  $('pfNombre').value = pl.first_name || ''; $('pfApellido').value = pl.last_name || ''; $('pfNac').value = pl.birth_date || '';
}
function paintLinks() {
  const have = acc.identities(), box = $('socialLinks');
  box.replaceChildren(...[['google', 'Google'], ['twitch', 'Twitch'], ['discord', 'Discord']].map(([k, n]) => {
    const r = el('div', 'list-item'); r.append(el('b', null, n));
    r.append(have.includes(k) ? el('span', 'badge blue', 'Vinculada') : busyBtn('Vincular', 'btn-ghost', () => acc.linkProvider(k)));
    return r;
  }));
}
async function savePersonal() {
  try {
    await acc.savePlayer({ first_name: $('pfNombre').value.trim() || null, last_name: $('pfApellido').value.trim() || null, birth_date: $('pfNac').value || null });
    toast('Datos guardados');
  } catch (e) { toast(e.message); }
}
async function saveCustom() {
  const stars = $('pgStars').value === '' ? null : Math.max(0, Math.min(9999, parseInt($('pgStars').value, 10) || 0));
  try {
    await acc.savePlayer({ bio: $('pfBio').value.trim() || null, main_role: $('pgRole').value || null, rank: $('pgRank').value || null, division: $('pgDiv').value || null, stars });
    player = await acc.myPlayer(); paintCard(); paintCustom(); toast('Perfil guardado');
  } catch (e) { toast(e.message); }
}
async function upload(kind) {
  const f = await images.pickFile(); if (!f) return;
  try {
    const url = kind === 'avatar' ? await images.upload(await images.resize(f, { w: 400, h: 400 }), 'avatar') : kind === 'banner' ? await images.banner(f) : await images.upload(await images.resize(f, { w: 1080, h: 1920, quality: 0.75 }), 'rango');
    const patch = kind === 'avatar' ? { avatar_url: url } : kind === 'banner' ? { banner_url: url } : { rank_proof_url: url, rank_status: 'pendiente' };
    if (kind === 'proof' && !$('pgRank').value) return toast('Elegí tu rango antes de enviar la captura');
    await acc.savePlayer(patch); player = await acc.myPlayer(); paintCard(); paintCustom();
    toast(kind === 'proof' ? 'Captura enviada: el staff la revisa' : 'Imagen actualizada');
  } catch (e) { toast(e.message); }
}
async function changePw() {
  const o = $('pwOld').value, n = $('pwNew').value, n2 = $('pwNew2').value;
  if (n.length < 8) return toast('La nueva contraseña necesita al menos 8 caracteres');
  if (n !== n2) return toast('Las contraseñas nuevas no coinciden');
  try { await acc.changePassword(o, n); ['pwOld', 'pwNew', 'pwNew2'].forEach(i => { $(i).value = ''; }); toast('Contraseña cambiada'); } catch (e) { toast(e.message); }
}

/* ---------- notificaciones (calculadas de pedidos, torneos y scrims) ---------- */
async function notices() {
  if (!uid()) return [];
  const [orders, regs, list, reqs, ts] = await Promise.all([acc.myOrders().catch(() => []), es.myRegistrations().catch(() => []), es.scrims().catch(() => []), es.scrimRequests().catch(() => []), es.tournaments().catch(() => [])]);
  const out = [];
  orders.filter(o => o.status !== 'Pendiente').forEach(o => out.push({ at: o.updated_at, t: `Pedido ${o.order_id || ''}: ${o.status}`, s: o.game + ' · ' + o.pack, go: 'mis-compras' }));
  regs.forEach(r => { const t = ts.find(x => x.id === r.tournament_id); if (t && t.status !== 'open') out.push({ at: t.updated_at || r.created_at, t: `${r.team_name}: ${t.champion ? (t.champion === r.team_name ? '¡Campeón!' : 'torneo finalizado') : es.statusText(t)}`, s: t.title, go: 'mis-inscripciones' }); });
  list.filter(s => s.owner_id === uid()).forEach(s => reqs.filter(r => r.scrim_id === s.id && r.status === 'Pendiente').forEach(r => out.push({ at: r.created_at, t: `Pedido de scrim de ${r.team}`, s: gameName(s.game) + ' · ' + fmtDT(s.starts_at), go: 'scrims' })));
  reqs.filter(r => r.user_id === uid() && r.status !== 'Pendiente').forEach(r => { const s = list.find(x => x.id === r.scrim_id); out.push({ at: r.created_at, t: `Tu pedido de scrim fue ${r.status.toLowerCase()}`, s: s ? s.team : 'Scrim', go: 'scrims' }); });
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
const unread = list => list.filter(n => !player || !player.notif_seen_at || String(n.at) > String(player.notif_seen_at));
async function badge() { try { const n = unread(await notices()).length; $('acBadge').hidden = !n; $('acBadge').textContent = n; } catch {} }
export async function renderNotifications() {
  const box = $('ntList'); if (!uid()) return needLogin(box);
  box.replaceChildren(loading());
  try { player = (await acc.myPlayer()) || {}; const list = await notices(), nu = unread(list);
    box.replaceChildren(...list.map(n => { const r = el('div', 'list-item' + (nu.includes(n) ? ' unread' : '')), a = el('div'); a.append(el('b', null, n.t), el('small', null, n.s + ' · ' + fmtDate(n.at)));
      r.append(a, btn('Ver', 'btn-ghost', () => bridge.goPage(n.go))); return r; }));
    if (!list.length) box.append(emptyBox('No tenés notificaciones.'));
  } catch (e) { box.replaceChildren(errorBox(e)); }
}

/* ---------- panel de jugador ---------- */
export async function renderDashboard() {
  const box = $('dbBody'); if (!uid()) return needLogin(box);
  box.replaceChildren(loading());
  try {
    const [orders, regs, list, nts] = await Promise.all([acc.myOrders(), es.myRegistrations(), es.scrims().catch(() => []), notices()]);
    const card = (title, value, sub, go) => { const c = el('article', 'lv-panel'); c.append(el('h3', null, title), el('b', 'u-fs145', String(value)), el('p', 'muted', sub), btn('Ver', 'btn-ghost', () => bridge.goPage(go))); return c; };
    const pend = orders.filter(o => o.status === 'Pendiente').length, mine = list.filter(s => s.owner_id === uid() && ['Abierto', 'Confirmado'].includes(s.status)).length;
    box.replaceChildren(card('Pedidos', orders.length, pend ? pend + ' pendiente(s) de pago o entrega' : 'Sin pedidos pendientes', 'mis-compras'), card('Inscripciones', regs.length, 'Equipos inscriptos en torneos', 'mis-inscripciones'),
      card('Scrims activos', mine, 'Publicados por vos', 'scrims'), card('Notificaciones', unread(nts).length, 'Sin leer', 'notificaciones'));
  } catch (e) { box.replaceChildren(errorBox(e)); }
}

/* ---------- carrito y pagos ---------- */
export async function renderOrders() {
  wire();
  const S = store.get(), cart = $('cartNow');
  if (S.pack) { const c = el('div', 'lv-panel'); c.append(el('h3', null, 'En tu carrito'), el('p', null, (S.pack.name || 'Pack') + ' · ' + (S.pack.priceLabel || '')), btn('Ir a pagar', 'btn-primary', () => { bridge.goPage('shop'); setTimeout(() => $('paymentSection') && $('paymentSection').scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); })); cart.replaceChildren(c); }
  else { const c = el('div', 'lv-panel'); c.append(el('h3', null, 'En tu carrito'), el('p', 'muted', 'Todavía no elegiste ningún pack.'), btn('Ir a la tienda', 'btn-ghost btn-sm', () => bridge.goPage('shop'))); cart.replaceChildren(c); }
  const body = $('ordersBody'), empty = $('ordersEmpty');
  if (!uid()) { body.replaceChildren(); empty.hidden = false; empty.textContent = 'Iniciá sesión para ver tus compras. Si compraste sin cuenta, tu número de orden está en el WhatsApp o el mail de confirmación.'; return; }
  body.replaceChildren(); empty.hidden = true;
  let list; try { list = await acc.myOrders(); } catch (e) { empty.hidden = false; empty.replaceChildren(errorBox(e)); return; }
  const shown = list.filter(o => !hpFilter || o.status === hpFilter);
  body.replaceChildren(...shown.map(o => {
    const tr = el('tr'), td = (x, c) => { const d = el('td', c); if (x instanceof Node) d.append(x); else d.textContent = x ?? ''; tr.append(d); };
    td(o.order_id || '—'); td(o.game + ' · ' + o.pack); td(o.player_id || ''); td(o.method || ''); td(o.total || '');
    td(el('span', 'badge ' + (o.status === 'Aprobado' || o.status === 'Entregado' ? 'blue' : 'neutral'), o.status));
    const a = el('div', 'u-row6');
    if (o.status === 'Pendiente') a.append(btn('Cancelar', 'btn-ghost', () => confirmBox('¿Cancelar el pedido?', `${o.game} · ${o.pack}. Si ya pagaste, escribinos por WhatsApp antes de cancelar.`, 'Sí, cancelar', async () => { try { await acc.cancelOrder(o.id); toast('Pedido cancelado'); renderOrders(); } catch (e) { toast(e.message); } })));
    if (['Cancelado', 'Rechazado'].includes(o.status)) a.append(btn('Eliminar', 'btn-ghost', async () => { try { await acc.deleteOrder(o.id); renderOrders(); } catch (e) { toast(e.message); } }));
    a.append(btn('Ayuda', 'btn-ghost', () => openWhatsApp(`Hola VetaShop! Consulta por mi pedido ${o.order_id || ''} (${o.game} · ${o.pack}).`)));
    td(a); return tr;
  }));
  empty.hidden = !!shown.length; if (!shown.length) empty.textContent = 'Todavía no tenés compras registradas.';
}

/* ---------- mis inscripciones ---------- */
export async function renderRegistrations() {
  const box = $('miList'); if (!uid()) return needLogin(box);
  box.replaceChildren(loading());
  try {
    const [regs, ts] = await Promise.all([es.myRegistrations(), es.tournaments()]);
    box.replaceChildren(...regs.map(r => {
      const t = ts.find(x => x.id === r.tournament_id), d = el('details', 'lv-panel'), s = el('summary');
      s.append(teamLogo(r.team_name, 22, r.logo_url), el('b', null, ' ' + r.team_name), el('small', 'muted', ' · ' + (t ? t.title : 'Torneo')), el('span', 'badge blue', t ? (t.champion === r.team_name ? 'Campeón' : es.statusText(t)) : 'Inscripto'));
      const ul = el('ul'); (r.members || []).forEach((m, i) => ul.append(el('li', null, m.nick + (m.id ? ' · ID ' + m.id : '') + (i ? '' : ' (capitán)'))));
      d.append(s, el('p', null, `Juego: ${gameName(r.game)} · Inscripto el ${fmtDate(r.created_at)}`), ul);
      if (!t || ['open', 'draft'].includes(t.status)) d.append(btn('Cancelar inscripción', 'btn-ghost', () => confirmBox('Cancelar inscripción', r.team_name, 'Cancelar inscripción', async () => { try { await es.cancelRegistration(r.id); toast('Inscripción cancelada'); renderRegistrations(); } catch (e) { toast(e.message); } })));
      return d;
    }));
    if (!regs.length) box.append(emptyBox('Todavía no inscribiste equipos.'));
  } catch (e) { box.replaceChildren(errorBox(e)); }
}

/* ---------- mis equipos (tabla teams) ---------- */
export async function renderMyTeams() {
  wire();
  const box = $('meList'); $('meNew').hidden = !uid(); if (!uid()) return needLogin(box);
  box.replaceChildren(loading());
  try {
    const list = await es.myTeams();
    box.replaceChildren(...list.map(t => { const c = el('article', 'lv-panel'), h = el('div', 'u-row10'); h.append(teamLogo(t.name, 40, t.logo_url), el('h3', null, t.name + (t.tag ? ' · ' + t.tag : '')));
      c.append(h, el('p', 'muted', gameName(t.game)), busyBtn('🖼 Logo', 'btn-ghost', async () => { const f = await images.pickFile(); if (!f) return; await es.setTeamLogo(t.id, await images.logo(f)); toast('Logo guardado'); renderMyTeams(); })); return c; }));
    if (!list.length) box.append(emptyBox(can('createTeam') ? 'Todavía no creaste equipos.' : 'Crear equipos es para capitanes y administración. Pedí el rol de capitán por WhatsApp.'));
  } catch (e) { box.replaceChildren(errorBox(e)); }
}

/* ---------- mis usuarios de juegos ---------- */
export async function renderGameAccounts() {
  wire();
  const box = $('muBody'); $('muNew').hidden = !uid(); if (!uid()) return needLogin(box);
  box.replaceChildren(loading());
  try {
    const list = await acc.gameAccounts();
    box.replaceChildren(...list.map(a => { const r = el('div', 'list-item'), d = el('div'); d.append(el('b', null, gameName(a.game) + (a.nick ? ' · ' + a.nick : '')), el('small', null, 'ID ' + a.player_id + (a.server ? ' · Server ' + a.server : '')));
      const acts = el('div', 'u-row6');
      acts.append(btn('Recargar', 'btn-primary', () => { const g = GAMES.find(x => x.id === a.game); saveBuyer({ game: g && g.catalogId ? g.catalogId : a.game, id: a.player_id, server: a.server || '' }); location.hash = ''; location.search = '?game=' + encodeURIComponent(g && g.catalogId ? g.catalogId : a.game) + '#tienda'; }),
        btn('Quitar', 'btn-ghost', () => confirmBox('Quitar ID', 'ID ' + a.player_id, 'Quitar', async () => { try { await acc.deleteGameAccount(a.id); renderGameAccounts(); } catch (e) { toast(e.message); } })));
      r.append(d, acts); return r; }));
    if (!list.length) box.append(emptyBox('Todavía no guardaste IDs. Agregá uno para recargar más rápido.'));
  } catch (e) { box.replaceChildren(errorBox(e)); }
}
function addGameAccount() {
  const game = sel(GAMES.filter(g => g.catalogId).map(g => [g.id, g.name]), 'mlbb'), pid = inp('text', '', 'ID del jugador', 40), srv = inp('text', '', 'Server (si el juego lo pide)', 10), nk = inp('text', '', 'Nick (opcional)', 30);
  const body = el('div'); body.append(field('Juego', game), field('ID', pid), field('Server', srv), field('Nick', nk));
  modal('Agregar ID de juego', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    if (pid.value.trim().length < 3) return toast('Escribí el ID');
    await acc.addGameAccount({ game: game.value, player_id: pid.value.trim(), server: srv.value.trim() || null, nick: nk.value.trim() || null }); closeM(); toast('ID guardado'); renderGameAccounts();
  })]);
}

/* ---------- novedades ---------- */
export async function renderNews() {
  wire();
  const box = $('nvList'), creator = perms().creator; $('nvAdd').hidden = !creator;
  box.replaceChildren(loading());
  try {
    const list = await acc.news();
    box.replaceChildren(...list.map(n => { const c = el('article', 'lv-panel'); c.append(el('h3', null, n.title), el('span', 'badge blue', n.type), el('p', null, n.text), el('small', 'muted', fmtDate(n.created_at)));
      if (creator) c.append(btn('Quitar', 'btn-ghost', () => confirmBox('Quitar novedad', n.title, 'Quitar', async () => { try { await acc.deleteNews(n.id); renderNews(); } catch (e) { toast(e.message); } }))); return c; }));
    if (!list.length) box.replaceChildren(...defaultNews());
  } catch (e) { box.replaceChildren(...defaultNews()); if (creator) box.append(errorBox(e)); }
}
/* Novedades fijas de la maqueta: se muestran mientras no haya publicadas */
const DEFAULT_NEWS = [
  { type: 'Lanzamiento', title: 'Más juegos en la tienda', text: 'Ya podés pedir recargas a cotizar de Roblox, Fortnite, Genshin Impact y más.' },
  { type: 'Actualización', title: 'Torneos de la comunidad', text: 'Creá tu propio torneo desde Veta Esports.' }];
function defaultNews() {
  return DEFAULT_NEWS.map(n => { const c = el('article', 'lv-panel'); c.append(el('h3', null, n.title), el('span', 'badge blue', n.type), el('p', null, n.text)); return c; });
}
export function addNews(after) {
  const type = sel(['Lanzamiento', 'Actualización', 'Oferta', 'Torneo'], 'Actualización'), title = inp('text', '', '', 80), text = ta('', 4, 400);
  const body = el('div'); body.append(field('Tipo', type), field('Título', title), field('Texto', text));
  modal('Publicar novedad', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Publicar', 'btn-primary', async () => {
    if (title.value.trim().length < 3 || text.value.trim().length < 3) return toast('Completá título y texto');
    await acc.addNews({ type: type.value, title: title.value.trim(), text: text.value.trim() }); closeM(); toast('Novedad publicada'); (after || renderNews)();
  })]);
}

function wire() {
  if (wired) return; wired = true;
  $('guestReg').addEventListener('click', () => { bridge.openLogin('Creá tu cuenta para participar.'); const s = $('auth-show-signup') || $('auth-signup'); if (s) s.click(); });
  $('gateBtn').addEventListener('click', () => bridge.openLogin());
  $('logoutBtn2').addEventListener('click', () => $('auth-logout').click());
  document.querySelectorAll('#pfAuth [data-ptool]').forEach(b => b.addEventListener('click', () => {
    const t = $(b.dataset.ptool), open = t.hidden; t.hidden = !open; b.setAttribute('aria-expanded', String(open)); if (open) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  $('acCos').addEventListener('click', () => toast('La tienda de cosméticos está pendiente de integración con los pagos.'));
  $('savePersonalBtn').addEventListener('click', savePersonal);
  $('saveCustomBtn').addEventListener('click', saveCustom);
  $('changePwBtn').addEventListener('click', changePw);
  $('photoUp').addEventListener('click', () => upload('avatar'));
  $('bannerUp').addEventListener('click', () => upload('banner'));
  $('rkProof').addEventListener('click', () => upload('proof'));
  $('ntAll').addEventListener('click', async () => { try { await acc.notifSeen(); player = await acc.myPlayer(); renderNotifications(); toast('Listo'); } catch (e) { toast(e.message); } });
  document.querySelectorAll('#hpFilter button').forEach(b => b.addEventListener('click', () => { hpFilter = b.dataset.f; document.querySelectorAll('#hpFilter button').forEach(x => x.classList.toggle('sel', x === b)); renderOrders(); }));
  $('meNew').addEventListener('click', () => addTeam(() => renderMyTeams()));
  $('muNew').addEventListener('click', addGameAccount);
  $('nvAdd').addEventListener('click', () => addNews());
  $('spSend').addEventListener('click', () => {
    const m = $('spMsg').value.trim(); if (m.length < 5) return toast('Contanos qué pasó');
    openWhatsApp(`Hola VetaShop! Soporte · ${$('spTopic').value}${$('spOrder').value.trim() ? ' · Pedido ' + $('spOrder').value.trim() : ''}\n${m}${uid() ? '\nCuenta: ' + (user().email || '') : ''}`);
  });
}
export { wire as wireAccount };
