/* Paneles por rol: superadmin, administrador, staff y creador. La base de datos valida cada acción (RLS);
 * acá solo se muestran las herramientas que corresponden al rol. */
import { $, toast } from '../core/dom.js';
import { el, btn, busyBtn, sel, inp, field, modal, closeM, confirmBox, loading, errorBox, emptyBox, fmtDT, fmtDate } from '../core/ui.js';
import { GAMES } from '../services/games.js';
import * as slides from '../services/slides.js';
import { pickFile } from '../services/images.js';
import { slideFor, refreshCarousel } from './home.js';
import { gameName } from '../services/sb.js';
import * as acc from '../services/account.js';
import * as es from '../services/esports.js';
import * as cm from '../services/community.js';
import * as bridge from '../services/bridge.js';
import { perms, addNews } from './account.js';
import * as forms from './esports/forms.js';
import { openArena } from './esports/tournaments.js';

const ROLES = [['public', 'Público'], ['socio', 'Socio'], ['creador', 'Creador'], ['capitan', 'Capitán'], ['admin', 'Admin'], ['programador', 'Programador'], ['coowner', 'Co-Owner'], ['owner', 'Owner']];
const section = (title, ...kids) => { const s = el('div', 'lv-panel pn-sec'); s.append(el('h3', null, title), ...kids); return s; };
const kpi = (n, t) => { const k = el('div', 'pn-kpi'); k.append(el('b', null, String(n)), el('small', null, t)); return k; };
const row = (title, sub, ...acts) => { const r = el('div', 'list-item'), a = el('div'); a.append(el('b', null, title), el('small', null, sub || '')); const b = el('div', 'pn-acts'); b.append(...acts); r.append(a, b); return r; };
const denied = box => box.replaceChildren(el('div', 'v-state is-denied', 'No tenés acceso a este panel.'));
const safe = p => p.catch(e => { if (e.setup) return []; throw e; });
const go = p => btn(p[1], 'btn-ghost', () => bridge.goPage(p[0]));

export async function renderSuper() {
  const body = $('saBody'); if (!perms().super) { $('saKpis').replaceChildren(); $('saLinks').replaceChildren(); return denied(body); }
  body.replaceChildren(loading());
  try {
    const [users, pend, ts, sc] = await Promise.all([acc.adminUsers(''), safe(acc.pendingOrders()), es.tournaments(true), safe(es.scrims())]);
    $('saKpis').replaceChildren(kpi(users.length + (users.length >= 50 ? '+' : ''), 'Usuarios'), kpi(pend.length, 'Cobros pendientes'), kpi(ts.length, 'Torneos'), kpi(sc.filter(s => s.status === 'Abierto').length, 'Scrims abiertos'));
    $('saLinks').replaceChildren(...[['panel-admin', 'Panel de administrador'], ['panel-staff', 'Panel de staff'], ['panel-creador', 'Panel de creador'], ['dashboard', 'Mi panel de jugador'], ['admin', 'Herramientas avanzadas (panel anterior)']].map(go));
    const list = el('div'), q = inp('search', '', 'Buscar por nick o email', 60);
    const paintUsers = async () => {
      list.replaceChildren(loading());
      try { const us = await acc.adminUsers(q.value.trim());
        list.replaceChildren(...us.map(u => { const s = sel(ROLES, u.role);
          s.addEventListener('change', async () => { try { await acc.setRole(u.id, s.value); toast('Rol actualizado'); } catch (e) { toast(e.message); s.value = u.role; } });
          return row(u.display_name || u.email, u.email + ' · desde ' + fmtDate(u.created_at), s); }));
        if (!us.length) list.append(emptyBox('Sin resultados.'));
      } catch (e) { list.replaceChildren(errorBox(e)); }
    };
    let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(paintUsers, 300); }); paintUsers();
    body.replaceChildren(section('Usuarios y roles', q, list), section('Cobros pendientes', payments(pend)),
      section('Ajustes del sitio', go(['comunidad', 'Editar redes oficiales (en Veta Community)']), el('p', 'muted u-fs12', 'Precios, catálogo, creadores, baneos y sugerencias siguen en "Herramientas avanzadas".')),
      section('Tienda de cosméticos', el('p', 'muted', 'Pendiente de integración: requiere cobro real de cosméticos en el backend.')));
  } catch (e) { body.replaceChildren(errorBox(e)); }
}
function payments(pend) {
  const box = el('div');
  pend.forEach(o => box.append(row(`${o.game} · ${o.pack}`, `${o.order_id || 'sin orden'} · ${o.total || ''} · ${o.method || ''} · ${fmtDT(o.created_at)}`,
    busyBtn('Marcar cobrado', 'btn-primary', async () => { await acc.setOrderStatus(o.id, 'Aprobado'); toast('Pedido aprobado'); renderSuper(); }),
    busyBtn('Entregado', 'btn-ghost', async () => { await acc.setOrderStatus(o.id, 'Entregado'); renderSuper(); }),
    busyBtn('Rechazar', 'btn-ghost', async () => { await acc.setOrderStatus(o.id, 'Rechazado'); renderSuper(); }))));
  if (!pend.length) box.append(emptyBox('No hay cobros pendientes.'));
  return box;
}

