/* Veta Esports · Playoff: llave de 16/32/64 con resultados, fechas por stage, premios y banner. */
import { $, toast } from '../../core/dom.js';
import { el, btn, busyBtn, field, inp, ta, modal, closeM, loading, errorBox, teamLogo, fmtDT, toLocalInput, fromLocalInput } from '../../core/ui.js';
import { ROUNDS, MATCHES, LEVELS, norm, team, winner, roundLabel, clearDown } from '../../core/bracket.js';
import * as es from '../../services/esports.js';
import * as forms from './forms.js';

let current = null, big = false, wired = false, logos = {};
window.addEventListener('veta:arena', e => { current = e.detail && e.detail.id != null ? String(e.detail.id) : current; });

export async function render() {
  wire();
  const g = $('playoffGrid'); g.replaceChildren(loading());
  let list, pub = [];
  try { [list, pub] = await Promise.all([es.tournaments(true), es.publicTeams().catch(() => [])]); }
  catch (e) { empty('Llave no disponible', ''); g.replaceChildren(errorBox(e)); return; }
  logos = {}; pub.forEach(r => { if (r.logo_url) logos[r.team_name.toLowerCase()] = r.logo_url; });
  const s = $('tournamentSelect');
  s.replaceChildren(...list.map(t => new Option(t.title + (t.status === 'draft' ? ' (pendiente)' : ''), t.id)));
  if (!list.some(t => String(t.id) === current)) current = list[0] ? String(list[0].id) : null;
  if (current) s.value = current;
  paint();
}
const cur = () => es.byId(current);
const logoOf = name => teamLogo(name, 16, logos[String(name).toLowerCase()]);

