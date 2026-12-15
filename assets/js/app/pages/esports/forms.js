/* Formularios de torneo de la maqueta (crear, configurar, info, inscripción), guardando en Supabase. */
import { toast } from '../../core/dom.js';
import { el, btn, busyBtn, field, inp, sel, ta, modal, closeM, confirmBox, fmtDT, toLocalInput, fromLocalInput } from '../../core/ui.js';
import { SIZES, MODES, FORMATS, TYPES, LEVELS, ORIGINS, need, checkScore, norm, team, winner, clearDown } from '../../core/bracket.js';
import { GAMES } from '../../services/games.js';
import { uid, can, nick, profile, user, gameName } from '../../services/sb.js';
import * as es from '../../services/esports.js';
import * as images from '../../services/images.js';
import * as bridge from '../../services/bridge.js';

const GAME_OPTS = GAMES.map(g => [g.id, g.name]);
export const needLogin = msg => { bridge.openLogin(msg); toast(msg); };

/* organizador, contacto, modalidad, tamaño, inscripción, reglas y banner (compartido por crear y configurar) */
function extraFields(t) {
  const size = sel(SIZES.map(String), String(t.size || 32)), mode = sel(MODES, t.mode || MODES[0]);
  const organizer = inp('text', t.organizer_name, 'Persona, equipo u organización', 50), contact = inp('text', t.contact, 'WhatsApp, Discord o email', 60);
  const fee = inp('text', t.fee, 'Gratis o monto', 30), rules = ta(t.rules, 4, 1000);
  let file = null, bannerUrl = t.banner_url || '';
  const prev = el('img', 'tc-banner'); prev.alt = 'Vista previa del banner';
  const show = () => { prev.hidden = !bannerUrl && !file; if (file) images.dataUrl(file).then(u => { prev.src = u; }, () => {}); else if (bannerUrl) prev.src = bannerUrl; };
  const pick = btn('🖼 Elegir banner (horizontal)', 'btn-ghost', async () => { const f = await images.pickFile(); if (f) { file = f; show(); } });
  const clear = btn('Quitar banner', 'btn-ghost', () => { file = null; bannerUrl = ''; show(); });
  show();
  const box = el('div'), g = el('div', 'form-grid');
  g.append(field('Organizador', organizer), field('Contacto', contact), field('Modalidad', mode), field('Tamaño de la llave', size), field('Inscripción', fee));
  const bRow = el('div', 'u-row8'); bRow.append(pick, clear);
  box.append(g, field('Reglas y requisitos', rules), el('label', 'u-cblock', 'Banner del torneo (opcional)'), bRow, prev);
  return {
    box,
    check: () => (organizer.value.trim() && contact.value.trim() ? '' : 'Completá organizador y contacto'),
    async read() {
      if (file) bannerUrl = await images.banner(file);
      return { size: +size.value, mode: mode.value, organizer_name: organizer.value.trim(), contact: contact.value.trim(), fee: fee.value.trim() || null, rules: rules.value.trim() || null, banner_url: bannerUrl || null };
    }
  };
}

