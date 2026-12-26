// A black hole to fly around and fall into. ray.js works out the light's paths, holeglsl.js draws them.
import { THREE } from './world.js';
import * as R from './ray.js';
import * as O from './orbits.js';
import * as G from './holeglsl.js';
import { HOLES, LOOKS, SIZES, PICS, RS } from './holes.js';
import { openPhoto } from './photo.js';
import { PHOTOS } from './places.js';
import { pic } from './thumbs.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, RAD = Math.PI / 180, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), turn = d => ((d + 180) % 360 + 360) % 360 - 180;
const LEAN = -1.45, still = matchMedia('(prefers-reduced-motion: reduce)').matches, C = 299792.458, MI = 1 / 1.609344, num = (x, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d }), two = x => Number(x.toPrecision(2)), V = THREE.Vector3;
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; }
const big = (x, u) => x >= 9.95e11 ? num(two(x / 1e12), 1) + ' trillion ' + u : x >= 9.95e8 ? num(two(x / 1e9), 1) + ' billion ' + u : x >= 9.95e5 ? num(two(x / 1e6), 1) + ' million ' + u : num(two(x), x < 10 ? 1 : 0) + ' ' + u;
const miles = km => { const m = km * MI; return m >= .95 ? big(m, 'miles') : m * 5280 >= 3 ? num(two(m * 5280)) + ' feet' : num(two(m * 63360), 1) + ' inches'; };
const span = s => s >= 1.5 * 86400 ? num(s / 86400, s < 864000 ? 1 : 0) + ' days' : s >= 5400 ? num(s / 3600, s < 36000 ? 1 : 0) + ' hours' : s >= 90 ? num(s / 60, s < 600 ? 1 : 0) + ' minutes' : s >= .95 ? num(s, s < 10 ? 1 : 0) + ' seconds' : s >= .0095 ? num(two(s), 3) + ' seconds' : s >= .000095 ? num(two(s * 1000), 2) + ' milliseconds' : num(two(s * 1e6), 1) + ' microseconds';

const FAR = 40, START = 14, TABS = [['fly', 'Fly around'], ['fall', 'Fall in'], ['size', 'How big?'], ['tele', 'Photos']];
let world, gl, root, pane, board, c2, open = false, out = () => {}, bare = false, tab = 'fly', look = 0, hole = 'sgra', W = 0, H = 0, ratio = 1, last = 0, dirty = true, slow = 0, frames = 0;
let scene, cam, quad, mats, tab1, tab2, ends, texRay, texEnd, glowA, glowB, scopeA, scopeB, sky = null, skyFor = null, peak = 1, traced = '';
const v = { az: 0, el: 9, r: FAR, yaw: 0, pitch: 0, pan: 0, gas: 1, va: 0, ve: 0 }, box = { x: 0, y: 0, w: 1, h: 1 }, F = new Map(); const mid0 = { x: 0, y: 0, f: 0 }; let move = null, grab = null, tapAt = 0, time = 0, fall = null, eye = null, size = { s: 0, to: null, at: 0 }, scope = { x: 1, was: -1 };

/* ---------- the pieces ---------- */
function noise() { // swirls for the gas, the same at both ends so it can go round and round
  const w = 512, h = 256, d = new Uint8Array(w * h), rnd = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), sum = new Float32Array(w * h); let amp = 1, all = 0;
  for (const [nx, ny] of [[4, 8], [6, 20], [12, 42], [26, 84], [60, 128]]) { const g = Float32Array.from({ length: nx * ny }, rnd); for (let y = 0; y < h; y++) { const fy = y / h * ny, y0 = Math.floor(fy), ty = ease(fy - y0); for (let x = 0; x < w; x++) { const fx = x / w * nx, x0 = Math.floor(fx), tx = ease(fx - x0), at = (i, j) => g[(j % ny) * nx + i % nx]; sum[y * w + x] += amp * lerp(lerp(at(x0, y0), at(x0 + 1, y0), tx), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), tx), ty); } } all += amp; amp *= .66; }
  let lo = 1e9, hi = -1e9; for (const x of sum) { lo = Math.min(lo, x); hi = Math.max(hi, x); } for (let i = 0; i < d.length; i++) d[i] = (sum[i] - lo) / (hi - lo) * 255;
  const t = new THREE.DataTexture(d, w, h, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const floats = (d, w, h) => { const t = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.FloatType); t.unpackAlignment = 1; t.needsUpdate = true; return t; };
