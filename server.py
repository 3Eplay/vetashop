#!/usr/bin/env python3
import json
import os
import time
import smtplib
import ssl
from email.message import EmailMessage
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "8099"))
FIRU_BASE = os.environ.get("FIRUSHOP_BASE_URL", "https://firushop.com.ar/api/v1").rstrip("/")
FIRU_KEY = os.environ.get("FIRUSHOP_API_KEY", "")
SMTP_HOST = os.environ.get("SMTP_HOST", "")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER = os.environ.get("SMTP_USER", "")
SMTP_PASS = os.environ.get("SMTP_PASS", "")
NOTIFY_FROM = os.environ.get("NOTIFY_FROM", SMTP_USER)
NOTIFY_TO = os.environ.get("NOTIFY_TO", SMTP_USER)
PUBLIC_SITE = os.environ.get("PUBLIC_SITE", "https://lordlauti.github.io/vetashop/")
_RATE = {}
_PRICING_CACHE = {}

def _norm_name(s):
    import unicodedata
    s=str(s or '').lower().strip()
    s=unicodedata.normalize('NFD', s)
    s=''.join(ch for ch in s if unicodedata.category(ch) != 'Mn')
    return ' '.join(s.split())


def send_mail(subject, body, to_addr=None):
    to_addr = to_addr or NOTIFY_TO
    if not (SMTP_HOST and SMTP_USER and SMTP_PASS and to_addr):
        return False, "smtp_not_configured"
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = NOTIFY_FROM
    msg["To"] = to_addr
    msg.set_content(body)
    ctx = ssl.create_default_context()
    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=20) as s:
        s.starttls(context=ctx)
        s.login(SMTP_USER, SMTP_PASS)
        s.send_message(msg)
    return True, "sent"


def json_bytes(obj, status=200):
    body = json.dumps(obj, ensure_ascii=False).encode()
    return status, body


