import { corsHeaders, json, clean, sendMail, firuFetch, readJson, rateLimit } from './_lib.js';
import { PRODUCT_MAP } from './_product-map.js';

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name:'HMAC', hash:'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(sig)].map(b=>b.toString(16).padStart(2,'0')).join('');
}

async function verifySignature(request, env, dataId) {
  const secret = env.MP_WEBHOOK_SECRET;
  if (!secret) return { ok:false, reason:'missing_secret' };
  const xSig = request.headers.get('x-signature') || '';
  const xReq = request.headers.get('x-request-id') || '';
  const parts = Object.fromEntries(xSig.split(',').map(s=>s.trim().split('=')));
  const ts = parts.ts, v1 = parts.v1;
  if (!ts || !v1) return { ok:false, reason:'missing_signature' };
  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() - tsNum*1000) > 5*60*1000) return { ok:false, reason:'stale_or_bad_ts' };
  const manifest = `id:${dataId};request-id:${xReq};ts:${ts};`;
  const expected = await hmacHex(secret, manifest);
  return { ok: expected === v1, reason: expected === v1 ? 'ok' : 'bad_signature' };
}

/* "Mis compras": actualiza la copia del pedido en Supabase (user_orders) con la clave del servidor.
 * Solo toca la fila del comprador que figura en la orden guardada (KV); si falta la orden, no hace nada.
 * Nunca frena el webhook: cualquier error se ignora. */
async function syncUserOrder(env, order, orderId, status) {
  try {
    const url = clean(env.SUPABASE_URL || env.SUPABASE_PROJECT_URL, 300).replace(/\/$/, '');
    const key = clean(env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY, 400);
    if (!url || !key || !order || !order.user_id) return { skipped:true };
    const headers = { apikey:key, Authorization:`Bearer ${key}`, 'Content-Type':'application/json', Prefer:'return=representation' };
    const base = `${url}/rest/v1/user_orders?order_id=eq.${encodeURIComponent(orderId)}&user_id=eq.${encodeURIComponent(order.user_id)}`;
    // aprobado pisa Pendiente/Cancelado; rechazado solo pisa Pendiente
    const filter = status === 'Aprobado' ? '&status=in.(Pendiente,Cancelado)' : '&status=eq.Pendiente';
    const r = await fetch(base + filter, { method:'PATCH', headers, body: JSON.stringify({ status }) });
    const rows = await r.json().catch(() => null);
    if (r.ok && Array.isArray(rows) && rows.length) return { updated: rows.length };
    if (status !== 'Aprobado') return { updated: 0 };
    // si la copia no existe (el navegador no llegó a guardarla), se crea ya aprobada
    const ex = await fetch(base + '&select=id', { headers });
    const have = await ex.json().catch(() => null);
    if (ex.ok && Array.isArray(have) && have.length) return { updated: 0 };
    const ins = await fetch(`${url}/rest/v1/user_orders`, { method:'POST', headers, body: JSON.stringify({
      user_id: order.user_id, order_id: orderId, game: order.game || '-', pack: order.pack || '-',
      player_id: (order.player_id || '') + (order.server ? ` (${order.server})` : ''), method: order.payment || 'Mercado Pago',
      total: order.priceLabel || '', status }) });
    return { inserted: ins.ok };
  } catch { return { error:true }; }
}

