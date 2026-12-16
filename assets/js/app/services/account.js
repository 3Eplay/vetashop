/* Cuenta del usuario en Supabase: perfil de jugador, datos personales, IDs de juego, Mis compras, novedades y paneles. */
import { client, uid, run, user } from './sb.js';
const sb = () => client();

/* ---------- perfil de jugador ---------- */
export async function myPlayer() { if (!uid()) return null; return run(sb().from('player_profiles').select('*').eq('user_id', uid()).maybeSingle()); }
export async function savePlayer(patch) { return run(sb().from('player_profiles').upsert({ user_id: uid(), ...patch }, { onConflict: 'user_id' })); }
export async function changePassword(oldPw, newPw) {
  const c = sb(), u = user(); if (!c || !u) throw new Error('Iniciá sesión');
  const { error: e1 } = await c.auth.signInWithPassword({ email: u.email, password: oldPw });
  if (e1) throw new Error('La contraseña actual no es correcta');
  const { error } = await c.auth.updateUser({ password: newPw });
  if (error) throw new Error(error.message || 'No se pudo cambiar la contraseña');
}
export async function linkProvider(provider) {
  const c = sb(); if (!c || !c.auth.linkIdentity) throw new Error('La vinculación de cuentas no está disponible');
  const { error } = await c.auth.linkIdentity({ provider, options: { redirectTo: location.origin + '/#perfil' } });
  if (error) throw new Error(/not enabled|unsupported|manual linking/i.test(error.message || '') ? 'Esta conexión todavía no está habilitada en Supabase' : error.message);
}
export const identities = () => ((user() && user().identities) || []).map(i => i.provider);

/* ---------- IDs de juego ---------- */
export const gameAccounts = () => (uid() ? run(sb().from('game_accounts').select('*').order('created_at', { ascending: false })) : Promise.resolve([]));
export const addGameAccount = a => run(sb().from('game_accounts').insert(a));
export const deleteGameAccount = id => run(sb().from('game_accounts').delete().eq('id', id));

/* ---------- Mis compras ---------- */
export async function recordOrder(o) {
  if (!uid() || !sb()) return;
  try { await Promise.race([run(sb().from('user_orders').insert(o)), new Promise(r => setTimeout(r, 1500))]); } catch {}
}
export const myOrders = () => (uid() ? run(sb().from('user_orders').select('*').eq('user_id', uid()).order('created_at', { ascending: false }).limit(100)) : Promise.resolve([]));
export const cancelOrder = id => run(sb().from('user_orders').update({ status: 'Cancelado' }).eq('id', id));
export const deleteOrder = id => run(sb().from('user_orders').delete().eq('id', id));
export const pendingOrders = () => run(sb().from('user_orders').select('*').eq('status', 'Pendiente').order('created_at', { ascending: true }).limit(100));
export const setOrderStatus = (id, status) => run(sb().from('user_orders').update({ status }).eq('id', id));

/* ---------- novedades ---------- */
export const news = () => run(sb().from('news').select('*').order('created_at', { ascending: false }).limit(50));
export const addNews = n => run(sb().from('news').insert(n));
export const deleteNews = id => run(sb().from('news').delete().eq('id', id));

/* ---------- paneles ---------- */
export const adminUsers = q => run(sb().rpc('admin_users', { p_query: q || '' }));
export const setRole = (id, role) => run(sb().from('profiles').update({ role }).eq('id', id));
export const rankQueue = () => run(sb().from('player_profiles').select('user_id,rank,division,stars,rank_proof_url,rank_status').eq('rank_status', 'pendiente'));
export const setRankStatus = (id, rank_status) => run(sb().from('player_profiles').update({ rank_status }).eq('user_id', id));
export const playerCards = ids => run(sb().from('player_cards').select('*').in('user_id', ids));
export const notifSeen = async () => { if (uid()) await savePlayer({ notif_seen_at: new Date().toISOString() }); };