class Handler(SimpleHTTPRequestHandler):
    # Windows a veces registra .js como text/plain y el navegador bloquea los módulos (assets/js/app)
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
        '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.html': 'text/html'}
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _send_json(self, status, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        origin = self.headers.get("Origin", "*")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Vary", "Origin")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        origin = self.headers.get("Origin", "*")
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Accept")
        self.send_header("Access-Control-Max-Age", "86400")
        self.send_header("Vary", "Origin")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            return self._send_json(200, {"ok": True, "firuConfigured": bool(FIRU_KEY), "mailConfigured": bool(SMTP_HOST and SMTP_USER and SMTP_PASS)})
        if parsed.path == "/api/validate":
            return self.handle_validate(parsed)
        if parsed.path == "/api/games":
            return self.handle_games()
        if parsed.path == "/api/products":
            return self.handle_products(parsed)
        return super().do_GET()

    def _read_json_body(self, max_bytes=20000):
        length = int(self.headers.get("Content-Length") or 0)
        if length > max_bytes:
            return None, (413, {"ok": False, "error": "too_large"})
        raw = self.rfile.read(length) if length else b"{}"
        if len(raw) > max_bytes:
            return None, (413, {"ok": False, "error": "too_large"})
        try:
            return json.loads(raw.decode() or "{}"), None
        except Exception:
            return None, (400, {"ok": False, "error": "bad_json"})

    def _rate_ok(self, bucket='api', limit=30, window=600):
        ip = self.client_address[0] if self.client_address else 'x'
        now = time.time()
        k = f"{bucket}:{ip}"
        arr = [t for t in _RATE.get(k, []) if now - t < window]
        arr.append(now)
        _RATE[k] = arr[-200:]
        return len(arr) <= limit

    def do_POST(self):
        parsed = urlparse(self.path)
        origin = self.headers.get('Origin') or ''
        allowed = {'http://127.0.0.1:8099','http://localhost:8099','https://vetashop.com.ar','https://www.vetashop.com.ar','https://vetashop.pages.dev'}
        if origin and origin not in allowed:
            return self._send_json(403, {"ok": False, "error": "forbidden_origin"})
        if parsed.path in ('/api/order-notify','/api/create-order','/api/validate'):
            ct = (self.headers.get('Content-Type') or '').lower()
            if 'application/json' not in ct:
                return self._send_json(415, {"ok": False, "error": "bad_content_type"})
            if not self._rate_ok(parsed.path, limit=20, window=600):
                return self._send_json(429, {"ok": False, "error": "rate_limited"})
        if parsed.path == "/api/order-notify":
            data, err = self._read_json_body()
            if err: return self._send_json(err[0], err[1])
            self._json_body = data
            return self.handle_order_notify()
        if parsed.path == "/api/create-order":
            data, err = self._read_json_body()
            if err: return self._send_json(err[0], err[1])
            self._json_body = data
            return self.handle_create_order()
        return self._send_json(404, {"ok": False, "error": "not_found"})

    def log_message(self, fmt, *args):
        # keep concise logs
        print(fmt % args)

    def _firu_headers(self):
        return {
            "Authorization": f"Bearer {FIRU_KEY}",
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept-Language": "es-AR,es;q=0.9",
        }

    def handle_games(self):
        if not FIRU_KEY:
            return self._send_json(500, {"ok": False, "error": "FIRUSHOP_API_KEY no configurada"})
        try:
            req = Request(FIRU_BASE + "/games", headers=self._firu_headers())
            with urlopen(req, timeout=20) as res:
                data = json.loads(res.read().decode() or "{}")
            return self._send_json(200, {"ok": True, "data": data})
        except HTTPError as e:
            raw = e.read().decode(errors="ignore")
            try:
                data = json.loads(raw)
            except Exception:
                data = {"raw": raw[:500]}
            return self._send_json(e.code, {"ok": False, "error": "firushop_error", "detail": data})
        except Exception as e:
            return self._send_json(502, {"ok": False, "error": "upstream_error", "message": str(e)})

    GAME_MAP = {
        "mlbb": "mobilelegends",
        "mobilelegends": "mobilelegends",
        "freefire": "freefire3",
        "freefire3": "freefire3",
        "cod": "codmobile",
        "codmobile": "codmobile",
        "bloodstrike": "bloodestrike1",
        "bloodestrike1": "bloodestrike1",
    }

    def _live_pricing(self, game):
        game = (game or '').lower()
        rules_path = os.path.join(ROOT, 'assets', 'pricing-rules.json')
        if not os.path.exists(rules_path):
            return None
        rules = json.load(open(rules_path, encoding='utf-8'))
        cfg = (rules.get(game) or None)
        if not cfg:
            return None
        rate = float(os.environ.get('USD_ARS_RATE') or cfg.get('usd_ars_rate') or 1760)
        ck = f"{game}:{rate}"
        now = time.time()
        cached = _PRICING_CACHE.get(ck)
        if cached and now - cached['ts'] < 600:
            return cached['data']
        if not FIRU_KEY:
            return None
        firu_game = self.GAME_MAP.get(game)
        req = Request(FIRU_BASE + f"/games/{firu_game}/products", headers=self._firu_headers())
        with urlopen(req, timeout=20) as res:
            data = json.loads(res.read().decode() or "{}")
        items = data.get('data') if isinstance(data, dict) else data
        products = []
        for it in (items or []):
            p = it.get('price') or {}
            products.append({'name': it.get('name'), 'baseUsd': float(p.get('amount') or 0)})
        out = {}
        for region_id, rcfg in (cfg.get('regions') or {}).items():
            out[region_id] = {'public':{},'socio':{},'creador':{}}
            for item in (rcfg.get('items') or []):
                target = _norm_name(item.get('firuName'))
                match = next((p for p in products if _norm_name(p.get('name')) == target), None)
                base_usd = float((match or {}).get('baseUsd') or item.get('baseUsd') or 0)
                if base_usd <= 0: continue
                for role in ('public','socio','creador'):
                    pct = float(((item.get('pct') or {}).get(role)) or 0)
                    raw = base_usd * (1 + pct/100)
                    if region_id == 'ar':
                        raw = raw * rate
                        out[region_id][role][item['key']] = int(round(raw/10)*10)
                    else:
                        out[region_id][role][item['key']] = round(raw, 2)
        data_out = {'ok':True,'game':game,'updatedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),'usdArsRate':rate,'tiers':{game:out}}
        _PRICING_CACHE[ck] = {'ts': now, 'data': data_out}
        return data_out

    def handle_products(self, parsed):
        qs = parse_qs(parsed.query)
        game = (qs.get("game") or [""])[0].strip().lower()
        want = (qs.get("pricing") or [""])[0].strip().lower()
        firu_game = self.GAME_MAP.get(game)
        if not firu_game:
            return self._send_json(400, {"ok": False, "error": "invalid_game"})
        if want in ('1','true','yes'):
            try:
                live = self._live_pricing(game)
                if live: return self._send_json(200, live)
                # fallback to static tiers
                tiers = json.load(open(os.path.join(ROOT,'assets','pricing-tiers.json'), encoding='utf-8'))
                return self._send_json(200, {'ok':True,'game':game,'source':'static','tiers':{game: (tiers.get(game) or {})}})
            except Exception as e:
                return self._send_json(502, {"ok": False, "error": "pricing_error", "message": str(e)[:200]})
        if not FIRU_KEY:
            return self._send_json(500, {"ok": False, "error": "FIRUSHOP_API_KEY no configurada"})
        try:
            req = Request(FIRU_BASE + f"/games/{firu_game}/products", headers=self._firu_headers())
            with urlopen(req, timeout=20) as res:
                data = json.loads(res.read().decode() or "{}")
            items = data.get('data') if isinstance(data, dict) else data
            out = []
            for it in (items or []):
                price = it.get('price') or {}
                out.append({'id': it.get('id'), 'name': it.get('name'), 'baseUsd': float(price.get('amount') or 0), 'currency': price.get('currency') or 'USD'})
            return self._send_json(200, {"ok": True, "game": game, "firuGame": firu_game, "items": out})
        except HTTPError as e:
            raw = e.read().decode(errors="ignore")
            try: data = json.loads(raw)
            except Exception: data = {"raw": raw[:500]}
            return self._send_json(e.code, {"ok": False, "error": "firushop_error", "detail": data})
        except Exception as e:
            return self._send_json(502, {"ok": False, "error": "upstream_error", "message": str(e)})

    def handle_validate(self, parsed):
        qs = parse_qs(parsed.query)
        game = (qs.get("game") or [""])[0].strip().lower()
        user_id = (qs.get("id") or qs.get("user_id") or [""])[0].strip()
        server_id = (qs.get("server") or qs.get("server_id") or [""])[0].strip()

        if not FIRU_KEY:
            return self._send_json(500, {"ok": False, "error": "missing_api_key", "message": "Falta FIRUSHOP_API_KEY en el servidor."})
        if not game or not user_id:
            return self._send_json(400, {"ok": False, "error": "missing_params", "message": "Faltan game o id."})

        firu_game = self.GAME_MAP.get(game, game)
        from urllib.parse import urlencode
        params = {"user_id": user_id}
        if server_id:
            params["server_id"] = server_id
        url = f"{FIRU_BASE}/games/{firu_game}/validate?{urlencode(params)}"
        try:
            req = Request(url, headers=self._firu_headers())
            with urlopen(req, timeout=20) as res:
                data = json.loads(res.read().decode() or "{}")
        except HTTPError as e:
            raw = e.read().decode(errors="ignore")
            try:
                data = json.loads(raw)
            except Exception:
                data = {"raw": raw[:500]}
            return self._send_json(e.code, {"ok": False, "error": "firushop_error", "detail": data})
        except (URLError, TimeoutError) as e:
            return self._send_json(502, {"ok": False, "error": "upstream_error", "message": str(e)})

        valid = bool(data.get("valid"))
        username = (data.get("username") or data.get("nick") or data.get("nickname") or "").strip()
        return self._send_json(200, {
            "ok": True,
            "valid": valid,
            "nick": username,
            "username": username,
            "game": game,
            "id": user_id,
            "server": server_id,
        })


    def handle_create_order(self):
        data = getattr(self, '_json_body', None)
        if data is None:
            try:
                length = int(self.headers.get("Content-Length") or 0)
                raw = self.rfile.read(length) if length else b"{}"
                data = json.loads(raw.decode() or "{}")
            except Exception:
                return self._send_json(400, {"ok": False, "error": "bad_json"})
        if str(data.get("website") or "").strip():
            return self._send_json(200, {"ok": True, "ignored": True})

        game_id = str(data.get("gameId") or "").strip().lower()
        region_id = str(data.get("regionId") or "").strip().lower()
        try:
            gi = int(data.get("groupIndex"))
            ii = int(data.get("itemIndex"))
        except Exception:
            return self._send_json(400, {"ok": False, "error": "invalid_pack"})
        player_id = str(data.get("id") or "").strip()
        server = str(data.get("server") or "").strip()
        nick = str(data.get("nick") or "").strip()
        email = str(data.get("email") or "").strip().lower()
        phone = str(data.get("phone") or "").strip()
        name = str(data.get("name") or "").strip()
        dni = str(data.get("dni") or "").strip()
        creator_code = str(data.get("creatorCode") or "").strip()[:40]
        country = str(data.get("country") or "").strip()
        payment = str(data.get("payment") or "").strip()

        if not (game_id and region_id and player_id and email):
            return self._send_json(400, {"ok": False, "error": "missing_fields"})
        if not player_id.isdigit() or not (3 <= len(player_id) <= 20):
            return self._send_json(400, {"ok": False, "error": "invalid_id"})
        if server and (not server.isdigit() or len(server) > 10):
            return self._send_json(400, {"ok": False, "error": "invalid_server"})
        if "@" not in email or "." not in email:
            return self._send_json(400, {"ok": False, "error": "invalid_email"})
        auth_token = str(data.get("authToken") or "").strip()
        if not auth_token:
            return self._send_json(401, {"ok": False, "error": "auth_required"})

        catalog_path = os.path.join(ROOT, "assets", "catalog.json")
        try:
            catalog = json.load(open(catalog_path))
        except Exception:
            return self._send_json(500, {"ok": False, "error": "catalog_unavailable"})
        game = next((g for g in catalog if g.get("id") == game_id), None)
        if not game:
            return self._send_json(400, {"ok": False, "error": "invalid_game"})
        region = next((r for r in game.get("regions", []) if r.get("id") == region_id), None)
        if not region:
            return self._send_json(400, {"ok": False, "error": "invalid_region"})
        groups = region.get("groups", [])
        if gi < 0 or gi >= len(groups):
            return self._send_json(400, {"ok": False, "error": "invalid_pack"})
        items = groups[gi].get("items", [])
        if ii < 0 or ii >= len(items):
            return self._send_json(400, {"ok": False, "error": "invalid_pack"})
        item = items[ii]
        group = groups[gi]
        pack = f"{item.get('qty')} {group.get('unit','')}".strip() if item.get('qty') is not None else str(item.get('name') or '')
        price = item.get('price')
        # local live pricing (Firu base + %) when available
        try:
            live = self._live_pricing(game_id)
            key = str(item.get('qty')) if item.get('qty') is not None else str(item.get('name') or '')
            lp = (((live or {}).get('tiers') or {}).get(game_id) or {}).get(region_id, {}).get('public', {}).get(key)
            if lp: price = lp
        except Exception:
            pass
        currency = region.get('currency')

        import time, secrets
        order_id = "VS" + format(int(time.time()*1000), 'x').upper() + secrets.token_hex(2).upper()
        pm_key = f"{game_id}:{region_id}:{gi}:{ii}"
        firu_product = None
        try:
            pmap = json.load(open(os.path.join(ROOT, 'assets', 'product-map.json'), encoding='utf-8'))
            firu_product = (pmap.get('items') or {}).get(pm_key)
        except Exception:
            firu_product = None
        pm_key = f"{game_id}:{region_id}:{gi}:{ii}"
        firu_product = None
        try:
            pmap = json.load(open(os.path.join(ROOT, 'assets', 'product-map.json'), encoding='utf-8'))
            firu_product = (pmap.get('items') or {}).get(pm_key)
        except Exception:
            firu_product = None
        order = {
            "orderId": order_id, "status": "pending_payment",
            "gameId": game_id, "game": game.get('name'), "regionId": region_id, "region": region.get('label'),
            "pack": pack, "price": price, "currency": currency,
            "player_id": player_id, "server": server, "nick": nick,
            "name": name, "dni": dni, "email": email, "phone": phone,
            "country": country, "payment": payment, "creatorCode": creator_code,
            "productMapKey": pm_key, "firuProduct": firu_product,
        }
        os.makedirs(os.path.join(ROOT, '.data'), exist_ok=True)
        with open(os.path.join(ROOT, '.data', 'orders.jsonl'), 'a', encoding='utf-8') as f:
            f.write(json.dumps(order, ensure_ascii=False) + "\n")

        pay_link = os.environ.get('MP_PAYMENT_LINK') or os.environ.get('PAYMENT_LINK') or ''
        checkout_url = ''
        if pay_link:
            from urllib.parse import urlparse as _u, parse_qsl, urlencode, urlunparse
            u = _u(pay_link)
            q = dict(parse_qsl(u.query))
            q['external_reference'] = order_id
            checkout_url = urlunparse(u._replace(query=urlencode(q)))

        # NO mail on create. Mail only on confirmed payment webhook.
        return self._send_json(200, {"ok": True, "orderId": order_id, "status": "pending_payment", "checkoutUrl": checkout_url, "price": price, "currency": currency, "mapped": bool(firu_product), "productMapKey": pm_key})
    def handle_order_notify(self):
        if os.environ.get('ALLOW_LEGACY_ORDER_NOTIFY','').lower() != 'true':
            return self._send_json(410, {"ok": False, "error": "disabled_use_payment_flow"})
        data = getattr(self, '_json_body', None)
        if data is None:
            try:
                length = int(self.headers.get("Content-Length") or 0)
                raw = self.rfile.read(length) if length else b"{}"
                data = json.loads(raw.decode() or "{}")
            except Exception:
                return self._send_json(400, {"ok": False, "error": "bad_json"})
        # campos esperados
        name = str(data.get("name") or "").strip()
        email = str(data.get("email") or "").strip()
        phone = str(data.get("phone") or "").strip()
        dni = str(data.get("dni") or "").strip()
        game = str(data.get("game") or "").strip()
        region = str(data.get("region") or "").strip()
        pack = str(data.get("pack") or "").strip()
        price = str(data.get("price") or "").strip()
        player_id = str(data.get("id") or "").strip()
        server = str(data.get("server") or "").strip()
        nick = str(data.get("nick") or "").strip()
        payment = str(data.get("payment") or "").strip()
        country = str(data.get("country") or "").strip()
        creator_code = str(data.get("creatorCode") or "").strip()[:40]

        if not (game and pack and player_id):
            return self._send_json(400, {"ok": False, "error": "missing_fields"})

        body = f"""Nuevo pedido (VetaShop)

Juego: {game}
País/región: {region}
Pack: {pack}
Precio: {price}
ID jugador: {player_id}
Server: {server}
Nick verificado: {nick}

Cliente
Nombre: {name}
DNI: {dni}
Email: {email}
Teléfono: {phone}
País: {country}
Pago: {payment}
Código creador/caster: {creator_code}

Origen: {PUBLIC_SITE}
"""
        try:
            ok, msg = send_mail(f"Nuevo pedido VetaShop - {game} - {pack}", body, NOTIFY_TO)
        except Exception as e:
            return self._send_json(500, {"ok": False, "error": "mail_error", "message": str(e)})

        # confirmación al cliente (best-effort)
        customer_sent = False
        if ok and email and "@" in email:
            try:
                cbody = f"""Hola {name or ''}!

Recibimos tu pedido en VetaShop.

Juego: {game}
Pack: {pack}
Precio: {price}
ID: {player_id} {('('+server+')') if server else ''}
Nick: {nick}

En breve te atendemos por WhatsApp para coordinar el pago y la entrega.
Gracias por tu compra.

VetaShop
{PUBLIC_SITE}
"""
                send_mail("Recibimos tu pedido - VetaShop", cbody, email)
                customer_sent = True
            except Exception:
                customer_sent = False

        return self._send_json(200 if ok else 500, {"ok": ok, "mail": msg, "customerMail": customer_sent})


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"VetaShop dev server on http://127.0.0.1:{PORT} (firu={'set' if FIRU_KEY else 'missing'})")
    server.serve_forever()
