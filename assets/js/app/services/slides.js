/* Carrusel del inicio: imagen y textos por juego guardados en Supabase (tabla home_slides).
 * Si la tabla no existe o Supabase no responde, el carrusel sigue con promos.json o el fondo de color. */
import { client, run } from './sb.js';
import { upload, resize } from './images.js';

let cache = null;
export const cached = () => cache || {};

export async function load(force) {
  if (cache && !force) return cache;
  const c = client(); if (!c) return (cache = {});
  try {
    const rows = await run(c.from('home_slides').select('*'));
    cache = Object.fromEntries((rows || []).map(r => [r.game_id, r]));
  } catch { cache = cache || {}; }
  return cache;
}
/* Para el panel: devuelve el error si falta configurar la base */
export const list = async () => Object.fromEntries((await run(client().from('home_slides').select('*'))).map(r => [r.game_id, r]));
export const save = s => run(client().from('home_slides').upsert(s, { onConflict: 'game_id' }));
export const reset = gameId => run(client().from('home_slides').delete().eq('game_id', gameId));
/* 1600 × 600, el formato del carrusel; se achica en el navegador antes de subir */
export const uploadImage = async file => upload(await resize(file, { w: 1600, h: 600, quality: 0.8 }), 'carrusel');
