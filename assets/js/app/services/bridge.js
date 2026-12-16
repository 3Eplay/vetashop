/* Puente con script.js (frontend anterior), que sigue manejando la sesión, los roles y la navegación
 * entre páginas hasta la Fase 3. Así no se duplica la autenticación. */
const L = () => window.VetaLegacy || null;

export const goPage = page => { const l = L(); if (l) l.goPage(page); else location.hash = page; };
export const openLogin = msg => { const l = L(); if (l) l.openAuthGate(msg); };
export const role = () => { const l = L(); return l ? l.role() : 'public'; };
export const isAuthed = () => { const l = L(); return !!(l && l.user()); };
export const userEmail = () => { const l = L(); const u = l && l.user(); return (u && u.email) || ''; };
export const token = async () => { const l = L(); return l ? l.token() : ''; };
export const turnstileToken = () => { const l = L(); return l && l.turnstileToken ? l.turnstileToken() : ''; };
export const resetTurnstile = () => { const l = L(); if (l && l.resetTurnstile) l.resetTurnstile(); };

/* Avisa cuando cambia la sesión o el rol (script.js dispara 'veta:auth' desde updateAuthUI) */
export function onAuth(fn) {
  window.addEventListener('veta:auth', e => fn(e.detail || {}));
}