export async function onRequestOptions({ request }) { return new Response(null, { headers: corsHeaders(request) }); }
export async function onRequestPost({ request, env }) {
  const ch = corsHeaders(request);
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (!rateLimit(`mpwh:${ip}`, 60, 5*60*1000)) return json({ ok:false, error:'rate_limited' }, 429, ch);
  const parsed = await readJson(request, 20000);
  const payload = parsed.ok ? (parsed.data || {}) : {};
  const url = new URL(request.url);
  const type = clean(payload.type || payload.topic || url.searchParams.get('type') || url.searchParams.get('topic'), 40);
  const dataId = clean((payload.data && payload.data.id) || url.searchParams.get('data.id') || url.searchParams.get('id'), 80);
  if (type !== 'payment') return json({ ok:true, ignored:true }, 200, ch);
  if (!dataId || !/^[0-9]{1,80}$/.test(dataId)) return json({ ok:false, error:'invalid_payment_id' }, 400, ch);

  const sig = await verifySignature(request, env, dataId);
  if (!sig.ok) return json({ ok:false, error:'invalid_signature', reason:sig.reason }, 401, ch);

  const token = env.MP_ACCESS_TOKEN;
  if (!token) return json({ ok:false, error:'missing_mp_access_token' }, 500, ch);
  const pr = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const payment = await pr.json().catch(()=>null);
  if (!pr.ok || !payment) return json({ ok:false, error:'mp_fetch_failed' }, 502, ch);

  const status = clean(payment.status, 30);
  const orderId = clean(payment.external_reference, 60);
  if (status !== 'approved') {
    // pago rechazado o cancelado: se refleja en "Mis compras" si la orden es conocida
    if ((status === 'rejected' || status === 'cancelled') && orderId && env.ORDERS && env.ORDERS.get) {
      try { const raw = await env.ORDERS.get(`order:${orderId}`); if (raw) await syncUserOrder(env, JSON.parse(raw), orderId, 'Rechazado'); } catch {}
    }
    return json({ ok:true, ignored:true, status }, 200, ch);
  }
  if (!orderId) return json({ ok:false, error:'missing_external_reference' }, 400, ch);

  // idempotencia + carga de orden
  const kv = env.ORDERS;
  let order = null;
  if (kv && kv.get) {
    const raw = await kv.get(`order:${orderId}`);
    if (raw) { try { order = JSON.parse(raw); } catch {} }
    const done = await kv.get(`paid:${dataId}`);
    if (done) return json({ ok:true, duplicate:true, orderId }, 200, ch);
  }

  // validar monto si tenemos orden guardada
  if (order) {
    const expected = Number(order.price);
    const paid = Number(payment.transaction_amount);
    const curr = clean(payment.currency_id, 10);
    if ((order.currency && curr && curr !== order.currency) || (Number.isFinite(expected) && Number.isFinite(paid) && Math.abs(expected - paid) > 0.01)) {
      return json({ ok:false, error:'amount_mismatch' }, 409, ch);
    }
  }

  if (kv && kv.put) {
    await kv.put(`paid:${dataId}`, JSON.stringify({ orderId, at:new Date().toISOString() }), { expirationTtl: 60*60*24*90 });
    if (order) {
      order.status = 'paid';
      order.paidAt = new Date().toISOString();
      order.mpPaymentId = String(dataId);
      await kv.put(`order:${orderId}`, JSON.stringify(order), { expirationTtl: 60*60*24*30 });
    }
  }

  const userOrder = await syncUserOrder(env, order, orderId, 'Aprobado');

  // Notificar solo pago confirmado
  const amount = payment.transaction_amount != null ? `${payment.transaction_amount} ${payment.currency_id||''}` : '';
  const payer = clean(payment.payer && payment.payer.email, 120);
  const mailText = `Pago confirmado (Mercado Pago)\n\nOrden: ${orderId}\nPayment ID: ${dataId}\nMonto: ${amount}\nPagador: ${payer}\n\n${order ? `Juego: ${order.game}\nPack: ${order.pack}\nID jugador: ${order.player_id}\nServer: ${order.server}\nNick: ${order.nick}\nCliente: ${order.name}\nEmail: ${order.email}\nTel: ${order.phone}\nCódigo creador/caster: ${order.creatorCode}\n` : '(sin orden en KV; verificar manualmente)'}\n`;
  try { await sendMail(env, { to: env.NOTIFY_TO, subject: `Pago confirmado ${orderId}`, text: mailText }); } catch {}

  // Entrega automática (opcional): solo si AUTO_FULFILL_FIRU=true y hay mapeo confirmado.
  let fulfillment = null;
  const auto = String(env.AUTO_FULFILL_FIRU || '').toLowerCase() === 'true';
  const mapKey = order && order.productMapKey;
  const firuProduct = (mapKey && (PRODUCT_MAP.items || {})[mapKey]) || (order && order.firuProduct) || null;
  if (auto && order && firuProduct && env.FIRUSHOP_API_KEY) {
    if (kv && kv.get) {
      const lock = await kv.get(`fulfill:${orderId}`);
      if (lock) {
        fulfillment = { skipped:true, reason:'already_fulfilled_or_locked' };
      } else {
        await kv.put(`fulfill:${orderId}`, JSON.stringify({ status:'processing', at:new Date().toISOString() }), { expirationTtl: 60*60*24*30 });
        try {
          const fbody = {
            type: firuProduct.type,
            id: Number(firuProduct.id),
            user_id: String(order.player_id || order.id || ''),
            reference: orderId,
          };
          if (order.server) fbody.server_id = String(order.server);
          const fr = await firuFetch(env, '/orders', { method:'POST', body: JSON.stringify(fbody) });
          const fd = fr.data;
          const ok = fr.ok && fd && (fd.data || fd.id || fd.status || fd.order_id);
          fulfillment = { ok, httpStatus: fr.status, response: fd };
          if (kv.put) {
            await kv.put(`fulfill:${orderId}`, JSON.stringify({ status: ok ? 'submitted' : 'failed', at:new Date().toISOString(), httpStatus:fr.status, response:fd }), { expirationTtl: 60*60*24*30 });
            const raw = await kv.get(`order:${orderId}`);
            if (raw) { try { const o=JSON.parse(raw); o.fulfillment=fulfillment; o.status = ok ? 'fulfillment_submitted' : 'paid_pending_manual'; await kv.put(`order:${orderId}`, JSON.stringify(o), { expirationTtl: 60*60*24*30 }); } catch {} }
          }
          if (!ok) {
            try { await sendMail(env, { to: env.NOTIFY_TO, subject: `Fulfillment manual requerido ${orderId}`, text: `Pago aprobado pero FiruShop no confirmó la recarga.\n\nOrden: ${orderId}\nFiru product: ${JSON.stringify(firuProduct)}\nHTTP: ${fr.status}\nRespuesta: ${JSON.stringify(fd)}\n\nDatos:\n${JSON.stringify(order, null, 2)}` }); } catch {}
          }
        } catch (e) {
          fulfillment = { ok:false, error:String(e) };
          if (kv && kv.put) await kv.put(`fulfill:${orderId}`, JSON.stringify({ status:'error', at:new Date().toISOString(), error:String(e) }), { expirationTtl: 60*60*24*30 });
          try { await sendMail(env, { to: env.NOTIFY_TO, subject: `Error fulfillment ${orderId}`, text: `Error al intentar recarga automática.\nOrden: ${orderId}\nError: ${String(e)}\n\n${JSON.stringify(order, null, 2)}` }); } catch {}
        }
      }
    } else {
      fulfillment = { skipped:true, reason:'no_kv' };
    }
  } else {
    fulfillment = { skipped:true, reason: !auto ? 'auto_disabled' : (!order ? 'order_not_found' : (!firuProduct ? 'no_product_map' : 'missing_firu_key')) };
  }

  return json({ ok:true, orderId, status:'paid', fulfillment, userOrder }, 200, ch);
}