export async function renderAdmin() {
  const body = $('adBody'); if (!perms().admin) { $('adKpis').replaceChildren(); return denied(body); }
  body.replaceChildren(loading());
  try {
    const [ts, sc, pub] = await Promise.all([es.tournaments(true), safe(es.scrims()), safe(es.publicTeams())]);
    $('adKpis').replaceChildren(kpi(ts.length, 'Torneos'), kpi(ts.filter(t => t.status === 'draft').length, 'Pendientes'), kpi(pub.length, 'Inscripciones'), kpi(sc.length, 'Scrims'));
    const top = el('div', 'pn-acts'); top.append(btn('Crear torneo', 'btn-primary', () => forms.createTournament(() => renderAdmin())), go(['torneos', 'Aprobar pendientes']), btn('Gestionar rosters', 'btn-ghost', () => bridge.goPage('comunidad')));
    const list = el('div');
    ts.forEach(t => list.append(row(t.title, `${t.origin} · ${gameName(t.game)} · ${t.level} · ${es.statusText(t)} · ${Math.max(t.loaded, pub.filter(r => r.tournament_id === t.id).length)} / ${t.size} equipos${t.champion ? ' · campeón ' + t.champion : ''}`,
      btn('Gestionar', 'btn-primary', () => openArena(t.id)), btn('Eliminar', 'btn-ghost', () => forms.remove(t, () => renderAdmin())))));
    if (!ts.length) list.append(emptyBox('Todavía no hay torneos.'));
    const scb = el('div');
    sc.slice(0, 20).forEach(s => scb.append(row(`${gameName(s.game)} · ${s.team}`, `${s.status} · ${fmtDT(s.starts_at)}`, ...(['Abierto', 'Confirmado'].includes(s.status) ? [busyBtn('Cancelar', 'btn-ghost', async () => { await es.setScrimStatus(s.id, 'Cancelado'); renderAdmin(); })] : []))));
    if (!sc.length) scb.append(emptyBox('No hay scrims.'));
    const rg = el('div');
    pub.slice(-15).reverse().forEach(r => { const t = ts.find(x => x.id === r.tournament_id); rg.append(row(r.team_name, (t ? t.title : 'Torneo') + ' · ' + (r.players || []).length + ' jugadores', btn('Ver torneo', 'btn-ghost', () => openArena(r.tournament_id)))); });
    if (!pub.length) rg.append(emptyBox('No hay inscripciones.'));
    body.replaceChildren(section('Carrusel del inicio', carouselEditor()), section('Torneos', top, list), section('Scrims', scb), section('Inscripciones recientes', rg));
  } catch (e) { body.replaceChildren(errorBox(e)); }
}

