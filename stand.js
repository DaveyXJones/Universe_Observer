// Standing on Mars: you are in the middle of an all-around picture that a rover took, and look about by dragging.
// Every row of the picture is a height above or below the horizon and every column a direction, so it is laid on the inside of a ball.
import { THREE, texture, forget } from './world.js';
import { VIEWS } from './views.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), RAD = Math.PI / 180, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), turn = d => ((d + 180) % 360 + 360) % 360 - 180;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, TOP = 24, LOW = 90, WIDE = 3840, PAD = 8;
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; }

let gl, root, pane, scene, cam, balls = [], V = null, id = null, open = false, out = () => {}, bare = false, last = 0, dirty = true, W = 0, H = 0, chosen = -1, move = null;
const v = { az: 0, up: 0, f: 400, va: 0, vu: 0 }, box = { x: 0, y: 0, w: 1, h: 1 }, F = new Map(); let grab = null, tapAt = 0;

/** Part of the ball, from one direction to another. pad: dots the picture carries on past its edges, so two halves meet without a line. */
function ball(from, to, pad, wide, r) {
  const across = Math.round((to - from) / 3), ups = [90, 57, TOP]; for (let i = 1; i <= 38; i++) ups.push(TOP - i * 3); const pos = [], uv = [], idx = [], n = across + 1;
  for (const e of ups) for (let i = 0; i <= across; i++) { const t = i / across, a = (from + (to - from) * t) * RAD, c = Math.cos(e * RAD); pos.push(r * c * Math.sin(a), r * Math.sin(e * RAD), -r * c * Math.cos(a)); uv.push((pad + t * wide) / (wide + 2 * pad), 1 - Math.max(0, TOP - e) / (TOP + LOW)); }
  for (let j = 0; j < ups.length - 1; j++) for (let i = 0; i < across; i++) { const o = j * n + i; idx.push(o, o + 1, o + n + 1, o, o + n + 1, o + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, opacity: 0 })); m.visible = false; m.frustumCulled = false; m.renderOrder = 10 - r; return m;
}
function build() {
  root = $('stand'); pane = el('div', { id: 'sView', tabIndex: 0, role: 'img' });
  root.append(pane, el('header', {}, el('button', { type: 'button', id: 'sBack' }), el('button', { type: 'button', id: 'sTuck', className: 'tuck' })), el('section', { id: 'sFoot' }));
  $('sBack').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span></span>'; $('sBack').onclick = back; $('sTuck').innerHTML = $('tuck').innerHTML; $('sTuck').onclick = () => tuck(!bare);
  $('sFoot').innerHTML = '<div id="sWords" aria-live="polite"><h2 id="sHead"></h2><p id="sText"></p><p id="sBy"></p></div><div id="sSpots" role="group" aria-label="Look at"></div>';
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, .1, 50); balls = [ball(0, 360, 0, 1536, 3), ball(0, 180, PAD, WIDE, 2), ball(180, 360, PAD, WIDE, 2)]; scene.add(...balls);
  pane.addEventListener('pointerdown', down); pane.addEventListener('pointermove', slide); for (const n of ['pointerup', 'pointercancel']) pane.addEventListener(n, lift); pane.addEventListener('contextmenu', e => e.preventDefault()); pane.addEventListener('gesturestart', e => e.preventDefault());
  pane.addEventListener('wheel', e => { e.preventDefault(); move = null; zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 24 : 1) * (e.ctrlKey ? .009 : .0016), -.5, .5)), e.clientX, e.clientY); }, { passive: false }); root.addEventListener('keydown', e => { if (!e.target.closest('button,a')) keys(e); }); root.tabIndex = -1;
  addEventListener('keydown', e => { if (open && e.key === 'Escape') { e.preventDefault(); bare ? tuck(false) : back(); } }); addEventListener('resize', () => { if (open) fit(); }); new ResizeObserver(() => { if (open) fit(); }).observe($('sFoot'));
}
/** Opens the view at one place. from: what the way back is called. */
export function start(renderer, which, from, quiet, leave) {
  gl = renderer; out = leave; id = which; V = VIEWS[which]; if (!root) build(); open = true; root.hidden = false; document.body.classList.add('stood'); $('sBack').lastChild.textContent = from; chosen = -1; F.clear();
  $('sSpots').replaceChildren(...V.spots.map((s, i) => { const b = el('button', { type: 'button' }, s[0]); b.onclick = () => face(i); return b; })); root.querySelectorAll('.spot').forEach(e => e.remove());
  for (const s of V.spots) { const t = el('b', { className: 'spot' }, s[0]); root.insertBefore(t, pane.nextSibling); s.tag = t; s.w = t.offsetWidth; s.on = null; }
  tuck(quiet); tell(); fit(); v.f = f0(); v.va = v.vu = 0; const [a, u] = V.look; Object.assign(v, { az: a - (still ? 0 : 34), up: u }); move = still ? null : { t: 0, T: 3.2, az: v.az, up: u, f: v.f, az1: a, up1: u, f1: v.f };
  for (const m of balls) { m.visible = false; m.material.opacity = 0; m.material.map?.dispose(); m.material.map = null; } $('sView').classList.add('wait');
  const file = V.file, big = gl.capabilities.maxTextureSize >= WIDE + 2 * PAD ? ['0', '1'] : [];
  bring(0, `s/${file}-s.webp`, which).then(ok => { if (!ok && open && id === which) $('sText').textContent = 'This picture did not arrive. Check the connection and try again.'; }).then(() => Promise.all(big.map((k, i) => bring(i + 1, `s/${file}-${k}.webp`, which))));
  last = performance.now(); requestAnimationFrame(loop); root.focus({ preventScroll: true });
}
async function bring(i, url, which) {
  try { const t = await texture(url, { wrap: !i, mips: true, aniso: 4 }); forget(url); if (!open || id !== which) { t.dispose(); return true; } const m = balls[i]; m.material.map = t; m.material.needsUpdate = true; m.visible = true; m.shown = 0; if (!i) $('sView').classList.remove('wait'); dirty = true; return true; } catch { return false; }
}
export function stop() { if (!open) return; open = false; root.hidden = true; document.body.classList.remove('stood'); for (const m of balls) { m.visible = false; m.material.map?.dispose(); m.material.map = null; } }
export const playing = () => open && id;
function back() { stop(); out(bare); }
function tuck(on) { bare = !!on; root.classList.toggle('bare', bare); const b = $('sTuck'); b.lastChild.textContent = bare ? 'Show text' : 'Hide text'; b.setAttribute('aria-label', b.lastChild.textContent); b.setAttribute('aria-pressed', bare); if (W) fit(); dirty = true; }
function tell() {
  const s = V.spots[chosen]; $('sHead').textContent = s ? s[0] : V.name; $('sText').textContent = s ? s[3] : V.text; $('sBy').replaceChildren(`${V.by}. Credit: ${V.credit}. `, el('a', { href: V.url, target: '_blank', rel: 'noopener' }, 'Where it came from')); $('sBy').hidden = !!s; $('sWords').scrollTop = 0;
  [...$('sSpots').children].forEach((b, i) => b.setAttribute('aria-pressed', i === chosen)); pane.setAttribute('aria-label', `${V.name}, all around. ${V.text} Arrow keys turn, plus and minus zoom.`); dirty = true;
}
/** Turns to one of the named things; the same button again goes back to the start. */
function face(i) {
  chosen = i === chosen ? -1 : i; tell(); fit(); const s = V.spots[chosen], [a, u] = s ? [s[1], Math.max(s[2], V.rest ?? -90)] : V.look, f1 = s ? clamp(f0() * (s[4] || (s[0] === 'Meteorites' || s[0] === 'Home Plate' || s[0] === 'Sojourner' ? 3 : 1.35)), fMin(), fMax()) : f0(), d = turn(a - v.az); v.va = v.vu = 0;
  if (still) { v.az += d; v.up = u; v.f = f1; hold(); } else move = { t: 0, T: .8 + Math.abs(d) / 110, az: v.az, up: v.up, f: v.f, az1: v.az + d, up1: u, f1 }; const b = $('sSpots').children[i], p = b.parentElement; p.scrollTo({ left: b.offsetLeft - p.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2, behavior: still ? 'auto' : 'smooth' });
}

