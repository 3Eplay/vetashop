import { CATALOG } from './_catalog.js';
import { PRICING_TIERS } from './_pricing-tiers.js';
import { corsHeaders, json, clean, isEmail, isPhone, originOk, readJson, rateLimit as rlMem } from './_lib.js';
import { resolveLiveItemPrice } from './_pricing.js';

async function verifyTurnstile(env, token, ip) {
  const secret = clean(env.TURNSTILE_SECRET_KEY, 200);
  if (!secret) return { ok:true, skipped:true };
  if (!token) return { ok:false, error:'captcha_required' };
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method:'POST', body });
  const j = await r.json().catch(()=>null);
  return { ok: !!(j && j.success), data:j };
}

async function rateLimit(ip, env, limit = 8, windowMs = 10 * 60 * 1000) {
  if (!rlMem(`create:${ip||'x'}`, limit, windowMs)) return false;
  const kv = env && env.ORDERS;
  if (!kv || !kv.get || !kv.put) return true;
  const key = `rl:create:${(ip||'x').replace(/[^a-zA-Z0-9:._-]/g,'').slice(0,80)}`;
  const now = Date.now();
  let arr = [];
  try { const raw = await kv.get(key); if (raw) arr = JSON.parse(raw); } catch {}
  arr = (Array.isArray(arr)?arr:[]).filter(t => typeof t==='number' && now - t < windowMs);
  arr.push(now);
  try { await kv.put(key, JSON.stringify(arr.slice(-60)), { expirationTtl: Math.ceil(windowMs/1000)+60 }); } catch {}
  return arr.length <= limit;
}

function tierKey(item) {
  return item && item.qty != null ? String(item.qty) : String(item.name || '');
}
function resolveRole(user, requestedRole) {
  const allowed = new Set(['public','socio','creador']);
  const fromUser = clean((user && user.role) || '', 30).toLowerCase();
  if (allowed.has(fromUser)) return fromUser;
  const req = clean(requestedRole || '', 30).toLowerCase();
  // Never trust client role unless server can verify it; default public.
  return 'public';
}
function resolveStaticPrice(gameId, regionId, item, role) {
  const base = Number(item.price);
  try {
    const byGame = PRICING_TIERS[gameId] || {};
    const byRegion = byGame[regionId] || {};
    const byRole = byRegion[role] || byRegion.public || null;
    const k = tierKey(item);
    if (byRole && Object.prototype.hasOwnProperty.call(byRole, k)) {
      const v = Number(byRole[k]);
      if (Number.isFinite(v) && v > 0) return v;
    }
  } catch {}
  return base;
}

async function findPack(env, gameId, regionId, gi, ii, role='public') {
  const game = CATALOG.find(g => g.id === gameId);
  if (!game) return null;
  const region = game.regions.find(r => r.id === regionId) || game.regions[0];
  const group = region.groups[Number(gi)];
  const item = group && group.items[Number(ii)];
  if (!item) return null;
  let price = await resolveLiveItemPrice(env, game.id, region.id, item, role);
  let priceSource = 'firu_live';
  if (!(Number.isFinite(price) && price > 0)) {
    price = resolveStaticPrice(game.id, region.id, item, role);
    priceSource = 'static_tier';
  }
  const pricedItem = { ...item, price };
  const name = pricedItem.qty != null ? `${pricedItem.qty} ${group.unit || ''}`.trim() : pricedItem.name;
  return { game, region, group, item: pricedItem, name, role, basePrice: item.price, priceSource };
}

