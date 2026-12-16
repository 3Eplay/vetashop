/* Veta Esports · Ranking: 3 puntos por serie ganada y 10 por título, calculado de las llaves publicadas. */
import { $ } from '../../core/dom.js';
import { el, btn, loading, errorBox, emptyBox, teamLogo } from '../../core/ui.js';
import { playedMatches, team } from '../../core/bracket.js';
import { gameName } from '../../services/sb.js';
import * as es from '../../services/esports.js';
import { openArena } from './tournaments.js';

export async function render() {
  const tb = $('rkTable'), hist = $('rkHist'); tb.replaceChildren(loading()); hist.replaceChildren();
  let list; try { list = (await es.tournaments(true)).filter(t => t.status !== 'draft'); } catch (e) { tb.replaceChildren(errorBox(e)); return; }
  const pts = {}, done = [];
  list.forEach(t => {
    playedMatches(t.b, t.size).forEach(x => [x.A, x.B].forEach(n => {
      const k = n.toLowerCase(), p = pts[k] = pts[k] || { n, pj: 0, g: 0, t: 0 }; p.pj++;
      if (x.w === n) { p.g++; if (x.r === 'final') p.t++; }
    }));
    if (t.champion) done.push(t);
  });
  const rows = Object.values(pts).map(p => ({ ...p, pts: p.g * 3 + p.t * 10 })).sort((a, b) => b.pts - a.pts || b.g - a.g || a.pj - b.pj);
  if (rows.length) {
    const table = el('table', 'rk-t'), line = (cells, tag) => { const tr = el('tr'); cells.forEach(c => { const td = el(tag); if (c instanceof Node) td.append(c); else td.textContent = c; tr.append(td); }); return tr; };
    const thead = el('thead'), tbody = el('tbody');
    thead.append(line(['#', 'Equipo', 'PJ', 'G', 'P', '🏆', 'Pts'], 'th'));
    rows.forEach((p, i) => { const name = el('span', 'u-row6'); name.append(teamLogo(p.n, 18), document.createTextNode(p.n)); tbody.append(line([i + 1, name, p.pj, p.g, p.pj - p.g, p.t, p.pts], 'td')); });
    table.append(thead, tbody); tb.replaceChildren(table);
  } else tb.replaceChildren(emptyBox('La tabla aparece cuando se carguen resultados.'));
  hist.replaceChildren(...done.map(t => {
    const ru = [team(t.b, t.size, 'final', 0, 0), team(t.b, t.size, 'final', 0, 1)].find(n => n !== t.champion) || '—';
    const c = el('article', 'lv-panel'); c.append(el('h3', null, '🏆 ' + t.champion), el('small', 'muted', t.title + ' · ' + gameName(t.game)), el('p', null, 'Subcampeón: ' + ru), btn('Ver llave', 'btn-ghost', () => openArena(t.id)));
    return c;
  }));
  if (!done.length) hist.append(emptyBox('Todavía no hay torneos finalizados.'));
}