const f0 = () => Math.max(box.h / 2 / Math.tan(37 * RAD), box.w / 2 / Math.tan(44 * RAD)), fMin = () => f0() * .72, fMax = () => Math.max(f0() * 2, WIDE / Math.PI * 1.7);
function fit() { // the picture is centered on the part of the screen the words leave free
  W = innerWidth; H = innerHeight; const f = $('sFoot').getBoundingClientRect(), side = f.top < 80 && f.width < W * .7, was = f0(); Object.assign(box, bare ? { x: 0, y: 0, w: W, h: H } : side ? { x: f.right, y: 0, w: W - f.right, h: H } : { x: 0, y: 44, w: W, h: Math.max(140, f.top - 34) }); if (was > 1 && v.f) { v.f *= f0() / was; if (move) { move.f *= f0() / was; move.f1 *= f0() / was; } } v.f = clamp(v.f, fMin(), fMax()); dirty = true;
}
function hold() { v.up = clamp(v.up, V.low, 34); v.f = clamp(v.f, fMin(), fMax()); if (v.az > 720 || v.az < -720) v.az %= 360; }
const cx = () => box.x + box.w / 2, cy = () => box.y + box.h / 2;
/** Which way a dot on the screen looks: how far to the side and up from the middle, in degrees. */
function off(x, y) { const X = (x - cx()) / v.f, Y = (cy() - y) / v.f, e = v.up * RAD, a = Math.atan2(X, Math.cos(e) - Y * Math.sin(e)) / RAD, u = Math.atan2(Y * Math.cos(e) + Math.sin(e), Math.hypot(X, Math.cos(e) - Y * Math.sin(e))) / RAD; return [a, u]; }
function drag(x0, y0, x1, y1) { const a = off(x0, y0), b = off(x1, y1); let d = turn(a[0] - b[0]); const lim = Math.abs(x1 - x0) / v.f / RAD * 2.2 + .02; d = clamp(d, -lim, lim); const u = a[1] - b[1]; v.az += d; v.up += clamp(u, -20, 20); hold(); dirty = true; return [d, u]; }
function zoom(k, x, y) { const a = off(x, y); v.f = clamp(v.f * k, fMin(), fMax()); const b = off(x, y); v.az += clamp(turn(a[0] - b[0]), -15, 15); v.up += clamp(a[1] - b[1], -15, 15); hold(); dirty = true; }
const mid = () => { const [a, b] = [...F.values()]; return b ? { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) } : { x: a[0], y: a[1], d: 0 }; };
function down(e) { if (e.button > 0 || F.size > 1) return; try { pane.setPointerCapture(e.pointerId); } catch { /* a finger already gone */ } F.set(e.pointerId, [e.clientX, e.clientY]); move = null; v.va = v.vu = 0; const m = mid(); grab = { ...m, t: performance.now(), x0: grab && F.size > 1 ? grab.x0 : m.x, y0: grab && F.size > 1 ? grab.y0 : m.y, t0: performance.now(), far: F.size > 1 }; }
function slide(e) {
  if (!F.has(e.pointerId)) return; F.set(e.pointerId, [e.clientX, e.clientY]); const m = mid(), t = performance.now(), dt = Math.max(.004, (t - grab.t) / 1000); if (!grab.far && Math.hypot(m.x - grab.x0, m.y - grab.y0) > 7) grab.far = true; if (!grab.far) return;
  const [a, u] = drag(grab.x, grab.y, m.x, m.y); if (F.size < 2) { v.va = v.va * .6 + a / dt * .4; v.vu = v.vu * .6 + u / dt * .4; } else if (grab.d > 0 && m.d > 0) zoom(m.d / grab.d, m.x, m.y); Object.assign(grab, m, { t });
}
function lift(e) {
  if (!F.delete(e.pointerId)) return; if (F.size) { Object.assign(grab, mid(), { t: performance.now() }); v.va = v.vu = 0; return; } const t = performance.now(); if (t - grab.t > 90 || still) v.va = v.vu = 0; v.va = clamp(v.va, -260, 260); v.vu = clamp(v.vu, -160, 160);
  if (!grab.far && t - grab.t0 < 400 && e.type === 'pointerup') {
    const hit = V.spots.findIndex(s => s.on && !bare && e.clientX > s.x - 12 && e.clientX < s.x + s.w + 14 && e.clientY > s.y - 14 && e.clientY < s.y + 34); if (hit >= 0) { if (hit !== chosen) face(hit); tapAt = 0; return; }
    if (t - tapAt < 330) { const big = v.f > f0() * 1.7, f1 = big ? f0() : clamp(v.f * 2.4, fMin(), fMax()), [a, u] = off(e.clientX, e.clientY); move = { t: 0, T: still ? .01 : .5, az: v.az, up: v.up, f: v.f, az1: v.az + (big ? 0 : a), up1: big ? v.up : u, f1 }; tapAt = 0; } else tapAt = t;
  }
}
function keys(e) { const k = e.key, s = v.f / f0(), d = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[k]; if (d) { move = null; v.az += d[0] / s; v.up += d[1] / s; hold(); dirty = true; } else if (k === '+' || k === '=') zoom(1.25, cx(), cy()); else if (k === '-' || k === '_') zoom(.8, cx(), cy()); else if (k === 'h') tuck(!bare); else return; e.preventDefault(); }

