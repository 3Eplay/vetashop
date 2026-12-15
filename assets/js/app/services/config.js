/* Configuración pública: mismos valores por defecto que script.js + assets/config.json */
const cfg = {
  whatsapp: '5491124597726',
  verifyEndpoint: '/api/validate',
  createOrderEndpoint: '/api/create-order',
  productsEndpoint: '/api/products',
  turnstileSiteKey: ''
};
let loaded = null;
export function loadConfig() {
  if (!loaded) loaded = fetch('assets/config.json?ts=' + Date.now(), { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : {})).then(j => { if (j && typeof j === 'object') Object.assign(cfg, j); return cfg; })
    .catch(() => cfg);
  return loaded;
}
export const config = () => cfg;
