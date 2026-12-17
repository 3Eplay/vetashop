# VetaShop

Landing/tienda estática para recargas (MLBB, Free Fire, COD Mobile, Blood Strike) con verificación real de cuenta vía FiruShop y notificaciones por mail.

## Stack
- Frontend estático: `index.html`, `styles.css`, `script.js`, `assets/`
- Backend local (pruebas): `server.py` (`/api/health`, `/api/validate`, `/api/order-notify`, `/api/games`)
- Producción: Cloudflare Pages + Functions (`functions/api/*`)
- Config pública: `assets/config.json` (endpoints same-origin en prod)
- Promos/banners editables: `assets/promos.json`

## Local
```bash
cp .env.example .env   # completar valores
python3 server.py      # http://127.0.0.1:8099
# En Windows: doble clic en tools\abrir-local.bat (no abrir index.html con doble clic: el navegador bloquea los módulos)
```

## Producción (Cloudflare Pages)
- Repo conectado: fork que deploya Pages (`VetashopLautiDev/vetashop`) / fuente de cambios: `LordLauti/vetashop`.
- Flujo: push a `LordLauti/vetashop` -> Sync fork en `VetashopLautiDev/vetashop` -> Redeploy en Cloudflare Pages.
- Variables (Dashboard, no en código): `FIRUSHOP_API_KEY`, `RESEND_API_KEY`, `NOTIFY_TO`, `NOTIFY_FROM`, `SEND_CUSTOMER_MAIL`, `ALLOWED_ORIGINS`, `PUBLIC_SITE`.
- Health check: `https://www.vetashop.com.ar/api/health`.

## Qué tocar sin romper
- Precios/packs actuales: `script.js` (const `GAMES`).
- Banners/textos promo: `assets/promos.json` (+ imagen en `assets/`).
- Endpoints/config pública: `assets/config.json`.
- Lógica de verificación/notificación: `server.py` y `functions/api/*` (mantener ambos alineados).

## Seguridad
- Nunca commitear `.env`, keys ni tokens.
- La API key de FiruShop va solo en env vars del servidor/Cloudflare.
- `order-notify` valida/sanea campos, limita tamaño/rate y usa honeypot.

## Pendientes definidos
- Sync automático de precios/packs desde FiruShop + margen/conversión.
- Login Google + registro de clientes/ventas (DB).
- Promos/cupones/contador beneficios.
- Fase 2 pagos automáticos (Mercado Pago webhook firmado, entregar solo `approved`).

## Pagos / automatización (base implementada)
- El botón ya **no** envía mail al hacer click. Crea una orden pendiente (`/api/create-order`) y abre WhatsApp; si hay checkout, abre el pago.
- Mail interno solo en **pago confirmado** por webhook (`/api/webhooks-mercadopago`, firma MP + consulta API de pago + idempotencia).
- Configurar en Cloudflare env vars: `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` (y opcional `MP_PAYMENT_LINK` fallback). Crear webhook en Mercado Pago apuntando a `https://www.vetashop.com.ar/api/webhooks-mercadopago`.
- Para entrega automática falta mapear packs a `product_id/package_id` de FiruShop y ejecutar `/orders` solo después de `approved` (no habilitado).
