/* Imágenes de torneos y equipos: se achican en el navegador y se suben al bucket 'esports' de Supabase
 * (carpeta del usuario). En la base se guarda solo la URL pública. */
import { client, uid, DbError } from './sb.js';

export function pickFile() {
  return new Promise(res => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/png,image/jpeg,image/webp';
    f.addEventListener('change', () => res(f.files[0] || null)); f.click();
  });
}
export const dataUrl = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('No se pudo leer la imagen')); r.readAsDataURL(file); });
/* mode 'cover' (banner w×h) o 'square' (logo size×size) */
export function resize(file, { w, h, type = 'image/jpeg', quality = 0.82 }) {
  return new Promise((res, rej) => {
    if (!file) return rej(new Error('Elegí una imagen'));
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return rej(new Error('Usá una imagen PNG, JPG o WebP'));
    if (file.size > 5e6) return rej(new Error('La imagen pesa más de 5 MB'));
    /* data: URL y no blob: porque la CSP del sitio (img-src) solo permite 'self', https: y data: */
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const z = Math.max(w / img.width, h / img.height);
      c.getContext('2d').drawImage(img, (w - img.width * z) / 2, (h - img.height * z) / 2, img.width * z, img.height * z);
      c.toBlob(b => (b ? res(b) : rej(new Error('No se pudo procesar la imagen'))), type, quality);
    };
    img.onerror = () => rej(new Error('Imagen no válida'));
    dataUrl(file).then(u => { img.src = u; }, rej);
  });
}
export async function upload(blob, kind) {
  const c = client(), me = uid(); if (!c || !me) throw new Error('Iniciá sesión para subir imágenes');
  const ext = blob.type === 'image/png' ? 'png' : 'jpg';
  const path = `${me}/${kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const { error } = await c.storage.from('esports').upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw new DbError(error.statusCode === '404' || /bucket/i.test(error.message || '') ? { code: 'PGRST205', message: 'bucket' } : error);
  return c.storage.from('esports').getPublicUrl(path).data.publicUrl;
}
export const banner = async file => upload(await resize(file, { w: 960, h: 320 }), 'banner');
export const logo = async file => upload(await resize(file, { w: 128, h: 128, type: 'image/png' }), 'logo');