const soft = (w, h, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: filter, magFilter: filter, generateMipmaps: false });
function pieces() {
  gl.getContext().getExtension('EXT_color_buffer_float') || gl.getContext().getExtension('EXT_color_buffer_half_float');
  tab1 = new Float32Array(R.ROWS * 2 * R.COLS); tab2 = tab1.subarray(R.ROWS * R.COLS); ends = new Float32Array(R.ROWS); texRay = floats(tab1, R.COLS, R.ROWS * 2); texEnd = floats(ends, R.ROWS, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); scene = new THREE.Scene(); cam = new THREE.Camera(); const val = value => ({ value });
  eye = { tRay: val(texRay), tEnd: val(texEnd), uEdge: val(1), uR: val(1), uE: val(1), uP: val(0), uX: val(new V()), uRight: val(new V()), uUp: val(new V()), uFwd: val(new V()) };
  const make = (frag, uniforms) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false }), main = { ...eye, tSky: val(null), tGas: val(noise()), tGlow: val(null), uMid: val(new THREE.Vector2()), uSize: val(new THREE.Vector2()), uFish: val(0), uF: val(1), uTime: val(0), uGas: val(1), uHeat: val(5300), uSky: val(1), uShow: val(1), uShine: val(2.7), uTurn: val(new THREE.Matrix3()), uPart: val(0) };
  mats = { hole: make(G.HOLE, main), radio: make(G.RADIO, { ...eye, uSize: val(new THREE.Vector2(256, 256)), uWide: val(17) }), blur: make(G.BLUR, { tMap: val(null), uStep: val(new THREE.Vector2()), uSize: val(new THREE.Vector2()), uSigma: val(4), uWide: val(10) }), warm: make(G.WARM, { tMap: val(null), uBox: val(new THREE.Vector4()), uPeak: val(1) }) };
  quad = new THREE.Mesh(g, mats.hole); quad.frustumCulled = false; scene.add(quad); scopeA = soft(256, 256); scopeB = soft(256, 256);
}
function paint(m, target) { quad.material = m; gl.setRenderTarget(target || null); gl.render(scene, cam); if (target) gl.setRenderTarget(null); }
/** The sky all around, on the six sides of a box: the Milky Way and the real stars. */
function heavens() {
  if (sky && skyFor === world.skyU.tSky.value) return; skyFor = world.skyU.tSky.value; const n = gl.capabilities.maxCubemapSize >= 2048 && Math.min(screen.width, screen.height) > 700 ? 1536 : 1024;
  sky?.dispose(); sky = new THREE.WebGLCubeRenderTarget(n, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, anisotropy: Math.min(8, gl.capabilities.getMaxAnisotropy()) }); const s = new THREE.Scene(), cc = new THREE.CubeCamera(.1, 10, sky);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.SKY_VERT, fragmentShader: G.SKY_FRAG, uniforms: { tSky: world.skyU.tSky, uGal: world.skyU.uGal }, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); ball.frustumCulled = false; ball.renderOrder = -2; s.add(ball);
  const dots = world.starGeo && new THREE.Points(world.starGeo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.DOTS_VERT, fragmentShader: G.DOTS_FRAG, uniforms: { uTex: { value: n / 1024 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending })); if (dots) { dots.frustumCulled = false; s.add(dots); }
  const was = gl.getRenderTarget(); cc.update(gl, s); gl.setRenderTarget(was); dots?.material.dispose(); ball.geometry.dispose(); ball.material.dispose(); mats.hole.uniforms.tSky.value = sky.texture;
}
/** Light paths for where the eye is now. */
function trace(r, e) { const key = r.toFixed(6) + e.toFixed(6); if (key === traced) return; traced = key; const o = R.observer(r, e); eye.uEdge.value = R.trace(o, tab1, ends, tab2); eye.uR.value = o.r; eye.uE.value = o.e; eye.uP.value = o.p; texRay.needsUpdate = texEnd.needsUpdate = true; }
const roll = () => (W > H * 1.05 ? -7 : -19) * RAD;
function aim(az, up, yaw, pitch, lean) { // where the eye sits, and which way it faces
  const a = az * RAD, e = up * RAD, X = eye.uX.value.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)), f = eye.uFwd.value.copy(X).negate(), u = eye.uUp.value.set(-Math.sin(e) * Math.cos(a), Math.cos(e), -Math.sin(e) * Math.sin(a)), r = eye.uRight.value.crossVectors(f, u);
  if (yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), f0 = f.clone(); f.multiplyScalar(c).addScaledVector(r, s); r.multiplyScalar(c).addScaledVector(f0, -s); } if (pitch) { const c = Math.cos(pitch), s = Math.sin(pitch), f0 = f.clone(); f.multiplyScalar(c).addScaledVector(u, s); u.multiplyScalar(c).addScaledVector(f0, -s); }
  if (lean) { const c = Math.cos(lean), s = Math.sin(lean), r0 = r.clone(); r.multiplyScalar(c).addScaledVector(u, s); u.multiplyScalar(c).addScaledVector(r0, -s); }
}

