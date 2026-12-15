const GAME_MAP = {
  mlbb: "mobilelegends",
  mobilelegends: "mobilelegends",
  freefire: "freefire3",
  freefire3: "freefire3",
  cod: "codmobile",
  codmobile: "codmobile",
  bloodstrike: "bloodestrike1",
  bloodestrike1: "bloodestrike1",
};
const ALLOWED_ORIGINS = [
  "https://vetashop.com.ar",
  "https://www.vetashop.com.ar",
  "https://vetashop.pages.dev",
  "http://127.0.0.1:8099",
  "http://localhost:8099",
];

export function clean(v, max = 120) {
  return String(v ?? "").replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, max);
}
export function isEmail(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 120; }
export function isPhone(v){ return /^[0-9+() \-]{6,25}$/.test(v); }
export function isDigits(v, min, max){ return /^\d+$/.test(v) && v.length >= min && v.length <= max; }

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra },
  });
}

export async function readJson(request, maxBytes = 20000) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len && len > maxBytes) return { ok:false, error:'body_too_large' };
  const text = await request.text();
  if (text.length > maxBytes) return { ok:false, error:'body_too_large' };
  try { return { ok:true, data: JSON.parse(text || '{}') }; } catch { return { ok:false, error:'bad_json' }; }
}

export function safeEqual(a, b) {
  const aa = String(a ?? '');
  const bb = String(b ?? '');
  if (aa.length !== bb.length) return false;
  let out = 0;
  for (let i = 0; i < aa.length; i++) out |= aa.charCodeAt(i) ^ bb.charCodeAt(i);
  return out === 0;
}

const _hits = new Map();
export function rateLimit(key, limit = 30, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const k = String(key || 'x').slice(0, 120);
  const arr = (_hits.get(k) || []).filter(t => now - t < windowMs);
  arr.push(now); _hits.set(k, arr);
  if (_hits.size > 5000) {
    for (const [kk, vv] of _hits) { if (!vv.length || now - vv[vv.length-1] > windowMs) _hits.delete(kk); }
  }
  return arr.length <= limit;
}

export function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return { "access-control-allow-origin": allow, "vary": "Origin", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "Content-Type,Accept,Authorization,X-Admin-Token", "access-control-max-age": "600" };
}
export function originOk(request) {
  const origin = request.headers.get("Origin") || "";
  if (!origin) return true; // same-origin/non-browser
  return ALLOWED_ORIGINS.includes(origin);
}

export async function firuFetch(env, path, opts = {}) {
  const base = (env.FIRUSHOP_BASE_URL || "https://firushop.com.ar/api/v1").replace(/\/$/, "");
  const key = env.FIRUSHOP_API_KEY;
  if (!key) return { ok: false, status: 500, data: { ok: false, error: "missing_api_key" } };
  const method = (opts.method || 'GET').toUpperCase();
  const headers = {
    "Authorization": `Bearer ${key}`,
    "Accept": "application/json",
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept-Language": "es-AR,es;q=0.9",
  };
  let body = opts.body;
  if (body && typeof body === 'object' && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  } else if (typeof body === 'string' && method !== 'GET') {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }
  const res = await fetch(base + path, { method, headers, body });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 500) }; }
  return { ok: res.ok, status: res.status, data };
}

export async function handleValidate(url, env) {
  const game = clean(url.searchParams.get("game"), 30).toLowerCase();
  const user_id = clean(url.searchParams.get("id") || url.searchParams.get("user_id"), 20);
  const server_id = clean(url.searchParams.get("server") || url.searchParams.get("server_id"), 20);
  if (!game || !user_id) return json({ ok: false, error: "missing_params" }, 400);
  if (!GAME_MAP[game]) return json({ ok: false, error: "invalid_game" }, 400);
  if (!/^\d{3,20}$/.test(user_id)) return json({ ok: false, error: "invalid_id" }, 400);
  if (server_id && !/^\d{1,10}$/.test(server_id)) return json({ ok: false, error: "invalid_server" }, 400);
  const firuGame = GAME_MAP[game];
  const params = new URLSearchParams({ user_id });
  if (server_id) params.set("server_id", server_id);
  const r = await firuFetch(env, `/games/${encodeURIComponent(firuGame)}/validate?${params}`);
  if (!r.ok) return json({ ok: false, error: "firushop_error", detail: r.data }, r.status);
  const d = r.data || {};
  const username = clean(d.username || d.nick || d.nickname || "", 60);
  return json({ ok: true, valid: !!d.valid, nick: username, username, game, id: user_id, server: server_id });
}

export async function handleGames(env) {
  const r = await firuFetch(env, "/games");
  if (!r.ok) return json({ ok: false, error: "firushop_error", detail: r.data }, r.status);
  return json({ ok: true, data: r.data });
}

export async function handleFiruProducts(url, env) {
  const game = clean(url.searchParams.get("game"), 30).toLowerCase();
  if (!GAME_MAP[game]) return json({ ok:false, error:'invalid_game' }, 400);
  const firuGame = GAME_MAP[game];
  const r = await firuFetch(env, `/games/${encodeURIComponent(firuGame)}/products`);
  if (!r.ok) return json({ ok:false, error:'firushop_error', detail:r.data }, r.status);
  const items = Array.isArray(r.data?.data) ? r.data.data : (Array.isArray(r.data) ? r.data : []);
  const out = items.map(it => ({ id: it.id, name: it.name, baseUsd: Number(it?.price?.amount||0), currency: it?.price?.currency||'USD' }))
    .filter(it => it.name && Number.isFinite(it.baseUsd));
  return json({ ok:true, game, firuGame, items: out }, 200);
}

export async function sendMail(env, { to, subject, text }) {
  const from = env.NOTIFY_FROM || env.SMTP_USER || 'VetaShop <onboarding@resend.dev>';
  to = to || env.NOTIFY_TO || env.SMTP_USER;
  if (!to) return { ok: false, error: "mail_not_configured" };
  if (env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, provider: "resend", data };
  }
  const fromEmail = (from.match(/<([^>]+)>/) || [])[1] || (from.includes('@') ? from : 'no-reply@vetashop.com.ar');
  const mc = await fetch("https://api.mailchannels.net/tx/v1/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: fromEmail, name: "VetaShop" },
      subject,
      content: [{ type: "text/plain", value: text }],
    }),
  });
  if (mc.ok || mc.status === 202) return { ok: true, provider: "mailchannels" };
  const t = await mc.text().catch(() => "");
  return { ok: false, error: "mail_failed", status: mc.status, detail: t.slice(0, 300) };
}
