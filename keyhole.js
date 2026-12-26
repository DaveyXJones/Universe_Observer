// The keyholes: small spots near Earth where our pull would have bent Apophis onto a path that comes back to hit us.
// The board is the plane facing Apophis as it comes in on April 13, 2029. Its places are aiming points, before Earth's pull bends the path. Kilometres; x across, y along the line where only the timing changes.
import * as O from './orbits.js';
import { BODIES } from './data.js';
import { pic } from './thumbs.js';
import ROWS from './keydata.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), num = (x, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d });
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, MI = 1 / 1.609344, EARTH = BODIES.find(b => b.id === 'earth');
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; }
const far = km => { const m = Math.abs(km) * MI; return m >= 1e6 ? num(m / 1e6, 1) + ' million miles' : m >= 1e4 ? num(Math.round(m / 1000) * 1000) + ' miles' : m >= 20 ? num(Number(m.toPrecision(m < 100 ? 2 : 3))) + ' miles' : m >= .95 ? num(m, 1) + ' miles' : num(Number((m * 5280).toPrecision(2))) + ' feet'; };
const farKm = km => { km = Math.abs(km); return km >= 1e6 ? num(km / 1e6, 1) + ' million km' : km >= 10 ? num(Number(km.toPrecision(3))) + ' km' : km >= 1 ? num(km, 1) + ' km' : num(Number((km * 1000).toPrecision(2))) + ' m'; };

// Real: JPL solution 220 for April 13, 2029. Keyholes: found by this page's own runs; the 2013 study by Farnocchia and others has them 15 and 5 km away from here, 616 and 2.25 metres wide.
const REAL = [9474.5, 47362.2], SURE = 3.4, HIT = 13780, SATS = 52550, T29 = 2462240.4071, T36 = 2464796.8737, SEC = 28.17; // SEC: km the aim moves for each second Apophis is early or late
const HOLES = { 2036: { dy: -1231.56, wide: .608, color: '#ff8d7c', name: '2036 keyhole' }, 2068: { dy: 90, wide: .00225, color: '#c8a4ff', name: '2068 keyhole' } };
const MID = 24166; for (const h of Object.values(HOLES)) h.R = Math.hypot(REAL[0], REAL[1] + h.dy - MID); // each keyhole is a sliver of a circle: the aims that give Apophis one exact length of year
const LOW = ROWS[0][0], TOP = ROWS.at(-1)[0];
function row(x) { let i = 0; while (i < ROWS.length - 2 && ROWS[i + 1][0] <= x) i++; const a = ROWS[i], b = ROWS[i + 1], t = (x - a[0]) / (b[0] - a[0]); return a.map((v, k) => lerp(v, b[k], t)); }
/** What an aim leads to. */
export function outcome(x) {
  const r = row(x), off = x - HOLES[2036].dy, near = Math.abs(off) < 20, miss = near ? Math.hypot(2200, off * 37900 * (off > 0 ? 1 : .985)) : r[8] * 1e6; // close to the keyhole the miss grows by 24 miles for every yard
  return { x, a: r[1], el: [0, r[1] * (1 - r[2]), r[2], r[3], r[4], r[5], r[6]], year: 365.25636 * r[1] ** 1.5, lead: near && Math.abs(off) < 1.5 ? off * .0143 : r[7], miss, hit: Math.abs(off) < HOLES[2036].wide / 2 };
}

const STEPS = [
  { id: 'pass', tab: 'The pass', head: 'Where Apophis is aimed', text: 'You are riding in with Apophis on April 13, 2029, looking ahead at Earth. Anything aimed inside the red ring gets pulled in and hits. Apophis is aimed at the orange dot, well outside.', see: () => [[0, 21500], 74000, 118000] },
  { id: 'k36', tab: '2036', head: 'The keyhole for 2036', text: 'If Apophis went exactly through this red line, Earth’s pull would bend it onto a path that hits us on April 13, 2036. The line is thousands of miles long but only about 2,000 feet wide. Apophis misses it by 44 seconds.', see: () => [[REAL[0] - 60, REAL[1] - 600], 1500, 2150] },
  { id: 'k68', tab: '2068', head: 'The keyhole for 2068', text: 'This one worried people the longest. It was only about 7 feet wide, and Apophis misses it by about 55 miles, or 3 seconds. Radar settled it in March 2021: no hit for at least 100 years.', first: () => [[REAL[0] - 4, REAL[1] + 45], 105, 150], see: () => [[REAL[0], REAL[1] + 90], .0062, .0066] },
  { id: 'if', tab: 'What if', head: 'What if it were aimed elsewhere?', text: 'Drag the ring up or down, then watch seven years go by. Can you get it through the keyhole? You will have to zoom in.', see: () => [[REAL[0] - 60, REAL[1] - 780], 1700, 2700] },
];

