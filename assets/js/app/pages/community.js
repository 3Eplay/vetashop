/* Veta Community: muro con filtros y likes, redes oficiales, Rosters Veta y Fichajes. */
import { $, toast, h } from '../core/dom.js';
import { el, btn, busyBtn, field, inp, sel, ta, modal, closeM, confirmBox, loading, errorBox, emptyBox, fmtDate } from '../core/ui.js';
import { uid, can } from '../services/sb.js';
import * as cm from '../services/community.js';
import { waLink } from '../services/orders.js';
import * as bridge from '../services/bridge.js';

let wired = false, filter = '*', tab = 'home', db = { rosters: [], transfers: [] };
const NETS = ['Discord', 'Instagram', 'TikTok', 'YouTube'], NET_IC = { Discord: '💬 ', Instagram: '📸 ', TikTok: '🎵 ', YouTube: '▶️ ' };
const login = msg => { bridge.openLogin(msg); toast(msg); };

export async function render() { wire(); $('cmWa').href = waLink('Hola VetaShop! Quiero sumarme a la comunidad Veta.'); setTab(tab); }

/* ---------- muro ---------- */
async function paintWall() {
  const box = $('cmList'); box.replaceChildren(loading());
  let list, liked; try { [list, liked] = await Promise.all([cm.feed(), cm.myLikes()]); } catch (e) { box.replaceChildren(errorBox(e)); return; }
  const mod = can('liveStaff') || can('admin');
  const shown = list.filter(p => filter === '*' || p.type === filter);
  box.replaceChildren(...shown.map(p => {
    const c = el('article', 'cm-post'), top = el('div', 'cm-top'), acts = el('div', 'cm-top');
    top.append(el('span', 'cm-av', (Array.from(p.nick || '?')[0] || '?').toUpperCase()), el('b', null, p.nick || 'Jugador'), el('small', 'muted', fmtDate(p.created_at)));
    if (p.type) top.append(el('span', 'badge blue', p.type));
    const on = liked.includes(p.id), lk = btn('♥ ' + p.likes, 'cm-btn' + (on ? ' on' : '')); lk.className = 'cm-btn' + (on ? ' on' : ''); lk.setAttribute('aria-pressed', String(on));
    lk.addEventListener('click', async () => { if (!uid()) return login('Iniciá sesión para dar me gusta.'); try { await (on ? cm.unlike(p.id) : cm.like(p.id)); paintWall(); } catch (e) { toast(e.message); } });
    acts.append(lk);
    if (mod || p.user_id === uid()) { const d = btn('Borrar', 'cm-btn'); d.className = 'cm-btn'; d.addEventListener('click', () => confirmBox('Borrar publicación', 'Se borra del muro para todos.', 'Borrar', async () => { try { await cm.removePost(p.id); paintWall(); } catch (e) { toast(e.message); } })); acts.append(d); }
    c.append(top, el('p', null, p.text), acts); return c;
  }));
  if (!shown.length) box.append(el('p', 'muted', 'Todavía no hay publicaciones. Sé el primero.'));
}
async function send() {
  if (!uid()) return login('Iniciá sesión para publicar en el muro.');
  const t = $('cmText').value.trim(); if (!t) return toast('Escribí algo para publicar');
  const b = $('cmSend'); b.disabled = true;
  try { await cm.post($('cmType').value, t.slice(0, 240)); $('cmText').value = ''; paintWall(); } catch (e) { toast(e.message); } finally { b.disabled = false; }
}
async function paintLinks() {
  const box = $('commLinks'); $('cmLinks').hidden = !can('admin');
  let saved = {}; try { saved = (await cm.setting('community_links')) || {}; } catch (e) { if (!e.setup) toast(e.message); }
  box.replaceChildren(...NETS.map(n => {
    const u = String(saved[n] || ''), ok = /^https:\/\//.test(u), c = el('div', 'list-item'), b = el(ok ? 'a' : 'span', ok ? 'btn btn-ghost btn-sm' : 'badge neutral', ok ? 'Abrir' : 'Pronto');
    if (ok) { b.href = u; b.target = '_blank'; b.rel = 'noopener noreferrer'; }
    c.append(el('b', null, NET_IC[n] + n), b); return c;
  }));
}
async function editLinks() {
  if (!can('admin')) return;
  let saved = {}; try { saved = (await cm.setting('community_links')) || {}; } catch {}
  const body = el('div'), ins = NETS.map(n => { const i = inp('url', saved[n] || '', 'https://...', 200); body.append(field(n, i)); return [n, i]; });
  modal('Redes oficiales', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    const v = Object.fromEntries(ins.map(([n, i]) => [n, i.value.trim()]));
    if (Object.values(v).some(u => u && !/^https:\/\//.test(u))) return toast('Los links tienen que empezar con https://');
    await cm.saveSetting('community_links', v); closeM(); toast('Redes guardadas'); paintLinks();
  })]);
}

