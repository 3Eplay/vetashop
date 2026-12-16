/* Acceso a Supabase reutilizando el cliente y la sesión que ya crea script.js (no se abre otra sesión).
 * Errores normalizados: mensajes en castellano y detección de "tabla todavía no creada". */
import { GAMES, gameById, gameByCatalogId } from './games.js';

const L = () => window.VetaLegacy || null;
export const client = () => { const l = L(); return l && l.sb ? l.sb() : null; };
export const user = () => { const l = L(); return l && l.user ? l.user() : null; };
export const uid = () => (user() && user().id) || null;
export const profile = () => { const l = L(); return l && l.profile ? l.profile() : null; };
/* rol tal cual está en profiles (userRole() de script.js no reconoce 'programador') */
export const rawRole = () => String((profile() && profile().role) || (L() && L().role ? L().role() : 'public')).toLowerCase();
export const ADMIN_ROLES = ['admin', 'owner', 'coowner', 'programador'];
export const nick = () => { const p = profile(), u = user(); return (p && p.display_name) || (u && u.email ? u.email.split('@')[0] : 'Jugador'); };

export class DbError extends Error {
  constructor(e) { super(friendly(e)); this.setup = isSetup(e); this.raw = e; }
}
export function isSetup(e) {
  const c = String((e && e.code) || ''), m = String((e && e.message) || '');
  return ['42P01', 'PGRST205', 'PGRST202', '42703', 'PGRST204'].includes(c) || /does not exist|could not find the (table|function|column)|schema cache/i.test(m);
}
export function friendly(e) {
  if (!e) return 'No se pudo completar. Probá de nuevo.';
  if (isSetup(e)) return 'Esta sección está pendiente de configuración en la base de datos.';
  const c = String(e.code || ''), m = String(e.message || '');
  if (c === 'P0001' && m) return m;                                        // mensajes de los triggers
  if (c === '23505') return 'Ese nombre ya está registrado.';
  if (c === '23514') return 'Hay un dato inválido. Revisá el formulario.';
  if (c === '42501' || /row-level security|permission denied/i.test(m)) return 'No tenés permiso para hacer esto.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sin conexión. Probá de nuevo.';
  return 'No se pudo completar. Probá de nuevo.';
}
/* await run(client().from(...)...) → data o lanza DbError */
export async function run(q) {
  const c = client(); if (!c) throw new DbError({ message: 'sin cliente' });
  const { data, error } = await q;
  if (error) throw new DbError(error);
  return data;
}
export const ready = () => !!client();

/* Permisos del usuario actual (se consultan al servidor; la base de datos es la que decide) */
const perms = { admin: false, liveStaff: false, createTeam: false };
export const can = k => !!perms[k];
export async function loadPerms() {
  const role = rawRole();
  perms.admin = ADMIN_ROLES.includes(role);
  perms.liveStaff = perms.admin; perms.createTeam = ['capitan', ...ADMIN_ROLES].includes(role);
  const c = client();
  if (!c || !uid()) { perms.liveStaff = false; perms.createTeam = false; return perms; }
  const ask = async (fn, args) => { try { const { data, error } = await c.rpc(fn, args); return error ? null : !!data; } catch { return null; } };
  const [staff, team] = await Promise.all([ask('is_live_staff'), ask('has_permission', { action: 'create_team' })]);
  if (staff !== null) perms.liveStaff = staff;
  if (team !== null) perms.createTeam = team;
  document.body.classList.toggle('org', perms.admin);
  document.body.classList.toggle('is-staff', perms.liveStaff);
  return perms;
}

/* nombre visible de un juego guardado como id ('mlbb', 'cod', ...) o como nombre */
export const gameName = id => { const g = gameById(id) || gameByCatalogId(id); return g ? g.name : (id || 'Multi'); };
export const gameOf = id => gameById(id) || gameByCatalogId(id) || GAMES.find(g => g.name === id) || null;
