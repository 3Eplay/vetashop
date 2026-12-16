/* Catálogo y precios: mismos datos y mismo cálculo que el frontend anterior (script.js),
 * que también es lo que vuelve a calcular el servidor en /api/create-order. */
import { config } from './config.js';

const CUR = {
  ARS: { prefix: '$', suffix: ' ARS', locale: 'es-AR', decimals: 0 },
  PYG: { prefix: 'Gs ', suffix: '', locale: 'es-PY', decimals: 0 },
  USD: { prefix: 'US$ ', suffix: '', locale: 'es-AR', decimals: 2 }
};
const QTY = new Intl.NumberFormat('es-AR');
let catalog = null, tiers = {}, promos = {};
const livePriced = new Set();

const getJson = async url => { const r = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); };

export async function loadCatalog() {
  try { const j = await getJson('assets/catalog.json?ts=' + Date.now()); if (Array.isArray(j) && j.length) catalog = j; } catch {}
  /* respaldo: el catálogo que trae script.js (el mismo que usaba el sitio anterior si fallaba catalog.json) */
  if (!catalog && window.VetaLegacy && window.VetaLegacy.catalog) catalog = window.VetaLegacy.catalog();
  try { const t = await getJson('assets/pricing-tiers.json?ts=' + Date.now()); if (t && typeof t === 'object') tiers = t; } catch {}
  try { const p = await getJson('assets/promos.json?ts=' + Date.now()); if (p && p.games) promos = p.games; } catch {}
  return !!catalog;
}

/* Precios en vivo (FiruShop + %) por juego; el servidor los calcula. Si falla, quedan los de pricing-tiers.json */
export async function loadLivePricing(catalogId) {
  if (livePriced.has(catalogId)) return false;
  livePriced.add(catalogId);
  try {
    const u = new URL(config().productsEndpoint || '/api/products', location.href);
    u.searchParams.set('game', catalogId); u.searchParams.set('pricing', '1');
    const j = await getJson(u.toString());
    if (j && j.ok && j.tiers && typeof j.tiers === 'object') { tiers = { ...tiers, ...j.tiers }; return true; }
  } catch {}
  return false;
}

export const hasCatalog = () => !!catalog;
export const promoFor = catalogId => promos[catalogId] || null;
export const catalogGame = catalogId => (catalog || []).find(g => g.id === catalogId) || null;
export const regionsOf = catalogId => (catalogGame(catalogId) || { regions: [] }).regions;
export function regionOf(catalogId, regionId) {
  const rs = regionsOf(catalogId); return rs.find(r => r.id === regionId) || rs[0] || null;
}

const tierKey = item => (item && item.qty != null ? String(item.qty) : String((item && item.name) || ''));
export function priceFor(item, gameId, regionId, role) {
  const base = Number((item && item.price) || 0);
  try {
    const reg = ((tiers || {})[gameId] || {})[regionId] || {};
    const byRole = reg[role] || reg.public;
    const k = tierKey(item);
    if (byRole && Object.prototype.hasOwnProperty.call(byRole, k)) { const v = Number(byRole[k]); if (Number.isFinite(v) && v > 0) return v; }
  } catch {}
  return base;
}
export function fmtPrice(value, currency) {
  const c = CUR[currency] || CUR.ARS;
  return c.prefix + Number(value || 0).toLocaleString(c.locale, { minimumFractionDigits: c.decimals, maximumFractionDigits: c.decimals }) + (c.suffix || '');
}
export const describeItem = (item, group) => (item.qty != null ? `${QTY.format(item.qty)} ${group.unit || ''}`.trim() : item.name);

/* Categoría de la maqueta para cada grupo del catálogo */
export const kindOf = group => (/promo|combo/i.test(group.name || '') ? 'Combos' : group.kind === 'pass' ? 'Pases' : 'Diamantes');

/* Packs del juego y región, en el orden exacto del catálogo (groupIndex/itemIndex son el contrato con el servidor) */
export function packsFor(catalogId, regionId, role) {
  const game = catalogGame(catalogId), region = regionOf(catalogId, regionId);
  if (!game || !region) return [];
  const out = [];
  region.groups.forEach((group, gi) => group.items.forEach((item, ii) => {
    const price = priceFor(item, game.id, region.id, role);
    out.push({ gi, ii, item, group, name: describeItem(item, group), kind: kindOf(group), groupName: group.name, featured: !!item.featured, price, priceLabel: fmtPrice(price, region.currency), currency: region.currency, regionId: region.id, regionLabel: region.label });
  }));
  return out;
}