let root, cv, c, W = 0, H = 0, R = 1, open = false, dirty = true, last = 0, out = () => {}, bare = false, step = 0, x = 0, phase = 'aim', run = null, pics = {}, auto = null;
const view = { wide: false }, v = { x: 0, y: 21500, k: .004 }, box = { x: 0, y: 0, w: 1, h: 1 }; let move = null;

function build() {
  root = $('key'); cv = el('canvas', { id: 'board', tabIndex: 0, role: 'img' }); c = cv.getContext('2d');
  root.append(cv, el('header', {}, el('button', { type: 'button', id: 'kBack' }), el('button', { type: 'button', id: 'kTuck', className: 'tuck' })), el('p', { id: 'kNot' }, 'What if, not real'), el('section', { id: 'kFoot' }));
  $('kBack').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Apophis</span>'; $('kBack').onclick = back; $('kTuck').innerHTML = $('tuck').innerHTML; $('kTuck').onclick = () => tuck(!bare); tuck(false);
  $('kFoot').innerHTML = '<h2 id="kHead"></h2><p id="kText"></p><div id="kRead"></div><label id="kZoom"><span>Zoom</span><input type="range" min="0" max="1" step="any" aria-label="Zoom"></label><div id="kRow"><div id="kTabs" role="group" aria-label="Parts"></div><button type="button" id="kShow" hidden>Show me</button><button type="button" id="kGo" hidden></button></div>';
  $('kTabs').replaceChildren(...STEPS.map((s, i) => { const b = el('button', { type: 'button' }, s.tab); b.dataset.id = s.id; b.onclick = () => to(i); return b; }));
  $('kZoom').querySelector('input').oninput = e => { move = null; auto = null; const k = kOf(e.target.valueAsNumber); zoomTo(k, hold()); };
  $('kGo').onclick = () => phase === 'aim' ? watch() : again(); $('kShow').onclick = thread;
  for (const id of ['earth', 'apophis', 'sun']) { const i = new Image(); i.onload = () => { dirty = true; }; i.src = pic(`maps/thumb-${id}.webp`); pics[id] = i; }
  cv.addEventListener('pointerdown', grab); cv.addEventListener('pointermove', drag); for (const e of ['pointerup', 'pointercancel']) cv.addEventListener(e, drop); cv.addEventListener('wheel', e => { e.preventDefault(); if (phase !== 'aim') return; move = null; const p = [e.offsetX, e.offsetY]; zoomTo(v.k * Math.exp(-e.deltaY * .0016), S(1) ? hold() : p); }, { passive: false }); cv.addEventListener('keydown', keys);
  addEventListener('keydown', e => { if (open && e.key === 'Escape') { e.preventDefault(); bare ? tuck(false) : back(); } }); addEventListener('resize', () => { if (open) fit(); }); new ResizeObserver(() => { if (open) fit(); }).observe($('kFoot'));
}
const S = () => STEPS[step].id === 'if';
export function start(leave) { out = leave; if (!root) build(); open = true; root.hidden = false; document.body.classList.add('keyed'); x = 0; phase = 'aim'; run = null; step = 0; Object.assign(v, { x: 0, y: 21500, k: 1e-9 }); fit(); to(0, true); last = performance.now(); requestAnimationFrame(loop); root.tabIndex = -1; root.focus({ preventScroll: true }); }
export function stop() { open = false; if (root) root.hidden = true; document.body.classList.remove('keyed'); }
export const playing = () => open;
function back() { stop(); out(); }
function tuck(on) { bare = on; root.classList.toggle('bare', on); const b = $('kTuck'); b.lastChild.textContent = on ? 'Show text' : 'Hide text'; b.setAttribute('aria-label', b.lastChild.textContent); b.setAttribute('aria-pressed', on); if (W) { tell(); fit(); } dirty = true; }

