import { corsHeaders, handleFiruProducts, json, originOk, rateLimit } from './_lib.js';
import { getLivePricing } from './_pricing.js';

export async function onRequestOptions({ request }) { return new Response(null, { headers: corsHeaders(request) }); }
export async function onRequestGet({ request, env }) {
  const ch = corsHeaders(request);
  if (!originOk(request)) return json({ ok:false, error:'forbidden_origin' }, 403, ch);
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (!rateLimit(`products:${ip}`, 60, 10*60*1000)) return json({ ok:false, error:'rate_limited' }, 429, ch);
  try {
    const url = new URL(request.url);
    const pricing = (url.searchParams.get('pricing') || '').toLowerCase();
    if (pricing === '1' || pricing === 'true' || pricing === 'yes') {
      const game = (url.searchParams.get('game') || 'mlbb').toLowerCase();
      const live = await getLivePricing(env, game);
      return json(live, live.ok ? 200 : 502, ch);
    }
    const r = await handleFiruProducts(url, env);
    return new Response(r.body, { status: r.status, headers: { ...Object.fromEntries(r.headers), ...ch } });
  } catch (e) {
    return json({ ok:false, error:'upstream_error' }, 502, ch);
  }
}
