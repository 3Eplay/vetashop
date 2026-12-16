/* Lógica pura de la llave de eliminación (sin DOM ni red), igual a la de la maqueta.
 * b = { teams: [nombres], res: { 'r32-0': {a, b} }, sched: { 'r32-L': {dt, note} } } */
export const SIZES = [16, 32, 64];
export const ROUNDS = [['r64', 'STAGE 1/32'], ['r32', 'STAGE 1/16'], ['r16', 'STAGE 1/8'], ['r8', 'STAGE 1/4'], ['r4', 'STAGE 1/2'], ['final', 'FINAL']];
export const NEXT = { r64: 'r32', r32: 'r16', r16: 'r8', r8: 'r4', r4: 'final' };
export const PREV = { r32: 'r64', r16: 'r32', r8: 'r16', r4: 'r8', final: 'r4' };
export const MATCHES = { r64: 32, r32: 16, r16: 8, r8: 4, r4: 2, final: 1 };
export const MODES = ['5 vs 5', '3 vs 3', '2 vs 2', '1 vs 1'];
export const FORMATS = ['BO1', 'BO3', 'BO5', 'BO7', 'Por puntos'];
export const TYPES = ['Eliminatoria directa', 'Knockout', 'Doble eliminación', 'Fase de grupos + playoff', 'Liga + playoff'];
export const LEVELS = ['Profesional', 'Semi-profesional', 'Amateur'];
export const ORIGINS = ['Oficial', 'Liga', 'Comunidad'];

export const roundLabel = r => (ROUNDS.find(q => q[0] === r) || [r, r])[1];
export const firstRound = size => 'r' + size;
export const need = f => ({ BO1: 1, BO3: 2, BO5: 3, BO7: 4 })[f] || 0;

export function norm(b, size) {
  const x = b && typeof b === 'object' ? b : {};
  const teams = Array.isArray(x.teams) ? x.teams.slice(0, size) : [];
  while (teams.length < size) teams.push('');
  return { teams: teams.map(t => String(t || '')), res: x.res && typeof x.res === 'object' ? { ...x.res } : {}, sched: x.sched && typeof x.sched === 'object' ? { ...x.sched } : {} };
}
export function team(b, size, r, m, s) {
  return r === firstRound(size) ? (b.teams[2 * m + s] || '') : (winner(b, size, PREV[r], 2 * m + s) || '');
}
export function winner(b, size, r, m) {
  const x = b.res[r + '-' + m]; if (!x) return null;
  const A = team(b, size, r, m, 0), B = team(b, size, r, m, 1);
  return A && B ? (x.a > x.b ? A : B) : null;
}
export const champion = (b, size) => winner(b, size, 'final', 0);
export function checkScore(f, a, c) {
  if (!Number.isInteger(a) || !Number.isInteger(c) || a < 0 || c < 0) return 'Los puntos deben ser números enteros';
  if (a === c) return 'No puede haber empate';
  const n = need(f); if (n && (Math.max(a, c) !== n || Math.min(a, c) >= n)) return 'En ' + f + ' gana quien llega primero a ' + n;
  return '';
}
/* al cambiar un ganador se borran los resultados de las rondas siguientes que dependían de él */
export function clearDown(b, r, m) { const n = NEXT[r]; if (!n) return; delete b.res[n + '-' + (m >> 1)]; clearDown(b, n, m >> 1); }
export const rounds = size => ROUNDS.map(q => q[0]).filter(r => MATCHES[r] <= size / 2);
/* todos los partidos jugados (para el ranking) */
export function playedMatches(b, size) {
  const out = [];
  rounds(size).forEach(r => { for (let m = 0; m < MATCHES[r]; m++) { const w = winner(b, size, r, m); if (w) out.push({ r, m, A: team(b, size, r, m, 0), B: team(b, size, r, m, 1), w }); } });
  return out;
}
export const loaded = b => b.teams.filter(Boolean).length;