/* ---------- the page around it ---------- */
function build() {
  root = $('hole'); pane = el('div', { id: 'hView', role: 'img' }); board = el('canvas', { id: 'hBoard', hidden: true }); c2 = board.getContext('2d');
  root.append(pane, board, el('figure', { id: 'hReal', hidden: true }, el('img', { alt: '' })), el('p', { id: 'hOurs', hidden: true }), el('p', { id: 'hTrue', hidden: true }), el('header', {}, el('button', { type: 'button', id: 'hBack' }), el('button', { type: 'button', id: 'hTuck', className: 'tuck' })), el('section', { id: 'hFoot' }));
  $('hBack').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span></span>'; $('hBack').onclick = back; $('hTuck').innerHTML = $('tuck').innerHTML; $('hTuck').onclick = () => tuck(!bare);
  $('hFoot').innerHTML = '<div id="hWords" aria-live="polite"><h2 id="hHead"></h2><p id="hText"></p></div><div id="hRead" hidden></div><label id="hZoom" hidden><span></span><input type="range" min="0" max="1" step="any"></label><div id="hLine"><div id="hChips" role="group"></div><button type="button" id="hGo" hidden></button></div><div id="hRow"><div id="hTabs" role="group" aria-label="Parts"></div></div>';
  $('hTabs').replaceChildren(...TABS.map(([id, name]) => { const b = el('button', { type: 'button' }, name); b.dataset.id = id; b.onclick = () => to(id); return b; })); $('hGo').onclick = () => fall?.on ? hover() : drop();
  $('hZoom').querySelector('input').oninput = e => { const x = e.target.valueAsNumber; if (tab === 'size') { size.to = null; size.s = lerp(sMin(), sMax(), x); nearest(); } else { scope.x = Math.pow(12, x); said(); } dirty = true; };
  for (const b of [pane, board]) { b.addEventListener('pointerdown', down); b.addEventListener('pointermove', slide); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, lift); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('gesturestart', e => e.preventDefault()); b.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 24 : 1) * (e.ctrlKey ? .009 : .0016), -.5, .5))); }, { passive: false }); }
  root.addEventListener('keydown', e => { if (!e.target.closest('button,a,input')) keys(e); }); root.tabIndex = -1; $('hReal').onclick = () => openPhoto(PICS.filter(p => PHOTOS[p]), 0);
  addEventListener('keydown', e => { if (open && e.key === 'Escape' && !$('photo').open) { e.preventDefault(); bare ? tuck(false) : back(); } }); addEventListener('resize', () => { if (open) { fit(); mid0.f = 0; ratio = gl.getPixelRatio(); frames = 0; slow = .016; } }); new ResizeObserver(() => { if (open) fit(); }).observe($('hFoot'));
}
/** Opens it. first: which part; from: what the way back is called. */
export function start(w, from, quiet, leave, first = 'fly') {
  world = w; gl = w.gl; out = leave; if (!root) build(); if (!mats) pieces(); heavens(); open = true; root.hidden = false; document.body.classList.add('holed'); $('hBack').lastChild.textContent = from; ratio = gl.getPixelRatio(); mid0.f = mid0.x = mid0.y = 0; slow = frames = 0; traced = ''; fall = null; tuck(quiet); look = 0; to(first, true);
  if (first === 'fly' && !still) { const [a, u] = LOOKS[0].at; Object.assign(v, { az: a - 46, el: u + 17, r: FAR * 2.6 }); move = { t: 0, T: 5, ...from0(), az1: a, el1: u, r1: FAR, pan1: 0, gas1: 1 }; } last = performance.now(); requestAnimationFrame(loop); root.focus({ preventScroll: true });
}
export function stop() { if (!open) return; open = false; root.hidden = true; document.body.classList.remove('holed'); glowA?.dispose(); glowB?.dispose(); glowA = glowB = null; }
export const playing = () => open;
function back() { stop(); out(bare); }
function tuck(on) { bare = !!on; root.classList.toggle('bare', bare); const b = $('hTuck'); b.lastChild.textContent = bare ? 'Show text' : 'Hide text'; b.setAttribute('aria-label', b.lastChild.textContent); b.setAttribute('aria-pressed', bare); if (W) fit(); dirty = true; }
const from0 = () => ({ az: v.az, el: v.el, r: v.r, pan: v.pan, gas: v.gas });

