/* Utilidades de DOM sin dependencias. Todo texto que viene de datos se inserta como texto, nunca como HTML. */
export const $ = id => document.getElementById(id);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

/* h('div', { class: 'card', onclick: fn, dataset: { id: 1 } }, 'texto', otroNodo) */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}

/* Ícono del sprite SVG de index.html */
export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'ic'); svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(NS, 'use'); use.setAttribute('href', '#i-' + name); svg.append(use);
  return svg;
}

let toastTimer;
export function toast(msg) {
  if (window.VetaLegacy && window.VetaLegacy.showToast) return window.VetaLegacy.showToast(msg);
  const t = $('toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* Estados reutilizables: carga, error, vacío, acceso denegado, próximamente */
export function stateBox(kind, text) {
  const cls = { loading: 'v-state', error: 'v-state is-error', empty: 'v-state', denied: 'v-state is-denied', pending: 'v-state' }[kind] || 'v-state';
  return h('div', { class: cls, role: kind === 'error' ? 'alert' : 'status' }, text);
}
export const pendingBadge = (text = 'Próximamente') => h('span', { class: 'v-pending' }, text);
