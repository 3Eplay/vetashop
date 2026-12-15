import { corsHeaders, json, sendMail, clean, isEmail, isPhone, originOk, safeEqual } from './_lib.js';

const hits = new Map(); // ephemeral per-isolate
function rateLimit(ip, limit = 8, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const k = ip || 'x';
  const arr = (hits.get(k) || []).filter(t => now - t < windowMs);
  arr.push(now); hits.set(k, arr);
  if (hits.size > 5000) { for (const [kk,v] of hits) if (!v.length || now-v[v.length-1] > windowMs) hits.delete(kk); }
  return arr.length <= limit;
}
function safeHeader(s, max=120){ return clean(s, max).replace(/[\r\n]+/g,' '); }

export async function onRequestOptions({ request }) { return new Response(null, { headers: corsHeaders(request) }); }
export async function onRequestPost({ request, env }) {
  const ch = corsHeaders(request);
  if (!originOk(request)) return json({ ok:false, error:'forbidden_origin' }, 403, ch);
  // Deshabilitado: no crear "pedidos" por click. Usar flujo de pago/webhook confirmado.
  if (String(env.ALLOW_LEGACY_ORDER_NOTIFY || '').toLowerCase() !== 'true') {
    return json({ ok:false, error:'disabled_use_payment_flow' }, 410, ch);
  }
  const secret = clean(env.ADMIN_TOKEN || env.ORDER_NOTIFY_SECRET, 200);
  const got = clean(request.headers.get('x-admin-token') || new URL(request.url).searchParams.get('token'), 200);
  if (!secret || !safeEqual(got, secret)) return json({ ok:false, error:'unauthorized' }, 401, ch);
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
  if (!rateLimit(ip, 8, 10*60*1000)) return json({ ok:false, error:'rate_limited' }, 429, ch);

  const len = Number(request.headers.get('content-length') || 0);
  if (len > 4000) return json({ ok:false, error:'too_large' }, 413, ch);
  let data; try { data = await request.json(); } catch { return json({ ok: false, error: 'bad_json' }, 400, ch); }
  if (!data || typeof data !== 'object') return json({ ok:false, error:'bad_json' }, 400, ch);

  // honeypot
  if (clean(data.website, 50)) return json({ ok:true, mail:'ignored' }, 200, ch);

  const name = clean(data.name, 80);
  const email = clean(data.email, 120).toLowerCase();
  const phone = clean(data.phone, 30);
  const dni = clean(data.dni, 20);
  const game = clean(data.game, 40);
  const region = clean(data.region, 40);
  const pack = clean(data.pack, 80);
  const price = clean(data.price, 40);
  const player_id = clean(data.id, 20);
  const server = clean(data.server, 20);
  const nick = clean(data.nick, 60);
  const payment = clean(data.payment, 60);
  const country = clean(data.country, 40);
  const creatorCode = clean(data.creatorCode, 40);

  if (!game || !pack || !player_id) return json({ ok: false, error: 'missing_fields' }, 400, ch);
  if (!/^\d{3,20}$/.test(player_id)) return json({ ok:false, error:'invalid_id' }, 400, ch);
  if (server && !/^\d{1,10}$/.test(server)) return json({ ok:false, error:'invalid_server' }, 400, ch);
  if (email && !isEmail(email)) return json({ ok:false, error:'invalid_email' }, 400, ch);
  if (phone && !isPhone(phone)) return json({ ok:false, error:'invalid_phone' }, 400, ch);
  if (dni && !/^[0-9A-Za-z.\- ]{4,20}$/.test(dni)) return json({ ok:false, error:'invalid_dni' }, 400, ch);
  if (creatorCode && !/^[0-9A-Za-z._\- ]{2,40}$/.test(creatorCode)) return json({ ok:false, error:'invalid_creator_code' }, 400, ch);
  const allowedGames = ['Mobile Legends','Free Fire','COD Mobile','Blood Strike','mlbb','freefire','cod','bloodstrike'];
  if (!allowedGames.some(g => game.toLowerCase().includes(g.toLowerCase().split(' ')[0]))) { /* allow but keep cleaned */ }

  const site = env.PUBLIC_SITE || 'https://vetashop.com.ar';
  const body = `Nuevo pedido (VetaShop)\n\nJuego: ${game}\nPaís/región: ${region}\nPack: ${pack}\nPrecio: ${price}\nID jugador: ${player_id}\nServer: ${server}\nNick verificado: ${nick}\n\nCliente\nNombre: ${name}\nDNI: ${dni}\nEmail: ${email}\nTeléfono: ${phone}\nPaís: ${country}\nPago: ${payment}\nCódigo creador/caster: ${creatorCode}\n\nOrigen: ${site}\nIP: ${ip}\n`;
  let ok=false, mail='not_sent', customerMail=false;
  let detail;
  try {
    const r = await sendMail(env, { to: env.NOTIFY_TO, subject: safeHeader(`Nuevo pedido VetaShop - ${game} - ${pack}`, 120), text: body });
    ok = !!r.ok; mail = r.provider || (ok ? 'sent' : (r.error || 'error'));
    if (!ok) detail = r.data || r.error || r.detail || r.status;
  } catch(e) { return json({ ok:false, error:'mail_error' }, 500, ch); }

  // confirmación al cliente: solo si está habilitado explícitamente (evita abuso de relay/spam)
  const allowCustomer = String(env.SEND_CUSTOMER_MAIL || '').toLowerCase() === 'true';
  if (ok && allowCustomer && email && isEmail(email)) {
    try {
      const cbody = `Hola ${name||''}!\n\nRecibimos tu pedido en VetaShop.\n\nJuego: ${game}\nPack: ${pack}\nPrecio: ${price}\nID: ${player_id} ${server? '('+server+')':''}\nNick: ${nick}\n\nEn breve te atendemos por WhatsApp para coordinar el pago y la entrega.\nGracias por tu compra.\n\nVetaShop\n${site}\n`;
      const r2 = await sendMail(env, { to: email, subject: 'Recibimos tu pedido - VetaShop', text: cbody });
      customerMail = !!r2.ok;
    } catch {}
  }
  return json({ ok, mail, customerMail, ...(ok?{}:{detail}) }, ok?200:500, ch);
}
