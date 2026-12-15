/* Piezas de interfaz de la maqueta (modal genérico, botones, campos) sin HTML inline ni estilos inline. */
import { $, h, toast, stateBox } from './dom.js';

export const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
export function btn(text, cls, fn) { const b = el('button', 'btn ' + cls + ' btn-sm', text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
export function field(label, input) { const f = el('div', 'field'); const l = el('label', null, label); if (input.id) l.htmlFor = input.id; f.append(l, input); return f; }
export function inp(type, value, ph, max) { const i = el('input', 'input'); i.type = type; i.value = value ?? ''; if (ph) i.placeholder = ph; if (max) i.maxLength = max; return i; }
/* opts: ['a','b'] o [['valor','texto'], ...] */
export function sel(opts, value) {
  const s = el('select', 'select');
  opts.forEach(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; s.append(new Option(t, v)); });
  if (value != null && ![...s.options].some(o => o.value === String(value))) s.append(new Option(value, value));
  if (value != null) s.value = String(value);
  return s;
}
export function ta(value, rows, max, ph) { const t = el('textarea', 'textarea'); t.rows = rows || 3; t.value = value || ''; if (max) t.maxLength = max; if (ph) t.placeholder = ph; return t; }

let lastFocus = null;
export function modal(title, body, actions) {
  lastFocus = document.activeElement;
  $('vmTitle').textContent = title;
  $('vmBody').replaceChildren(body);
  $('vmActions').replaceChildren(...actions);
  $('vModal').classList.add('show');
  const f = $('vmBody').querySelector('input:not([disabled]),select:not([disabled]),textarea:not([disabled])') || $('vmActions').lastElementChild;
  if (f) setTimeout(() => f.focus(), 30);
}
export function closeM() { $('vModal').classList.remove('show'); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch {} }
export const isOpen = () => $('vModal').classList.contains('show');
export function confirmBox(title, msg, label, fn) {
  modal(title, el('p', null, msg), [btn('Cancelar', 'btn-ghost', closeM), btn(label, 'btn-primary', () => { closeM(); fn(); })]);
}
/* botón que se deshabilita mientras corre la acción (evita dobles envíos) */
export function busyBtn(text, cls, fn) {
  const b = btn(text, cls);
  b.addEventListener('click', async () => {
    if (b.disabled) return; b.disabled = true; const t = b.textContent; b.textContent = 'Guardando…';
    try { await fn(); } catch (e) { toast(e && e.message ? e.message : 'No se pudo completar.'); }
    finally { b.disabled = false; b.textContent = t; }
  });
  return b;
}
export function wireModal() {
  $('vModal').addEventListener('click', e => { if (e.target.id === 'vModal') closeM(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) closeM(); });
}

/* estados de una lista: carga, error, vacío, pendiente de configuración */
export const loading = () => stateBox('loading', 'Cargando…');
export function errorBox(e, emptyIfSetup) {
  if (e && e.setup) { const b = stateBox('pending', emptyIfSetup || 'Esta sección está pendiente de configuración en la base de datos. Todavía no hay datos para mostrar.'); b.classList.add('is-setup'); return b; }
  return stateBox('error', (e && e.message) || 'No se pudo cargar. Probá de nuevo.');
}
export const emptyBox = text => h('div', { class: 'empty-state' }, text);

/* logo de equipo: imagen subida o iniciales sobre un color fijo por nombre (como la maqueta) */
export function teamLogo(name, size, url) {
  const e = el('span', 'tl'); e.style.width = e.style.height = size + 'px';
  if (url && /^https:\/\//.test(url)) { const i = el('img'); i.src = url; i.alt = ''; i.loading = 'lazy'; e.append(i); return e; }
  const n = String(name || '?'); let hh = 0; for (const ch of n) hh = (hh * 31 + ch.charCodeAt(0)) % 360;
  const w = n.trim().split(/\s+/);
  e.textContent = (w.length > 1 ? (w[0][0] || '') + (w[1][0] || '') : n.slice(0, 2)).toUpperCase();
  e.style.fontSize = Math.round(size * 0.4) + 'px';
  e.style.background = `linear-gradient(135deg,hsl(${hh} 70% 46%),hsl(${(hh + 50) % 360} 70% 34%))`;
  return e;
}
export const fmtDT = v => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
export const fmtDate = v => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? '' : d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' }); };
/* datetime-local <-> ISO */
export const toLocalInput = v => { if (!v) return ''; const d = new Date(v); if (isNaN(d)) return ''; const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
export const fromLocalInput = v => (v ? new Date(v).toISOString() : null);