function to(i, quick) { // one of the four parts
  step = i; phase = 'aim'; run = null; auto = null; root.dataset.step = STEPS[i].id; if (!S()) x = 0; tell(); fit(); const s = STEPS[i]; if (s.first && !quick && !still) { glide(s.first(), 1.5, () => { if (STEPS[step] === s) setTimeout(() => { if (STEPS[step] === s && !move && !touched) glide(s.see(), 3.6); }, 1500); }); touched = false; } else glide(s.see(), quick || still ? 0 : 1.6);
}
let touched = false;
const fitK = ([, w, h]) => Math.min(box.w / w, box.h / h);
function glide(see, T, then) { const k1 = fitK(see), [tx, ty] = see[0]; if (!T) { Object.assign(v, { x: tx, y: ty, k: k1 }); move = null; dirty = true; then?.(); return; } move = { t: 0, T, x0: v.x, y0: v.y, k0: v.k, x1: tx, y1: ty, k1, see, then }; }
const kMin = () => fitK(STEPS[0].see()) * .8, kMax = () => box.h / .004, kOf = s => Math.exp(lerp(Math.log(kMin()), Math.log(kMax()), s)), sOf = k => clamp(Math.log(k / kMin()) / Math.log(kMax() / kMin()), 0, 1);
const X = a => box.x + box.w / 2 + (a - v.x) * v.k, Y = b => box.y + box.h / 2 - (b - v.y) * v.k;
const hold = () => { const q = [X(REAL[0]), Y(REAL[1] + x)]; return S() && q[0] > box.x && q[0] < box.x + box.w && q[1] > box.y && q[1] < box.y + box.h ? q : [box.x + box.w / 2, box.y + box.h / 2]; }; // zooming keeps the ring where it is
function zoomTo(k, [px, py]) { k = clamp(k, kMin(), kMax()); const a = v.x + (px - box.x - box.w / 2) / v.k, b = v.y - (py - box.y - box.h / 2) / v.k; v.k = k; v.x = a - (px - box.x - box.w / 2) / k; v.y = b + (py - box.y - box.h / 2) / k; touched = true; dirty = true; }
function fit() {
  const r = Math.min(devicePixelRatio || 1, 2); if (W !== innerWidth || H !== innerHeight || R !== r) { W = innerWidth; H = innerHeight; R = r; cv.width = W * R; cv.height = H * R; }
  const f = $('kFoot').getBoundingClientRect(), wide = f.top < 80 && f.width < W * .7, left = bare ? 0 : f.right; view.wide = wide; const old = { ...box }; Object.assign(box, wide ? { x: left, y: 48, w: W - left, h: H - 56 } : { x: 0, y: 48, w: W, h: Math.max(120, f.top - 48 + (bare ? 8 : 10)) }); if (old.h > 1 && !move && v.k > 1e-6 && (old.h !== box.h || old.w !== box.w)) v.k *= Math.min(box.w / old.w, box.h / old.h) ** .999; if (move) move.k1 = fitK(move.see); dirty = true;
}
const days = d => { const a = Math.abs(d); return a >= 1.5 ? num(a, a < 10 ? 1 : 0) + ' days' : a >= 1 / 24 * 1.5 ? num(a * 24, a < .4 ? 1 : 0) + ' hours' : num(a * 1440, 0) + ' minutes'; };
function tell() { // the words and figures under the board
  const s = STEPS[step], o = outcome(x); for (const b of $('kTabs').children) b.setAttribute('aria-pressed', b.dataset.id === s.id); $('kNot').hidden = !S(); $('kZoom').hidden = !S() || phase !== 'aim'; $('kGo').hidden = !S(); $('kShow').hidden = !S() || phase !== 'aim'; $('kGo').textContent = phase === 'aim' ? 'Watch 7 years' : 'Aim again'; $('kGo').disabled = false;
  let head = s.head, text = s.text; const over = phase === 'done';
  if (over) {
    head = o.hit ? 'Hit. That was the keyhole.' : `Missed by ${far(o.miss)}`;
    text = o.hit ? `Aimed ${far(HOLES[2036].dy)} nearer to Earth in 2029, it would be back on April 13, 2036. The real Apophis goes nowhere near this spot, and JPL knows where it goes to within about 2 miles.` : x === 0 ? `This is the real aim. Six trips of ${num(o.year, 1)} days fall short of seven years, so Apophis got to the meeting place ${days(o.lead)} before Earth did.` : `Six trips of ${num(o.year, 1)} days, against Earth’s seven years. Apophis got to the meeting place ${days(o.lead)} ${o.lead > 0 ? 'before' : 'after'} Earth did.`;
  } else if (phase === 'watch') { head = 'Seven years go by'; text = 'Earth goes around seven times, Apophis six. Will they get to the meeting place together?'; }
  $('kHead').textContent = head; $('kText').textContent = text; $('kRead').hidden = !S() || phase !== 'aim';
  if (S()) $('kRead').replaceChildren(...[['Aim moved', x === 0 ? 'Not at all' : far(x) + (x < 0 ? ' nearer' : ' farther')], ['Its new year', num(o.year, 2) + ' days'], ['April 2036', Math.abs(o.lead) < .002 ? 'Right on time' : `${days(o.lead)} ${o.lead > 0 ? 'early' : 'late'}`]].map(([k, t]) => el('div', {}, el('small', {}, k), el('b', {}, t))));
  cv.setAttribute('aria-label', S() ? `Aim ${far(x)} ${x < 0 ? 'nearer' : 'farther'}. ${o.hit ? 'Through the keyhole.' : 'Misses in 2036.'} Up and down arrows move it, plus and minus zoom.` : s.text); dirty = true;
}
function aim(y) { x = clamp(y, LOW, TOP); if (Math.abs(x) * v.k < 5 && Math.abs(x) < 60) x = 0; tell(); }
function thread() { // does it for you: zooms in while the ring slides over
  touched = true; const x0 = x, k0 = v.k, k1 = box.h / 3; auto = { t: 0, T: still ? .01 : 6.5, run(t) { const a = ease(t / .45), b = ease((t - .3) / .7); x = lerp(x0, HOLES[2036].dy, a); v.k = Math.exp(lerp(Math.log(k0), Math.log(k1), b)); const s = 1 - ease((t - .2) / .5); v.x = lerp(REAL[0], v.x, Math.min(1, s + .02)); v.y = REAL[1] + x + s * box.h * .1 / v.k; if (t >= 1) { x = HOLES[2036].dy; v.x = REAL[0]; v.y = REAL[1] + x; } } };
}

