import { h } from '../core/dom.js';
/* Tarjeta de juego de la maqueta (.game-tile) */
export function gameTile(g, active, onPick) {
  const emblem = h('div', { class: 'game-emblem' + (g.logo ? ' has-logo' : '') },
    g.logo ? h('img', { src: g.logo, alt: g.name, loading: 'lazy' }) : g.icon);
  return h('button', { type: 'button', class: 'game-tile' + (active ? ' active' : ''), dataset: { game: g.id }, onclick: () => onPick(g) },
    emblem, h('div', null, h('b', null, g.name), h('small', null, g.quote ? g.sub + ' · a cotizar' : g.sub)),
    h('span', { class: 'badge ' + (g.badge === 'PC' ? 'violet' : 'blue') }, g.badge));
}
