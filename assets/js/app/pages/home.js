/* Inicio con el diseño de la maqueta: carrusel, hero, juegos disponibles y productos destacados. */
import { $, h, stateBox } from '../core/dom.js';
import * as store from '../core/store.js';
import * as cat from '../services/catalog.js';
import * as bridge from '../services/bridge.js';
import { GAMES } from '../services/games.js';
import { gameTile } from '../components/gameTile.js';
import { packCard } from '../components/packCard.js';
import { mountCarousel } from '../components/carousel.js';
import { selectGame } from './shop.js';
import * as slidesDb from '../services/slides.js';

const openShop = (gameId, pack) => { selectGame(gameId, { pack }); bridge.goPage('shop'); };

function minPack(g) {
  const packs = cat.packsFor(g.catalogId, 'ar', store.get().role);
  return packs.length ? packs.reduce((a, b) => (b.price < a.price ? b : a)) : null;
}

/* Imagen y textos de cada diapositiva. Prioridad: panel de administrador (home_slides) > promos.json > juego.
 * Una imagen vacía cargada desde el panel deja el fondo de color, como en la maqueta. */
export function slideFor(g, over = slidesDb.cached()) {
  const promo = g.catalogId ? cat.promoFor(g.catalogId) : null, o = over[g.id] || null;
  const image = o && o.image_url != null ? o.image_url : ((promo && promo.img) || g.banner || '');
  const source = o && o.image_url != null ? (o.image_url ? 'panel' : 'none') : image ? 'promos' : 'none';
  return { image, source, pos: (o && o.pos) || (promo && promo.pos) || 'center 35%',
    kicker: (o && o.kicker) || (promo && promo.kicker) || (g.quote ? 'Cotización por WhatsApp' : g.sla),
    sub: (o && o.sub) || (promo && promo.sub) || g.sub };
}
function paintCarousel() {
  /* carrusel: todos los juegos; los del catálogo con su precio real, el resto "Cotizá por WhatsApp" */
  const slides = GAMES.map(g => {
    const min = g.catalogId ? minPack(g) : null, sl = slideFor(g);
    return {
      title: g.name, logo: g.logo, icon: g.icon, image: sl.image, pos: sl.pos, kicker: sl.kicker,
      text: sl.sub + (min ? ' · Packs desde ' + min.priceLabel : g.quote ? ' · Cotizá por WhatsApp' : ''),
      cta: g.quote ? 'Cotizar ahora' : 'Recargar ahora',
      onClick: () => openShop(g.id)
    };
  });
  mountCarousel($('promo'), slides);
}
export async function refreshCarousel() { await slidesDb.load(true); paintCarousel(); }

export function renderHome() {
  paintCarousel();
  slidesDb.load().then(paintCarousel).catch(() => {});

  $('homeGamesGrid').replaceChildren(...GAMES.map(g => gameTile(g, false, x => openShop(x.id))));

  const feat = $('homeFeaturedPacks');
  if (!cat.hasCatalog()) { feat.replaceChildren(stateBox('error', 'No pudimos cargar los productos destacados.')); return; }
  const picks = GAMES.filter(g => g.catalogId).map(g => {
    const packs = cat.packsFor(g.catalogId, 'ar', store.get().role);
    const p = packs.find(x => x.featured) || packs.find(x => x.kind === 'Diamantes') || packs[0];
    return p ? { g, p } : null;
  }).filter(Boolean);
  feat.replaceChildren(...(picks.length ? picks.map(({ g, p }) => packCard({ ...p, groupName: g.name }, false, () => openShop(g.id, { gi: p.gi, ii: p.ii }), { button: 'Elegir' }))
    : [stateBox('empty', 'Todavía no hay productos destacados.')]));
}
