// The photograph viewer: swipe for the next, pinch to look closer.
import { PHOTOS } from './places.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let list = [], game = null, at = 0, z = 1, x = 0, y = 0, ready = false; const F = new Map();
const put = soft => { const s = $('shot'); s.style.transition = soft ? 'transform .25s, opacity .25s' : 'opacity .25s'; s.style.transform = `translate(${x}px,${y}px) scale(${z})`; };
function hold() { const r = $('stage'), mx = r.clientWidth * (z - 1) / 2, my = r.clientHeight * (z - 1) / 2; x = clamp(x, -mx, mx); y = clamp(y, -my, my); }
/** A photo by its name, or one that brings its own words: [title, text, who and when, credit, page, file]. */
const shotOf = x => Array.isArray(x) ? x : [...PHOTOS[x], `p/${x}.webp`];
function show(i) {
  at = (i + list.length) % list.length; const p = shotOf(list[at]), im = $('shot'); z = 1; x = y = 0; put();
  im.style.opacity = 0; im.onload = () => { im.style.opacity = 1; }; im.onerror = () => { $('photoText').textContent = 'This picture did not arrive. Check the connection and try again.'; }; im.src = p[5]; im.alt = game?.ask ? 'The photo you are looking for' : p[0]; $('photoTop').replaceChildren(...(game?.top || [])); $('photoEnd').replaceChildren(...(game?.end || []));
  $('photoTitle').textContent = p[0]; $('photoText').textContent = p[1]; $('photoBy').textContent = p[2];
  const from = $('photoFrom'); from.replaceChildren('Credit: ' + p[3] + '. ', ...(p[4] ? [Object.assign(document.createElement('a'), { href: p[4], target: '_blank', rel: 'noopener', textContent: 'Where it came from' })] : []));
  if (game?.ask) { $('photoTitle').textContent = game.ask; for (const id of ['photoText', 'photoBy', 'photoFrom']) $(id).textContent = ''; } // a hunt doesn't give the answer away
  $('legend').scrollTop = 0; const many = list.length > 1; $('photoBack').hidden = $('photoNext').hidden = !many; $('photoCount').textContent = many ? `${at + 1} of ${list.length}` : '';
  if (many) new Image().src = shotOf(list[(at + 1) % list.length])[5];
}
/** hunt: what the photo hunt adds, either a question in place of the words, or what goes above and below them. */
export function openPhoto(l, i = 0, hunt = null) { list = l; game = hunt; if (!ready) setup(); show(i); if (!$('photo').open) $('photo').showModal(); }
export const shutPhoto = () => $('photo').close();
function setup() {
  ready = true; const S = $('stage'), D = $('photo'); let start = null, gap = 0, tap = 0;
  $('photoShut').onclick = () => D.close(); $('photoBack').onclick = () => show(at - 1); $('photoNext').onclick = () => show(at + 1);
  D.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
  const zoom = (k, cx, cy) => { const r = S.getBoundingClientRect(), px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2, n = clamp(z * k, 1, 6); x = px - (px - x) * n / z; y = py - (py - y) * n / z; z = n; hold(); };
  S.addEventListener('pointerdown', e => { try { S.setPointerCapture(e.pointerId); } catch { /* already gone */ } F.set(e.pointerId, [e.clientX, e.clientY]); if (F.size === 1) start = { x: e.clientX, y: e.clientY, ox: x, oy: y, t: performance.now(), many: false }; else { start.many = true; const [a, b] = [...F.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  S.addEventListener('pointermove', e => {
    if (!F.has(e.pointerId)) return; const was = F.get(e.pointerId); F.set(e.pointerId, [e.clientX, e.clientY]);
    if (F.size > 1) { const [a, b] = [...F.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; put(); }
    else if (z > 1.01) { x += e.clientX - was[0]; y += e.clientY - was[1]; hold(); put(); } else if (!start.many) { x = e.clientX - start.x; y = 0; put(); }
  });
  const up = e => {
    if (!F.delete(e.pointerId) || F.size) return; const dx = e.clientX - start.x, dt = performance.now() - start.t;
    if (z <= 1.01) { const go = !start.many && list.length > 1 && (Math.abs(dx) > 70 || Math.abs(dx) > 25 && dt < 260); x = y = 0; z = 1; if (go) return show(at + (dx < 0 ? 1 : -1)); put(true); }
    if (!start.many && Math.abs(dx) < 8 && dt < 300) { const n = performance.now(); if (n - tap < 330) { if (z > 1.01) { z = 1; x = y = 0; } else zoom(2.5, e.clientX, e.clientY); put(true); tap = 0; } else tap = n; }
  };
  S.addEventListener('pointerup', up); S.addEventListener('pointercancel', up);
  S.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY * (e.ctrlKey ? .01 : .002), -.5, .5)), e.clientX, e.clientY); put(); }, { passive: false });
}
