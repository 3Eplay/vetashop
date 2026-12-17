/* Igual que la maqueta: convierte los emojis de la interfaz en íconos de línea (sprite #i-*).
   No toca lo que escriben los usuarios (chat, publicaciones, bio, sugerencias). */

const M = {'←':'arrow-left','→':'arrow-right','↑':'arrow-up','↓':'arrow-down','▾':'chevron-down','↺':'undo','⎋':'logout','🔴':'radio','🏰':'crown','🧱':'box','🚗':'bolt','🪂':'target','🌟':'star','♟':'crown','🏃':'play','👤':'user','🛒':'cart','⚡':'bolt','🏆':'trophy','🔒':'lock','🔓':'lock','🔍':'search','💎':'gem','💠':'gem','🎟':'tag','📦':'box','📊':'chart','🛡':'shield','🎮':'pad','🥇':'medal','🥈':'medal','🥉':'medal','🏅':'medal','＋':'plus','➕':'plus','⚙':'gear','👥':'users','🔗':'link','⛶':'full','📡':'radio','🏠':'home','🔁':'repeat','🔀':'repeat','💬':'chat','🌎':'globe','😎':'user','🔔':'bell','🧾':'receipt','🎨':'palette','✨':'spark','📣':'mega','❓':'help','📘':'book','📷':'camera','📸':'camera','⚔':'swords','💳':'receipt','👑':'crown','🎯':'target','🔥':'flame','🪖':'shield','🎖':'medal','✓':'check','✅':'check','✕':'x','❌':'x','✏':'edit','🖼':'image','📅':'calendar','📐':'type','⭐':'star','★':'star','🎁':'gift','💰':'money','🎵':'music','▶':'play','🐉':'flame','🌙':'moon','❄':'spark','🌸':'spark','✦':'spark','🎒':'bag','🎉':'gift','🛠':'gear','👁':'eye','✂':'crop','⭕':'ring','🎙':'mic','♥':'heart','➖':'x','🗑':'trash','📈':'chart','🌈':'medal','🚀':'gift','🪪':'user','🔫':'target','🦊':'user','ℹ':'help','🗺':'full'};
const RX = new RegExp('(' + Object.keys(M).join('|') + '|[\\u{1F1E6}-\\u{1F1FF}])\\uFE0F?', 'gu');
const SKIP = 'script,style,textarea,input,svg,#chatList p,#cmList p,.ros-slot,.rs-p,#pfBioView,#admin-suggestions,#toast';
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + n); s.append(u); return s; };
function fix(node) {
  const p = node.parentElement, t = node.nodeValue; RX.lastIndex = 0;
  if (!p || !RX.test(t) || p.closest(SKIP)) return;
  RX.lastIndex = 0;
  if (p.tagName === 'OPTION') { if (!p.hasAttribute('value')) p.value = p.value; const c = t.replace(RX, '').trimStart(); if (c !== t) node.nodeValue = c; return; }
  const parts = []; let at = 0, m;
  while ((m = RX.exec(t))) { parts.push(t.slice(at, m.index)); if (M[m[1]]) parts.push(icon(M[m[1]])); at = RX.lastIndex; }
  parts.push(t.slice(at)); node.replaceWith(...parts.filter(x => x !== ''));
}
function walk(root) {
  if (root.nodeType === 3) return fix(root);
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), all = []; while (w.nextNode()) all.push(w.currentNode); all.forEach(fix);
}
export function startIcons() {
walk(document.body);
new MutationObserver(list => list.forEach(r => r.type === 'characterData' ? fix(r.target) : r.addedNodes.forEach(walk))).observe(document.body, { childList:true, subtree:true, characterData:true });
}