function empty(title, sub) {
  $('bkBanner').hidden = true; $('bracketTitle').textContent = title; $('bracketSubtitle').textContent = sub; $('bkInfo').replaceChildren();
  $('orgTools').classList.remove('mine');
}
function paint() {
  const t = cur(), g = $('playoffGrid');
  $('orgTools').classList.toggle('mine', !!t && es.canEdit(t));
    if (!t) {
    empty('Todavía no hay torneos', 'Creá el primero desde Veta Esports');
    g.style.minWidth = '0'; g.style.gridTemplateColumns = '1fr'; g.style.zoom = 1; $('bkZoom').hidden = true;
    g.replaceChildren(btn('＋ Crear torneo', 'btn-primary', () => forms.createTournament(nt => { current = String(nt.id); render(); })));
    return;
  }
  $('bkZoom').hidden = false;
  const b = norm(t.b, t.size), size = t.size, L = (n, a) => Array.from({ length: n }, (_, i) => a + i);
  $('bracketTitle').textContent = t.title;
  $('bkBanner').hidden = !t.banner_url; if (t.banner_url) $('bkBanner').src = t.banner_url;
  $('bracketSubtitle').textContent = [size + ' equipos', t.format, t.type, t.level].join(' · ').toUpperCase() + (t.status === 'draft' ? ' · PENDIENTE DE APROBACIÓN' : '');
  const mid = el('div', 'center-finals-col'), fb = el('div', 'final-box'), cb = el('div', 'champion-box'), ch = winner(b, size, 'final', 0);
  fb.append(stageBtn(t, b, 'final', 'C', 'f-label'), matchEl(t, b, 'final', 0, true));
  const cn = el('div', 'champion-name' + (ch ? '' : ' empty')); if (ch) cn.append(logoOf(ch)); cn.append(document.createTextNode(ch || '—'));
  cb.append(el('div', 'c-label', '🏆 CHAMPION'), cn); mid.append(fb, cb);
  const side = [];
  for (let n = size / 4, x = size; n >= 1; n /= 2, x /= 2) side.push(['r' + x, n]);
  g.style.gridTemplateColumns = `repeat(${side.length},minmax(118px,1fr)) minmax(158px,1.18fr) repeat(${side.length},minmax(118px,1fr))`;
  g.style.minWidth = (side.length * 256 + 190) + 'px';
  g.replaceChildren(...side.map(([r, n]) => col(t, b, r, L(n, 0), 'L')), mid, ...[...side].reverse().map(([r, n]) => col(t, b, r, L(n, n), 'R')));
  renderInfo(t); fit();
}
function slot(name, score, win, lose) {
  const d = el('div', 'slot-btn' + (win ? ' winner' : '') + (lose ? ' loser' : '')), n = el('span', 'slot-name' + (name ? '' : ' empty'));
  if (name) n.append(logoOf(name)); n.append(document.createTextNode(name || 'Por definir'));
  d.append(n, el('span', 'slot-score', score ?? '')); return d;
}
function matchEl(t, b, r, m, plain) {
  const x = b.res[r + '-' + m], A = team(b, t.size, r, m, 0), B = team(b, t.size, r, m, 1), w = winner(b, t.size, r, m);
  const aw = !!(w && x.a > x.b), bw = !!(w && x.b > x.a), p = el('div', plain ? 'fmatch' : 'match-pair');
  p.tabIndex = 0; p.setAttribute('role', 'button'); p.setAttribute('aria-label', roundLabel(r) + ' · Partido ' + (m + 1));
  p.append(slot(A, x ? x.a : null, aw, bw), slot(B, x ? x.b : null, bw, aw));
  const open = () => forms.matchModal(t, r, m, roundLabel(r), () => paintSoon());
  p.addEventListener('click', open); p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  return p;
}
const paintSoon = () => setTimeout(paint, 0);
function stageBtn(t, b, r, side, cls) {
  const s = b.sched[r + '-' + side], bt = el('button', (cls || 'bracket-col-title') + ' stage-btn'); bt.type = 'button'; bt.append(el('span', null, roundLabel(r)));
  if (s && s.dt) bt.append(el('small', 'stage-date', '📅 ' + fmtDT(s.dt)));
  bt.addEventListener('click', () => openStage(t, r)); return bt;
}
function col(t, b, r, ms, side) {
  const c = el('div', 'bracket-col' + (r === 'r4' ? '' : side === 'L' ? ' side-left' : ' side-right')), w = el('div', 'bracket-matches');
  ms.forEach(m => w.append(matchEl(t, b, r, m))); c.append(stageBtn(t, b, r, side), w); return c;
}
function fit() {
  const g = $('playoffGrid'), w = g.parentElement.clientWidth;
  g.style.zoom = 1; $('bkZoom').textContent = big ? '🗺 Ver completa' : '🔍 Agrandar';
  if (big || !w || !g.scrollWidth) return;
  g.style.zoom = Math.min(1, w / g.scrollWidth, Math.max(0.55, (innerHeight - 90) / (g.offsetHeight || 1)));
}
function renderInfo(t) {
  const i = $('bkInfo'), chips = el('div', 'bk-chips'); i.replaceChildren();
  chips.append(el('span', 'badge blue', '🎯 ' + t.format), el('span', 'badge neutral', '📐 ' + t.type), el('span', 'badge violet lv-' + LEVELS.indexOf(t.level), '⭐ ' + t.level));
  if (t.starts_at || t.ends_at) chips.append(el('span', 'badge neutral', '📅 ' + (fmtDT(t.starts_at) || '—') + ' → ' + (fmtDT(t.ends_at) || '—')));
  i.append(chips, btn('ℹ️ Ver información del torneo', 'btn-ghost', () => forms.info(t, 0, render)));
  if (t.prizes.length) {
    const pg = el('div', 'prizes');
    t.prizes.forEach((p, k) => { const d = el('div', 'prize'), x = el('div'); x.append(el('b', null, p.place), el('small', null, (p.kind === 'product' ? '🎁 ' : '💰 ') + p.value)); d.append(el('span', 'medal', ['🥇', '🥈', '🥉'][k] || '🏅'), x); pg.append(d); });
    i.append(pg);
  }
}
function openStage(t, r) {
  const b = norm(t.b, t.size), edit = es.canEdit(t), body = el('div'), ins = [];
  (r === 'final' ? [['C', 'Final']] : [['L', 'Lado izquierdo'], ['R', 'Lado derecho']]).forEach(([k, name]) => {
    const s = b.sched[r + '-' + k] || {}, d = inp('datetime-local', toLocalInput(s.dt)), n = inp('text', s.note, 'Nota (ej: Día 1 · Bo3)', 60);
    d.disabled = n.disabled = !edit; ins.push([r + '-' + k, d, n]);
    const box = el('div', 'card u-mb10'); box.append(el('b', null, name), field('Fecha y hora', d), field('Nota', n)); body.append(box);
  });
  const list = el('div', 'stage-list');
  for (let m = 0; m < MATCHES[r]; m++) {
    const x = b.res[r + '-' + m];
    list.append(el('div', 'reg-row', (team(b, t.size, r, m, 0) || 'Por definir') + '  ' + (x ? x.a + ' – ' + x.b : 'vs') + '  ' + (team(b, t.size, r, m, 1) || 'Por definir')));
  }
  body.append(el('h4', null, 'Partidos'), list);
  const acts = [btn('Cerrar', 'btn-ghost', closeM)];
  if (edit) acts.push(busyBtn('Guardar fechas', 'btn-primary', async () => {
    ins.forEach(([k, d, n]) => { b.sched[k] = { dt: fromLocalInput(d.value), note: n.value.trim() }; });
    await es.saveBracket(t, b); closeM(); paint(); toast('Fechas guardadas');
  }));
  modal(roundLabel(r), body, acts);
}
async function openTeams() {
  const t = cur(); if (!t || !es.canEdit(t)) return toast('Solo el organizador o administración');
  const b = norm(t.b, t.size), area = ta(b.teams.filter(Boolean).join('\n'), 12);
  const body = el('div'); body.append(el('p', 'muted', 'Un equipo por línea (máx. ' + t.size + '). Los resultados de partidos cuyos equipos cambien se borran.'), area);
  modal('Cargar equipos', body, [btn('Cancelar', 'btn-ghost', closeM),
    busyBtn('Traer inscriptos', 'btn-ghost', async () => {
      const regs = await es.registrationsOf(t.id), have = area.value.split('\n').map(s => s.trim()).filter(Boolean);
      area.value = [...new Set([...have, ...regs.map(x => x.team_name)])].join('\n');
      if (!regs.length) toast('Todavía no hay equipos inscriptos');
    }),
    busyBtn('Guardar', 'btn-primary', async () => {
      const names = area.value.split('\n').map(s => s.trim().slice(0, 30)).filter(Boolean).slice(0, t.size), old = b.teams.slice(), first = 'r' + t.size;
      b.teams = Array.from({ length: t.size }, (_, i) => names[i] || '');
      for (let m = 0; m < t.size / 2; m++) if (old[2 * m] !== b.teams[2 * m] || old[2 * m + 1] !== b.teams[2 * m + 1]) {
        delete b.res[first + '-' + m]; clearDown(b, first, m);
      }
      await es.saveBracket(t, b); closeM(); paint(); toast(names.length + ' equipos cargados');
    })]);
}
function openReset() {
  const t = cur(); if (!t || !es.canEdit(t)) return toast('Solo el organizador o administración');
  const body = el('div'), ck = el('input'); ck.type = 'checkbox'; ck.id = 'rstAll';
  const lb = el('label', 'chk'); lb.htmlFor = 'rstAll'; lb.append(ck, document.createTextNode('Borrar también fechas, premios y fechas de inicio/fin'));
  body.append(el('p', null, 'Se eliminan todos los equipos y resultados de esta llave y queda limpia, en 0.'), lb);
  modal('Reiniciar llave', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Reiniciar todo', 'btn-primary', async () => {
    const b = norm(t.b, t.size), patch = { bracket: { teams: Array(t.size).fill(''), res: {}, sched: ck.checked ? {} : b.sched } };
    if (ck.checked) Object.assign(patch, { prizes: [], starts_at: null, ends_at: null });
    await es.updateTournament(t.id, patch); closeM(); paint(); toast('Llave reiniciada');
  })]);
}
function wire() {
  if (wired) return; wired = true;
  $('tournamentSelect').addEventListener('change', e => { current = e.target.value; paint(); });
  $('cfgBtn').addEventListener('click', () => { const t = cur(); if (t) forms.configure(t, nt => { if (!nt) current = null; render(); }); });
  $('editSlotsToggleBtn').addEventListener('click', openTeams);
  $('resetBracketBtn').addEventListener('click', openReset);
  $('newTournBtn').addEventListener('click', () => forms.createTournament(nt => { current = String(nt.id); render(); }));
  $('bkZoom').addEventListener('click', () => { big = !big; fit(); });
  addEventListener('resize', () => { if ($('page-arena').classList.contains('active')) fit(); });
}
