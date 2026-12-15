/* Pedidos: mismos contratos que el frontend anterior.
 * - GET  {verifyEndpoint}?game=&region=&id=&server=     (script.js · lookupNick)
 * - POST {createOrderEndpoint} con el mismo cuerpo       (script.js · submit de #order-form)
 * - WhatsApp con el mismo formato de mensaje
 */
import { config } from './config.js';
import * as bridge from './bridge.js';

/* Métodos de pago. Los del sitio anterior + AstroPay, Ualá y Cuenta DNI de la maqueta.
 * Tarjeta y Mercado Pago van al checkout de Mercado Pago (el servidor decide por el nombre). */
/* Igual que el sitio anterior, todos los métodos están disponibles en todas las regiones. */
export const METHODS = ['Mercado Pago', 'Tarjeta (crédito/débito)', 'AstroPay', 'Otros'];
export const OTHER_METHODS = ['Transferencia', 'Ualá', 'Cuenta DNI', 'Binance', 'Efectivo'];
/* Métodos que se coordinan por WhatsApp (misma lista que script.js, más los nuevos de la maqueta) */
export const isManual = payment => /transfer|binance|usdt|efectivo|acordar|whats|astropay|ual[aá]|cuenta dni/i.test(String(payment || ''));
export const COUNTRY = { ar: 'Argentina', py: 'Paraguay', global: 'Otro país' };

export async function validateAccount({ gameId, regionId, id, server }) {
  const u = new URL(config().verifyEndpoint || '/api/validate', location.href);
  u.searchParams.set('game', gameId);
  u.searchParams.set('region', regionId);
  u.searchParams.set('id', id);
  if (server) u.searchParams.set('server', server);
  const res = await fetch(u.toString(), { headers: { Accept: 'application/json' } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data && (data.message || data.error)) || 'http-' + res.status);
  const nick = String(data.nick || data.nickname || data.username || data.name || '').trim();
  return { valid: data.valid === true, nick };
}

export async function createOrder(o) {
  const body = {
    name: o.name || '', dni: o.dni || '', email: o.email || '', phone: o.phone || '', country: o.country || '', payment: o.payment || '',
    gameId: o.gameId, regionId: o.regionId, groupIndex: o.gi, itemIndex: o.ii,
    id: String(o.id), server: String(o.server || ''), nick: String(o.nick || ''), creatorCode: o.creatorCode || '',
    website: '',
    turnstileToken: bridge.turnstileToken() || '',
    authToken: (await bridge.token()) || '',
    role: bridge.role()
  };
  const res = await fetch(config().createOrderEndpoint || '/api/create-order', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  bridge.resetTurnstile();
  return { ok: res.ok && !!(data && data.ok), status: res.status, ...data };
}

export const waLink = text => `https://wa.me/${String(config().whatsapp || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
export function openWhatsApp(text) { window.open(waLink(text), '_blank', 'noopener'); }

/* Mismo formato que el mensaje del sitio anterior */
export function orderLines(o) {
  const lines = ['Hola VetaShop! Quiero hacer una recarga.', '', `Juego: ${o.gameName}`, `País/servidor: ${o.regionLabel}`, `Pack: ${o.packName}`, `Precio: ${o.priceLabel}`, `ID: ${o.id}`];
  if (o.server) lines.push(`Server: ${o.server}`);
  if (o.nick) lines.push(`Nick: ${o.nick}`);
  if (o.name) lines.push(`Nombre: ${o.name}`);
  if (o.dni) lines.push(`DNI: ${o.dni}`);
  if (o.email) lines.push(`Email: ${o.email}`);
  if (o.phone) lines.push(`Número: ${o.phone}`);
  if (o.country) lines.push(`País: ${o.country}`);
  lines.push(`Moneda: ${o.currency}`);
  lines.push(`Método de pago: ${o.payment}`);
  if (o.creatorCode) lines.push(`Código creador/caster: ${o.creatorCode}`);
  if (o.orderId) { lines.unshift(`Orden: ${o.orderId}`); lines.push(`Orden interna: ${o.orderId}`); }
  return lines.join('\n');
}

/* Juegos sin precio en el catálogo: pedido de cotización por WhatsApp (no se crea orden en el servidor) */
export function quoteLines(o) {
  const lines = ['Hola VetaShop! Quiero cotizar una recarga.', '', `Juego: ${o.gameName}`, `Producto: ${o.product}`, `${o.idLabel}: ${o.id}`];
  if (o.name) lines.push(`Nombre: ${o.name}`);
  if (o.email) lines.push(`Email: ${o.email}`);
  if (o.phone) lines.push(`Número: ${o.phone}`);
  lines.push(`Método de pago: ${o.payment}`);
  if (o.creatorCode) lines.push(`Código creador/caster: ${o.creatorCode}`);
  return lines.join('\n');
}

export const ERRORS = {
  invalid_email: 'Poné un email válido para recibir la confirmación.',
  invalid_id: 'El ID tiene que ser numérico.',
  invalid_server: 'El server tiene que ser numérico.',
  invalid_pack: 'Ese pack ya no está disponible. Recargá la página.',
  rate_limited: 'Demasiados intentos. Esperá un momento y probá de nuevo.',
  captcha_failed: 'Falló la verificación anti-bot. Recargá e intentá de nuevo.',
  captcha_required: 'Completá la verificación anti-bot y probá de nuevo.',
  banned: 'No se puede procesar el pedido. Escribinos por WhatsApp.',
  invalid_phone: 'El número de teléfono no es válido.',
  invalid_dni: 'El DNI no es válido.',
  invalid_creator_code: 'El código de creador no es válido.'
};
