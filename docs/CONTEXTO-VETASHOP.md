# Contexto VetaShop (handoff)

## Proyecto
- Repo local: `/home/lauti/proyectos/diamantes-mlbb` (git, fuente `origin` = `https://github.com/LordLauti/vetashop`, rama `master`).
- Stack: sitio estático `index.html`, `styles.css`, `script.js`, `assets/` + `server.py` local + Cloudflare Pages Functions en `functions/api/*`.
- Local: `python3 server.py` → `http://127.0.0.1:8099`.
- Checks: `node --check script.js`, `node --check functions/api/admin.js`, `node --check functions/api/create-order.js`, `python3 -m py_compile server.py`.

## Producción / deploy
- Prod real: Cloudflare Pages deploya desde fork `VetashopLautiDev/vetashop` (no desde `LordLauti` directo).
- Flujo: push a `LordLauti/vetashop master` → sync fork en GitHub → redeploy en Cloudflare Pages.
- URLs: `https://vetashop.pages.dev`, `https://www.vetashop.com.ar` (`/api/health`).
- Ojo: prod puede servir JS viejo hasta redeploy; cache-bust en `index.html` (`styles.css?v=...`, `script.js?v=...`).

## Snapshot estético (volver atrás)
- Guardado antes de integrar estética 3Eplay.
- Branch: `snapshot/estetica-actual-2026-12-16`
- Tag: `estetica-actual-2026-12-16`
- Commit: `55de000` (“Restore pack grid flow and harden selectors”)
- Para revisar/volver: `git checkout snapshot/estetica-actual-2026-12-16` (o crear rama desde ese tag).

## Plan acordado
- Maxi quiere acercar la estética al modelo 3Eplay.
- NO mezclar todavía: primero quedó guardado el snapshot estético actual.
- Cuando 3Eplay tenga el trabajo estético terminado, integrarlo por completo en la página y dejar todo funcionando (funcionalidad actual + nueva estética).

## Estado actual (funcional/UI)
- Compra guest permitida (login opcional). Checkout MP en `functions/api/create-order.js`; webhook MP firmado/idempotente en `functions/api/webhooks-mercadopago.js`.
- Flujo pedido: packs en grilla (botón “Elegir”, al elegir queda marcado “Elegido”) + formulario por pasos: 1) ID/Server + verificar cuenta, 2) pack seleccionado (elegido arriba), 3) pago/moneda/código creador-caster opcional/datos contacto opcionales.
- ID/Server arriba en paso 1. No hay selector manual duplicado de pack; el select real queda oculto técnicamente para el submit.
- Admin/roles: `/api/admin` protegido server-side (auth + rol). UI `#admin` redirige a inicio si no es admin/owner/coowner/programador (`isOwnerRole()`).
- Roles: public/socio/creador/capitan/admin/programador/coowner/owner; jerarquía/rank persistente en Supabase (`role_permissions.rank`) con UI drag/↑↓.
- Seguridad: CSP endurecida (`_headers`), links externos sanitizados (`safeHttpUrl`), CORS con Authorization, rate limits admin/games/products, SQL anti-escalada de rol en Supabase, `order-notify` legacy deshabilitado por defecto.
- Perfil: avatar upload a Supabase Storage (`avatars`) + `avatar_url`.

## Bugs corregidos recientemente
- `6c32cfe`: `#admin` no navegable sin rol (además del control server-side).
- `55de000`: crash de UI por selectores nulos tras cambios de DOM (`#custom-wa` eliminado, etc.); selectores críticos hechos null-safe y restaurada grilla de packs/botón Elegir.

## Pendientes / riesgos
- Hacer sync fork + redeploy CF para que prod tome `55de000` (y cambios siguientes). Validar en prod tras redeploy: navegación mobile, compra guest/logueado, webhook/mail MP, admin/roles/rank, avatar upload.
- Signup por email en Supabase Auth (Google funciona; mail pendiente de config Supabase, no bug confirmado en código).
- Falta email de Maxi para asignarlo `owner`.
- Faltan datos externos: listas FF/COD/Blood/PY (base+%), credenciales/API/webhook AstroPay y Binance Pay Merchant, decisión transferencia automática.
- Auto-fulfillment Firu MLBB incompleto (faltan 29 mapeos); `AUTO_FULFILL_FIRU` recomendado en false hasta completar.
- No integrar frontend 3Eplay hasta que esté listo; el material descargado está en `/tmp/opencode/3eplay/` (temporal).

## Restricciones del proyecto
- No exponer secrets/API keys en frontend/repo; no commitear `.env`.
- No usar precios/catálogos de imágenes de referencia (solo idea diseño).
- No enviar links a Maxi salvo pedido explícito.
- Mobile-first, UI prolija; no datos falsos; no generar pedidos falsos por click.