/* ---------- seven years, seen from above ---------- */
const lon = p => Math.atan2(p[1], p[0]), wrap = a => a - O.TAU * Math.round(a / O.TAU), earthAt = t => O.planetAt(EARTH, t).v, MEET = lon(earthAt(T36));
function watch() {
  move = auto = null; phase = 'watch'; const o = outcome(x); let lo = T36 - o.lead - 25, hi = lo + 50; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (wrap(lon(O.conicAt(o.el, m)) - MEET) > 0) hi = m; else lo = m; } // one plain orbit drifts a little from the full run, so its clock is trimmed to arrive when the full run does
  const slip = (lo + hi) / 2 - (T36 - o.lead); run = { t: 0, o, day: T29, T: still ? .01 : 11, at: d => O.conicAt(o.el, d + slip * (d - T29) / (T36 - o.lead - T29)), zoom: 0, path: [...Array(181).keys()].map(i => O.conicAt(o.el, 2462300 + i / 180 * o.year)), road: [...Array(181).keys()].map(i => earthAt(T36 + i / 180 * 365.25)), after: 0 }; tell(); fit();
}
function again() { phase = 'aim'; run = null; tell(); fit(); }

/* ---------- fingers and keys ---------- */
const F = new Map(); let pinch = 0;
function grab(e) { if (phase !== 'aim') return; F.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture?.(e.pointerId); move = null; auto = null; touched = true; pinch = 0; }
function drag(e) {
  const p = F.get(e.pointerId); if (!p) return; const q = [e.clientX, e.clientY]; F.set(e.pointerId, q);
  if (F.size === 2) { const [a, b] = [...F.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomTo(v.k * d / pinch, S() ? hold() : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); pinch = d; return; } if (F.size > 1) return;
  if (S()) aim(x - (q[1] - p[1]) / v.k); else { v.x -= (q[0] - p[0]) / v.k; v.y += (q[1] - p[1]) / v.k; } dirty = true;
}
function drop(e) { F.delete(e.pointerId); pinch = 0; }
function keys(e) { const k = e.key; if (e.ctrlKey || e.metaKey || phase !== 'aim' && k !== 'Enter') return; let did = true; touched = true; if (k === '+' || k === '=') zoomTo(v.k * 1.5, hold()); else if (k === '-' || k === '_') zoomTo(v.k / 1.5, hold()); else if (k === 'ArrowUp' && S()) aim(x + (e.shiftKey ? 1 : 12) / v.k); else if (k === 'ArrowDown' && S()) aim(x - (e.shiftKey ? 1 : 12) / v.k); else if (k === 'ArrowRight' && !S()) to(step + 1); else if (k === 'ArrowLeft' && step) to(step - 1); else if (k === 'Enter' && S()) $('kGo').click(); else if (k === 'h') tuck(!bare); else did = false; if (did) { move = null; e.preventDefault(); } }

/* ---------- drawing ---------- */
function loop(now) { if (!open) return; requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; tick(dt); }
export function tick(dt) {
  if (move) { const m = move; m.t = Math.min(1, m.t + dt / m.T); const t = ease(m.t), L = Math.log(m.k1 / m.k0), k = v.k = m.k0 * Math.exp(L * t), u = Math.abs(L) < 1e-3 ? t : (1 - m.k0 / k) / (1 - m.k0 / m.k1); v.x = lerp(m.x0, m.x1, u); v.y = lerp(m.y0, m.y1, u); dirty = true; if (m.t >= 1) { move = null; Object.assign(v, { x: m.x1, y: m.y1, k: m.k1 }); m.then?.(); } }
  if (auto) { const a = auto; a.t = Math.min(1, a.t + dt / a.T); a.run(a.t); tell(); if (a.t >= 1) auto = null; }
  if (S() && phase === 'aim' && !auto && !move && !F.size) { const y = Y(REAL[1] + x), lo = box.y + box.h * .22, hi = box.y + box.h * .78, d = y < lo ? y - lo : y > hi ? y - hi : 0; if (Math.abs(d) > .5) { v.y -= d / v.k * Math.min(1, dt * 5); dirty = true; } const g = X(REAL[0]) - (box.x + box.w / 2); if (Math.abs(g) > box.w * .2) { v.x += g / v.k * Math.min(1, dt * 5); dirty = true; } }
  if (run) { const r = run; if (r.t < 1) { r.t = Math.min(1, r.t + dt / r.T); const t = r.t; r.day = lerp(T29, T36, t < .86 ? t * 1.11 : 1 - (1 - t) ** 2 * (1 - .86 * 1.11) / .14 ** 2); } else { r.zoom = Math.min(1, r.zoom + dt / (still ? .01 : 2.2)); if (r.zoom >= 1 && phase === 'watch') { phase = 'done'; tell(); fit(); } r.after += dt; } dirty = true; }
  if (!dirty) return; dirty = false; const z = $('kZoom').querySelector('input'); if (!$('kZoom').hidden) z.value = sOf(v.k); c.setTransform(R, 0, 0, R, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round'; taken = []; run ? years() : board();
}
let taken = [];
function label(t, px, py, { size = 14, color = '#f5f0e6', align = 'left', weight = 500, must = false } = {}) {
  if (bare && !must) return; c.font = `${weight} ${size}px Jost,system-ui,sans-serif`; const w = c.measureText(t).width; let l = align === 'left' ? px : align === 'right' ? px - w : px - w / 2; l = clamp(l, box.x + 10, box.x + box.w - w - 10); const b = [l - 4, py - size, l + w + 4, py + 5]; if (taken.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) return false; taken.push(b);
  c.textAlign = 'left'; c.lineWidth = 4; c.strokeStyle = '#000c'; c.strokeText(t, l, py); c.fillStyle = color; c.fillText(t, l, py); return true;
}
const ring = (px, py, r, color, w = 1.5, dash = []) => { c.beginPath(); c.setLineDash(dash); c.arc(px, py, r, 0, O.TAU); c.strokeStyle = color; c.lineWidth = w; c.stroke(); c.setLineDash([]); };
const face = (id, px, py, r) => { const i = pics[id]; if (i.complete && i.naturalWidth) c.drawImage(i, px - r, py - r, r * 2, r * 2); else { c.beginPath(); c.arc(px, py, r, 0, O.TAU); c.fillStyle = id === 'earth' ? '#5b8fd0' : '#e0a07a'; c.fill(); } };
function sliver(h) { // a keyhole, never drawn thinner than the eye can see
  const wpx = h.wide * v.k; if (Math.abs(REAL[1] + h.dy - v.y) * v.k > wpx + box.h * 2 && v.k > .02) return Y(REAL[1] + h.dy); const show = Math.max(1.6, wpx), y0 = REAL[1] + h.dy; c.beginPath(); const half = Math.min(16000, box.w / v.k * 1.2); let on = false;
  for (let i = -60; i <= 60; i++) { const a = v.x + i / 60 * half; if (Math.abs(a) > 15400) continue; const b = Math.abs(half) < 300 ? y0 - (a - REAL[0]) * REAL[0] / (y0 - MID) : MID + Math.sqrt(h.R * h.R - a * a); const px = X(a), py = clamp(Y(b), -1e4, 1e4); on ? c.lineTo(px, py) : c.moveTo(px, py); on = true; }
  c.strokeStyle = h.color; c.lineCap = 'butt'; c.lineWidth = show; c.globalAlpha = wpx > 8 ? .34 : 1; c.stroke(); c.globalAlpha = 1; if (wpx > 8) { c.save(); c.setLineDash([]); const t = REAL[0] / (y0 - MID), g = a => Y(y0 - (a - REAL[0]) * t), l = v.x - box.w / v.k, r = v.x + box.w / v.k; c.lineWidth = 2; for (const s of [-.5, .5]) { c.beginPath(); c.moveTo(X(l), g(l) + s * wpx); c.lineTo(X(r), g(r) + s * wpx); c.stroke(); } c.restore(); } c.lineCap = 'round'; return Y(y0);
}
function span(x0, y0, y1, text) { // a measuring line up and down
  if (bare || Math.abs(y1 - y0) < 26) return; const a = Math.max(Math.min(y0, y1), box.y + 4), b = Math.min(Math.max(y0, y1), box.y + box.h - 4); c.strokeStyle = '#ffffffb0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, a); c.lineTo(x0, b); for (const [q, s] of [[a, 1], [b, -1]]) { c.moveTo(x0 - 4, q + 5 * s); c.lineTo(x0, q); c.lineTo(x0 + 4, q + 5 * s); } c.stroke(); label(text, x0 + 10, (a + b) / 2 + 5);
}
function person(px, foot, h) { c.fillStyle = '#f5f0e6'; const u = h / 7.5; c.beginPath(); c.arc(px, foot - h + u * .55, u * .55, 0, O.TAU); c.fill(); const limb = (pts, w) => { c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(px + a * u, foot - h + b * u) : c.moveTo(px + a * u, foot - h + b * u)); c.strokeStyle = '#f5f0e6'; c.lineWidth = w * u; c.stroke(); }; limb([[0, 1.9], [0, 3.6]], 1.25); limb([[-.72, 1.75], [-.95, 3.1], [-.85, 4.1]], .42); limb([[.72, 1.75], [.95, 3.1], [.85, 4.1]], .42); limb([[-.32, 3.7], [-.36, 5.5], [-.38, 7.2]], .56); limb([[.32, 3.7], [.36, 5.5], [.38, 7.2]], .56); }
function board() {
  const ex = X(0), ey = Y(0), er = 6371 * v.k, rx = X(REAL[0]), ry = Y(REAL[1]), now = S();
  c.save(); c.beginPath(); c.rect(box.x, 0, box.w, box.y + box.h + 30); c.clip();
  if (er < 3000) { face('earth', ex, ey, er); if (er > 14) { ring(ex, ey, HIT * v.k, '#ff6f61', 1.8, [7, 6]); ring(ex, ey, SATS * v.k, '#9fd0ff99', 1.4); } }
  const y36 = now || step === 1 ? sliver(HOLES[2036]) : 0, y68 = step === 2 ? sliver(HOLES[2068]) : 0;
  // Apophis at its real size, once that is bigger than a dot
  const body = .17 * v.k, dotAt = (px, py, real) => { if (body > 7) { c.globalAlpha = real || !now ? 1 : .75; if (body < 6000) face('apophis', px, py, body * 1.1); c.globalAlpha = 1; ring(px, py, 5, '#fff', 1.5); } else if (real) { c.beginPath(); c.arc(px, py, 6, 0, O.TAU); c.fillStyle = '#ffb183'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke(); } };
  const moved = now && x !== 0; dotAt(rx, ry, true);
  if (now) { const py = Y(REAL[1] + x); if (moved) dotAt(rx, py, false); ring(rx, py, 17, '#fff', 2.5); ring(rx, py, 17, '#fff4', 9); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(rx - 5, py + s * 25); c.lineTo(rx, py + s * 31); c.lineTo(rx + 5, py + s * 25); } c.stroke(); if (moved) { taken.push([rx - 20, py - 34, rx + 20, py + 34]); label('What if', rx - 26, py + 5, { align: 'right', must: false }); } }
  if (SURE * v.k > 14 && SURE * v.k < 4000 && !now) { c.strokeStyle = '#ffb183'; c.lineWidth = 2; c.beginPath(); c.moveTo(rx, ry - SURE * v.k); c.lineTo(rx, ry + SURE * v.k); for (const s of [-1, 1]) { c.moveTo(rx - 6, ry + s * SURE * v.k); c.lineTo(rx + 6, ry + s * SURE * v.k); } c.stroke(); label('JPL is sure to within 2 miles', rx - 14, ry + SURE * v.k + 18, { align: 'right', color: '#ffcfb0' }); }
  const vis = py => py > box.y + 12 && py < box.y + box.h - 8, right = box.x + box.w - 14;
  if (v.k < .2 && !now || v.k < .05) { label('Earth', ex, ey + Math.min(er, 40) + 18, { align: 'center' }); if (er > 14) { label('Aim inside the red ring: hit', ex, ey + HIT * v.k + 20, { align: 'center', color: '#ff9a8d' }); label('As near as TV satellites', ex, ey - SATS * v.k + (ey - SATS * v.k < box.y + 20 ? 22 : -8), { align: 'center', color: '#b9dcff' }); } }
  if (vis(ry)) { const t = 'The real aim'; if (body < 60) label(now && !moved ? 'The real aim' : now ? t : 'Apophis', rx + (now ? 26 : 13), ry + 5, { color: '#ffcfb0' }); }
  if (!now && step === 1 && vis(y36)) { label('2036 keyhole', box.x + 16, Y(MID + Math.sqrt(HOLES[2036].R ** 2 - (v.x - box.w * .4 / v.k) ** 2)) - 9, { color: '#ffaa9d' }); span(rx - 1, ry + 10, y36, `${far(1231.56)} (${farKm(1231.56)})`); }
  if (!now && step === 2) { if (body < 200 && vis(y68)) { label('2068 keyhole', box.x + 16, y68 - 9, { color: '#d9c0ff' }); if (vis(ry)) span(rx - 1, ry - 10, y68, 'About 55 miles (90 km)'); } if (HOLES[2068].wide * v.k > 30) { const h = 1.75e-3 * v.k, w = HOLES[2068].wide * v.k; person(rx + box.w * .16, y68 + w / 2 - 3, h); label('2068 keyhole', box.x + 16, y68 - w / 2 - 10, { color: '#d9c0ff' }); span(rx - box.w * .2, y68 - w / 2 + 2, y68 + w / 2 - 2, '7 feet'); label('A person, for size', rx + box.w * .16, y68 + w / 2 + 22, { align: 'center' }); } }
  if (now) { const w = HOLES[2036].wide * v.k; if (vis(y36)) label('2036 keyhole', box.x + 16, y36 - Math.max(w / 2, 2) - 8, { color: '#ffaa9d' }); else { const up = y36 < box.y; c.fillStyle = '#ff8d7c'; c.beginPath(); const px = box.x + 28, py = up ? box.y + 18 : box.y + box.h - 18, s = up ? -1 : 1; c.moveTo(px - 8, py - 5 * s); c.lineTo(px + 8, py - 5 * s); c.lineTo(px, py + 8 * s); c.fill(); label(`Keyhole, ${far(HOLES[2036].dy - (v.y - REAL[1]))} ${up ? 'up' : 'down'}`, px + 16, py + 5, { color: '#ffaa9d' }); } if (body > 7 && w > 24 && vis(y36)) label(`${far(.608)} wide`, right, y36 - w / 2 - 8, { align: 'right', color: '#ffaa9d' }); }
  c.restore(); scale();
}
const NICE = [1, 2, 5];
function scale() { // a ruler at the top right
  if (bare) return; const max = Math.min(130, box.w * .3) / v.k / 1.609344, feet = max < 1, m = feet ? max * 5280 : max; let u = 10 ** Math.floor(Math.log10(m)); u *= NICE.filter(n => n * u <= m).at(-1); const px = u * (feet ? 1 / 5280 : 1) * 1.609344 * v.k, r = box.x + box.w - 16, t = box.y + 14; c.strokeStyle = '#f5f0e6'; c.lineWidth = 2; c.lineCap = 'butt'; c.beginPath(); c.moveTo(r - px, t); c.lineTo(r - px, t + 6); c.lineTo(r, t + 6); c.lineTo(r, t); c.stroke(); c.lineCap = 'round'; label(`${num(u, 2)} ${feet ? u === 1 ? 'foot' : 'feet' : u === 1 ? 'mile' : 'miles'}`, r, t + 24, { align: 'right' });
}
function years() {
  const narrow = !view.wide && !bare;
  const r = run, o = r.o, e = earthAt(r.day), a = r.at(r.day), sz = Math.min(box.w, box.h), z = ease(r.zoom), gap = [a[0] - e[0], a[1] - e[1]], g = Math.hypot(...gap), close = o.miss < 4e6;
  // at the end the picture closes in on Earth, until the gap fills it
  const k0 = sz / 2.62, k1 = close ? sz * .32 / Math.max(o.miss, 16000) * O.AU_KM : Math.min(k0 * 5, sz * .5 / Math.max(g, .02)), k = Math.exp(lerp(Math.log(k0), Math.log(k1), z)), u = r.zoom ? (1 - k0 / k) / (1 - k0 / k1) : 0, fx = close ? e[0] : e[0] + gap[0] / 2, fy = close ? e[1] : e[1] + gap[1] / 2, cx = fx * u, cy = fy * u, px = q => box.x + box.w / 2 + (q[0] - cx) * k, py = q => box.y + box.h / 2 - (q[1] - cy) * k;
  c.save(); c.beginPath(); c.rect(box.x, 0, box.w, box.y + box.h + 30); c.clip();
  const trace = (pts, color, w = 1.5) => { if (k > k0 * 60) return; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(px(q), py(q)) : c.moveTo(px(q), py(q))); c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
  trace(r.road, '#6fa5e8a0'); trace(r.path, '#e0a07ac0'); const s = [px([0, 0]), py([0, 0])]; if (s[0] > -200 && s[0] < W + 200) face('sun', s[0], s[1], clamp(k * .055, 9, 16));
  const m = earthAt(T36); if (k < k0 * 12) { ring(px(m), py(m), 11, '#ffffff90', 1.5, [4, 4]); if (r.zoom < .2) label('Meeting place, April 13', px(m), py(m) + 28, { align: 'center' }); }
  if (close && z > .3) { // the last hours: straight past, at the right distance
    const d = O.unit([o.miss, 0, 0]), er = Math.max(3, 6371 / O.AU_KM * k), E = [px(e), py(e)], t = clamp(r.after / 3.2, 0, 1), side = o.lead >= 0 ? 1 : -1, off = o.hit ? er * .2 : o.miss / O.AU_KM * k, y0 = E[1] - side * off, L = box.w * .7, end = o.hit ? E[0] - er * .9 : E[0] + L, x1 = lerp(E[0] - L, end, z < 1 ? 0 : ease(t));
    c.globalAlpha = (z - .3) / .7; face('earth', E[0], E[1], er); c.strokeStyle = '#e0a07a'; c.lineWidth = 2; c.beginPath(); c.moveTo(E[0] - L, y0); c.lineTo(x1, y0); c.stroke(); c.beginPath(); c.arc(x1, y0, 4.5, 0, O.TAU); c.fillStyle = '#ffb183'; c.fill(); if (o.hit && t > .55) { const q = clamp((r.after - 2) / 1.2, 0, 1); ring(end, y0, 6 + q * 46, `rgba(255,190,120,${1 - q})`, 5 * (1 - q) + 1); c.beginPath(); c.arc(end, y0, 9 * (1 - q * .4), 0, O.TAU); c.fillStyle = '#ffd9a0'; c.fill(); } if (!o.hit && t > .6) span(E[0], E[1] - side * er, y0, far(o.miss)); label('Earth', E[0], E[1] + er + 20, { align: 'center' }); c.globalAlpha = 1;
  } else { c.beginPath(); c.arc(px(e), py(e), 7, 0, O.TAU); c.fillStyle = '#7fb4ff'; c.fill(); c.beginPath(); c.arc(px(a), py(a), 5, 0, O.TAU); c.fillStyle = '#ffb183'; c.fill(); if (r.zoom > .6 && !close) { c.setLineDash([3, 5]); c.beginPath(); c.moveTo(px(e), py(e)); c.lineTo(px(a), py(a)); c.strokeStyle = '#ffffffb0'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); } label('Earth', px(e) + 12, py(e) + 5, { color: '#b9d6ff' }); label('Apophis', px(a) + 11, py(a) + 5, { color: '#ffcfb0' }); }
  c.restore(); const y = (r.day - T29) / 365.25, laps = (r.day - T29) / o.year; label(new Date((r.day - 2440587.5) * 864e5).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', year: 'numeric', ...(r.t >= 1 ? { day: 'numeric' } : {}) }), box.x + 16, box.y + (narrow ? 58 : 24), { size: 20, must: true }); label(`Earth ${num(y, 1)} laps, Apophis ${num(laps, 1)}`, box.x + 16, box.y + (narrow ? 78 : 44));
}
export const peek = () => ({ step: STEPS[step].id, x, phase, k: v.k, outcome: outcome(x), move: !!move || !!auto, zoom: run?.zoom, box: { ...box }, dot: [X(REAL[0]), Y(REAL[1] + x)] });
