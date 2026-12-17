import { h } from '../core/dom.js';
/* Carrusel de juegos del inicio (misma estructura y comportamiento que la maqueta) */
const PAL = [['#6d28d9', '#2563eb'], ['#be123c', '#7c3aed'], ['#0e7490', '#4338ca'], ['#b45309', '#be123c'], ['#15803d', '#0e7490'], ['#9333ea', '#db2777'], ['#1d4ed8', '#0891b2'], ['#c2410c', '#7e22ce']];

export function mountCarousel(root, slides) {
  const track = root.querySelector('.c-track'), dots = root.querySelector('.c-dots');
  let ci = 0, timer, hover = false, held = false, sx = null;
  track.replaceChildren(); dots.replaceChildren();
  slides.forEach((s, i) => {
    const slide = h('div', { class: 'cs' }), p = PAL[i % PAL.length];
    slide.style.setProperty('--g1', p[0]); slide.style.setProperty('--g2', p[1]);
    /* la imagen de fondo se baja recién cuando la diapositiva está por verse (ver load) */
    if (s.image) { slide.classList.add('has-img'); slide.dataset.img = 'url("' + new URL(s.image, location.href).href.replace(/"/g, '%22') + '")'; if (s.pos) slide.style.setProperty('--pos', s.pos); }
    const copy = h('div', { class: 'cs-copy' }, h('span', { class: 'badge blue' }, s.kicker), h('h2', null, s.title), h('p', null, s.text),
      h('button', { type: 'button', class: 'btn btn-primary', onclick: s.onClick }, s.cta));
    const art = h('div', { class: 'cs-art' }, s.logo ? h('img', { src: s.logo, alt: s.title, loading: i ? 'lazy' : 'eager', decoding: 'async' }) : s.icon);
    slide.append(copy, art); track.append(slide);
    dots.append(h('button', { type: 'button', class: 'c-dot', 'aria-label': 'Banner ' + (i + 1), onclick: () => show(i, true) }));
  });
  function load(k) { const el = track.children[k]; if (el && el.dataset.img) { el.style.setProperty('--img', el.dataset.img); delete el.dataset.img; } }
  function show(i, user) {
    const n = slides.length; if (!n) return; ci = (i + n) % n;
    track.style.transform = 'translateX(-' + ci * 100 + '%)';
    [ci, (ci + 1) % n, (ci - 1 + n) % n].forEach(load);
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k === ci));
    if (user) restart();
  }
  function restart() {
    clearInterval(timer);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer = setInterval(() => { if (!document.hidden && !hover && !held) show(ci + 1); }, 30000);
  }
  if (!root.dataset.wired) {
    root.dataset.wired = '1';
    root.querySelector('.prev').addEventListener('click', () => show(ci - 1, true));
    root.querySelector('.next').addEventListener('click', () => show(ci + 1, true));
    root.addEventListener('mouseenter', () => { hover = true; }); root.addEventListener('mouseleave', () => { hover = false; });
    root.addEventListener('pointerdown', e => { if (e.target.closest('.c-nav,.c-dot,.btn')) return; held = true; sx = e.clientX; });
    root.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; held = false; sx = null; if (Math.abs(dx) > 50) show(ci + (dx < 0 ? 1 : -1), true); });
    ['pointercancel', 'pointerleave'].forEach(t => root.addEventListener(t, () => { held = false; sx = null; }));
  }
  show(0); restart();
}
