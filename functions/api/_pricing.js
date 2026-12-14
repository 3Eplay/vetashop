import { PRICING_RULES } from './_pricing-rules.js';
import { firuFetch, clean } from './_lib.js';

const GAME_TO_FIRU = { mlbb: 'mobilelegends' };
const _cache = new Map(); // key -> {ts,data}

function roundArs(x){ return Math.round(x/10)*10; }
function roundUsd(x){ return Math.round(x*100)/100; }

export function normalizeName(s){
  return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
}

function matchFiruProduct(items, ruleItem){
  const target = normalizeName(ruleItem.firuName);
  let p = items.find(it => normalizeName(it.name) === target);
  if (p) return p;
  // fallback: by key number
  const k = String(ruleItem.key||'');
  if (/^\d+$/.test(k)) {
    p = items.find(it => {
      const n = normalizeName(it.name);
      const nums = (n.match(/\d+/g)||[]).map(Number);
      return nums.includes(Number(k)) && (n.includes('diamond') || n.includes('diamante'));
    });
  }
  return p || null;
}

export async function getLivePricing(env, gameId){
  const game = clean(gameId,30).toLowerCase();
  const cfg = PRICING_RULES[game];
  if (!cfg) return { ok:false, error:'unsupported_game' };
  const usdArsRate = Number(env.USD_ARS_RATE || cfg.usd_ars_rate || 1760);
  const now = Date.now();
  const ck = `pricing:${game}:${usdArsRate}`;
  const cached = _cache.get(ck);
  if (cached && (now - cached.ts) < 10*60*1000) return { ok:true, game, ...cached.data, cached:true };

  const firuGame = GAME_TO_FIRU[game];
  if (!firuGame) return { ok:false, error:'unsupported_game' };
  const r = await firuFetch(env, `/games/${encodeURIComponent(firuGame)}/products`);
  if (!r.ok) return { ok:false, error:'firushop_error', status:r.status };
  const products = (Array.isArray(r.data?.data) ? r.data.data : (Array.isArray(r.data)?r.data:[]))
    .map(it => ({ id: it.id, name: it.name, baseUsd: Number(it?.price?.amount||0) }))
    .filter(it => it.name && Number.isFinite(it.baseUsd) && it.baseUsd > 0);

  const out = {};
  const baseUsdByKey = {};
  for (const [regionId, rcfg] of Object.entries(cfg.regions || {})) {
    out[regionId] = { public:{}, socio:{}, creador:{} };
    baseUsdByKey[regionId] = {};
    for (const item of (rcfg.items||[])) {
      const p = matchFiruProduct(products, item);
      const baseUsd = p ? Number(p.baseUsd) : Number(item.baseUsd||0);
      if (!Number.isFinite(baseUsd) || baseUsd <= 0) continue;
      baseUsdByKey[regionId][item.key] = baseUsd;
      for (const role of ['public','socio','creador']) {
        const pct = Number(item?.pct?.[role] ?? 0);
        const raw = regionId === 'ar' ? (baseUsd * usdArsRate * (1 + pct/100)) : (baseUsd * (1 + pct/100));
        out[regionId][role][item.key] = regionId === 'ar' ? roundArs(raw) : roundUsd(raw);
      }
    }
  }
  const data = { updatedAt: new Date().toISOString(), usdArsRate, tiers: { [game]: out }, baseUsdByKey: { [game]: baseUsdByKey } };
  _cache.set(ck, { ts: now, data });
  return { ok:true, game, ...data, cached:false };
}

export async function resolveLiveItemPrice(env, gameId, regionId, item, role='public'){
  const live = await getLivePricing(env, gameId);
  if (!live.ok) return null;
  const key = item && item.qty != null ? String(item.qty) : String(item?.name || '');
  const byRegion = live.tiers?.[gameId]?.[regionId] || {};
  const byRole = byRegion[role] || byRegion.public || {};
  const v = Number(byRole[key]);
  return Number.isFinite(v) && v > 0 ? v : null;
}
