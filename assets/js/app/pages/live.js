/* En vivo: reproductor (YouTube/Twitch/Kick), chat, programación, casters y staff.
 * La transmisión se guarda en la tabla live_streams que ya usa el sitio; el listado de canales anterior sigue en la pestaña "Canales". */
import { $, toast } from '../core/dom.js';
import { el, btn, busyBtn, field, inp, sel, modal, closeM, confirmBox, loading, errorBox, emptyBox } from '../core/ui.js';
import { uid, can } from '../services/sb.js';
import * as cm from '../services/community.js';
import { waLink } from '../services/orders.js';
import * as bridge from '../services/bridge.js';

let wired = false, current = null, timer = null, lastSend = 0;
const login = msg => { bridge.openLogin(msg); toast(msg); };
const guard = () => can('liveStaff') || (toast('Solo el equipo de VetaShop puede hacer esto'), false);
const refreshLegacy = () => { try { window.VetaLegacy && window.VetaLegacy.reloadEcosystem && window.VetaLegacy.reloadEcosystem(); } catch {} };

/* link o canal → URL del reproductor embebido (mismas reglas que la maqueta) */
export function embedUrl(p, raw) {
  raw = String(raw || '').trim();
  if (p === 'youtube') { const m = raw.match(/(?:v=|youtu\.be\/|live\/|embed\/)([\w-]{11})/) || raw.match(/^([\w-]{11})$/); return m ? `https://www.youtube.com/embed/${m[1]}?autoplay=1` : null; }
  const ch = raw.replace(/^(https?:\/\/)?(www\.)?(twitch\.tv|kick\.com)\//, '').split(/[/?#]/)[0];
  if (!/^[\w-]{3,40}$/.test(ch)) return null;
  return p === 'twitch' ? `https://player.twitch.tv/?channel=${encodeURIComponent(ch)}&parent=${encodeURIComponent(location.hostname || 'localhost')}` : p === 'kick' ? `https://player.kick.com/${encodeURIComponent(ch)}` : null;
}
const srcOf = s => (s ? embedUrl(String(s.platform || 'twitch').toLowerCase(), s.channel_url || s.channel) || embedUrl(String(s.platform || 'twitch').toLowerCase(), s.channel) : null);

export async function render() {
  wire();
  $('casterWa').href = waLink('Hola VetaShop! Quiero ser caster de los torneos de Veta.');
  const staff = can('liveStaff');
  document.querySelectorAll('#page-en-vivo .lv-staff').forEach(b => { b.hidden = !staff; });
  document.querySelectorAll('#page-en-vivo .lv-org').forEach(b => { b.hidden = !can('admin'); });
  $('streamCard').hidden = !staff;
  await Promise.all([paintStage(), paintEvents(), paintCasters(), paintChat()]);
  clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden && $('page-en-vivo').classList.contains('active')) paintChat(true); else if (!$('page-en-vivo').classList.contains('active')) clearInterval(timer); }, 4000);
}
async function paintStage() {
  let list = []; try { list = await cm.streams(); } catch (e) { if (!e.setup) toast(e.message); }
  current = list.find(s => s.is_live && srcOf(s)) || null;
  const st = $('stage'), badge = $('liveBadge'), src = srcOf(current);
  if (!src) {
    const e = el('div', 'stage-empty'); e.append(el('b', null, 'Sin transmisión activa'), el('span', null, 'Volvé cuando empiece la transmisión.'));
    st.replaceChildren(e); badge.className = 'badge'; badge.textContent = 'Sin transmisión'; return;
  }
  if (st.querySelector('iframe') && st.querySelector('iframe').src === src) return;
  const f = document.createElement('iframe'); f.src = src; f.allowFullscreen = true; f.allow = 'autoplay; fullscreen; picture-in-picture'; f.title = current.title || 'Transmisión en vivo';
  st.replaceChildren(f); badge.className = 'badge on'; badge.textContent = '● EN VIVO';
}
async function goLive() {
  if (!guard()) return;
  const p = $('streamPlatform').value, raw = $('streamInput').value.trim(), src = embedUrl(p, raw);
  if (!src) return toast('Link o canal no válido');
  const channel = p === 'youtube' ? src.match(/embed\/([\w-]{11})/)[1] : raw.replace(/^(https?:\/\/)?(www\.)?(twitch\.tv|kick\.com)\//, '').split(/[/?#]/)[0];
  const url = p === 'youtube' ? 'https://www.youtube.com/watch?v=' + channel : p === 'twitch' ? 'https://twitch.tv/' + channel : 'https://kick.com/' + channel;
  try { await cm.goLive({ title: 'Veta Live', platform: p, channel, channel_url: url }); toast('Transmisión activada'); await paintStage(); refreshLegacy(); } catch (e) { toast(e.message); }
}
async function stopLive() {
  if (!guard()) return;
  if (!current) return toast('No hay una transmisión activa');
  try { await cm.stopLive(current.id); toast('Transmisión detenida'); current = null; await paintStage(); refreshLegacy(); } catch (e) { toast(e.message); }
}
const xBtn = (label, fn, txt = '✕') => { const b = el('button', 'lv-x', txt); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };
async function paintEvents() {
  const box = $('evList'); box.replaceChildren(loading());
  let list; try { list = await cm.events(); } catch (e) { box.replaceChildren(errorBox(e)); return; }
  if (!list.length) { box.replaceChildren(el('p', 'muted', 'Todavía no hay eventos programados.')); return; }
  box.replaceChildren(...list.map(ev => {
    const row = el('div', 'list-item'), d = el('div'); d.append(el('b', null, ev.title), el('small', null, ev.detail || ''));
    row.append(d, el('span', 'badge ' + (ev.state === 'En vivo' ? 'blue' : 'neutral'), ev.state));
    if (can('liveStaff')) row.append(xBtn('Editar evento', () => editEvent(ev), '✏️'), xBtn('Quitar evento', () => confirmBox('Quitar evento', ev.title, 'Quitar', async () => { try { await cm.deleteEvent(ev.id); paintEvents(); } catch (e) { toast(e.message); } })));
    return row;
  }));
}
function editEvent(ev) {
  if (!guard()) return;
  const t = inp('text', ev ? ev.title : '', '', 80), d = inp('text', ev ? ev.detail : '', 'Juego · día y hora', 120), s = sel(['Próximo', 'En vivo', 'Finalizado'], ev ? ev.state : 'Próximo');
  const body = el('div'); body.append(field('Título', t), field('Detalle', d), field('Estado', s));
  modal(ev ? 'Editar evento' : 'Nuevo evento', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    if (!t.value.trim()) return toast('Poné un título');
    await cm.saveEvent({ id: ev ? ev.id : null, title: t.value.trim(), detail: d.value.trim() || null, state: s.value }); closeM(); paintEvents();
  })]);
}
async function paintCasters() {
  const box = $('casterList'); box.replaceChildren(loading());
  let list; try { list = await cm.casters(); } catch (e) { box.replaceChildren(errorBox(e)); return; }
  if (!list.length) { box.replaceChildren(emptyBox('Todavía no hay casters oficiales.')); return; }
  box.replaceChildren(...list.map(c => {
    const row = el('div', 'person'), d = el('div', 'u-flex1'); d.append(el('b', null, c.name), el('small', null, c.role_text || ''));
    row.append(el('span', 'av', '🎙️'), d);
    if (can('liveStaff')) row.append(xBtn('Quitar caster', () => confirmBox('Quitar caster', c.name, 'Quitar', async () => { try { await cm.deleteCaster(c.id); paintCasters(); } catch (e) { toast(e.message); } })));
    return row;
  }));
}
function addCaster() {
  if (!guard()) return;
  const n = inp('text', '', '', 40), r = inp('text', '', 'Ej. Caster · Mobile Legends', 60), body = el('div'); body.append(field('Nombre', n), field('Rol', r));
  modal('Nuevo caster oficial', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    if (!n.value.trim()) return toast('Poné un nombre'); await cm.addCaster(n.value.trim(), r.value.trim() || null); closeM(); paintCasters();
  })]);
}
async function staffModal() {
  if (!can('admin')) return toast('Solo administración');
  const n = inp('text', '', 'Nickname exacto (nombre visible del perfil)', 40), body = el('div'), list = el('div');
  body.append(field('Sumar al staff por nickname', n), list);
  const paint = async () => {
    list.replaceChildren(loading());
    try { const s = await cm.staff(); list.replaceChildren(...(s.length ? s.map(x => { const row = el('div', 'reg-row'); row.append(el('span', null, x.nick || 'Sin nombre'), busyBtn('Quitar', 'btn-ghost', async () => { await cm.removeStaff(x.user_id); paint(); })); return row; }) : [el('p', 'muted', 'Todavía no sumaste staff.')])); }
    catch (e) { list.replaceChildren(errorBox(e)); }
  };
  modal('Staff del en vivo', body, [btn('Cerrar', 'btn-ghost', closeM), busyBtn('Sumar', 'btn-primary', async () => {
    if (!n.value.trim()) return toast('Escribí el nickname'); const r = await cm.addStaff(n.value.trim()); n.value = ''; toast('Staff actualizado: ' + r); paint();
  })]);
  paint();
}
async function paintChat(quiet) {
  const box = $('chatList');
  if (!quiet) box.replaceChildren(loading());
  let list; try { list = await cm.chat(); } catch (e) { if (!quiet) box.replaceChildren(errorBox(e)); return; }
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.replaceChildren(...list.map(m => {
    const row = el('div', 'lv-msg'), p = el('p'), who = el('b', m.is_staff ? 'staff' : null, (m.is_staff ? '🛡️ ' : '') + (m.nick || 'Jugador') + ': ');
    p.append(who, document.createTextNode(m.text)); row.append(p);
    if (can('liveStaff')) row.append(xBtn('Borrar mensaje', async () => { try { await cm.deleteMsg(m.id); paintChat(true); } catch (e) { toast(e.message); } }));
    return row;
  }));
  if (!list.length) box.append(el('p', 'muted', 'Todavía no hay mensajes.'));
  if (!quiet || atEnd) box.scrollTop = box.scrollHeight;
  $('chatInput').placeholder = uid() ? 'Escribí un mensaje' : 'Iniciá sesión para chatear';
}
async function send() {
  if (!uid()) return login('Iniciá sesión para chatear.');
  const i = $('chatInput'), t = i.value.trim(); if (!t) return;
  if (Date.now() - lastSend < 1500) return toast('Esperá un momento antes de escribir de nuevo');
  lastSend = Date.now();
  try { await cm.say(t.slice(0, 200)); i.value = ''; paintChat(true); $('chatList').scrollTop = $('chatList').scrollHeight; } catch (e) { toast(e.message); }
}
function wire() {
  if (wired) return; wired = true;
  $('chatSend').addEventListener('click', send);
  $('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  $('chatClear').addEventListener('click', () => { if (guard()) confirmBox('Vaciar chat', 'Se borran todos los mensajes.', 'Vaciar', async () => { try { await cm.clearChat(); paintChat(); } catch (e) { toast(e.message); } }); });
  $('evAdd').addEventListener('click', () => editEvent(null));
  $('casterAdd').addEventListener('click', addCaster);
  $('staffAdd').addEventListener('click', staffModal);
  $('streamGo').addEventListener('click', goLive);
  $('streamStop').addEventListener('click', stopLive);
  document.querySelectorAll('[data-lv]').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('[data-lv]').forEach(x => x.setAttribute('aria-selected', String(x === t)));
    document.querySelectorAll('[data-lvp]').forEach(p => { p.hidden = p.dataset.lvp !== t.dataset.lv; });
  }));
  $('lvShare').addEventListener('click', async () => {
    const url = location.href.split('#')[0] + '#en-vivo';
    try { if (navigator.share) await navigator.share({ title: 'Veta Live', url }); else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } }
    catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir el enlace'); }
  });
  $('lvFull').addEventListener('click', () => { const s = $('stage'); if (!s.querySelector('iframe')) return toast('Todavía no hay transmisión'); if (s.requestFullscreen) s.requestFullscreen(); else toast('Usá el botón del reproductor'); });
}