export function createTournament(after) {
  if (!uid()) return needLogin('Para crear un torneo necesitás una cuenta.');
  const admin = can('admin');
  const name = inp('text', '', '', 50), game = sel(GAME_OPTS, 'mlbb'), origin = sel(admin ? ORIGINS : ['Comunidad'], admin ? 'Oficial' : 'Comunidad');
  const level = sel(LEVELS, 'Amateur'), format = sel(FORMATS, 'BO3'), start = inp('datetime-local', ''), prize = inp('text', '', 'Ej. $50.000 ARS o una skin', 60);
  const g = el('div', 'form-grid');
  g.append(field('Nombre del torneo', name), field('Juego', game), field('Organiza', origin), field('Categoría', level), field('Formato', format), field('Inicio', start), field('Premio principal (opcional)', prize));
  const ex = extraFields({ organizer_name: nick() });
  const body = el('div'); body.append(g, ex.box, el('p', 'muted u-fs12', 'El torneo queda pendiente hasta que administración confirme el premio y lo publique.'));
  modal('Crear torneo', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Enviar torneo', 'btn-primary', async () => {
    if (name.value.trim().length < 3) return toast('Poné un nombre (mín. 3 letras)');
    if (ex.check()) return toast(ex.check());
    const x = await ex.read(), size = x.size;
    const pr = prize.value.trim();
    const t = await es.createTournament({ title: name.value.trim(), game: game.value, origin: origin.value, level: level.value, format: format.value,
      starts_at: fromLocalInput(start.value), prize: pr || null, prizes: pr ? [{ place: '1°', kind: 'money', value: pr }] : [], ...x,
      bracket: { teams: Array(size).fill(''), res: {}, sched: {} } });
    closeM(); toast(admin ? 'Torneo creado como borrador. Publicalo desde "Pendientes de aprobación".' : 'Torneo enviado: queda pendiente hasta que administración lo apruebe.');
    if (after) after(t);
  })]);
}

export function configure(t, after) {
  if (!es.canEdit(t)) return toast('Solo el organizador o administración');
  const name = inp('text', t.title, '', 50), fm = sel(FORMATS, t.format), tp = sel(TYPES, t.type), lv = sel(LEVELS, t.level);
  const st = inp('datetime-local', toLocalInput(t.starts_at)), en = inp('datetime-local', toLocalInput(t.ends_at));
  const g = el('div', 'form-grid');
  g.append(field('Nombre del torneo', name), field('Formato de partidos', fm), field('Tipo de torneo', tp), field('Categoría', lv), field('Inicio', st), field('Fin', en));
  const rows = el('div'), list = [];
  const addRow = p => {
    const r = el('div', 'prize-row'), place = inp('text', p.place, 'Puesto (1°)', 10), kind = sel([['money', 'Dinero'], ['product', 'Producto de la tienda']], p.kind || 'money');
    const val = inp('text', p.value, '$50.000 ARS o producto', 60), o = { place, kind, val };
    r.append(place, kind, val, btn('✕', 'btn-ghost', () => { r.remove(); list.splice(list.indexOf(o), 1); })); rows.append(r); list.push(o);
  };
  t.prizes.forEach(addRow);
  const ex = extraFields(t);
  const body = el('div'); body.append(g, ex.box, el('h4', null, 'Premios'), rows, btn('＋ Agregar premio', 'btn-ghost', () => addRow({ place: (list.length + 1) + '°', kind: 'money', value: '' })));
  const acts = [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    if (name.value.trim().length < 3) return toast('Poné un nombre (mín. 3 letras)');
    if (st.value && en.value && en.value < st.value) return toast('La fecha de fin es anterior al inicio');
    if (ex.check()) return toast(ex.check());
    const x = await ex.read(), b = norm(t.b, t.size);
    const patch = { ...x, title: name.value.trim(), format: fm.value, type: tp.value, level: lv.value, starts_at: fromLocalInput(st.value), ends_at: fromLocalInput(en.value),
      prizes: list.map(o => ({ place: o.place.value.trim() || '—', kind: o.kind.value, value: o.val.value.trim() })).filter(p => p.value) };
    patch.prize = patch.prizes[0] ? patch.prizes[0].value : t.prize;
    let nb = b;
    if (x.size !== t.size) {
      const names = b.teams.filter(Boolean);
      if (names.length > x.size) return toast('Hay más equipos cargados que cupos en la llave elegida');
      nb = { teams: Array.from({ length: x.size }, (_, k) => names[k] || ''), res: {}, sched: {} };
    }
    if (Object.values(nb.res).some(r => checkScore(fm.value, r.a, r.b))) { nb = { ...nb, res: {} }; toast('Cambió el formato: se borraron los resultados cargados'); }
    patch.bracket = nb;
    const nt = await es.updateTournament(t.id, patch); closeM(); toast('Torneo guardado'); if (after) after(nt);
  })];
  if ((es.isOwner(t) && t.status === 'draft') || can('admin')) acts.unshift(btn('Eliminar torneo', 'btn-ghost', () => remove(t, after)));
  modal('Configurar torneo', body, acts);
}

