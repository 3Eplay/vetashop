/* Veta Esports · Equipos (tabla teams + equipos inscriptos en torneos) y Jugadores (de las inscripciones). */
import { $, toast } from '../../core/dom.js';
import { el, btn, busyBtn, field, inp, sel, modal, closeM, loading, errorBox, emptyBox, teamLogo } from '../../core/ui.js';
import { GAMES } from '../../services/games.js';
import { uid, can, gameName } from '../../services/sb.js';
import * as es from '../../services/esports.js';
import * as images from '../../services/images.js';
import * as forms from './forms.js';

let wired = false;
const refreshLegacy = () => { try { window.VetaLegacy && window.VetaLegacy.reloadEcosystem && window.VetaLegacy.reloadEcosystem(); } catch {} };

async function load() {
  const [teams, pub, tourns] = await Promise.all([es.allTeams().catch(e => { if (e.setup) return []; throw e; }), es.publicTeams().catch(e => { if (e.setup) return []; throw e; }), es.tournaments().catch(() => [])]);
  return { teams, pub, tourns };
}

export async function renderTeams() {
  wire();
  const g = $('teamsGrid'); g.replaceChildren(loading());
  let d; try { d = await load(); } catch (e) { g.replaceChildren(errorBox(e)); return; }
  const m = new Map(), add = (name, game) => {
    const k = String(name).trim().toLowerCase(); if (!k) return null;
    if (!m.has(k)) m.set(k, { name: String(name).trim(), game: '', logo: '', id: null, owner: null, players: new Set(), tn: new Set() });
    const x = m.get(k); if (game && !x.game) x.game = game; return x;
  };
  d.teams.forEach(t => { const x = add(t.name, t.game); x.id = t.id; x.owner = t.owner_id; if (t.logo_url) x.logo = t.logo_url; });
  d.pub.forEach(r => { const x = add(r.team_name, r.game); if (!x) return; if (r.logo_url && !x.logo) x.logo = r.logo_url; (r.players || []).forEach(p => x.players.add(String(p).toLowerCase())); x.tn.add(r.tournament_id); });
  d.tourns.forEach(t => t.b.teams.filter(Boolean).forEach(n => { const x = add(n); if (x) x.tn.add(t.id); }));
  const list = [...m.values()];
  g.replaceChildren(...list.map(x => {
    const c = el('div', 'team-card'), b = el('div'), bits = [x.game ? gameName(x.game) : 'Circuito Veta'];
    if (x.players.size) bits.push(x.players.size + ' jugadores'); if (x.tn.size) bits.push(x.tn.size + ' torneo' + (x.tn.size > 1 ? 's' : ''));
    b.append(el('b', null, x.name), el('small', null, bits.join(' · ')));
    c.append(teamLogo(x.name, 52, x.logo), b);
    if (x.id && (x.owner === uid() || can('admin'))) c.append(busyBtn('🖼 Logo', 'btn-ghost', async () => {
      const f = await images.pickFile(); if (!f) return;
      await es.setTeamLogo(x.id, await images.logo(f)); toast('Logo guardado'); renderTeams();
    }));
    return c;
  }));
  if (!list.length) g.append(emptyBox('Todavía no hay equipos. Aparecen cuando se crean o se inscriben a un torneo.'));
}

export function addTeam(after) {
  if (!uid()) return forms.needLogin('Para agregar un equipo necesitás una cuenta.');
  if (!can('createTeam')) return toast('Crear equipos es para capitanes y administración. Pedí el rol de capitán por WhatsApp.');
  const name = inp('text', '', 'Ej: Veta Esports', 30), tag = inp('text', '', 'Ej. VT', 5), game = sel(GAMES.map(g => [g.id, g.name]), 'mlbb');
  let file = null; const lb = btn('🖼 Subir logo', 'btn-ghost', async () => { file = await images.pickFile(); if (file) lb.textContent = '✓ Logo elegido'; });
  const body = el('div'); body.append(field('Nombre del equipo', name), field('Tag', tag), field('Juego', game), lb);
  modal('Agregar equipo', body, [btn('Cancelar', 'btn-ghost', closeM), busyBtn('Guardar', 'btn-primary', async () => {
    const n = name.value.trim(); if (n.length < 2) return toast('Poné el nombre del equipo');
    const logo_url = file ? await images.logo(file) : null;
    await es.createTeam({ name: n, game: game.value, tag: tag.value.trim() || null, logo_url });
    closeM(); toast('Equipo creado'); if (after) after(); else renderTeams(); refreshLegacy();
  })]);
}

export async function renderPlayers() {
  const g = $('playersGrid'); g.replaceChildren(loading());
  let pub; try { pub = await es.publicTeams(); } catch (e) { g.replaceChildren(errorBox(e)); return; }
  const seen = new Map();
  pub.forEach(r => (r.players || []).forEach((n, i) => {
    const k = r.team_name.toLowerCase() + '|' + String(n).toLowerCase(), p = seen.get(k) || { nick: n, team: r.team_name, logo: r.logo_url, game: r.game, cap: false, tn: new Set() };
    if (i === 0) p.cap = true; p.tn.add(r.tournament_id); seen.set(k, p);
  }));
  if (!seen.size) { g.replaceChildren(emptyBox('Todavía no hay jugadores registrados. Aparecen cuando su equipo se inscribe a un torneo.')); return; }
  g.replaceChildren(...[...seen.values()].map(p => {
    const c = el('div', 'pcard'), d = el('div'), tl = el('small', 'u-row6');
    tl.append(teamLogo(p.team, 18, p.logo), document.createTextNode(p.team));
    d.append(el('b', null, p.nick), el('small', null, '🎮 ' + gameName(p.game) + ' · ' + p.tn.size + ' torneo' + (p.tn.size > 1 ? 's' : '')), tl);
    const av = el('span', 'av', (Array.from(String(p.nick))[0] || '?').toUpperCase());
    c.append(av, d); if (p.cap) c.append(el('span', 'badge blue', 'Capitán')); return c;
  }));
}

function wire() { if (wired) return; wired = true; $('teamAdd').addEventListener('click', () => addTeam()); }
