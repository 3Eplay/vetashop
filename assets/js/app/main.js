/* Frontend con el diseño de la maqueta.
 * Inicio, tienda, Veta Esports, Veta Community, En vivo, Mi cuenta y paneles por rol.
 * Sesión, roles y navegación entre páginas siguen a cargo de script.js (puente en services/bridge.js). */
import { $ } from './core/dom.js';
import * as store from './core/store.js';
import { wireModal } from './core/ui.js';
import { loadConfig } from './services/config.js';
import { loadCatalog } from './services/catalog.js';
import * as bridge from './services/bridge.js';
import { loadPerms } from './services/sb.js';
import { initShop, renderShop } from './pages/shop.js';
import { renderHome } from './pages/home.js';
import * as tournaments from './pages/esports/tournaments.js';
import * as playoff from './pages/esports/playoff.js';
import * as teams from './pages/esports/teams.js';
import * as scrims from './pages/esports/scrims.js';
import * as ranking from './pages/esports/ranking.js';
import * as community from './pages/community.js';
import * as live from './pages/live.js';
import * as account from './pages/account.js';
import * as panels from './pages/panels.js';
import { startIcons } from './core/icons.js';

/* botones de la maqueta que llevan a otra sección (data-goto) → rutas del sitio */
const GOTO = { home: 'home', shop: 'shop', orders: 'mis-compras', 'historial-pagos': 'mis-compras', dashboard: 'dashboard', novedades: 'novedades', soporte: 'soporte', reglamento: 'reglamento', arena: 'arena', torneos: 'torneos', teams: 'equipos', players: 'jugadores', scrims: 'scrims', ranking: 'ranking',
  community: 'comunidad', profile: 'perfil', live: 'en-vivo', faq: 'faq' };
document.addEventListener('click', e => {
  const t = e.target.closest('[data-goto]'); if (t) { e.preventDefault(); bridge.goPage(GOTO[t.dataset.goto] || 'home'); return; }
  const s = e.target.closest('.es-tabs [data-page]'); if (s) { e.preventDefault(); bridge.goPage(s.dataset.page); return; }
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); bridge.goPage(g.dataset.go); return; }
  if (e.target.closest('[data-back]')) { e.preventDefault(); bridge.goPage('perfil'); return; }
  /* FAQ: pestañas de categoría (Tienda, Pagos, Torneos, Cuenta) */
  const f = e.target.closest('#fqTabs [data-f]');
  if (f) {
    document.querySelectorAll('#fqTabs [data-f]').forEach(b => b.classList.toggle('sel', b === f));
    document.querySelectorAll('#page-faq [data-fq]').forEach(d => { d.hidden = d.dataset.fq !== f.dataset.f; });
  }
});
$('vetaCartBtn').addEventListener('click', () => bridge.goPage('mis-compras'));
$('vetaProfileBtn').addEventListener('click', () => bridge.goPage('perfil'));
$('user-pill').addEventListener('click', () => bridge.goPage('perfil'));
wireModal();
startIcons();

/* páginas nuevas: se dibujan al entrar (datos frescos de Supabase) */
const ES = ['torneos', 'arena', 'equipos', 'jugadores', 'scrims', 'ranking'];
const PAGES = { torneos: tournaments.render, arena: playoff.render, equipos: teams.renderTeams, jugadores: teams.renderPlayers,
  scrims: scrims.render, ranking: ranking.render, comunidad: community.render, 'en-vivo': live.render,
  perfil: account.renderProfile, dashboard: account.renderDashboard, notificaciones: account.renderNotifications, 'mis-compras': account.renderOrders,
  'mis-inscripciones': account.renderRegistrations, 'mis-equipos': account.renderMyTeams, 'mis-usuarios': account.renderGameAccounts, novedades: account.renderNews,
  soporte: account.wireAccount, 'panel-superadmin': panels.renderSuper, 'panel-admin': panels.renderAdmin, 'panel-staff': panels.renderStaff, 'panel-creador': panels.renderCreator };
let page = null, ready = false;
function enter(p) {
  page = p;
  document.querySelectorAll('.nav-esports').forEach(a => a.classList.toggle('active', ES.includes(p)));
  document.querySelectorAll('.nav-community').forEach(a => a.classList.toggle('active', p === 'comunidad'));
  if (ready && PAGES[p]) PAGES[p]();
}
window.addEventListener('veta:page', e => enter(e.detail && e.detail.page));

/* sesión y rol: los maneja script.js; acá se recalculan permisos y se vuelve a dibujar */
let authSeq = 0;
bridge.onAuth(async d => {
  store.set({ role: d.role || 'public', authed: !!d.authed });
  const n = ++authSeq; await loadPerms(); if (n !== authSeq) return;
  if (ready) { renderShop(); renderHome(); if (PAGES[page]) PAGES[page](); }
});

(async () => {
  await loadConfig();
  await loadCatalog();
  store.set({ role: bridge.role() });
  initShop();
  renderHome();
  await loadPerms();
  ready = true;
  const active = document.querySelector('[data-page-view].active');
  enter(active ? active.dataset.pageView : 'home');
})();
