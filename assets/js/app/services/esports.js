/* Datos de Veta Esports en Supabase: torneos (tabla existente ampliada), inscripciones, equipos y scrims.
 * Las reglas (quién puede qué) las aplica la base con RLS y triggers; acá solo se llama. */
import { client, uid, run, can } from './sb.js';
import { norm, champion, loaded } from '../core/bracket.js';

const COLS = 'id,title,game,status,starts_at,ends_at,prize,prize_status,organizer_id,organizer_name,origin,level,format,type,mode,size,fee,rules,contact,banner_url,prizes,bracket,created_at';
const sb = () => client();

/* ---------- torneos ---------- */
let cache = null;
export async function tournaments(force) {
  if (cache && !force) return cache;
  const rows = await run(sb().from('tournaments').select(COLS).order('created_at', { ascending: false }).limit(200));
  cache = rows.map(decorate);
  return cache;
}
export const cached = () => cache || [];
export const byId = id => cached().find(t => String(t.id) === String(id)) || null;
function decorate(t) {
  const size = [16, 32, 64].includes(t.size) ? t.size : 32;
  const b = norm(t.bracket, size);
  return { ...t, size, b, origin: t.origin || 'Oficial', level: t.level || 'Amateur', format: t.format || 'BO3', type: t.type || 'Eliminatoria directa',
    mode: t.mode || '5 vs 5', prizes: Array.isArray(t.prizes) ? t.prizes : [], champion: champion(b, size), loaded: loaded(b) };
}
export const isOwner = t => !!t && !!uid() && t.organizer_id === uid();
export const canEdit = t => !!t && (can('admin') || isOwner(t));
export const STATUS = { draft: 'Pendiente de aprobación', open: 'Inscripciones abiertas', live: 'En juego', finished: 'Finalizado' };
export const statusText = t => (t.champion ? 'Finalizado' : STATUS[t.status] || t.status);

export async function createTournament(f) {
  const row = await run(sb().from('tournaments').insert({ ...f, organizer_id: uid(), status: 'draft', prize_status: 'pending' }).select(COLS).single());
  cache = null; return decorate(row);
}
export async function updateTournament(id, patch) {
  const row = await run(sb().from('tournaments').update(patch).eq('id', id).select(COLS).single());
  const t = decorate(row); if (cache) cache = cache.map(x => (x.id === t.id ? t : x)); return t;
}
export const saveBracket = (t, b) => updateTournament(t.id, { bracket: { teams: b.teams, res: b.res, sched: b.sched } });
export async function removeTournament(id) { await run(sb().from('tournaments').delete().eq('id', id)); cache = null; }
/* admin: confirma el premio y publica (el trigger existente exige premio pagado para abrir) */
export const approveTournament = id => updateTournament(id, { prize_status: 'paid', status: 'open' });

/* ---------- inscripciones ---------- */
export async function publicTeams() { return run(sb().from('tournament_teams_public').select('*').order('created_at', { ascending: true }).limit(2000)); }
export async function myRegistrations() { if (!uid()) return []; return run(sb().from('tournament_registrations').select('*').eq('user_id', uid()).order('created_at', { ascending: false })); }
export async function registrationsOf(tid) { return run(sb().from('tournament_registrations').select('*').eq('tournament_id', tid).order('created_at', { ascending: true })); }
export async function register(r) { return run(sb().from('tournament_registrations').insert(r).select('id').single()); }
export async function cancelRegistration(id) { const d = await run(sb().from('tournament_registrations').delete().eq('id', id).select('id')); if (!d || !d.length) throw new Error('No se pudo cancelar: el torneo ya empezó o la inscripción no es tuya.'); }

/* ---------- equipos (tabla teams existente) ---------- */
export async function allTeams() { return run(sb().from('teams').select('id,name,game,tag,logo_url,owner_id,created_at').order('created_at', { ascending: true }).limit(500)); }
export async function myTeams() { if (!uid()) return []; return run(sb().from('teams').select('id,name,game,tag,logo_url').eq('owner_id', uid()).order('created_at', { ascending: false })); }
export async function createTeam(t) { return run(sb().from('teams').insert({ ...t, owner_id: uid() }).select('id').single()); }
export async function setTeamLogo(id, url) { const d = await run(sb().from('teams').update({ logo_url: url }).eq('id', id).select('id')); if (!d || !d.length) throw new Error('Solo quien creó el equipo puede cambiar su logo.'); }

/* ---------- scrims ---------- */
export async function scrims() { return run(sb().from('scrims').select('*').order('starts_at', { ascending: true }).limit(200)); }
export async function scrimRequests() { if (!uid()) return []; return run(sb().from('scrim_requests').select('*').order('created_at', { ascending: true })); }
export async function scrimContacts() { if (!uid()) return []; return run(sb().from('scrim_contacts').select('*')); }
export async function createScrim(s, contact) {
  const row = await run(sb().from('scrims').insert({ ...s, owner_id: uid() }).select('id').single());
  await run(sb().from('scrim_contacts').insert({ scrim_id: row.id, contact }));
  return row;
}
export const requestScrim = (scrimId, team, msg) => run(sb().from('scrim_requests').insert({ scrim_id: scrimId, team, msg: msg || null }));
export const withdrawRequest = id => run(sb().from('scrim_requests').delete().eq('id', id));
export const rejectRequest = id => run(sb().from('scrim_requests').update({ status: 'Rechazado' }).eq('id', id));
export const acceptRequest = id => run(sb().rpc('scrim_accept', { p_request: id }));
export const setScrimStatus = (id, status) => run(sb().from('scrims').update({ status }).eq('id', id));
