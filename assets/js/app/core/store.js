/* Estado de la interfaz en memoria (no se guarda en el navegador). */
const state = {
  gameId: 'mlbb',
  regionId: 'ar',
  pack: null,          // { gi, ii } del catálogo, o { quote: true, name } para juegos a cotizar
  tab: 'all',
  search: '',
  method: 'Mercado Pago',
  otherMethod: '',
  idStepOpen: false,
  verify: { key: '', status: '', nick: '' }, // status: '', 'ok', 'unverified'
  role: 'public',
  authed: false,
  paying: false
};
const subs = new Set();
export const get = () => state;
export function set(patch) { Object.assign(state, patch); subs.forEach(fn => fn(state)); }
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