function to(id, quick) {
  tab = id; root.dataset.tab = id; fall = null; v.va = v.ve = 0; [...$('hTabs').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); board.hidden = id !== 'size'; pane.hidden = id === 'size'; $('hRead').hidden = id !== 'fall'; $('hGo').hidden = id !== 'fall'; $('hZoom').hidden = id !== 'size' && id !== 'tele'; for (const x of ['hReal', 'hOurs', 'hTrue']) $(x).hidden = id !== 'tele'; const Z = $('hZoom'), chips = $('hChips');
  if (id === 'fly') { chips.setAttribute('aria-label', 'Look at'); chips.replaceChildren(...LOOKS.map((l, i) => { const b = el('button', { type: 'button' }, l.tab); b.onclick = () => view(i); return b; })); view(quick ? 0 : look, quick); }
  if (id === 'fall') { chips.setAttribute('aria-label', 'Which black hole'); chips.replaceChildren(...Object.entries(HOLES).map(([k, h]) => { const b = el('button', { type: 'button' }, h.name.replace('M87’s black hole', 'M87’s')); b.onclick = () => { hole = k; hover(); }; return b; })); hover(quick); }
  if (id === 'size') { chips.setAttribute('aria-label', 'Compare'); chips.replaceChildren(...SIZES.filter(s => s.tab).map(s => { const b = el('button', { type: 'button' }, s.tab); b.dataset.id = s.id; b.onclick = () => sized(s.id); return b; })); Z.firstChild.textContent = 'Zoom'; Z.lastChild.setAttribute('aria-label', 'Zoom'); for (const s of SIZES) if (s.pic && !s.im) { s.im = new Image(); s.im.onload = () => { dirty = true; }; s.im.src = pic(s.pic); } fit(); sized(size.id || 'dime', true); }
  if (id === 'tele') { chips.setAttribute('aria-label', 'Real photos'); const list = PICS.filter(p => PHOTOS[p]); chips.replaceChildren(...list.map((p, i) => { const b = el('button', { type: 'button', className: 'shot' }, el('img', { src: pic(`p/${p}-t.webp`), alt: '', width: 52, height: 52 }), el('span', {}, PHOTOS[p][0])); b.onclick = () => openPhoto(list, i); return b; })); Z.firstChild.textContent = 'Telescope'; Z.lastChild.setAttribute('aria-label', 'How wide the telescope is'); scope.x = 1; scope.was = -1; Z.lastChild.value = 0; const im = $('hReal').firstChild; im.src ||= 'p/eht.webp'; im.alt = 'The first photo of a black hole'; $('hTrue').textContent = 'The real photo'; said(); }
  chips.scrollLeft = 0; fit(); dirty = true;
}
const words = (h, t) => { if ($('hHead').textContent !== h) $('hHead').textContent = h; if ($('hText').textContent !== t) $('hText').textContent = t; pane.setAttribute('aria-label', h + '. ' + t); $('hWords').scrollTop = 0; dirty = true; };
function mark(i) { const p = $('hChips'); [...p.children].forEach((b, j) => b.setAttribute('aria-pressed', i === j)); const b = p.children[i]; if (b) p.scrollTo({ left: b.offsetLeft - p.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2, behavior: still ? 'auto' : 'smooth' }); }
function view(i, quick) { // one of the named views
  look = i; const l = LOOKS[i], [a, u, k] = l.at; mark(i); words(l.head, l.text); fit(); const d = turn(a - v.az), r1 = FAR * k, goal = { az1: v.az + d, el1: u, r1, pan1: l.pan || 0, gas1: l.gas ?? 1 }; v.va = v.ve = 0; v.yaw = v.pitch = 0;
  if (quick || still) { Object.assign(v, { az: a, el: u, r: r1, pan: goal.pan1, gas: goal.gas1 }); move = null; } else move = { t: 0, T: clamp(1.4 + Math.abs(d) / 70 + Math.abs(Math.log(r1 / v.r)) * .9 + Math.abs(u - v.el) / 60, 1.6, 4.5), ...from0(), ...goal }; dirty = true;
}

/* ---------- falling ---------- */
const H0 = () => HOLES[hole], kmR = () => RS * H0().suns, sec = () => kmR() / C, deadly = () => Math.cbrt((C * 1000) ** 2 * 1.83 / (kmR() * 1000) ** 2 / 98);
const left = n => START ** 1.5 / 2 * (Math.PI - n - Math.sin(n)); // your own time from here to the middle, falling from rest at START; r = START cos^2(n/2)
function angle(t) { let a = 0, b = Math.PI; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; left(m) > t ? a = m : b = m; } return a; }
function hover(quick) { // back outside, holding still
  fall = null; mark(Object.keys(HOLES).indexOf(hole)); v.yaw = v.pitch = 0; const h = H0(); words(h.name, h.suns > 1e5 ? `${big(h.suns, 'Suns')} of matter, ${h.where}. You hang in place above it. Let go and you drop straight in. The film slows down as you get closer, so you have time to look around.` : `${num(h.suns)} Suns of matter, ${h.where}. It is small, so its pull changes fast from your head to your feet. You would have been torn apart ${miles(deadly() * kmR())} out. Let’s pretend you can’t break.`);
  $('hGo').textContent = 'Let go'; const goal = { az1: v.az, el1: 13, r1: START, pan1: 0, gas1: 1 }; if (quick || still) { Object.assign(v, { el: 13, r: START, pan: 0, gas: 1 }); move = null; } else move = { t: 0, T: 1.8, ...from0(), ...goal }; read(START, left(0)); fit();
}
function drop() { move = null; Object.assign(v, { r: START, pan: 0, gas: 1, va: 0, ve: 0 }); fall = { on: true, t: left(0), r: START, part: -1, s: 0 }; $('hGo').textContent = 'Back out'; dirty = true; }
function read(r, t) { const k = kmR(), g = (C * 1000) ** 2 * 1.83 / (k * 1000) ** 2 / r ** 3 / 9.81, cell = (a, b) => el('div', {}, el('small', {}, a), el('b', {}, b)), inside = r < 1; $('hRead').replaceChildren(cell(inside ? 'To the middle' : 'To the edge', miles((inside ? r : r - 1) * k)), cell(inside ? 'You have left' : 'Fall takes you', span(t * sec())), cell('Stretch, head to feet', g < .01 ? 'too little to feel' : g < 9950 ? num(two(g), g < 1 ? 2 : g < 10 ? 1 : 0) + ' times your weight' : big(g, 'times your weight'))); }
function part(r) { // what to say on the way down
  const h = H0(), slowDeath = deadly() < .9, n = r > 9 ? 0 : r > 3 ? 1 : r > 1.5 ? 2 : r > 1 ? 3 : r > .52 ? 4 : r > .07 ? 5 : 6; if (n === fall.part) return; fall.part = n;
  words(...[['You let go', 'For you there is no weight at all, just like an astronaut in orbit. Drag to look around on the way.'],
    ['Over the glowing gas', `The gas right at the inner edge goes around once every ${span(46.17 * sec())}. Closer in than that, nothing can keep circling.`],
    ['Past the last orbit', 'From here on, only a rocket could hold you up. The dark grows faster than you would expect, because the hole bends even the light beside you.'],
    ['Where light goes in circles', 'At this distance a ray of light can run all the way around the hole. Look sideways, and in theory you could see the back of your own head.'],
    ['You just crossed the edge', slowDeath ? 'Did you notice? Nothing marks the spot and you feel nothing. But there is no way back now. Friends watching from far away never see you cross. They see you slow down, turn red and fade.' : 'There is no way back now, not even for light. Friends watching from far away never see you cross. They see you slow down, turn red and fade.'],
    ['Inside', 'You can still see the universe outside, squeezed toward a ring around you. Turn around and look. Every way you could go from here leads to the middle, the way every day leads to tomorrow.'],
    ['The middle', 'Here the equations stop working. They say everything is crushed to a point, and most scientists think that means something is missing. Nobody knows what really happens. Maybe you will find out.']][n]);
}

