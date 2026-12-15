/* Veta Esports · Scrims: publicar, pedir, aceptar/rechazar. El contacto solo lo ven las partes confirmadas. */
import { $, toast } from '../../core/dom.js';
import { el, btn, busyBtn, field, inp, sel, ta, modal, closeM, confirmBox, loading, errorBox, emptyBox, fmtDT, fromLocalInput } from '../../core/ui.js';
import { MODES, LEVELS } from '../../core/bracket.js';
import { GAMES } from '../../services/games.js';
import { uid, can, gameName } from '../../services/sb.js';
import * as es from '../../services/esports.js';
import * as forms from './forms.js';

let filter = 'open', wired = false, data = { list: [], reqs: [], contacts: [] };

export async function render() {
  wire();
  const box = $('scList'); box.replaceChildren(loading());
  try {
    const [list, reqs, contacts] = await Promise.all([es.scrims(), es.scrimRequests(), es.scrimContacts()]);
    data = { list, reqs, contacts };
  } catch (e) { box.replaceChildren(errorBox(e)); return; }
  paint();
}
const mine = s => !!uid() && s.owner_id === uid();
const myReq = s => data.reqs.find(r => r.scrim_id === s.id && r.user_id === uid());
function paint() {
  const box = $('scList');
  const list = data.list.filter(s => filter === 'all' || (filter === 'mine' ? (mine(s) || myReq(s)) : s.status === 'Abierto' || (mine(s) && s.status === 'Confirmado')));
  box.replaceChildren(...list.map(card));
  if (!list.length) box.append(emptyBox(filter === 'mine' ? (uid() ? 'Todavía no participás en scrims.' : 'Iniciá sesión para ver tus scrims.') : 'No hay scrims por ahora. Creá el primero.'));
}
const act = fn => async () => { try { await fn(); await render(); } catch (e) { toast(e.message); } };
function card(s) {
  const c = el('article', 'lv-panel sc'), m = mine(s), req = myReq(s), contact = data.contacts.find(x => x.scrim_id === s.id);
  const top = el('div', 'lv-h'); top.append(el('h3', null, gameName(s.game) + ' · ' + s.mode), el('span', 'badge ' + (s.status === 'Abierto' ? 'blue' : 'neutral'), s.status));
  c.append(top, el('p', null, s.team + ' · organiza ' + (s.owner_nick || 'Jugador')), el('small', 'muted', fmtDT(s.starts_at) + ' · ' + s.level));
  if (s.notes) c.append(el('p', null, s.notes));
  if (contact && s.status !== 'Abierto') c.append(el('p', null, 'Contacto: ' + contact.contact + (s.rival ? ' · Rival: ' + s.rival : '')));
  else if (m && contact) c.append(el('small', 'muted', 'Tu contacto (se muestra al rival cuando confirmes): ' + contact.contact));
  const acts = el('div', 'pn-acts');
  if (m) {
    if (s.status === 'Abierto') data.reqs.filter(r => r.scrim_id === s.id && r.status === 'Pendiente').forEach(r => {
      const row = el('div', 'list-item'), a = el('div'), b = el('div', 'pn-acts');
      a.append(el('b', null, r.team), el('small', null, (r.nick || '') + (r.msg ? ' · ' + r.msg : '')));
      b.append(btn('Aceptar', 'btn-primary', act(() => es.acceptRequest(r.id))), btn('Rechazar', 'btn-ghost', act(() => es.rejectRequest(r.id))));
      row.append(a, b); c.append(row);
    });
    if (s.status === 'Confirmado') acts.append(btn('Marcar finalizado', 'btn-primary', act(() => es.setScrimStatus(s.id, 'Finalizado'))));
    if (['Abierto', 'Confirmado'].includes(s.status)) acts.append(btn('Cancelar scrim', 'btn-ghost', () => confirmBox('Cancelar scrim', 'Quienes lo pidieron lo van a ver cancelado.', 'Cancelar scrim', act(() => es.setScrimStatus(s.id, 'Cancelado')))));
  } else if (s.status === 'Abierto') {
    if (!req) acts.append(btn('Pedir scrim', 'btn-primary', () => request(s)));
    else if (req.status === 'Pendiente') acts.append(btn('Retirar pedido', 'btn-ghost', act(() => es.withdrawRequest(req.id))));
  }
  if (req && !m) c.append(el('small', 'muted', 'Tu pedido: ' + req.status));
  if (!m && can('admin') && ['Abierto', 'Confirmado'].includes(s.status)) acts.append(btn('Cancelar (moderación)', 'btn-ghost', act(() => es.setScrimStatus(s.id, 'Cancelado'))));
  c.append(acts); return c;
}
async function teamPicker() {
  let teams = []; try { teams = await es.myTeams(); } catch {}
  const team = inp('text', teams[0] ? teams[0].name : '', 'Nombre del equipo', 30);
  const pick = sel([['', 'Escribir otro nombre'], ...teams.map(t => [t.name, t.name])], teams[0] ? teams[0].name : '');
  pick.addEventListener('change', () => { team.value = pick.value; });
  return { team, pick, has: teams.length > 0 };
}
async function create() {
  if (!uid()) return forms.needLogin('Para crear un scrim necesitás una cuenta.');
  const game = sel(GAMES.map(g => [g.id, g.name]), 'mlbb'), mode = sel(MODES, '5 vs 5'), level = sel(LEVELS, 'Amateur');
  const { team, pick, has } = await teamPicker();
  const when = inp('datetime-local', ''), contact = inp('text', '', 'WhatsApp, Discord o email', 60), notes = ta('', 3, 300);
  const g = el('div', 'form-grid'); g.append(field('Juego', game), field('Modalidad', mode), field('Nivel', level));
  if (has) g.append(field('Equipo guardado', pick));
  g.append(field('Nombre del equipo', team), field('Fecha y hora', when), field('Contacto (solo lo ve tu rival confirmado)', contact));
  const body = el('div'); body.append(g, field('Notas (reglas, mapas, etc.)', notes));
  modal('Crear scrim', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Publicar scrim', 'btn-primary', async () => {
    if (team.value.trim().length < 2) return toast('Poné el nombre del equipo');
    if (!when.value || new Date(when.value) < Date.now()) return toast('Elegí una fecha futura');
    if (contact.value.trim().length < 3) return toast('Dejá un contacto');
    await es.createScrim({ game: game.value, mode: mode.value, level: level.value, team: team.value.trim(), starts_at: fromLocalInput(when.value), notes: notes.value.trim() || null }, contact.value.trim());
    closeM(); toast('Scrim publicado'); render();
  })]);
}
async function request(s) {
  if (!uid()) return forms.needLogin('Para pedir un scrim necesitás una cuenta.');
  const { team, pick, has } = await teamPicker(), msg = inp('text', '', 'Mensaje (opcional)', 120);
  const body = el('div'); if (has) body.append(field('Equipo guardado', pick)); body.append(field('Tu equipo', team), field('Mensaje', msg));
  modal('Pedir scrim', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Enviar pedido', 'btn-primary', async () => {
    if (team.value.trim().length < 2) return toast('Poné el nombre de tu equipo');
    await es.requestScrim(s.id, team.value.trim(), msg.value.trim()); closeM(); toast('Pedido enviado'); render();
  })]);
}
function wire() {
  if (wired) return; wired = true;
  document.querySelectorAll('#scFilter button').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.f; document.querySelectorAll('#scFilter button').forEach(x => x.classList.toggle('sel', x === b)); paint();
  }));
  $('scNew').addEventListener('click', create);
}
