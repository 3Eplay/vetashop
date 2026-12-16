import { corsHeaders, json, clean, originOk, readJson, rateLimit } from './_lib.js';

async function sb(env, path, { method='GET', body, token, prefer } = {}) {
  const url = clean(env.SUPABASE_URL || env.SUPABASE_PROJECT_URL, 300).replace(/\/$/, '');
  const key = clean(env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY, 400);
  if (!url || !key) return { ok:false, status:500, error:'missing_supabase_server_key' };
  const headers = { apikey:key, Authorization:`Bearer ${key}`, Accept:'application/json' };
  if (prefer) headers.Prefer = prefer;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const r = await fetch(url + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch { data = { raw:text.slice(0,400) }; }
  return { ok:r.ok, status:r.status, data };
}

async function getUser(env, token) {
  const url = clean(env.SUPABASE_URL || env.SUPABASE_PROJECT_URL, 300).replace(/\/$/, '');
  const pub = clean(env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.SUPABASE_SECRET_KEY, 400);
  if (!url || !pub || !token) return null;
  const r = await fetch(url + '/auth/v1/user', { headers:{ apikey:pub, Authorization:`Bearer ${token}` } });
  const j = await r.json().catch(()=>null);
  if (!r.ok || !j?.id) return null;
  return { id: clean(j.id,80), email: clean(j.email||'',120).toLowerCase() };
}

async function getProfile(env, userId) {
  const r = await sb(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,email,role,display_name`);
  if (!r.ok || !Array.isArray(r.data) || !r.data[0]) return null;
  return r.data[0];
}

/* Jerarquía fija, igual a public.role_level() de supabase/fix-roles-jerarquia.sql */
const ROLE_LEVEL = { owner:100, coowner:90, programador:80, admin:70, capitan:40, creador:30, socio:20, public:10 };
const level = (r) => ROLE_LEVEL[String(r||'').toLowerCase()] || 10;
/* owner puede todo; el resto solo actúa sobre roles por debajo del suyo */
const outranks = (actor, r) => String(actor||'').toLowerCase() === 'owner' || level(actor) > level(r);

function allowedByRole(role) {
  return ['admin','owner','coowner','programador'].includes(String(role||'').toLowerCase());
}

export async function onRequestOptions({ request }) { return new Response(null, { headers: corsHeaders(request) }); }

export async function onRequestGet({ request, env }) {
  const ch = corsHeaders(request);
  if (!originOk(request)) return json({ ok:false, error:'forbidden_origin' }, 403, ch);
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (!rateLimit(`admin:${ip}`, 60, 10*60*1000)) return json({ ok:false, error:'rate_limited' }, 429, ch);
  const token = clean((request.headers.get('authorization')||'').replace(/^Bearer\s+/i,''), 5000);
  const user = await getUser(env, token);
  if (!user) return json({ ok:false, error:'auth_required' }, 401, ch);
  const profile = await getProfile(env, user.id);
  if (!allowedByRole(profile?.role)) return json({ ok:false, error:'forbidden' }, 403, ch);

  const u = new URL(request.url);
  const action = clean(u.searchParams.get('action'), 40);
  if (action === 'users') {
    const email = clean(u.searchParams.get('email')||'', 120).toLowerCase().replace(/[%*,()]/g,'');
    const q = email ? `/rest/v1/profiles?select=id,email,display_name,role,created_at&email=ilike.*${encodeURIComponent(email)}*&order=created_at.desc&limit=30`
      : `/rest/v1/profiles?select=id,email,display_name,role,created_at&order=created_at.desc&limit=30`;
    const r = await sb(env, q);
    return json({ ok:r.ok, users:r.data||[], error:r.ok?undefined:r.data }, r.ok?200:500, ch);
  }
  if (action === 'perms') {
    let r = await sb(env, '/rest/v1/role_permissions?select=*&order=rank.asc,role.asc');
    if (!r.ok) r = await sb(env, '/rest/v1/role_permissions?select=*&order=role.asc');
    return json({ ok:r.ok, perms:r.data||[], error:r.ok?undefined:r.data }, r.ok?200:500, ch);
  }
  if (action === 'bans') {
    const r = await sb(env, '/rest/v1/bans?select=*&order=created_at.desc&limit=100');
    return json({ ok:r.ok, bans:r.data||[], error:r.ok?undefined:r.data }, r.ok?200:500, ch);
  }
  return json({ ok:false, error:'bad_action' }, 400, ch);
}

export async function onRequestPost({ request, env }) {
  const ch = corsHeaders(request);
  if (!originOk(request)) return json({ ok:false, error:'forbidden_origin' }, 403, ch);
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (!rateLimit(`adminp:${ip}`, 30, 10*60*1000)) return json({ ok:false, error:'rate_limited' }, 429, ch);
  const token = clean((request.headers.get('authorization')||'').replace(/^Bearer\s+/i,''), 5000);
  const user = await getUser(env, token);
  if (!user) return json({ ok:false, error:'auth_required' }, 401, ch);
  const profile = await getProfile(env, user.id);
  if (!allowedByRole(profile?.role)) return json({ ok:false, error:'forbidden' }, 403, ch);

  const body = await readJson(request, 20000);
  if (!body.ok) return json({ ok:false, error:body.error }, 400, ch);
  const data = body.data || {};
  const action = clean(data.action, 40);

  if (action === 'set_role') {
    const id = clean(data.user_id, 80);
    const role = clean(data.role, 30).toLowerCase();
    const allowed = ['public','socio','creador','capitan','admin','programador','coowner','owner'];
    if (!id || !allowed.includes(role)) return json({ ok:false, error:'bad_input' }, 400, ch);
    if (role === 'owner' && String(profile.role||'').toLowerCase() !== 'owner') return json({ ok:false, error:'only_owner_can_assign_owner' }, 403, ch);
    if (id === user.id && String(profile.role||'').toLowerCase() !== 'owner') return json({ ok:false, error:'cannot_change_own_role' }, 403, ch);
    if (!outranks(profile.role, role)) return json({ ok:false, error:'role_above_yours' }, 403, ch);
    const target = await getProfile(env, id);
    if (!target) return json({ ok:false, error:'user_not_found' }, 404, ch);
    if (!outranks(profile.role, target.role)) return json({ ok:false, error:'target_above_yours' }, 403, ch);
    const r = await sb(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`, { method:'PATCH', prefer:'return=representation', body:{ role } });
    return json({ ok:r.ok, data:r.data, error:r.ok?undefined:r.data }, r.ok?200:500, ch);
  }

  if (action === 'set_perm') {
    const role = clean(data.role, 30).toLowerCase();
    const allowed = ['public','socio','creador','capitan','admin','programador','coowner','owner'];
    const fields = ['can_buy','can_create_team','can_manage_tournaments','can_manage_live','can_manage_creators','can_manage_roles','can_manage_bans','can_view_suggestions'];
    if (!allowed.includes(role)) return json({ ok:false, error:'bad_role' }, 400, ch);
    if (!outranks(profile.role, role)) return json({ ok:false, error:'role_above_yours' }, 403, ch);
    const patch = {};
    for (const f of fields) if (typeof data[f] === 'boolean') patch[f] = data[f];
    if (Number.isFinite(Number(data.rank))) patch.rank = Math.max(1, Math.min(999, Math.round(Number(data.rank))));
    patch.updated_at = new Date().toISOString();
    const r = await sb(env, `/rest/v1/role_permissions?role=eq.${encodeURIComponent(role)}`, { method:'PATCH', prefer:'return=representation', body:patch });
    return json({ ok:r.ok, data:r.data, error:r.ok?undefined:r.data }, r.ok?200:500, ch);
  }

  if (action === 'set_role_ranks') {
    const ranks = Array.isArray(data.ranks) ? data.ranks : [];
    const allowed = new Set(['public','socio','creador','capitan','admin','programador','coowner','owner']);
    const cleanRanks = ranks.map((x)=>({ role: clean(x?.role,30).toLowerCase(), rank: Math.max(1, Math.min(999, Math.round(Number(x?.rank)))) }))
      .filter(x => allowed.has(x.role) && Number.isFinite(x.rank));
    if (!cleanRanks.length) return json({ ok:false, error:'bad_ranks' }, 400, ch);
    for (const item of cleanRanks) {
      const r = await sb(env, `/rest/v1/role_permissions?role=eq.${encodeURIComponent(item.role)}`, { method:'PATCH', prefer:'return=minimal', body:{ rank:item.rank, updated_at:new Date().toISOString() } });
      if (!r.ok) return json({ ok:false, error:r.data || 'rank_save_failed', role:item.role }, 500, ch);
    }
    return json({ ok:true }, 200, ch);
  }

  if (action === 'add_ban') {
    const ip = clean(data.ip||'', 80) || null;
    const email = clean(data.email||'', 120).toLowerCase() || null;
    const reason = clean(data.reason||'', 200) || null;
    if (!ip && !email) return json({ ok:false, error:'ip_or_email_required' }, 400, ch);
    const r = await sb(env, '/rest/v1/bans', { method:'POST', prefer:'return=representation', body:{ ip, email, reason, active:true, created_by:user.id } });
    return json({ ok:r.ok, data:r.data, error:r.ok?undefined:r.data }, r.ok?200:500, ch);
  }

  if (action === 'remove_ban') {
    const id = Number(data.id);
    if (!Number.isFinite(id)) return json({ ok:false, error:'bad_id' }, 400, ch);
    const r = await sb(env, `/rest/v1/bans?id=eq.${id}`, { method:'PATCH', prefer:'return=representation', body:{ active:false } });
    return json({ ok:r.ok, data:r.data, error:r.ok?undefined:r.data }, r.ok?200:500, ch);
  }

  return json({ ok:false, error:'bad_action' }, 400, ch);
}
