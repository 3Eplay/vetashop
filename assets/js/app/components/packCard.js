import { h } from '../core/dom.js';
const ICON = { Pases: '🎟️', Combos: '📦', Diamantes: '💎' };
/* "Pases · Pases y paquetes" → "Pases y paquetes"; "Diamantes · Diamantes" → "Diamantes" */
const subOf = p => { const g = String(p.groupName || p.desc || ''); return !g || g.toLowerCase().startsWith(p.kind.toLowerCase()) ? (g || p.kind) : p.kind + ' · ' + g; };
/* Tarjeta de pack de la maqueta (.pack-card). p viene de catalog.packsFor() o es un producto a cotizar. */
export function packCard(p, selected, onPick, opts = {}) {
  const tag = p.featured ? 'Recomendado' : (opts.tag || '');
  return h('article', { class: 'pack-card' + (selected ? ' selected' : ''), tabindex: '0', role: 'button', 'aria-pressed': selected ? 'true' : 'false',
      onclick: () => onPick(p), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(p); } } },
    h('div', null,
      h('div', { class: 'pack-top' },
        h('div', { class: 'pack-icon' }, ICON[p.kind] || '💎'),
        h('div', null, h('h3', { class: 'pack-name' }, p.name), h('div', { class: 'pack-sub' }, subOf(p)))),
      tag ? h('div', { class: 'u-mt10' }, h('span', { class: 'badge ' + (tag === 'Recomendado' ? 'violet' : 'blue') }, tag)) : null),
    h('div', { class: 'pack-foot' },
      h('span', { class: 'pack-price' }, p.priceLabel || 'A cotizar'),
      opts.button ? h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: e => { e.stopPropagation(); onPick(p); } }, opts.button)
        : h('span', { class: 'badge ' + (selected ? 'violet' : 'neutral') }, selected ? 'Elegido ✓' : 'Seleccionar')));
}
