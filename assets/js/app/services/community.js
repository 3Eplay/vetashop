/* Veta Community y En vivo en Supabase: muro, likes, redes, rosters, fichajes, transmisión, programación, casters, staff y chat. */
import { client, uid, run } from './sb.js';
const sb = () => client();

/* ---------- muro ---------- */
export const feed = () => run(sb().from('community_feed').select('*').order('created_at', { ascending: false }).limit(100));
export const myLikes = async () => (uid() ? (await run(sb().from('community_likes').select('post_id'))).map(x => x.post_id) : []);
export const post = (type, text) => run(sb().from('community_posts').insert({ type, text }));
export const removePost = async id => { const d = await run(sb().from('community_posts').delete().eq('id', id).select('id')); if (!d || !d.length) throw new Error('No tenés permiso para borrar esta publicación.'); };
export const like = id => run(sb().from('community_likes').insert({ post_id: id }));
export const unlike = id => run(sb().from('community_likes').delete().eq('post_id', id).eq('user_id', uid()));

/* ---------- ajustes (redes oficiales) ---------- */
export async function setting(key) { const r = await run(sb().from('site_settings').select('value').eq('key', key).maybeSingle()); return (r && r.value) || null; }
export const saveSetting = (key, value) => run(sb().from('site_settings').upsert({ key, value, updated_by: uid(), updated_at: new Date().toISOString() }));

/* ---------- rosters ---------- */
export async function rosters() {
  const [rs, ms, fx] = await Promise.all([
    run(sb().from('rosters').select('*').order('sort', { ascending: true }).order('created_at', { ascending: true })),
    run(sb().from('roster_matches').select('*').order('played_on', { ascending: false })),
    run(sb().from('roster_transfers').select('*').order('created_at', { ascending: false }).limit(300))]);
  return { rosters: rs.map(r => ({ ...r, matches: ms.filter(m => m.roster_id === r.id) })), transfers: fx };
}
export const saveRoster = (r) => (r.id
  ? run(sb().from('rosters').update({ name: r.name, tag: r.tag, kind: r.kind, color: r.color, starters: r.starters, subs: r.subs, updated_at: new Date().toISOString() }).eq('id', r.id))
  : run(sb().from('rosters').insert({ name: r.name, tag: r.tag, kind: r.kind, color: r.color, starters: r.starters, subs: r.subs })));
export const deleteRoster = id => run(sb().from('rosters').delete().eq('id', id));
export const addMatch = m => run(sb().from('roster_matches').insert(m));
export const deleteMatch = id => run(sb().from('roster_matches').delete().eq('id', id));
export const logTransfers = rows => (rows.length ? run(sb().from('roster_transfers').insert(rows)) : null);
export const deleteTransfer = id => run(sb().from('roster_transfers').delete().eq('id', id));

/* ---------- en vivo ---------- */
export const streams = () => run(sb().from('live_streams').select('id,title,platform,channel,channel_url,is_live,created_at').order('created_at', { ascending: false }).limit(30));
export const goLive = s => run(sb().from('live_streams').insert({ ...s, is_live: true, created_by: uid() }).select('id').single());
export const stopLive = id => run(sb().from('live_streams').update({ is_live: false }).eq('id', id));
export const events = () => run(sb().from('live_events').select('*').order('sort', { ascending: true }).order('created_at', { ascending: true }));
export const saveEvent = e => (e.id ? run(sb().from('live_events').update({ title: e.title, detail: e.detail, state: e.state }).eq('id', e.id)) : run(sb().from('live_events').insert({ title: e.title, detail: e.detail, state: e.state })));
export const deleteEvent = id => run(sb().from('live_events').delete().eq('id', id));
export const casters = () => run(sb().from('casters').select('*').eq('active', true).order('created_at', { ascending: true }));
export const addCaster = (name, role_text) => run(sb().from('casters').insert({ name, role_text }));
export const deleteCaster = id => run(sb().from('casters').delete().eq('id', id));
export const staff = () => run(sb().from('live_staff').select('user_id,nick,created_at').order('created_at', { ascending: true }));
export const addStaff = nickname => run(sb().rpc('live_staff_add', { p_nick: nickname }));
export const removeStaff = id => run(sb().from('live_staff').delete().eq('user_id', id));
export async function chat() { const r = await run(sb().from('live_chat').select('id,user_id,nick,is_staff,text,created_at').order('created_at', { ascending: false }).limit(100)); return r.reverse(); }
export const say = text => run(sb().from('live_chat').insert({ text }));
export const deleteMsg = id => run(sb().from('live_chat').delete().eq('id', id));
export const clearChat = () => run(sb().from('live_chat').delete().gt('id', 0));