/* ---------- side by side ---------- */
const GAP = .22, WITH = { gaia: 'nyc', cyg: 'nyc', sgra: 'sun', m87: 'nept', ton: 'm87' }; { let x = 0; for (const s of SIZES) { s.x = x + s.km * (GAP + .5); x += s.km * (1 + GAP); } }
const first = s => SIZES.find(q => q.id === (WITH[s.id] || s.id)), reach = s => { const a = first(s), l = a.x - a.km / 2, r = s.x + s.km / 2; return [(l + r) / 2, (r - l) * (a === s ? 1.7 : 1.22)]; }; // the middle and the width of what each step shows
const wideOf = s => Math.log(reach(s)[1]), sMin = () => wideOf(SIZES[0]), sMax = () => wideOf(SIZES.at(-1)) + .4;
function sized(id, quick) { const s = SIZES.find(x => x.id === id); size.id = id; mark(SIZES.filter(x => x.tab).indexOf(s)); words(s.head, s.text); if (quick || still) { size.s = wideOf(s); size.to = null; } else size.to = { from: size.s, s: wideOf(s), t: 0, T: clamp(1 + Math.abs(wideOf(s) - size.s) * .22, 1.2, 4.5) }; knob(); dirty = true; }
function nearest() { let best = null; for (const s of SIZES) if (s.tab && (!best || Math.abs(wideOf(s) - size.s) < Math.abs(wideOf(best) - size.s))) best = s; if (best.id !== size.id) { size.id = best.id; mark(SIZES.filter(x => x.tab).indexOf(best)); words(best.head, best.text); } }
const knob = () => { if (tab === 'size') $('hZoom').lastChild.value = (size.s - sMin()) / (sMax() - sMin()); };
function middle(s) { // which spot belongs in the middle at this zoom: slides from one thing to the next
  let lo = null, hi = null; for (const q of SIZES) if (q.tab) { const [m, w] = reach(q), it = { s: Math.log(w), m: m / w }; if (it.s <= s) lo = it; else { hi = it; break; } } return Math.exp(s) * (!lo ? hi.m : !hi ? lo.m : lerp(lo.m, hi.m, ease((s - lo.s) / (hi.s - lo.s))));
}
function drawBoard() {
  const w = Math.round(W * ratio2()), h = Math.round(H * ratio2()); if (board.width !== w || board.height !== h) { board.width = w; board.height = h; } const c = c2, k = Math.min(box.w, box.h * 1.2) / Math.exp(size.s), mx = middle(size.s), base = box.y + box.h * .5 + Math.min(box.w * .5, box.h * .42) * .86; c.setTransform(ratio2(), 0, 0, ratio2(), 0, 0); c.fillStyle = '#05060a'; c.fillRect(0, 0, W, H); c.save(); c.beginPath(); c.rect(bare ? 0 : box.x, 0, W, bare ? H : box.y + box.h + 34); c.clip();
  const cx = box.x + box.w / 2, X = x => cx + (x - mx) * k, tags = []; c.lineCap = 'round';
  for (const s of SIZES) { const d = s.km * k, x = X(s.x), r = d / 2; if (d < 1.2 || x - r > W + 40 || x + r < box.x - 40 || r > 4e5) continue; const y = base - r, seen = clamp((d - 3) / 14, 0, 1); c.globalAlpha = Math.min(1, .3 + seen);
    if (s.bar) { c.strokeStyle = '#cfd3dc'; c.lineWidth = Math.max(2, Math.min(7, d * .03)); c.beginPath(); c.moveTo(x - r, base - c.lineWidth); c.lineTo(x + r, base - c.lineWidth); c.stroke(); }
    else if (s.orbit) { c.strokeStyle = '#8fa3c8'; c.lineWidth = 1.5; c.setLineDash([5, 6]); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); }
    else if (s.hole) { const g = c.createRadialGradient(x, y, r, x, y, r * 1.3); g.addColorStop(0, '#ffb26bcc'); g.addColorStop(.18, '#f0772a55'); g.addColorStop(1, '#f0772a00'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.3, 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#ffd3a1'; c.lineWidth = clamp(r * .02, 1, 2.5); c.stroke(); }
    else if (s.im?.complete && s.im.naturalWidth) c.drawImage(s.im, x - r, y - r, d, d); else { c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.globalAlpha = 1; if (d > 8) tags.push({ s, x, y, r, d }); }
  if (!bare) { c.font = `500 14px ${getComputedStyle(document.body).fontFamily}`; c.textAlign = 'center'; const taken = []; for (const t of tags.sort((a, b) => b.d - a.d)) { const name = t.s.label || t.s.tab.replace(', squeezed', ' as a hole'), w2 = c.measureText(name).width / 2 + 5; let x = clamp(t.x, box.x + w2 + 4, W - w2 - 4), y = t.s.bar ? base + 17 : t.y - t.r - 9; if (t.r > box.h) continue; y = clamp(y, box.y + 18, base + 20); const hit = () => taken.some(q => Math.abs(q.x - x) < q.w + w2 && Math.abs(q.y - y) < 17 || q.d > t.d && Math.hypot(Math.max(0, Math.abs(q.cx - x) - w2), q.cy - y + 5) < q.r + 6); if (hit() && !t.s.bar) y = base + 17; if (hit() || y < box.y + 4) continue; taken.push({ x, y, w: w2, d: t.d, cx: t.x, cy: t.y, r: t.r }); c.strokeStyle = '#05060acc'; c.lineWidth = 4; c.strokeText(name, x, y); c.fillStyle = t.s.hole ? '#ffd3a1' : '#e9e6df'; c.fillText(name, x, y); } } c.restore();
}
const ratio2 = () => Math.min(2.5, devicePixelRatio || 1);

/* ---------- through a telescope ---------- */
function said() { const x = scope.x; words('Why the photo is blurry', `Seen from Earth, M87’s black hole is as small as a donut on the Moon. To see it at all, radio dishes all over the world worked as one telescope as wide as Earth. Slide to see what a wider one would show.`); $('hOurs').textContent = x < 1.08 ? 'Ours, seen the same way' : `Ours, telescope ${num(x, x < 3 ? 1 : 0)} Earths wide`; }
function throughScope() {
  trace(160, Math.sqrt(1 - 1 / 160)); aim(0, 73, 0, 0, LEAN); const s = scope.x; paint(mats.radio, scopeA); const sig = 2.63 / 2.3548 / 17 * 256 / s, B = mats.blur.uniforms; B.uSize.value.set(256, 256); B.uSigma.value = Math.max(.4, sig); B.uWide.value = Math.min(48, Math.ceil(sig * 2.7) + 1); B.tMap.value = scopeA.texture; B.uStep.value.set(1, 0); paint(mats.blur, scopeB); B.tMap.value = scopeB.texture; B.uStep.value.set(0, 1); paint(mats.blur, scopeA);
  const buf = new Uint16Array(256 * 256 * 4); gl.readRenderTargetPixels(scopeA, 0, 0, 256, 256, buf); let top = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i] > top && buf[i] < 0x7c00) top = buf[i]; peak = THREE.DataUtils.fromHalfFloat(top) || 1; // half floats sort like whole numbers
}
/** The two squares: ours and the photo. */
function squares() { const side = box.w > box.h, n = Math.floor(Math.min(side ? box.w / 2 - 14 : box.w - 24, side ? box.h - 40 : box.h / 2 - 30, 520)), gap = side ? 12 : 30, w = side ? 2 * n + gap : n, h = side ? n + 26 : 2 * n + gap + 26, x = box.x + (box.w - w) / 2, y = box.y + Math.max(0, (box.h - h) / 2); return { n, a: [x, y], b: side ? [x + n + gap, y] : [x, y + n + gap] }; }