const P = new THREE.Vector3();
export function tick(dt) {
  if (move) { const m = move; m.t += dt; const e = ease(m.t / m.T); v.az = m.az + (m.az1 - m.az) * e; v.up = m.up + (m.up1 - m.up) * e; v.f = Math.exp(Math.log(m.f) + (Math.log(m.f1) - Math.log(m.f)) * e); hold(); if (m.t >= m.T) move = null; dirty = true; }
  else if (!F.size && (Math.abs(v.va) > .4 || Math.abs(v.vu) > .4)) { v.az += v.va * dt; v.up += v.vu * dt; const k = Math.exp(-dt * 3.2); v.va *= k; v.vu *= k; hold(); dirty = true; }
  for (const m of balls) if (m.visible && m.shown < 1) { m.shown = still ? 1 : Math.min(1, m.shown + dt / (m === balls[0] ? .7 : .5)); m.material.opacity = ease(m.shown); dirty = true; }
  if (!dirty) return; dirty = false;
  cam.fov = 2 * Math.atan(H / 2 / v.f) / RAD; cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - cx(), H / 2 - cy(), W, H); const a = v.az * RAD, u = v.up * RAD; cam.lookAt(Math.cos(u) * Math.sin(a), Math.sin(u), -Math.cos(u) * Math.cos(a)); cam.updateMatrixWorld(); gl.render(scene, cam);
  const foot = $('sFoot').getBoundingClientRect(), taken = [];
  V.spots.forEach((s, i) => { // the names, each beside the thing it is about
    const p = s[1] * RAD, q = s[2] * RAD; P.set(Math.cos(q) * Math.sin(p), Math.sin(q), -Math.cos(q) * Math.cos(p)); const ahead = P.dot(cam.getWorldDirection(new THREE.Vector3())) > .1; P.project(cam); const px = (P.x + 1) / 2 * W, py = (1 - P.y) / 2 * H, flip = px + s.w > W - 6; const x = Math.round(flip ? px + 7 - s.w : px - 7), y = Math.round(py - 10);
    let on = ahead && !bare && px > 4 && px < W - 4 && py > 52 && (foot.top < 80 ? px > foot.right + 4 && py < H - 14 : py < foot.top - 6); if (on) { const r = [x, y, x + s.w, y + 20]; if (taken.some(k => r[0] < k[2] + 6 && r[2] > k[0] - 6 && r[1] < k[3] + 2 && r[3] > k[1] - 2)) on = false; else taken.push(r); }
    s.x = x; s.y = y; if (on) s.tag.style.transform = `translate(${x}px,${y}px)`; if (on !== s.on) { s.on = on; s.tag.style.opacity = on ? 1 : 0; } if (flip !== s.flip) { s.flip = flip; s.tag.classList.toggle('back', flip); } s.tag.classList.toggle('now', i === chosen);
  });
}
function loop(now) { if (!open) return; requestAnimationFrame(loop); if (document.hidden) { last = now; return; } tick(Math.min(.1, (now - last) / 1000 || 0)); last = now; }
export const state = () => ({ id, az: ((v.az % 360) + 360) % 360, up: v.up, f: v.f, f0: f0(), fMax: fMax(), chosen, bare, moving: !!move, box: { ...box }, loaded: balls.map(m => !!m.material.map && m.shown), tags: V?.spots.map(s => ({ name: s[0], on: s.on, x: s.x, y: s.y, w: s.w })), off });
export { fit };
