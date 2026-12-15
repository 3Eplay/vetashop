/* Datos del comprador guardados en este dispositivo.
 * Misma clave y mismo formato que el frontend anterior (vetashop_profile_v1): quien ya compró los ve precargados. */
const KEY = 'vetashop_profile_v1';
export function loadBuyer() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
export function saveBuyer(patch) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...loadBuyer(), ...patch })); } catch {}
}
export function clearBuyer() { try { localStorage.removeItem(KEY); } catch {} }