/* ---------- fingers ---------- */
const f0 = () => Math.min(box.w / 2 / .385, box.h / 2 / .235);
function fit() { W = innerWidth; H = innerHeight; const f = $('hFoot').getBoundingClientRect(), side = f.top < 80 && f.width < W * .7; Object.assign(box, bare ? { x: 0, y: tab === 'tele' || tab === 'size' ? 56 : 0, w: W, h: tab === 'tele' || tab === 'size' ? H - 70 : H } : side ? { x: f.right, y: tab === 'fly' || tab === 'fall' ? 0 : 56, w: W - f.right, h: tab === 'fly' || tab === 'fall' ? H : H - 66 } : { x: 0, y: 50, w: W, h: Math.max(120, f.top - 56) });
  if (tab === 'tele') { const q = squares(), R1 = $('hReal').style; R1.left = q.b[0] + 'px'; R1.top = q.b[1] + 'px'; R1.width = R1.height = q.n + 'px'; const im = $('hReal').firstChild.style; im.width = im.height = q.n * 1.351 + 'px'; im.left = q.n * -.164 + 'px'; im.top = q.n * -.142 + 'px'; for (const [id, p] of [['hOurs', q.a], ['hTrue', q.b]]) { const t = $(id).style; t.left = p[0] + 'px'; t.top = p[1] + q.n + 3 + 'px'; t.width = q.n + 'px'; } } dirty = true; }