export function remove(t, after) {
  confirmBox('Eliminar torneo', 'Se borra «' + t.title + '» con su llave e inscripciones. No se puede deshacer.', 'Eliminar definitivamente', async () => {
    try { await es.removeTournament(t.id); toast('Torneo eliminado'); if (after) after(null); } catch (e) { toast(e.message); }
  });
}

export function info(t, usedCount, after) {
  const used = Math.max(t.loaded, usedCount || 0), full = used >= t.size, body = el('div');
  if (t.banner_url) { const i = el('img', 'tc-banner'); i.src = t.banner_url; i.alt = 'Banner de ' + t.title; body.append(i); }
  [['Organiza', (t.organizer_name || 'Sin informar') + ' (' + t.origin + ')'], ['Contacto', t.contact || 'Sin informar'], ['Juego', gameName(t.game)], ['Modalidad', t.mode],
   ['Sistema', t.type], ['Partidos', t.format], ['Categoría', t.level], ['Cupos', used + ' de ' + t.size], ['Inscripción', t.fee || 'Sin informar'],
   ['Inicio', fmtDT(t.starts_at) || 'A confirmar'], ['Fin', fmtDT(t.ends_at) || 'A confirmar'], ['Estado', es.statusText(t)],
   ['Premios', t.prizes.map(p => p.place + ': ' + p.value).join(' | ') || t.prize || 'Sin premios cargados']]
    .forEach(([k, v]) => { const r = el('div', 'info-row'); r.append(el('span', 'muted', k), el('b', null, v)); body.append(r); });
  body.append(el('h4', null, 'Reglas y requisitos'), el('p', 'info-rules', t.rules || 'El organizador todavía no cargó reglas.'));
  const acts = [btn('Cerrar', 'btn-ghost', closeM)];
  if (t.status === 'open' && !t.champion && !full) acts.push(btn('Inscribirme', 'btn-primary', () => { closeM(); register(t, after); }));
  else if (t.status === 'draft') body.append(el('p', 'muted', 'Este torneo todavía no está publicado: las inscripciones se abren cuando administración lo apruebe.'));
  modal(t.title, body, acts);
}

