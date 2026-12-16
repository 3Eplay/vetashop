"""Genera assets/css/legacy/legacy-scope.css.

Durante la migración, las secciones del frontend anterior (Torneos, Equipos, En vivo, Mi cuenta, Admin,
FAQ e ingreso) siguen en index.html dentro de <div class="legacy-scope">. Este script toma sus estilos
(styles.css + los CSS de la Fase 1) y antepone .legacy-scope a cada selector, para que no se mezclen
con los estilos de la maqueta. Se corre a mano después de cambiar alguno de esos archivos:

    python3 tools/scope_legacy_css.py

Requiere: pip install tinycss2
"""
import pathlib, tinycss2

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCES = ['styles.css', 'assets/css/veta-tokens.css', 'assets/css/veta-shell.css', 'assets/css/veta-pages.css']
OUT = ROOT / 'assets/css/legacy/legacy-scope.css'
SCOPE = '.legacy-scope'


def split_top(prelude):
    out, depth, cur = [], 0, ''
    for ch in prelude:
        if ch in '([': depth += 1
        if ch in ')]': depth -= 1
        if ch == ',' and depth == 0:
            out.append(cur); cur = ''
        else:
            cur += ch
    out.append(cur)
    return [s.strip() for s in out if s.strip()]


def scope_selector(sel):
    for root in (':root', 'html', 'body'):
        if sel == root:
            return SCOPE
        if sel.startswith(root + ' ') or sel.startswith(root + '.') or sel.startswith(root + '['):
            rest = sel[len(root):]
            return SCOPE + rest if rest[:1] in '.[' else SCOPE + rest
    if sel.startswith('::selection'):
        return f'{SCOPE} {sel}'
    return f'{SCOPE} {sel}'


def scope_rules(rules):
    out = []
    for r in rules:
        if r.type == 'qualified-rule':
            prelude = tinycss2.serialize(r.prelude)
            sels = ', '.join(scope_selector(s) for s in split_top(prelude))
            out.append(f'{sels}{{{tinycss2.serialize(r.content)}}}')
        elif r.type == 'at-rule':
            kw = r.at_keyword.lower()
            if kw in ('media', 'supports') and r.content is not None:
                inner = tinycss2.parse_rule_list(r.content, skip_comments=True, skip_whitespace=True)
                out.append(f'@{r.at_keyword}{tinycss2.serialize(r.prelude)}{{\n' + '\n'.join(scope_rules(inner)) + '\n}')
            else:
                out.append(tinycss2.serialize([r]))
    return out


parts = ['/* GENERADO por tools/scope_legacy_css.py — no editar a mano.\n   Estilos del frontend anterior y de la Fase 1, limitados a .legacy-scope. */']
for src in SOURCES:
    css = (ROOT / src).read_text(encoding='utf-8')
    rules = tinycss2.parse_stylesheet(css, skip_comments=True, skip_whitespace=True)
    parts.append(f'\n/* ---- {src} ---- */')
    parts.extend(scope_rules(rules))
parts.append(f'\n/* el fondo lo pone la maqueta */\n{SCOPE}{{background:none;min-height:0}}')
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text('\n'.join(parts) + '\n', encoding='utf-8')
print('ok', OUT.relative_to(ROOT), OUT.stat().st_size, 'bytes')