const rMin = 2.6, rMax = 130;
function hold() { v.el = clamp(v.el, -89, 89); v.r = clamp(v.r, rMin, rMax); }
function zoom(k) { move = null; if (tab === 'size') { size.to = null; size.s = clamp(size.s - Math.log(k), sMin(), sMax()); nearest(); knob(); } else if (tab === 'fly') { v.r /= k; hold(); if (v.pan) v.pan *= .9; } dirty = true; }
const mid = () => { const [a, b] = [...F.values()]; return b ? { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) } : { x: a[0], y: a[1], d: 0 }; };
function spin(dx, dy) { const c = Math.cos(roll()), s = Math.sin(roll()), X = dx * c - dy * s, Y = dx * s + dy * c, k = 57.3 / f0(); if (tab === 'fall' && fall) { const q = 1 / Math.exp(lerp(Math.log(f0()), Math.log(box.w / 2 / 1.3), v.fish || 0)); v.yaw -= X * q; v.pitch = clamp(v.pitch + Y * q, -1.5, 1.5); return [0, 0]; } const slowIn = clamp(Math.sqrt(v.r / FAR), .4, 1.2) * 2.6; const a = X * k * slowIn, e = Y * k * slowIn; v.az += a; v.el += e; hold(); return [a, e]; }
function down(e) { if (e.button > 0 || F.size > 1 || tab === 'tele') return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a finger already gone */ } F.set(e.pointerId, [e.clientX, e.clientY]); if (tab !== 'size') move = null; size.to = null; v.va = v.ve = 0; const m = mid(); grab = { ...m, x0: m.x, y0: m.y, t: performance.now(), t0: performance.now(), far: F.size > 1 }; }
function slide(e) { if (!F.has(e.pointerId)) return; F.set(e.pointerId, [e.clientX, e.clientY]); const m = mid(), t = performance.now(), dt = Math.max(.004, (t - grab.t) / 1000); if (!grab.far && Math.hypot(m.x - grab.x0, m.y - grab.y0) > 7) grab.far = true; if (!grab.far) return; if (tab === 'size') { if (F.size > 1 && grab.d > 0) zoom(m.d / grab.d); else zoom(Math.exp((m.x - grab.x) * -.012)); } else { const [a, u] = spin(m.x - grab.x, m.y - grab.y); if (F.size < 2) { v.va = v.va * .6 + a / dt * .4; v.ve = v.ve * .6 + u / dt * .4; } else if (grab.d > 0 && m.d > 0) zoom(m.d / grab.d); } Object.assign(grab, m, { t }); dirty = true; }
function lift(e) {
  if (!F.delete(e.pointerId)) return; if (F.size) { Object.assign(grab, mid(), { t: performance.now() }); v.va = v.ve = 0; return; } const t = performance.now(); if (t - grab.t > 90 || still) v.va = v.ve = 0; v.va = clamp(v.va, -200, 200); v.ve = clamp(v.ve, -120, 120);
  if (!grab.far && t - grab.t0 < 400 && e.type === 'pointerup') { if (t - tapAt < 330) { tapAt = 0; if (tab === 'fly') move = { t: 0, T: still ? .01 : .8, ...from0(), az1: v.az, el1: v.el, r1: v.r < 14 ? FAR : v.r / 2.4, pan1: 0, gas1: v.gas }; if (tab === 'fall') v.home = 1; } else tapAt = t; }
}
function keys(e) { const k = e.key, d = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[k]; if (d) { move = null; if (tab === 'size') zoom(Math.exp((d[0] || -d[1]) * .006)); else if (tab !== 'tele') spin(...d); dirty = true; } else if (k === '+' || k === '=') zoom(1.25); else if (k === '-' || k === '_') zoom(.8); else if (k === 'h') tuck(!bare); else return; e.preventDefault(); }