export async function register(t, after) {
  if (!uid()) return needLogin('Para inscribir a tu equipo en un torneo necesitás una cuenta.');
  const p = profile() || {}, u = user() || {};
  const teamIn = inp('text', '', '', 30), cap = inp('text', nick(), '', 40), em = inp('email', u.email || ''), tel = inp('tel', p.whatsapp || '');
  let logoFile = null;
  const lb = btn('🖼 Subir logo del equipo', 'btn-ghost', async () => { const f = await images.pickFile(); if (f) { logoFile = f; lb.textContent = '✓ Logo elegido'; } });
  const rows = el('div'), list = [];
  const addRow = (n = '', id = '') => {
    if (list.length >= 8) return toast('Máximo 8 jugadores');
    const r = el('div', 'prize-row pr-2'), a = inp('text', n, 'Nickname', 24), b = inp('text', id, 'ID en el juego', 20), o = { a, b };
    r.append(a, b, btn('✕', 'btn-ghost', () => { r.remove(); list.splice(list.indexOf(o), 1); })); rows.append(r); list.push(o);
  };
  addRow(nick());
  const body = el('div');
  try {
    const mine = await es.myTeams();
    if (mine.length) { const pick = sel([['', 'Equipo nuevo'], ...mine.map(x => [x.name, x.name])], ''); pick.addEventListener('change', () => { if (pick.value) teamIn.value = pick.value; }); body.append(field('Usar un equipo guardado', pick)); }
  } catch {}
  const g = el('div', 'form-grid');
  const gameSel = sel([[t.game || '', gameName(t.game)]], t.game || ''); gameSel.disabled = true;
  g.append(field('Nombre del equipo', teamIn), field('Juego', gameSel), field('Capitán', cap), field('Email', em), field('Teléfono', tel));
  body.append(el('p', 'muted', t.title + ' · modalidad ' + t.mode), g, lb, el('h4', null, 'Jugadores (el primero es el capitán)'), rows, btn('＋ Agregar jugador', 'btn-ghost', () => addRow()));
  modal('Inscripción a torneo', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Inscribir equipo', 'btn-primary', async () => {
    const name = teamIn.value.trim(), e = em.value.trim().toLowerCase(), members = list.map(o => ({ nick: o.a.value.trim(), id: o.b.value.trim() })).filter(m => m.nick);
    if (name.length < 2) return toast('Poné el nombre del equipo');
    if (!cap.value.trim()) return toast('Falta el capitán');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return toast('Email inválido');
    if (tel.value.replace(/\D/g, '').length < 8) return toast('Teléfono inválido');
    const min = parseInt(t.mode, 10) || 1;
    if (members.length < min) return toast('La modalidad pide al menos ' + min + ' jugador(es)');
    const logo_url = logoFile ? await images.logo(logoFile) : null;
    await es.register({ tournament_id: t.id, team_name: name, game: t.game, captain: cap.value.trim(), email: e, phone: tel.value.trim(), members, logo_url });
    closeM(); toast('¡Equipo inscripto!'); if (after) after();
  })]);
}

/* ---------- llave: resultado de un partido ---------- */
export function matchModal(t, r, m, label, done) {
  const b = norm(t.b, t.size), edit = es.canEdit(t), first = 'r' + t.size, x = b.res[r + '-' + m] || {};
  const nA = inp('text', team(b, t.size, r, m, 0), '', 30), nB = inp('text', team(b, t.size, r, m, 1), '', 30), sA = inp('number', x.a), sB = inp('number', x.b);
  [nA, nB].forEach(i => { i.disabled = !(edit && r === first); }); [sA, sB].forEach(i => { i.min = 0; i.disabled = !edit; });
  const g = el('div', 'form-grid'); g.append(field('Equipo A', nA), field('Puntos A', sA), field('Equipo B', nB), field('Puntos B', sB));
  const n = need(t.format), body = el('div');
  body.append(g, el('p', 'muted', 'Formato ' + t.format + (n ? ' · gana quien llega primero a ' + n : ' · gana quien tenga más puntos') + (edit ? '' : ' · solo el organizador puede cargar resultados.')));
  const acts = [btn('Cerrar', 'btn-ghost', closeM)];
  if (edit) {
    acts.unshift(busyBtn('Borrar resultado', 'btn-ghost', async () => { delete b.res[r + '-' + m]; clearDown(b, r, m); done(await es.saveBracket(t, b)); closeM(); }));
    acts.push(busyBtn('Guardar', 'btn-primary', async () => {
      const oldW = winner(b, t.size, r, m);
      if (r === first) { b.teams[2 * m] = nA.value.trim(); b.teams[2 * m + 1] = nB.value.trim(); }
      if (sA.value === '' && sB.value === '') delete b.res[r + '-' + m];
      else {
        if (!team(b, t.size, r, m, 0) || !team(b, t.size, r, m, 1)) return toast('Faltan equipos en este partido');
        const a = Number(sA.value), c = Number(sB.value), err = checkScore(t.format, a, c); if (err) return toast(err);
        b.res[r + '-' + m] = { a, b: c };
      }
      if (oldW !== winner(b, t.size, r, m)) clearDown(b, r, m);
      done(await es.saveBracket(t, b)); closeM(); toast('Partido guardado');
    }));
  }
  modal(label + ' · Partido ' + (m + 1), body, acts);
}