function fmtPrice(price, currency) {
  const n = Number(price);
  if (currency === 'ARS') return `$${Math.round(n).toLocaleString('es-AR')} ARS`;
  if (currency === 'PYG') return `Gs ${Math.round(n).toLocaleString('es-PY')}`;
  return `US$ ${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function onRequestOptions({ request }) { return new Response(null, { headers: corsHeaders(request) }); }
async function verifySupabaseUser(env, token) {
  const url = clean(env.SUPABASE_URL || env.SUPABASE_PROJECT_URL, 300).replace(/\/$/, '');
  const key = clean(env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.SUPABASE_SECRET_KEY, 400);
  if (!url || !key || !token) return { ok:false, error:'auth_required' };
  try {
    const r = await fetch(url + '/auth/v1/user', { headers: { 'apikey': key, 'Authorization': `Bearer ${token}` } });
    const j = await r.json().catch(()=>null);
    if (!r.ok || !j || !j.id) return { ok:false, error:'auth_invalid' };
    return { ok:true, user:{ id: clean(j.id, 80), email: clean(j.email, 120), role: clean((j.app_metadata&&j.app_metadata.role) || (j.user_metadata&&j.user_metadata.role) || 'public', 30) } };
  } catch {
    return { ok:false, error:'auth_check_failed' };
  }
}

async function isBanned(env, { ip, email }) {
  const url = clean(env.SUPABASE_URL || env.SUPABASE_PROJECT_URL, 300).replace(/\/$/, '');
  const key = clean(env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY, 400);
  if (!url || !key) return false;
  try {
    const checks = [];
    if (ip) checks.push(`ip.eq.${encodeURIComponent(ip)}`);
    if (email) checks.push(`email.eq.${encodeURIComponent(String(email).toLowerCase())}`);
    if (!checks.length) return false;
    const q = `/rest/v1/bans?select=id&active=eq.true&or=(${checks.join(',')})&limit=1`;
    const r = await fetch(url + q, { headers: { apikey:key, Authorization:`Bearer ${key}`, Accept:'application/json' } });
    if (!r.ok) return false;
    const j = await r.json().catch(()=>null);
    return Array.isArray(j) && j.length > 0;
  } catch { return false; }
}

export async function onRequestPost({ request, env }) {
  const ch = corsHeaders(request);
  if (!originOk(request)) return json({ ok:false, error:'forbidden_origin' }, 403, ch);
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) return json({ ok:false, error:'bad_content_type' }, 415, ch);
  const ip = request.headers.get('cf-connecting-ip') || '';
  if (!(await rateLimit(ip, env))) return json({ ok:false, error:'rate_limited' }, 429, ch);
  const body = await readJson(request, 20000);
  if (!body.ok) return json({ ok:false, error:body.error }, 400, ch);
  const data = body.data || {};
  if (clean(data.website, 50)) return json({ ok:true, ignored:true }, 200, ch);
  const token = clean(data.authToken, 5000);
  const auth = token ? await verifySupabaseUser(env, token) : { ok:false, skipped:true };
  const emailForBan = clean(data.email, 120).toLowerCase();
  if (await isBanned(env, { ip, email: emailForBan })) return json({ ok:false, error:'banned' }, 403, ch);
  const turnstile = await verifyTurnstile(env, clean(data.turnstileToken, 3000), ip);
  if (!turnstile.ok) return json({ ok:false, error:'captcha_failed' }, 403, ch);

  const gameId = clean(data.gameId, 30).toLowerCase();
  const regionId = clean(data.regionId, 20).toLowerCase();
  const role = resolveRole(auth.ok ? auth.user : null, data.role);
  const found = await findPack(env, gameId, regionId, data.groupIndex, data.itemIndex, role);
  if (!found) return json({ ok:false, error:'invalid_pack' }, 400, ch);

  const player_id = clean(data.id, 20);
  const server = clean(data.server, 20);
  const nick = clean(data.nick, 60);
  const email = clean(data.email, 120).toLowerCase();
  const phone = clean(data.phone, 30);
  const name = clean(data.name, 80);
  const dni = clean(data.dni, 20);
  const creatorCode = clean(data.creatorCode, 40);
  const country = clean(data.country, 40);
  const payment = clean(data.payment, 60);

  if (!/^\d{3,20}$/.test(player_id)) return json({ ok:false, error:'invalid_id' }, 400, ch);
  if (server && !/^\d{1,10}$/.test(server)) return json({ ok:false, error:'invalid_server' }, 400, ch);
  if (!email || !isEmail(email)) return json({ ok:false, error:'invalid_email' }, 400, ch);
  if (phone && !isPhone(phone)) return json({ ok:false, error:'invalid_phone' }, 400, ch);
  if (dni && !/^[0-9A-Za-z.\- ]{4,20}$/.test(dni)) return json({ ok:false, error:'invalid_dni' }, 400, ch);
  if (creatorCode && !/^[0-9A-Za-z._\- ]{2,40}$/.test(creatorCode)) return json({ ok:false, error:'invalid_creator_code' }, 400, ch);

  const { game, region, item } = found;
  const priceLabel = fmtPrice(item.price, region.currency);
  const orderId = 'VS' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2,6).toUpperCase();
  const order = {
    orderId, status:'pending_payment', createdAt: new Date().toISOString(),
    gameId: game.id, game: game.name, regionId: region.id, region: region.label, currency: region.currency,
    pack: found.name, price: item.price, priceLabel, basePrice: found.basePrice, tier: found.role, priceSource: found.priceSource,
    player_id, server, nick, name, dni, email, phone, country, payment, creatorCode, ip,
    user_id: auth.ok ? auth.user.id : null,
    user_email: auth.ok ? auth.user.email : null,
    user_role: auth.ok ? (auth.user.role || 'public') : 'guest',
  };

  let checkoutUrl = '';
  const payMethod = String(payment || '').toLowerCase();
  const wantsMP = /mercado|tarjeta|d[eé]bito|debito|cr[eé]dito|credito/.test(payMethod) || !payMethod;
  // Preferencia Mercado Pago (monto real por pack) si hay token.
  if (env.MP_ACCESS_TOKEN && wantsMP) {
    try {
      const pref = {
        external_reference: orderId,
        items: [{ id: `${game.id}-${region.id}-${found.name}`, title: `${game.name} - ${found.name}`, quantity: 1, unit_price: Number(item.price), currency_id: region.currency }],
        payer: email ? { email, name } : undefined,
        metadata: { orderId, gameId: game.id, regionId: region.id, player_id, server, nick, creatorCode },
        back_urls: {
          success: (env.PUBLIC_SITE || 'https://www.vetashop.com.ar') + '/?pago=ok&orden=' + encodeURIComponent(orderId),
          failure: (env.PUBLIC_SITE || 'https://www.vetashop.com.ar') + '/?pago=error&orden=' + encodeURIComponent(orderId),
          pending: (env.PUBLIC_SITE || 'https://www.vetashop.com.ar') + '/?pago=pending&orden=' + encodeURIComponent(orderId),
        },
        auto_return: 'approved',
        notification_url: (env.PUBLIC_SITE || 'https://www.vetashop.com.ar') + '/api/webhooks-mercadopago',
      };
      const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method:'POST', headers:{ 'Authorization': `Bearer ${env.MP_ACCESS_TOKEN}`, 'Content-Type':'application/json' },
        body: JSON.stringify(pref)
      });
      const j = await r.json().catch(()=>null);
      if (r.ok && j && (j.init_point || j.sandbox_init_point)) checkoutUrl = j.init_point || j.sandbox_init_point;
      else console.log('mp pref error', r.status, JSON.stringify(j).slice(0,300));
    } catch (e) { console.log('mp pref ex', String(e)); }
  }
  // Fallback: link estático configurable.
  if (!checkoutUrl) {
    const payLink = clean(env.MP_PAYMENT_LINK || env.PAYMENT_LINK || '', 500);
    if (payLink) { const u = new URL(payLink); u.searchParams.set('external_reference', orderId); checkoutUrl = u.toString(); }
  }

  // No enviar mail en creación: solo se notifica cuando el pago esté confirmado por webhook.
  // Guardamos también mapeo de pack para fulfillment.
  try {
    const pm = (await import('./_product-map.js')).PRODUCT_MAP;
    const key = `${game.id}:${region.id}:${data.groupIndex}:${data.itemIndex}`;
    order.productMapKey = key;
    order.firuProduct = (pm.items || {})[key] || null;
  } catch {}

  // Guardado opcional (si hay KV binding ORDERS). Si no, igual devolvemos checkout.
  try {
    if (env.ORDERS && env.ORDERS.put) {
      await env.ORDERS.put(`order:${orderId}`, JSON.stringify(order), { expirationTtl: 60*60*24*30 });
      await env.ORDERS.put(`order-status:${orderId}`, 'pending_payment', { expirationTtl: 60*60*24*30 });
    }
  } catch {}

  return json({ ok:true, orderId, status:order.status, checkoutUrl, priceLabel, message: checkoutUrl ? 'ok' : 'payment_link_not_configured' }, 200, ch);
}
