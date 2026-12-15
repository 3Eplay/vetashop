/* Frontend con el diseño de la maqueta · Fase 2 (inicio y tienda).
 * Las demás secciones siguen a cargo de script.js hasta su fase. */
import { $ } from './core/dom.js';
import * as store from './core/store.js';
import { loadConfig } from './services/config.js';
import { loadCatalog } from './services/catalog.js';
import * as bridge from './services/bridge.js';
import { initShop, renderShop } from './pages/shop.js';
import { renderHome } from './pages/home.js';

/* botones de la maqueta que llevan a otra sección (data-goto) → páginas que hoy existen */
const GOTO = { home: 'home', shop: 'shop', arena: 'torneos', torneos: 'torneos', teams: 'equipos', community: 'equipos', profile: 'perfil', live: 'en-vivo', faq: 'faq' };
document.addEventListener('click', e => {
  const t = e.target.closest('[data-goto]'); if (!t) return;
  e.preventDefault(); bridge.goPage(GOTO[t.dataset.goto] || 'home');
});
$('vetaCartBtn').addEventListener('click', () => { bridge.goPage('shop'); setTimeout(() => $('paymentSection').scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); });
$('vetaProfileBtn').addEventListener('click', () => bridge.goPage('perfil'));
$('user-pill').addEventListener('click', () => bridge.goPage('perfil'));

/* sesión y rol: los maneja script.js; acá solo se vuelve a dibujar con el precio del rol */
let ready = false;
bridge.onAuth(d => { store.set({ role: d.role || 'public', authed: !!d.authed }); if (ready) { renderShop(); renderHome(); } });

(async () => {
  await loadConfig();
  await loadCatalog();
  store.set({ role: bridge.role() });
  initShop();
  renderHome();
  ready = true;
})();
