/* Veta Esports · Torneos: grilla con filtros, pendientes de aprobación y mis inscripciones. */
import { $, toast } from '../../core/dom.js';
import { el, btn, loading, errorBox, emptyBox, teamLogo, confirmBox } from '../../core/ui.js';
import { uid, can, gameName, gameOf } from '../../services/sb.js';
import * as es from '../../services/esports.js';
import * as forms from './forms.js';
import * as bridge from '../../services/bridge.js';

let fO = '', fL = '', regsCount = {}, wired = false;
export const openArena = id => { window.dispatchEvent(new CustomEvent('veta:arena', { detail: { id } })); bridge.goPage('arena'); };

export async function render() {
  wire();
  const g = $('tournGrid'); g.replaceChildren(loading());
  let list, teams = [];
  try { [list, teams] = await Promise.all([es.tournaments(true), es.publicTeams().catch(() => [])]); }
  catch (e) { g.replaceChildren(errorBox(e, 'Los torneos nuevos están pendientes de configuración en la base de datos.')); $('myRegs').replaceChildren(); return; }
  regsCount = {}; teams.forEach(r => { regsCount[r.tournament_id] = (regsCount[r.tournament_id] || 0) + 1; });
  paintGrid(list); paintPending(list); paintMine(list);
}
function paintGrid(all) {
  const g = $('tournGrid');
  const list = all.filter(t => t.status !== 'draft' && (!fO || t.origin === fO) && (!fL || t.level === fL));
  g.replaceChildren(...list.map(card));
  if (!list.length) g.append(emptyBox(all.some(t => t.status !== 'draft') ? 'No hay torneos con ese filtro.' : 'Todavía no hay torneos publicados. Creá el primero.'));
}
function card(t) {
  const c = el('article', 'tc o-' + t.origin), top = el('div', 'tc-top'), body = el('div', 'tc-body'), gm = gameOf(t.game);
  const logo = el('span', 'tc-logo', gm && gm.logo ? '' : '🏆'); if (gm && gm.logo) { const im = el('img'); im.src = gm.logo; im.alt = gm.name; logo.append(im); }
  const tt = el('div'); tt.append(el('span', 'tc-tag', t.origin), el('h3', null, t.title), el('small', null, gameName(t.game))); top.append(logo, tt);
  const chips = el('div', 'tc-chips'); chips.append(el('span', null, t.level), el('span', null, t.format), el('span', null, es.statusText(t)));
  const count = Math.max(regsCount[t.id] || 0, t.loaded), bar = el('div', 'tc-bar'), fill = el('i'); fill.style.width = Math.min(100, (count / t.size) * 100) + '%'; bar.append(fill);
  const acts = el('div', 'tc-acts');
  if (!t.champion && t.status === 'open') acts.append(btn('Ver info e inscribirme', 'btn-primary', () => forms.info(t, regsCount[t.id], render)));
  else acts.append(btn('Ver info', 'btn-ghost', () => forms.info(t, regsCount[t.id], render)));
  acts.append(btn(es.canEdit(t) ? 'Gestionar' : 'Ver llave', 'btn-ghost', () => openArena(t.id)));
  body.append(chips, el('small', 'muted', count + ' / ' + t.size + ' equipos'), bar);
  if (t.champion) body.append(el('b', 'tc-champ', '🏆 ' + t.champion));
  body.append(acts);
  if (t.banner_url) { const bi = el('img', 'tc-banner'); bi.src = t.banner_url; bi.alt = ''; bi.loading = 'lazy'; c.append(bi); }
  c.append(top, body); return c;
}
/* borradores: el organizador ve los suyos; administración ve todos y los publica */
function paintPending(all) {
  const drafts = all.filter(t => t.status === 'draft'), wrap = $('tcPendingWrap'), box = $('tcPending');
  wrap.hidden = !drafts.length; if (!drafts.length) return;
  $('tcPendingNote').textContent = can('admin') ? 'Confirmá el premio y publicá los torneos propuestos.' : 'Tus torneos quedan acá hasta que administración confirme el premio y los publique.';
  box.replaceChildren(...drafts.map(t => {
    const r = el('div', 'tc-pend'), d = el('div'); d.append(el('b', null, t.title), el('small', null, [t.origin, gameName(t.game), t.organizer_name || '', t.prize ? 'Premio: ' + t.prize : 'Sin premio'].filter(Boolean).join(' · ')));
    const a = el('div', 'u-row8'); a.append(el('span', 'badge warn', 'Pendiente'));
    if (can('admin')) a.append(btn('Confirmar premio y publicar', 'btn-primary', () => confirmBox('Publicar torneo', 'Confirmás que el premio de «' + t.title + '» está asegurado y querés abrir las inscripciones.', 'Publicar', async () => {
      try { await es.approveTournament(t.id); toast('Torneo publicado'); render(); } catch (e) { toast(e.message); } })));
    if (es.canEdit(t)) a.append(btn('Gestionar llave', 'btn-ghost', () => openArena(t.id)));
    if (es.isOwner(t) || can('admin')) a.append(btn('Eliminar', 'btn-ghost', () => forms.remove(t, render)));
    r.append(d, a); return r;
  }));
}
async function paintMine(all) {
  const box = $('myRegs');
  if (!uid()) { box.replaceChildren(emptyBox('Iniciá sesión para ver tus inscripciones.')); return; }
  box.replaceChildren(loading());
  let mine; try { mine = await es.myRegistrations(); } catch (e) { box.replaceChildren(errorBox(e)); return; }
  if (!mine.length) { box.replaceChildren(emptyBox('Todavía no te inscribiste a ningún torneo.')); return; }
  box.replaceChildren(...mine.map(r => {
    const t = all.find(x => x.id === r.tournament_id), row = el('div', 'reg-row'), left = el('div', 'u-row10'), d = el('div');
    d.append(el('b', null, r.team_name), el('small', 'muted', (t ? t.title + ' · ' + es.statusText(t) : 'Torneo') + ' · ' + (r.members || []).length + ' jugadores'));
    left.append(teamLogo(r.team_name, 36, r.logo_url), d); row.append(left);
    if (!t || ['open', 'draft'].includes(t.status)) row.append(btn('Cancelar', 'btn-ghost', () => confirmBox('Cancelar inscripción', 'Se quita a ' + r.team_name + ' del torneo.', 'Cancelar inscripción', async () => {
      try { await es.cancelRegistration(r.id); toast('Inscripción cancelada'); render(); } catch (e) { toast(e.message); } })));
    return row;
  }));
}
function wire() {
  if (wired) return; wired = true;
  document.querySelectorAll('#page-torneos [data-tf]').forEach(b => b.addEventListener('click', () => {
    const k = b.parentElement.dataset.f; if (k === 'o') fO = b.dataset.tf; else fL = b.dataset.tf;
    b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); paintGrid(es.cached());
  }));
  $('tcNew').addEventListener('click', () => forms.createTournament(() => render()));
}