export async function renderStaff() {
  const body = $('stBody'); if (!perms().staff) return denied(body);
  body.replaceChildren(loading());
  try {
    const q = await safe(acc.rankQueue()), cards = q.length ? await safe(acc.playerCards(q.map(x => x.user_id))) : [];
    const rk = el('div');
    q.forEach(x => { const c = cards.find(y => y.user_id === x.user_id) || {}, r = el('div', 'rk-row');
      r.append(el('b', null, `${c.nick || 'Jugador'}: ${x.rank || ''} ${x.division || ''} ★${x.stars || 0}`));
      if (x.rank_proof_url && /^https:\/\//.test(x.rank_proof_url)) { const a = el('a', 'btn btn-ghost btn-sm', 'Ver captura'); a.href = x.rank_proof_url; a.target = '_blank'; a.rel = 'noopener'; r.append(a); }
      r.append(busyBtn('Aprobar', 'btn-primary', async () => { await acc.setRankStatus(x.user_id, 'verificado'); renderStaff(); }), busyBtn('Rechazar', 'btn-ghost', async () => { await acc.setRankStatus(x.user_id, 'rechazado'); renderStaff(); }));
      rk.append(r); });
    if (!q.length) rk.append(emptyBox('No hay rangos para verificar.'));
    const mod = el('div', 'pn-acts'); mod.append(go(['en-vivo', 'Moderar chat del en vivo']), go(['comunidad', 'Moderar muro de la comunidad']), go(['scrims', 'Ver scrims']));
    body.replaceChildren(section('Verificación de rangos', rk), section('Moderación', mod));
  } catch (e) { body.replaceChildren(errorBox(e)); }
}

export async function renderCreator() {
  const body = $('crBody'); if (!perms().creator) return denied(body);
  body.replaceChildren(loading());
  try {
    const [news, evs, cs] = await Promise.all([safe(acc.news()), safe(cm.events()), safe(cm.casters())]);
    const nb = el('div'); nb.append(btn('Publicar novedad', 'btn-primary', () => addNews(renderCreator)));
    news.slice(0, 10).forEach(n => nb.append(row(n.title, n.type + ' · ' + fmtDate(n.created_at), busyBtn('Quitar', 'btn-ghost', async () => { await acc.deleteNews(n.id); renderCreator(); }))));
    const eb = el('div'); evs.forEach(e => eb.append(row(e.title, (e.detail || '') + ' · ' + e.state))); if (!evs.length) eb.append(emptyBox('Sin eventos programados.'));
    const cb = el('div'); cs.forEach(c => cb.append(row(c.name, c.role_text || ''))); if (!cs.length) cb.append(emptyBox('Sin casters oficiales.'));
    body.replaceChildren(section('Novedades', nb), section('Programación del en vivo', eb, go(['en-vivo', 'Editar en En vivo'])), section('Casters', cb, go(['en-vivo', 'Editar en En vivo'])));
  } catch (e) { body.replaceChildren(errorBox(e)); }
}

/* ---------- Carrusel del inicio: imagen y textos de cada juego ---------- */
const POS = [['center 15%', 'Arriba'], ['center 35%', 'Centro-arriba'], ['center center', 'Centro'], ['center 70%', 'Abajo']];
const SRC = { panel: 'Imagen cargada en el panel', promos: 'Imagen por defecto', none: 'Sin imagen: fondo de color' };
function carouselEditor() {
  const box = el('div');
  box.append(el('p', 'muted u-fs12', 'Medida ideal: 1600 × 600 px (PNG, JPG o WebP, hasta 5 MB). La imagen se achica sola antes de subirse.'));
  const list = el('div'); box.append(list);
  const paint = async () => {
    list.replaceChildren(loading());
    let over;
    try { over = await slides.list(); }
    catch (e) { list.replaceChildren(errorBox(e)); return; }
    list.replaceChildren(...GAMES.map(g => {
      const sl = slideFor(g, over), r = el('div', 'list-item pn-slide'), th = el('div', 'pn-thumb'), info = el('div'), acts = el('div', 'pn-acts');
      if (sl.image) { th.style.backgroundImage = 'url("' + new URL(sl.image, location.href).href.replace(/"/g, '%22') + '")'; th.style.backgroundPosition = sl.pos; }
      info.append(el('b', null, g.name), el('small', null, SRC[sl.source] + ' · ' + sl.kicker));
      const done = async msg => { toast(msg); await refreshCarousel(); paint(); };
      acts.append(
        busyBtn(sl.source === 'panel' ? 'Cambiar imagen' : 'Subir imagen', 'btn-primary', async () => {
          const f = await pickFile(); if (!f) return;
          const url = await slides.uploadImage(f);
          await slides.save({ ...(over[g.id] || { game_id: g.id }), game_id: g.id, image_url: url });
          await done('Imagen del carrusel actualizada');
        }),
        btn('Textos', 'btn-ghost', () => editTexts(g, sl, over[g.id], () => done('Textos del carrusel guardados'))),
        ...(sl.image ? [busyBtn('Quitar imagen', 'btn-ghost', async () => { await slides.save({ ...(over[g.id] || {}), game_id: g.id, image_url: '' }); await done('Se muestra el fondo de color'); })] : []),
        ...(over[g.id] ? [btn('Volver a lo original', 'btn-ghost', () => confirmBox('Volver a lo original', 'Se borra lo cargado en el panel para ' + g.name + ' y vuelve a la imagen por defecto o al fondo de color.', 'Volver', async () => { await slides.reset(g.id); await done('Diapositiva restablecida'); }))] : []));
      r.append(th, info, acts); return r;
    }));
  };
  paint();
  return box;
}
function editTexts(g, sl, row, after) {
  const kicker = inp('text', sl.kicker, 'Ej. Promo actual', 40), sub = inp('text', sl.sub, 'Ej. Recargás diamantes al mejor precio', 140), pos = sel(POS, sl.pos);
  const body = el('div'); body.append(field('Etiqueta (arriba del título)', kicker), field('Texto', sub), field('Encuadre de la imagen', pos));
  modal('Carrusel · ' + g.name, body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    await slides.save({ ...(row || {}), game_id: g.id, kicker: kicker.value.trim() || null, sub: sub.value.trim() || null, pos: pos.value,
      image_url: row && row.image_url != null ? row.image_url : null });
    closeM(); after();
  })]);
}