/* ---------- each frame ---------- */
export function tick(dt) {
  if (tab === 'size') { if (size.to) { const m = size.to; m.t += dt; size.s = lerp(m.from, m.s, ease(m.t / m.T)); if (m.t >= m.T) size.to = null; knob(); dirty = true; } if (dirty) { dirty = false; drawBoard(); } return; }
  if (tab === 'tele') { if (Math.abs(scope.was - scope.x) > 1e-4) { scope.was = scope.x; traced = ''; throughScope(); traced = ''; dirty = true; } if (dirty) { dirty = false; const q = squares(), z = gl.getPixelRatio(), w = mats.warm.uniforms; w.tMap.value = scopeA.texture; w.uPeak.value = peak; w.uBox.value.set(q.a[0] * z, (H - q.a[1] - q.n) * z, q.n * z, q.n * z); paint(mats.warm); } return; }
  if (move) { const m = move; m.t += dt; const e = ease(m.t / m.T); v.az = lerp(m.az, m.az1, e); v.el = lerp(m.el, m.el1, e); v.r = Math.exp(lerp(Math.log(m.r), Math.log(m.r1), e)); v.pan = lerp(m.pan, m.pan1, e); v.gas = lerp(m.gas, m.gas1, e); if (m.t >= m.T) move = null; }
  else if (!F.size && (Math.abs(v.va) > .3 || Math.abs(v.ve) > .3)) { v.az += v.va * dt; v.el += v.ve * dt; const k = Math.exp(-dt * 2.8); v.va *= k; v.ve *= k; hold(); }
  if (v.home) { const k = Math.exp(-dt * 7); v.yaw = Math.atan2(Math.sin(v.yaw), Math.cos(v.yaw)) * k; v.pitch *= k; if (Math.abs(v.yaw) + Math.abs(v.pitch) < .004) { v.yaw = v.pitch = 0; v.home = 0; } }
  let r = v.r, e = Math.sqrt(1 - 1 / v.r), show = 1, pace = 5.5;
  if (fall?.on) { const k = fall.r > 1 ? 4.6 : 3.6; fall.t *= Math.exp(-dt / k); const n = angle(fall.t); fall.r = START * Math.cos(n / 2) ** 2; part(fall.r); read(fall.r, fall.t); if (fall.r < .035) { fall.on = false; fall.done = true; $('hGo').textContent = 'Again'; } pace = clamp(fall.t / 5, 0, 5.5); }
  if (fall) { r = fall.r; e = Math.sqrt(1 - 1 / START); show = smooth(.035, .075, r); } if (!still || fall?.on) time += dt * pace; if (fall?.done && !dirty) return;
  { const x = box.x + box.w / 2, y = box.y + box.h / 2, f = f0(), k = still || !mid0.f ? 1 : 1 - Math.exp(-dt * 6); mid0.x += (x - mid0.x) * k; mid0.y += (y - mid0.y) * k; mid0.f += (f - mid0.f) * k; } // glides over when the words take more or less room
  dirty = false; const u = mats.hole.uniforms, z = gl.getPixelRatio(); trace(r, e); aim(v.az, v.el, v.yaw + Math.atan(v.pan * 8 / v.r), v.pitch, roll()); { const w = fall ? 1 - smooth(1.6, START * .92, Math.log(r + 1) / Math.log(START + 1) * START) : 0, wide = lerp(1.22, 1.75, 1 - smooth(.1, 1.6, r)); v.fish = w; u.uFish.value = w; u.uF.value = Math.exp(lerp(Math.log(mid0.f), Math.log(box.w / 2 / wide), w)) * z; } u.uMid.value.set(mid0.x * z, (H - mid0.y) * z); u.uTime.value = time; u.uGas.value = v.gas; u.uSky.value = lerp(.8, .3, v.gas); u.uShow.value = show; u.uTurn.value.set(...TURN);
  if (v.gas > .01) { const w = Math.max(2, Math.round(W * z / 4)), h = Math.max(2, Math.round(H * z / 4)); if (!glowA || glowA.width !== w || glowA.height !== h) { glowA?.dispose(); glowB?.dispose(); glowA = soft(w, h); glowB = soft(w, h); } u.uPart.value = 1; u.uSize.value.set(w, h); const f = u.uF.value, m = u.uMid.value; u.uF.value = f / 4; m.multiplyScalar(.25); u.tGlow.value = null; paint(mats.hole, glowA); u.uF.value = f; m.multiplyScalar(4);
    const B = mats.blur.uniforms; B.uSize.value.set(w, h); B.uSigma.value = Math.max(2, 7 * z / 2); B.uWide.value = Math.min(22, Math.ceil(B.uSigma.value * 2.4)); for (const s of [1, 2]) { B.uStep.value.set(s, 0); B.tMap.value = glowA.texture; paint(mats.blur, glowB); B.uStep.value.set(0, s); B.tMap.value = glowB.texture; paint(mats.blur, glowA); } u.tGlow.value = glowA.texture; }
  else u.tGlow.value = null; u.uPart.value = 0; u.uSize.value.set(W * z, H * z); paint(mats.hole);
}
const smooth = (a, b, x) => ease((x - a) / (b - a)), TURN = (() => { // turns the hole's own sky so the middle of the Milky Way stands behind it, its band crossing the disk
  const u = (...p) => new V(...p).normalize(), sky = (ra, dec) => u(...O.toWorld(O.fromRaDec(ra, dec))), gc = sky(266.4, -28.94), ngp = sky(192.86, 27.13), a = -2 * RAD, e = 14 * RAD, d = u(-Math.cos(e) * Math.cos(a), -Math.sin(e), -Math.cos(e) * Math.sin(a)), side = u(Math.sin(a), 0, -Math.cos(a)), n = u(0, 1, 0).multiplyScalar(.42).addScaledVector(side, .9); n.addScaledVector(d, -n.dot(d)).normalize(); ngp.addScaledVector(gc, -ngp.dot(gc)).normalize();
  const A = new THREE.Matrix4().makeBasis(d, n, new V().crossVectors(d, n)), B = new THREE.Matrix4().makeBasis(gc, ngp, new V().crossVectors(gc, ngp)), m = B.multiply(A.transpose()).elements; return [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]; })();
function loop(now) {
  if (!open) return; requestAnimationFrame(loop); if (document.hidden || $('photo').open) { last = now; return; } const raw = (now - last) / 1000 || 0; last = now; tick(Math.min(.1, raw));
  if (tab === 'fly' || tab === 'fall') { slow = slow * .95 + raw * .05; if (++frames > 50 && slow > .03 && ratio > .7) { ratio = Math.max(.7, ratio * .78); gl.setPixelRatio(ratio); gl.setSize(W, H, false); frames = 0; slow = .016; } } // a slow phone gets a coarser picture instead of a jerky one
}
export const state = () => ({ tab, look: LOOKS[look].id, hole, bare, ...v, fall: fall && { ...fall }, moving: !!move, box: { ...box }, size: { ...size }, scope: { ...scope }, peak, f0: f0(), ratio: gl?.getPixelRatio() });
export const set = o => { Object.assign(v, o); move = null; dirty = true; };
export { to, view, sized, fit, drop, hover };