/* ---------- rosters y fichajes ---------- */
const ROLES = [['Jg', 'Jungla'], ['Exp', 'Exp Lane'], ['Roam', 'Roam'], ['Mid', 'Mid Lane'], ['Gold', 'Gold Lane']], SLOTS = ROLES.map(r => r[0]);
const nk = s => String(s || '').trim().slice(0, 32), low = s => nk(s).toLowerCase();
const label = r => (r ? r.name + (r.tag ? ' (' + r.tag + ')' : '') + (r.kind ? ' · ' + r.kind : '') : '—');
const starters = r => SLOTS.map((role, i) => ({ role, nick: nk(((r.starters || [])[i] || {}).nick) }));
function stat(r) {
  const m = r.matches || [], w = m.filter(x => x.result === 'W').length;
  return { pj: m.length, w, l: m.length - w, wr: m.length ? Math.round((w / m.length) * 100) : null, last: m.slice(0, 5).reverse() };
}
function rosterCard(r) {
  const s = stat(r), a = el('article', 'rs'); a.style.setProperty('--rc', /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#7c4dff');
  const head = el('header', 'rs-h'), t = el('div');
  if (r.tag) t.append(el('span', 'rs-tag', r.tag)); t.append(el('h3', null, r.name)); if (r.kind) t.append(el('small', null, r.kind));
  const adm = el('div', 'rs-adm');
  adm.append(btn('✏️ Editar', '', () => editRoster(r)), btn('＋ Resultado', '', () => addResult(r)), btn('📊', '', () => history(r)), btn('🗑', '', () => delRoster(r)));
  adm.querySelectorAll('button').forEach(b => { b.className = 'btn btn-sm'; });
  adm.lastChild.setAttribute('aria-label', 'Eliminar roster'); adm.children[2].setAttribute('aria-label', 'Ver partidas');
  head.append(t, adm);
  const line = el('div', 'rs-line');
  starters(r).forEach((p, i) => {
    const [code, nm] = ROLES[i], vac = !p.nick, d = el('div', 'rs-p' + (vac ? ' vac' : ''));
    const ri = el('i', 'ri ri-' + code); ri.setAttribute('role', 'img'); ri.setAttribute('aria-label', nm);
    const rr = el('span', 'rs-role'); rr.title = nm; rr.append(ri);
    d.append(rr, el('small', null, code), el('span', 'rs-sil', vac ? '?' : (Array.from(p.nick)[0] || '?').toUpperCase()), el('b', null, vac ? 'Vacante' : p.nick));
    line.append(d);
  });
  const subs = el('div', 'rs-subs'), sl = r.subs || [];
  if (sl.length) { subs.append(el('b', null, 'Suplentes')); sl.forEach(x => subs.append(el('span', 'chip', x))); } else subs.append(el('span', null, 'Sin suplentes'));
  const st = el('div', 'rs-st');
  [[s.pj, 'Partidas'], [s.w, 'Victorias'], [s.l, 'Derrotas'], [s.wr === null ? '—' : s.wr + '%', 'Winrate']].forEach(([v, k]) => { const d = el('div'); d.append(el('b', null, String(v)), el('small', null, k)); st.append(d); });
  const wr = el('div', 'rs-wr'), bar = el('div', 'bar'), fill = el('i'); fill.style.width = (s.wr || 0) + '%'; bar.append(fill); wr.append(bar);
  if (s.last.length) { const f = el('div', 'rs-form', 'Últimos ' + s.last.length + ': '); s.last.forEach(m => { const i = el('i', m.result, m.result === 'W' ? 'V' : 'D'); i.title = m.rival || ''; f.append(i); }); wr.append(f); }
  a.append(head, line, subs, st, wr); return a;
}
const FX = { Alta: ['➕', 'blue'], Baja: ['➖', ''], Traspaso: ['🔁', 'blue'], Cambio: ['🔀', ''] };
function fxRow(t) {
  const [ic, cls] = FX[t.type] || ['•', ''], d = el('div', 'fx'), info = el('div');
  const where = t.type === 'Traspaso' ? `${t.from_label} → ${t.to_label}` : t.type === 'Baja' ? `sale de ${t.from_label}` : t.type === 'Cambio' ? (t.to_label || '') + (t.from_label ? ' · ' + t.from_label : '') : `entra a ${t.to_label}`;
  info.append(el('b', null, t.player), el('small', null, where + (t.slot ? ' · ' + t.slot : '') + (t.note ? ' · ' + t.note : '')));
  const right = el('div', 'u-row6'); right.append(el('span', 'badge ' + cls, t.type + ' · ' + fmtDate(t.created_at)));
  if (can('admin')) { const adm = el('span', 'adm'); adm.append(btn('Quitar', 'btn-ghost', () => confirmBox('Quitar movimiento', 'Se borra del historial (no cambia los rosters).', 'Quitar', act(() => cm.deleteTransfer(t.id))))); right.append(adm); }
  d.append(el('span', 'fx-ic', ic), info, right); return d;
}
const act = fn => async () => { try { await fn(); await paintRosters(); } catch (e) { toast(e.message); } };
async function paintRosters() {
  const box = $('rosBody'); box.replaceChildren(loading());
  try { db = await cm.rosters(); } catch (e) { box.replaceChildren(errorBox(e)); return; }
  const filled = db.rosters.reduce((n, r) => n + starters(r).filter(p => p.nick).length, 0);
  const all = db.rosters.flatMap(r => r.matches), w = all.filter(x => x.result === 'W').length;
  const top = el('div', 'ros-top'), sum = el('div', 'ros-sum');
  sum.append(el('span', null, '🛡️ ' + db.rosters.length + ' rosters'), el('span', null, '👥 ' + filled + '/' + db.rosters.length * 5 + ' titulares'), el('span', null, all.length ? '📈 ' + Math.round((w / all.length) * 100) + '% winrate global' : '📈 Sin partidas aún'));
  const adm = el('div', 'adm'); adm.append(btn('＋ Nuevo roster', 'btn-primary', () => editRoster(null)), btn('＋ Registrar fichaje', 'btn-ghost', fichaje));
  top.append(sum, adm);
  const nodes = [top];
  if (tab === 'rosters') nodes.push(db.rosters.length ? h('div', { class: 'ros-grid' }, db.rosters.map(rosterCard)) : emptyBox('Todavía no hay rosters cargados.'));
  else {
    const head = el('div', 'sec-head'), hh = el('div'); hh.append(el('h2', null, 'Fichajes y movimientos'), el('p', null, 'Altas, bajas, traspasos y cambios de rol de todos los rosters.')); head.append(hh);
    nodes.push(head, ...(db.transfers.length ? db.transfers.map(fxRow) : [emptyBox('Todavía no hay movimientos registrados.')]));
  }
  box.replaceChildren(...nodes);
}
const slotMap = r => { const m = new Map(); starters(r).forEach(p => p.nick && m.set(low(p.nick), [p.nick, p.role])); (r.subs || []).forEach(n => m.set(low(n), [n, 'Suplente'])); return m; };
function editRoster(r) {
  if (!can('admin')) return toast('Solo administración puede editar rosters');
  const d = r || { name: '', tag: '', kind: '', color: '#7c4dff', starters: [], subs: [] };
  const name = inp('text', d.name, "VETA'S", 28), tag = inp('text', d.tag, 'V¹, V², …', 28), kind = inp('text', d.kind, 'Ej. Roster Femenino', 28), col = inp('color', d.color || '#7c4dff');
  const g = el('div', 'ros-form-grid'); g.append(field('Nombre', name), field('Etiqueta', tag), field('Descripción (opcional)', kind), field('Color', col));
  const sl = el('div'), ins = starters(d).map((p, i) => { const x = inp('text', p.nick, 'Vacante', 32), w = el('div', 'ros-slot'), lb = el('span'); lb.append(el('i', 'ri ri-' + ROLES[i][0]), ' ' + ROLES[i][0]); w.append(lb, x); sl.append(w); return x; });
  const subs = ta((d.subs || []).join('\n'), 3, 200, 'Un suplente por línea (máx. 5)');
  const body = el('div'); body.append(g, el('h4', 'cos-h', 'Titulares (5)'), sl, el('h4', 'cos-h', 'Suplentes'), subs);
  modal(r ? 'Editar roster' : 'Nuevo roster', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    if (!nk(name.value)) return toast('Poné un nombre para el roster');
    const nr = { id: r ? r.id : null, name: nk(name.value), tag: nk(tag.value) || null, kind: nk(kind.value) || null, color: col.value || '#7c4dff',
      starters: SLOTS.map((role, i) => ({ role, nick: nk(ins[i].value) })), subs: [...new Set(subs.value.split('\n').map(nk).filter(Boolean))].slice(0, 5) };
    const dup = nr.starters.map(p => low(p.nick)).filter(Boolean); if (new Set(dup).size !== dup.length) return toast('Hay un jugador repetido entre los titulares');
    const log = [];
    if (r) {
      const a = slotMap(r), b = slotMap(nr), from = label(r);
      b.forEach(([n, s], k) => { const o = a.get(k); if (!o) log.push({ type: 'Alta', player: n, to_label: label(nr), slot: s }); else if (o[1] !== s) log.push({ type: 'Cambio', player: n, from_label: 'de ' + o[1] + ' a ' + s, to_label: label(nr) }); });
      a.forEach(([n], k) => { if (!b.has(k)) log.push({ type: 'Baja', player: n, from_label: from }); });
    }
    await cm.saveRoster(nr); await cm.logTransfers(log); closeM(); toast('Roster guardado'); paintRosters();
  })]);
}
function addResult(r) {
  if (!can('admin')) return;
  const res = sel([['W', 'Victoria'], ['L', 'Derrota']], 'W'), rival = inp('text', '', 'Equipo rival', 40), ev = inp('text', '', 'Torneo / scrim (opcional)', 40), dt = inp('date', new Date().toISOString().slice(0, 10));
  const g = el('div', 'ros-form-grid'); g.append(field('Resultado', res), field('Fecha', dt), field('Rival', rival), field('Torneo', ev));
  modal('Registrar resultado · ' + label(r), g, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    if (!dt.value) return toast('Elegí la fecha');
    await cm.addMatch({ roster_id: r.id, played_on: dt.value, result: res.value, rival: nk(rival.value) || null, event: nk(ev.value) || null });
    closeM(); toast('Resultado registrado'); paintRosters();
  })]);
}
function history(r) {
  const b = el('div'), m = r.matches || [];
  if (!m.length) b.append(emptyBox('Sin partidas registradas.'));
  m.forEach(x => { const row = el('div', 'reg-row'); row.append(el('span', null, (x.result === 'W' ? '✅ Victoria' : '❌ Derrota') + ' · ' + (x.rival || 'Rival sin nombre') + (x.event ? ' · ' + x.event : '') + ' · ' + fmtDate(x.played_on + 'T12:00:00')));
    if (can('admin')) row.append(busyBtn('Quitar', 'btn-ghost', async () => { await cm.deleteMatch(x.id); r.matches = r.matches.filter(q => q.id !== x.id); history(r); paintRosters(); })); b.append(row); });
  modal('Partidas · ' + label(r), b, [btn('Cerrar', 'btn-ghost', closeM)]);
}
function delRoster(r) {
  if (!can('admin')) return;
  confirmBox('Eliminar roster', '¿Eliminar ' + label(r) + '? Se pierden sus jugadores y su historial de partidas. Esta acción no se puede deshacer.', 'Eliminar', act(() => cm.deleteRoster(r.id)));
}
function fichaje() {
  if (!can('admin')) return;
  const none = '', opts = [[none, '— Ninguno —'], ...db.rosters.map(r => [String(r.id), label(r)])];
  const type = sel(['Alta', 'Baja', 'Traspaso'], 'Alta'), pl = inp('text', '', 'Nick del jugador', 32), from = sel(opts, none), to = sel(opts, none), slot = sel(['Suplente', ...SLOTS], 'Suplente'), note = inp('text', '', 'Nota (opcional)', 60);
  const g = el('div', 'ros-form-grid'); g.append(field('Tipo', type), field('Jugador', pl), field('Sale de', from), field('Entra a', to), field('Puesto en destino', slot), field('Nota', note));
  const body = el('div'); body.append(g, el('p', 'muted u-fs12', 'Alta: entra a un roster · Baja: sale de un roster · Traspaso: pasa de un roster a otro.'));
  modal('Registrar fichaje', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Registrar', 'btn-primary', async () => {
    const t = type.value, p = nk(pl.value); if (!p) return toast('Escribí el nick del jugador');
    const find = v => db.rosters.find(r => String(r.id) === v) || null, rf = find(from.value), rt = find(to.value);
    if (t !== 'Alta' && !rf) return toast('Elegí de qué roster sale'); if (t !== 'Baja' && !rt) return toast('Elegí a qué roster entra');
    if (t === 'Traspaso' && rf === rt) return toast('El origen y el destino son el mismo roster');
    const has = r => slotMap(r).has(low(p));
    if (t !== 'Alta' && !has(rf)) return toast(p + ' no está en ' + label(rf));
    if (t !== 'Baja' && has(rt)) return toast(p + ' ya está en ' + label(rt));
    const copy = r => ({ ...r, starters: starters(r), subs: [...(r.subs || [])] });
    const nf = rf ? copy(rf) : null, nt = rt ? copy(rt) : null;
    if (nf) { nf.starters.forEach(s => { if (low(s.nick) === low(p)) s.nick = ''; }); nf.subs = nf.subs.filter(n => low(n) !== low(p)); }
    const dest = slot.value;
    if (nt) {
      const st = nt.starters.find(s => s.role === dest);
      if (dest !== 'Suplente' && st && st.nick) return toast('El puesto ' + dest + ' de ' + label(rt) + ' está ocupado');
      if (dest === 'Suplente') { if (nt.subs.length >= 5) return toast('Ese roster ya tiene 5 suplentes'); nt.subs.push(p); } else st.nick = p;
    }
    if (nf) await cm.saveRoster(nf); if (nt) await cm.saveRoster(nt);
    await cm.logTransfers([{ type: t, player: p, from_label: rf ? label(rf) : null, to_label: rt ? label(rt) : null, slot: t === 'Baja' ? null : dest, note: nk(note.value) || null }]);
    closeM(); toast('Fichaje registrado'); paintRosters();
  })]);
}

function setTab(t) {
  tab = t;
  document.querySelectorAll('[data-ctab]').forEach(b => b.classList.toggle('active', b.dataset.ctab === t));
  $('commHome').hidden = t !== 'home'; $('commRosters').hidden = t === 'home';
  if (t === 'home') { paintWall(); paintLinks(); } else paintRosters();
}
function wire() {
  if (wired) return; wired = true;
  document.querySelectorAll('[data-ctab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.ctab)));
  $('cmSend').addEventListener('click', send);
  $('cmText').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  document.querySelectorAll('#cmFilter button').forEach(b => b.addEventListener('click', () => { filter = b.dataset.f; document.querySelectorAll('#cmFilter button').forEach(x => x.classList.toggle('sel', x === b)); paintWall(); }));
  $('cmLinks').addEventListener('click', editLinks);
}
export const openTab = t => { tab = t; };
