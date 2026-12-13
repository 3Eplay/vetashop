# Guía para cambios estéticos (segura)

Objetivo: mejorar look & feel sin romper checkout, validaciones ni seguridad.

## Acceso recomendado
- Dar acceso **solo a GitHub** (repo `LordLauti/vetashop`), rol **Write**.
- **No** dar acceso a Cloudflare: ahí están los secretos (`MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, Resend, admin token, KV).
- Flujo: rama → PR → Lauti revisa/mergea → sync fork → redeploy.

Agregar colaborador (GitHub web): Repo → Settings → Collaborators → Add people → usuario GitHub.

## Qué SÍ tocar
- `styles.css` (colores, tipografías, radios, sombras, spacing, layout visual).
- `index.html` solo texto/maquetado visual (copy, banners, secciones), sin cambiar IDs/names/atributos.
- `assets/` imágenes/logos/banners (optimizar peso).
- `assets/promos.json` (textos/promos).
- Opcional: crear `assets/theme.css` y cargarlo último en `index.html`.

## Qué NO tocar
- `functions/api/*` (backend/pagos/webhook/mails/validación).
- `server.py`.
- `script.js` (lógica). Si hace falta, pedir cambio a Lauti.
- `.env`, `.env.example` con valores reales, `assets/config.json` (endpoints/keys).
- `_headers` (CSP/seguridad).
- `assets/catalog.json`, `functions/api/_catalog.js`, `assets/product-map.json`, `functions/api/_product-map.js` (precios/packs/mapeo).
- No agregar scripts/iframes externos ni CDNs nuevos sin avisar (rompe CSP/seguridad).
- No pegar tokens, claves, `.env` ni datos privados en código/commits.

## No romper estos IDs/nombres (los usa JS)
- Form: `#order-form`
- Campos: `name`, `dni`, `email`, `phone`, `country`, `order-id`, `order-server`, `payment`, `currency`, `order-nick`, `website` (honeypot oculto), `turnstile-box`
- Botones/zonas: `#verify-nick`, `#verify-skip`, `#order-verify-msg`, `#order-summary`, `#order-form button[type=submit]`
- Catálogo: atributos `data-game`, `data-region`, `data-pick-game/region/group/item`, `#game-tabs`, `#region-select`, `#catalog-grid`
- Links WA: `#hero-wa`, `#footer-wa`, `#wa-float`, `#custom-wa`

## Cómo probar local
```bash
cd diamantes-mlbb
python3 server.py
# abrir http://127.0.0.1:8099
```

## Checklist antes de PR
- [ ] Mobile y desktop se ven bien.
- [ ] Elegir un pack completa el resumen/form.
- [ ] Verificación de ID responde (o muestra error normal).
- [ ] Botón de pedido abre WhatsApp / inicia checkout sin errores en consola.
- [ ] No se tocaron `functions/api/`, `script.js`, `.env`, secrets.
- [ ] No se agregaron scripts externos.
- [ ] Imágenes pesadas optimizadas.
