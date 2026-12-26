// Slingshot: launch a probe, then let the planets' gravity throw it on. The sums are in slingmath.js; this is the game on top.
import * as M from './slingmath.js';
import * as O from './orbits.js';
import { BODIES } from './data.js';
import { pic } from './thumbs.js';
import { openPhoto } from './photo.js';
const { WORLDS, at, EARTH, KMS, MPH, AU_MI, along } = M, day = M.JD, km = r => r / M.AU_KM;
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, num = (x, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d });
const date = d => new Date((d - 2440587.5) * 864e5).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const span = d => { d = Math.abs(d); if (d < 1.5) return '1 day'; if (d < 100) return Math.round(d) + ' days'; const m = Math.round(d / 30.44), y = Math.floor(m / 12), r = m % 12; return y < 2 ? m + ' months' : `${y} years` + (r ? ` ${r} month${r > 1 ? 's' : ''}` : ''); };
const brief = d => d > 730 ? num(d / 365.25, 1) + ' years' : span(d);
const miles = au => { const m = au * AU_MI; return m >= 1e9 ? num(m / 1e9, 1) + ' billion miles' : m >= 1e6 ? num(m / 1e6, m < 1e7 ? 1 : 0) + ' million miles' : num(Math.max(100, Math.round(m / (m < 1e5 ? 100 : 1000)) * (m < 1e5 ? 100 : 1000))) + ' miles'; };
const mph = v => num(Math.round(v * MPH / 100) * 100);
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; }

/* reach: how near the probe has to come, in Earth-Sun distances, for its thrusters to do the rest. pass: how near the real one flew, from the planet's middle. how: a launch like the real one. up: miles above each planet on the real pass, worked out from the table of the NASA Space Science Data Coordinated Archive. */
export const MISSIONS = [
  { id: 'mars', name: 'Catch Mars', like: 'Perseverance', year: 2020, goal: 'Mars keeps moving while you fly. Aim for where it will be.', from: '2020-03-01', to: '2020-12-31', start: '2020-04-25', push: 4.4, limit: 460, real: ['2020-07-30', '2021-02-18'], how: ['2020-07-30', 3.66, -16.35], legs: [{ to: 'mars', reach: .08, pass: 9000 }], shot: ['mars1'], done: 'Every trip to Mars has to wait for a launch window like this one. They come about 26 months apart.' },
  { id: 'escape', name: 'Leave the Sun', like: 'Pioneer 10', year: 1972, goal: 'This rocket isn’t strong enough to get away from the Sun. Jupiter is.', from: '1971-11-01', to: '1972-06-30', start: '1971-12-10', push: 9.6, limit: 1100, real: ['1972-03-02', '1973-12-04'], how: ['1972-03-02', 9.128, .62], legs: [{ to: 'jupiter', reach: .2 }], up: [81000], away: true, wide: 9, done: 'Pioneer 10 was the first thing people made that will never come back to the Sun. It is still going.' },
  { id: 'saturn', name: 'On to Saturn', like: 'Voyager 1', year: 1977, goal: 'Reach Jupiter, then let it bend you toward Saturn.', from: '1977-06-01', to: '1977-12-31', start: '1977-07-10', push: 10.6, limit: 1000, real: ['1977-09-05', '1979-03-05', '1980-11-12'], how: ['1977-09-05', 10.295, -3.3], legs: [{ to: 'jupiter', reach: .2 }, { to: 'saturn', reach: .3, pass: 184000 }], up: [173000], shot: ['pbd'], done: 'Voyager 1 is now farther from home than anything else people have made. In 1990 it turned around and took this picture of Earth.' },
  { id: 'mercury', name: 'Brake for Mercury', like: 'Mariner 10', year: 1973, goal: 'Falling in is hard, because you start with Earth’s speed. Pass in front of Venus to lose some.', hint: 'Mercury is only in the right place if you get to Venus between January 29 and February 12, 1974.', from: '1973-09-15', to: '1973-12-31', start: '1973-10-01', push: 5, limit: 230, inner: true, real: ['1973-11-03', '1974-02-05', '1974-03-29'], how: ['1973-11-03', 4.063, 8.98], legs: [{ to: 'venus', reach: .06 }, { to: 'mercury', reach: .1, pass: 3143 }], up: [3600], shot: ['venus2'], done: 'Mariner 10 was the first probe to change course with a planet’s gravity. It took this picture of Venus on the way past.' },
  { id: 'tour', name: 'The Grand Tour', like: 'Voyager 2', year: 1977, goal: 'Jupiter, Saturn, Uranus, Neptune: four worlds, one rocket. They line up for this only about every 175 years.', from: '1977-06-01', to: '1977-12-31', start: '1977-07-10', push: 10.6, limit: 1000, real: ['1977-08-20', '1979-07-09', '1981-08-25', '1986-01-24', '1989-08-25'], how: ['1977-08-20', 9.854, 18.5], legs: [{ to: 'jupiter', reach: .2 }, { to: 'saturn', reach: .3 }, { to: 'uranus', reach: .5 }, { to: 'neptune', reach: .6, pass: 29220 }], up: [405000, 64000, 50800], shot: ['neptune1', 'triton1', 'uranus1', 'miranda1'], done: 'Voyager 2 is still the only probe that has been to Uranus and Neptune. These are its pictures.' },
];
const TRIP = { mercury: 200, venus: 250, mars: 460, jupiter: 1100, saturn: 1600, uranus: 3000, neptune: 3200 }; // how long to look ahead for a planet
const DIAL = 8, SIZE = { mercury: 4.5, venus: 7, earth: 7.5, mars: 5.5, jupiter: 14, saturn: 9.5, uranus: 9, neptune: 9 }, PIC = { saturn: 2.33 }, MOONS = { jupiter: ['io', 'europa', 'ganymede', 'callisto'], saturn: ['titan'], uranus: ['miranda', 'titania', 'oberon'], neptune: ['triton'] };
const THE = id => WORLDS[at[id]].name, whose = id => THE(id) + '’s';

let root, cv, c, W = 0, H = 0, R = 1, open = false, dirty = true, last = 0, out = () => {}, G = null, rings = null, pics = {}, pending = 0;
const cam = { x: 0, y: 0, k: 100 }, goal = { x: 0, y: 0, k: 100 }, view = { x: 0, y: 0, w: 1, h: 1 }, box = { x: 0, y: 0, r: 0 };
const book = (() => { try { return JSON.parse(localStorage.getItem('slingshot')) || {}; } catch { return {}; } })(), keep = () => { try { localStorage.setItem('slingshot', JSON.stringify(book)); } catch { /* private window: the stars last until it closes */ } };

/* ---------- the page around it ---------- */
const STAR = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1-5.4-3-5.4 3 1.1-6.1L3.2 9.6l6.1-.8z"/></svg>`;
function build() {
  root = $('sling'); cv = el('canvas', { id: 'chart', tabIndex: 0, role: 'img' }); c = cv.getContext('2d');
  root.append(cv, el('div', { id: 'gauge', hidden: true }, el('b'), el('span', {}, 'miles an hour around the Sun'), el('p')), el('header', {}, el('button', { type: 'button', id: 'sBack' }), el('button', { type: 'button', id: 'sTuck', className: 'tuck', hidden: true }), el('button', { type: 'button', id: 'sAgain', hidden: true }, 'Start over')), el('section', { id: 'missions' }), el('section', { id: 'helm', hidden: true }), el('p', { id: 'sSay', role: 'status' }));
  $('sBack').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span></span>'; $('sBack').onclick = back; $('sTuck').innerHTML = $('tuck').innerHTML; $('sTuck').onclick = () => tuck(!bare); tuck(false); $('sAgain').onclick = () => begin(G.m, true);
  $('helm').innerHTML = `<div id="lens"></div><h2 id="sHead"></h2><p id="sText"></p><div id="sRead"></div><label id="sWhen"><span>Launch day</span><b></b><input type="range" step="1"></label><p id="sHint"></p><div id="sWon"></div><div id="sRow"><button type="button" id="ahead" role="switch" aria-checked="false"><span>Look ahead</span><i></i></button><button type="button" id="sShow" hidden>Show me</button><button type="button" id="sGo"></button></div>`;
  $('sWhen').querySelector('input').oninput = e => { if (G.phase !== 'aim') return; G.day = day(G.m.from) + e.target.valueAsNumber; G.auto = null; plan(); };
  $('ahead').onclick = () => { G.look = !G.look; if (G.look) G.peeked = true; $('ahead').setAttribute('aria-checked', G.look); tell(); }; $('sGo').onclick = () => G.act?.(); $('sShow').onclick = () => G.show?.();
  for (const w of WORLDS) { const i = new Image(); i.onload = () => { dirty = true; }; i.src = pic(`maps/thumb-${w.id}.webp`); pics[w.id] = i; } pics.sun = new Image(); pics.sun.onload = () => { dirty = true; }; pics.sun.src = pic('maps/thumb-sun.webp');
  wire(); addEventListener('keydown', e => { if (open && e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); back(); } });
  addEventListener('resize', () => { if (open) fit(); }); new ResizeObserver(() => { if (open) fit(); }).observe($('helm'));
}
function wire() { cv.addEventListener('pointerdown', grab); cv.addEventListener('pointermove', drag); for (const e of ['pointerup', 'pointercancel']) cv.addEventListener(e, drop); cv.addEventListener('keydown', keys); }
/** If flights stutter, draw without the graphics chip, which some devices do faster; if that is slow too, draw a little less sharply. */
let slow = 0, frames = 0, plain = false, sharp = 2;
function pace(raw) { if (!G?.anim || raw > 5) { slow = frames = 0; return; } slow += raw; if (++frames < 45) return; const f = slow / frames; slow = frames = 0; if (f < .034) return; if (!plain) { plain = true; const n = cv.cloneNode(); cv.replaceWith(n); cv = n; c = cv.getContext('2d', { willReadFrequently: true }); wire(); W = 0; fit(); } else if (sharp > 1) { sharp = Math.max(1, sharp - .5); fit(); } }
export function start(leave) { out = leave; if (!root) build(); open = true; root.hidden = false; document.body.classList.add('slinging'); menu(); last = performance.now(); requestAnimationFrame(loop); root.tabIndex = -1; root.focus({ preventScroll: true }); }
export function stop() { open = false; if (root) root.hidden = true; document.body.classList.remove('slinging'); }
export const playing = () => open;
function back() { if (G) { G = null; menu(); } else { stop(); out(); } }
/** Clears the words a pilot doesn't need: the figures, the switches and the way back stay. */
let bare = false; function tuck(on) { bare = on; root.classList.toggle('bare', on); const b = $('sTuck'); b.lastChild.textContent = on ? 'Show text' : 'Hide text'; b.setAttribute('aria-label', b.lastChild.textContent); b.setAttribute('aria-pressed', on); if (G) { tell(); fit(); } }
function menu() {
  G = null; dirty = true; $('sBack').lastChild.textContent = 'Solar system'; $('sTuck').hidden = $('sAgain').hidden = $('helm').hidden = $('gauge').hidden = true; $('missions').hidden = false; $('sSay').classList.remove('on'); root.focus({ preventScroll: true });
  $('missions').replaceChildren(el('h1', {}, 'Slingshot'), el('p', {}, 'A probe that passes close behind a planet gets dragged along and leaves faster. That is how the real ones got so far. Fly five of their trips yourself.'), el('div', { id: 'sList' }, ...MISSIONS.map(m => {
    const s = book[m.id]?.stars || [0, 0, 0], b = el('button', { type: 'button' }), way = ['earth', ...m.legs.map(l => l.to)]; b.dataset.id = m.id; b.innerHTML = `<span class="way">${way.map(w => `<img src="${pic(`maps/thumb-${w}.webp`)}" alt="" width="34" height="34">`).join('<i></i>')}${m.away ? '<i class="on"></i>' : ''}</span><b>${m.name}</b><small>Like ${m.like} in ${m.year}</small><span class="stars" role="img" aria-label="${s.reduce((a, x) => a + x, 0)} of 3 stars">${s.map(STAR).join('')}</span>`; b.onclick = () => begin(m); return b;
  })), el('p', { className: 'key' }, 'One star for getting there, one for doing it without Look ahead, one for being faster than the real thing.')); fit();
}
let sayAt; function say(t, ms = 3200) { const e = $('sSay'); e.textContent = t; e.classList.add('on'); clearTimeout(sayAt); sayAt = setTimeout(() => e.classList.remove('on'), ms); }
function fit() {
  const r = root.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, sharp); if (r.width !== W || r.height !== H || q !== R) { W = r.width; H = r.height; R = q; cv.width = Math.round(W * R); cv.height = Math.round(H * R); }
  const h = $('helm'), b = h.hidden ? null : h.getBoundingClientRect(), side = b && b.height > H * .72 && b.width < W * .7, top = 52; Object.assign(view, side ? { x: 0, y: top, w: b.left, h: H - top } : { x: 0, y: top, w: W, h: Math.max(120, (b ? b.top + ($('lens').hidden ? 14 : 0) : H) - top) }); root.classList.toggle('side', !!side);
  const l = $('lens').getBoundingClientRect(); Object.assign(box, l.width && !h.hidden ? { x: l.left + l.width / 2, y: l.top + l.height / 2, r: Math.min(l.width, l.height) / 2 - 2 } : { r: 0 }); if (G) aimCam(); dirty = true;
}

/* ---------- a mission ---------- */
const heading = d => { const e = G.sky.where(EARTH, d); return Math.atan2(e[3], e[2]) + (G.m.inner ? Math.PI : 0); };
function begin(m, again) {
  const old = again && G; G = { m, look: old ? old.look : false, peeked: old ? old.look : false, tries: old ? old.tries : 0, ghosts: old ? old.ghosts : [], misses: old ? old.misses : 0, sky: old ? old.sky : new M.Sky(day(m.from) - 5, day(m.to) + m.limit + m.legs.slice(1).reduce((s, l) => s + TRIP[l.to], 0) + (m.away ? 5000 : 30)), day: old ? old.day0 : day(m.start), push: old ? old.push : m.push * .72 / KMS, rel: old ? old.rel : m.inner ? .5 : .45, stage: [], hist: [], k: 0 };
  rings = WORLDS.map(w => { const e = O.elementsAt(w.def, day(m.from) + 700), p = new Float64Array(482); for (let i = 0; i <= 240; i++) { const v = O.onOrbit(e, i / 240 * Math.PI * 2); p[i * 2] = v[0]; p[i * 2 + 1] = v[1]; } return p; });
  root.style.setProperty('--c', WORLDS[at[m.legs.at(-1).to]].color); $('missions').hidden = true; $('sTuck').hidden = $('helm').hidden = false; $('sBack').lastChild.textContent = m.name; toAim();
}
const parts = (...show) => { for (const id of ['lens', 'sText', 'sRead', 'sWhen', 'sHint', 'sWon', 'ahead', 'sShow', 'sGo', 'sHead']) $(id).hidden = !show.includes(id); $('sRow').hidden = !['ahead', 'sShow', 'sGo'].some(x => show.includes(x)); };
function toAim() {
  const g = G, m = g.m; g.phase = 'aim'; g.k = 0; g.anim = null; g.miss = null; g.hist = []; g.stage = []; g.L = null; $('gauge').hidden = true; $('sAgain').hidden = true; root.dataset.phase = 'aim';
  parts('sText', 'sRead', 'sWhen', 'ahead', 'sGo', ...(m.hint ? ['sHint'] : []), ...(g.misses > 2 ? ['sShow'] : [])); $('sText').textContent = m.goal; $('sHint').textContent = m.hint || ''; $('sGo').textContent = 'Launch'; $('sGo').disabled = false; g.act = launch; g.show = showLaunch;
  const i = $('sWhen').querySelector('input'); i.min = 0; i.max = Math.round(day(m.to) - day(m.from)); i.value = g.day - day(m.from); $('ahead').setAttribute('aria-checked', g.look); cv.setAttribute('aria-label', 'A map of the solar system from above. Drag to aim the rocket, or use the arrow keys: left and right turn it, up and down change the push.');
  const w = WORLDS[at[m.legs[0].to]]; frame([[0, 0]], Math.max(1.03, w.def.el[0] * (1 + w.def.el[1])) * 1.07); plan(); fit(); snap(); if (!g.taught) { g.taught = true; if (!book[m.id] && m.id === 'mars') say('Drag the orange arrow to aim. Longer is a harder push. The blue one is Earth’s own speed, and you get that for free.', 8000); }
}
function plan() { // the flight as aimed now, worked out afresh with every move of a finger
  const g = G, t = at[g.m.legs[0].to]; g.ang = heading(g.day) + g.rel; g.f = M.fly(g.sky, g.day, M.leave(g.sky, g.day, g.push, g.ang), g.day + g.m.limit, { mute: EARTH, quiet: t }); g.z = M.meet(g.sky, g.f.path, t, { reach: g.m.legs[0].reach }); g.r = M.road(g.sky, g.f.path, t); tell(); dirty = true;
}
const stat = (k, v, n) => el('div', {}, el('small', {}, k), el('b', {}, v), ...(n ? [el('small', {}, n)] : []));
function tell() { // the figures under the map
  const g = G; dirty = true; if (!g) return; root.classList.toggle('look', !!g.look); const goalOf = i => g.m.legs[i];
  if (g.phase === 'aim') {
    const to = goalOf(0).to; $('sWhen').querySelector('b').textContent = date(g.day);
    $('sRead').replaceChildren(stat('Push from the rocket', mph(g.push) + ' mph', g.push > g.m.push / KMS * .995 ? 'as hard as it goes' : ''), g.r ? stat(`At ${whose(to)} orbit`, date(g.r.t), `after ${span(g.r.t - g.day)}`) : stat(`At ${whose(to)} orbit`, 'Never', g.m.inner ? 'push harder, or more against Earth’s motion' : 'push harder, or more along Earth’s motion'));
    if (g.look) $('sHint').textContent = ''; $('sHint').hidden = !(g.m.hint && !g.look) && !g.look; if (g.look) $('sHint').textContent = g.z.d < goalOf(0).reach ? `Close enough. The thrusters can do the rest.` : `Misses ${THE(to)} by ${miles(g.z.d)}.`;
  } else if (g.phase === 'pass') {
    const L = g.L, w = WORLDS[L.i], hit = g.pf.hit === L.i, next = goalOf(g.k + 1), rp = g.pf.near[L.i].d; const gap = g.m.inner ? 12 : 60, away = Math.hypot(...g.sky.where(L.i, L.t).slice(0, 2)), pace = t => Math.sqrt(2 * (M.spare(along(g.pf.path, t)) + M.GM_SUN / away)), v0 = pace(L.t - gap), v1 = hit ? 0 : pace(L.t + gap), more = v1 - v0; g.kick = more;
    $('sHead').textContent = `Pass ${w.name}`; $('sText').textContent = g.none ? `No pass from here gets to ${next ? THE(next.to) : 'freedom'}. Get to ${w.name} ${g.k ? 'another way' : 'on another date'}: start over.` : hit ? `That runs straight into ${w.name}.` : g.k || g.tried ? 'Drag to choose the side and how close.' : 'Drag to choose the side and how close. Behind the planet speeds you up, in front slows you down.';
    const s1 = hit ? stat('How close', 'Too close', 'it hits') : stat('How close', miles(rp - w.r), `above ${w.name}`), s2 = hit ? stat('Speed', 'None', '') : stat('Speed after', mph(v1) + ' mph', (more >= 0 ? '+' : '−') + mph(Math.abs(more)));
    const s3 = g.m.away ? stat('Then', hit ? '' : g.free > 0 ? 'Gone for good' : 'Falls back', hit ? '' : g.free > 0 ? 'fast enough to leave the Sun' : 'the Sun still wins') : g.r ? stat(`At ${whose(next.to)} orbit`, date(g.r.t), `after ${brief(g.r.t - L.t)}`) : stat(`At ${whose(next.to)} orbit`, hit ? '' : 'Never', '');
    $('sRead').replaceChildren(s1, s2, s3); $('sHint').hidden = !(g.look && next && !hit); if (!$('sHint').hidden) $('sHint').textContent = g.y.d < next.reach ? 'Close enough. The thrusters can do the rest.' : `Misses ${THE(next.to)} by ${miles(g.y.d)}.`;
  }
}
/* ---------- launching, passing, arriving ---------- */
const until = (path, t) => { const o = []; for (let i = 0; i < path.length; i += 5) if (path[i] < t) o.push(path[i], path[i + 1], path[i + 2], path[i + 3], path[i + 4]); o.push(...along(path, t)); return o; }, join = (a, b) => a.concat(b.slice(5));
/** Gets ready for planet k: the nudge that lines the probe up, a first choice of pass, and a search for the pass that works. */
function near(k, path, z, from) {
  const g = G, leg = g.m.legs[k], next = g.m.legs[k + 1], i = at[leg.to], tp = from + (z.t - from) * .35, L = M.lineUp(g.sky, along(path, tp), i, z, z.t + (next ? TRIP[next.to] : g.m.away ? 4200 : 40)); L.from = from; L.lead = until(path, tp);
  L.span = L.crash * DIAL; L.ends = !next && !g.m.away; if (L.ends) { L.b0 = L.aimFor(Math.max(km(leg.pass), 1.15 * WORLDS[i].r)) * -L.ahead; return L; }
  L.b0 = L.ahead * L.span * (g.m.inner ? -.62 : .62); L.job = { list: [], best: null, j: 0 }; return L;
}
const grade = (L, b) => { const g = G; if (Math.abs(b) < L.crash) return 9e9; const f = L.fly(b); if (f.hit === L.i) return 9e9; if (g.m.away) return -M.spare(along(f.path, L.t + 100)); const n = g.m.legs[L.k + 1], y = M.meet(g.sky, f.path, at[n.to], { from: L.t + 15, reach: n.reach }); L.job.when = y.t; return y.d; };
function search(L, ms) { // a little at a time, while the probe is on its way
  const J = L.job; if (!J || J.done) return true; const end = performance.now() + ms, N = 130;
  while (performance.now() < end) {
    if (J.j <= N) { const b = L.span * (J.j / N * 2 - 1), q = grade(L, b); J.list.push([q, b, J.when]); J.j++; if (J.j > N) { const s = J.list, low = s.filter((e, i) => e[0] < 8e9 && e[0] <= (s[i - 1]?.[0] ?? 9e9) && e[0] <= (s[i + 1]?.[0] ?? 9e9)).sort((a, b) => a[0] - b[0]).slice(0, 3); J.low = low; J.step = L.span / N; J.n = 0; } continue; }
    if (J.n >= 9 || !J.low.length || G.m.away) { J.best = J.low.sort((a, b) => a[0] - b[0])[0] || null; J.done = true; const n = G.m.legs[L.k + 1]; J.ok = !!J.best && (G.m.away ? J.best[0] < 0 : J.best[0] < n.reach); return true; }
    for (const e of J.low) for (const s of [-1, 1]) { const b = e[1] + s * J.step, q = grade(L, b); if (q < e[0]) { e[0] = q; e[1] = b; e[2] = J.when; } } J.step /= 2; J.n++;
  }
  return false;
}
function launch() {
  const g = G, leg = g.m.legs[0]; g.tries++; g.day0 = g.day; g.auto = null; helmDown();
  if (g.f.hit === null && g.z.d < leg.reach) { const L = near(0, g.f.path, g.z, g.day); L.k = 0; g.L = L; flyIn(L); }
  else miss(0, g.f, g.r, g.z, g.day, g.f.path);
}
const helmDown = () => { $('sSay').classList.remove('on'); parts('sGo'); $('sGo').textContent = 'Skip'; G.act = () => { if (G.anim) G.anim.fast = true; }; $('sGo').disabled = false; root.dataset.phase = 'fly'; $('gauge').hidden = false; $('sAgain').hidden = true; G.phase = 'fly'; fit(); };
/** From where the probe is to just short of planet L.i, or right up to it if the mission ends there. */
function flyIn(L) {
  const g = G, f = L.fly(L.b0); g.b = L.b0; const path = join(L.lead, f.path);
  if (L.ends) { const te = f.near[L.i].t; return play(path, te + .0001, [{ i: L.i, t: te, d: f.near[L.i].d }], () => won(path, te), { hold: 1.4 }); }
  const t = L.t - Math.max(4, (L.t - L.from) * .045); play(path, t, [], () => toPass(L, t), { say: L.nudge * KMS > .02 && !g.tried ? [L.lead.at(-5), 'A nudge from the thrusters'] : null });
}
/** The whole flight so far, up to time t, with this pass set to b. */
const flown0 = (L, b, t) => { const p = until(join(L.lead, L.fly(b).path), t); return L.base ? join(L.base, cut(p, L.base.at(-5))) : p; };
const cut = (p, t) => { const o = [...along(p, t)]; for (let i = 0; i < p.length; i += 5) if (p[i] > t) o.push(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4]); return o; };
function toPass(L, t, b) {
  const g = G; g.phase = 'pass'; root.dataset.phase = 'pass'; g.anim = null; g.miss = null; g.L = L; g.k = L.k; g.t = t; g.b = b ?? L.b0; g.hist = flown0(L, L.b0, t); $('gauge').hidden = true; $('sAgain').hidden = false; while (!search(L, 50)) { /* finish the search */ } g.none = !L.job.ok; g.stage.length = L.k; g.stage[L.k] = { L, t }; g.track = g.hist;
  parts('lens', 'sHead', 'sText', 'sRead', 'ahead', 'sGo', ...(g.misses > 2 && !g.none ? ['sShow'] : [])); if (g.m.away) $('ahead').hidden = true; $('sGo').textContent = 'Fly it'; g.act = pass; g.show = showPass; $('ahead').setAttribute('aria-checked', g.look);
  cv.setAttribute('aria-label', `Close-up of ${WORLDS[L.i].name}. Drag sideways, or use the arrow keys, to choose how the probe passes.`);
  const p = g.sky.where(L.i, L.t), a = [p[0], p[1]], n = g.m.legs[L.k + 1]; if (g.m.away) frame([[0, 0]], g.m.wide); else { const q = g.sky.where(at[n.to], L.job.best?.[2] || L.t + 400), pts = [a, [q[0], q[1]]]; if (L.k === 0) pts.push([1.7, 1.7], [-1.7, -1.7]); if (g.m.inner) frame([[0, 0]], 1.05); else frame(pts, 0, .16); } turn(); fit();
}
function turn() { // the pass as set on the dial
  const g = G, L = g.L, n = g.m.legs[L.k + 1]; g.pf = L.fly(g.b); dirty = true; if (g.m.away) g.free = g.pf.hit === L.i ? -1 : M.spare(along(g.pf.path, L.t + 100)); else { g.y = M.meet(g.sky, g.pf.path, at[n.to], { from: L.t + 15, reach: n.reach }); g.r = M.road(g.sky, g.pf.path, at[n.to], L.t + 5); if (g.pf.hit === at[n.to]) { const e = g.pf.end; g.r = { t: e[0], x: e[1], y: e[2], late: 0 }; } }
  const w = WORLDS[L.i], rel = []; const p = g.pf.path; for (let i = 0; i < p.length; i += 5) { const o = g.sky.where(L.i, p[i]), x = p[i + 1] - o[0], y = p[i + 2] - o[1]; if (Math.hypot(x, y) < L.span * 4) rel.push(x, y); else if (p[i] > L.t + 5) break; } g.rel2 = rel; tell();
}
function pass() {
  const g = G, L = g.L, n = g.m.legs[L.k + 1], f = g.pf, w = WORLDS[L.i], te = f.near[L.i].t, enc = [{ i: L.i, t: te, d: f.near[L.i].d }], path = cut(f.path, g.t), before = flown0(L, g.b, g.t); g.stage[L.k].up = f.near[L.i].d - w.r; g.tried = true; g.auto = null; helmDown();
  if (f.hit === L.i) return play(path, f.end[0], enc, () => crash(L), { boom: true, before });
  if (g.m.away) { const t = L.t + (g.free > 0 ? 1500 : 1400); return play(path, t, enc, () => { if (g.free > 0) won(path, te, t); else fail('The Sun pulls it back.', 'Not enough speed from Jupiter. Pass behind it, and closer.', path, t); }, { hold: .2, before }); }
  if ((f.hit === null || f.hit === at[n.to]) && g.y.d < n.reach) { const N = near(L.k + 1, f.path, g.y, L.t); N.k = L.k + 1; N.base = before; const whole = cut(N.lead, g.t); if (N.ends) { const h = N.fly(N.b0), all = join(whole, h.path), t2 = h.near[N.i].t; return play(all, t2 + .0001, [...enc, { i: N.i, t: t2, d: h.near[N.i].d }], () => won(all, t2), { hold: 1.4, before }); }
    g.L = N; const h = N.fly(N.b0), all = join(whole, h.path), t = N.t - Math.max(4, (N.t - L.t) * .045); return play(all, t, enc, () => toPass(N, t), { before }); }
  miss(L.k + 1, f, g.r, g.y, L.t, path, enc, before);
}
function miss(k, f, r, z, from, path, enc = [], before = null) {
  const g = G, to = g.m.legs[k].to; let t = r ? r.t : 0; if (!r) { let best = g.m.inner ? 9e9 : 0; for (let i = 0; i < f.path.length; i += 5) { if (f.path[i] < from + 20) continue; const d = Math.hypot(f.path[i + 1], f.path[i + 2]); if (g.m.inner ? d < best : d > best) { best = d; t = f.path[i]; } } t = Math.min(f.end[0], t + 20); }
  const late = r ? r.late : 0, name = THE(to), hit = f.hit !== null && f.end[0] <= t + 1; if (hit) t = f.end[0];
  play(path, t, enc, () => { if (hit) { g.boom = 0; g.boomAt = f.end; return fail(`Straight into ${WORLDS[f.hit].name}.`, 'Nobody planned that.', path, t); } const p = along(path, t), o = g.sky.where(at[to], t); g.miss = r ? { a: [p[1], p[2]], b: [o[0], o[1]], d: Math.hypot(p[1] - o[0], p[2] - o[1]) } : null;
    fail(!r ? (g.m.inner ? 'It never got close.' : 'Not enough push.') : late > 0 ? ['Too late.', `${name} didn’t wait.`][g.misses % 2] : ['Too early.', 'Nobody home yet.'][g.misses % 2], !r ? (g.m.inner ? `It kept too much speed to fall as far in as ${name}.` : `The Sun pulled it back before it got as far as ${name}.`) : late > 0 ? `${name} went by ${span(late)} ago and is ${miles(g.miss.d)} on. Aim farther ahead of it.` : `${name} is ${miles(g.miss.d)} away and gets here in ${span(late)}. Aim less far ahead.`, path, t); }, { frame: true, before });
}
function crash(L) { const g = G, w = WORLDS[L.i]; g.boom = 0; g.boomAt = along(g.pf.path, g.pf.end[0]); fail(`Straight into ${w.name}.`, { jupiter: 'Jupiter didn’t even notice.', saturn: 'Saturn swallowed it whole.', uranus: 'Uranus has one more thing in it now.' }[w.id] || `That is one more crater. Slide the dot off the planet.`, null, g.pf.end[0]); }
function fail(head, text, path, t) {
  const g = G; g.misses++; if (path) { g.ghosts.push({ k: g.k, passed: !!g.L && g.stage.length > 0, p: until(path, t) }); if (g.ghosts.length > 5) g.ghosts.shift(); }
  g.phase = 'miss'; root.dataset.phase = 'miss'; g.t = t; $('gauge').hidden = true; const s = g.stage[g.k]; parts('sHead', 'sText', 'sGo', ...(g.misses > 2 ? ['sShow'] : [])); $('sHead').textContent = head; $('sText').textContent = text + (g.misses === 2 && !g.look ? ' Look ahead can help, if you want it.' : ''); $('sGo').textContent = s ? 'Try that pass again' : 'Try again'; $('sAgain').hidden = !s;
  g.act = () => { const b = g.b; if (s) toPass(s.L, s.t, b); else toAim(); }; g.show = () => { g.act(); g.show(); }; fit(); $('sGo').focus({ preventScroll: true });
}
function won(path, te, t = te) {
  const g = G, m = g.m; g.phase = 'won'; root.dataset.phase = 'won'; g.t = t; $('gauge').hidden = true; g.hist = g.before ? join(g.before, cut(path, g.before.at(-5))) : path; const took = te - g.day0, theirs = day(m.real.at(-1)) - day(m.real[0]), fast = took < theirs - .5 && !g.shown, s = [1, g.peeked ? 0 : 1, fast ? 1 : 0], b = book[m.id] ||= { stars: [0, 0, 0] }, record = b.best && took < b.best - .5; b.stars = b.stars.map((x, i) => x || s[i]); b.best = Math.min(b.best || 1e9, Math.round(took * 10) / 10); keep();
  const last1 = THE(m.legs.at(-1).to); parts('sHead', 'sText', 'sWon', 'sGo', 'sShow'); $('sHead').textContent = m.away ? 'Gone for good.' : `You made it to ${last1}.`; $('sText').textContent = `${num(took)} days from launch${m.away ? ' to Jupiter' : ''}. The real ${m.like} took ${num(theirs)}.${record ? ' Your fastest yet.' : g.shown ? ' Now try it your own way.' : ''}`;
  const shot0 = m.shot?.[0], graph = el('canvas', { id: 'sGraph', role: 'img', ariaLabel: 'How fast the probe was going, from launch to the end' }); $('sWon').replaceChildren(el('div', { className: 'stars', role: 'img', ariaLabel: `${s.reduce((a, x) => a + x, 0)} of 3 stars`, innerHTML: s.map((x, i) => `<span>${STAR(x)}<small>${['Made it', 'No Look ahead', 'Beat ' + m.like][i]}</small></span>`).join('') }), el('p', { className: 'gl' }, 'Your speed around the Sun'), graph, ...(m.up ? [el('div', { className: 'passes' }, el('small', {}, 'How close'), el('small', {}, 'You'), el('small', {}, m.like), ...m.up.flatMap((u, j) => [el('span', {}, THE(m.legs[j].to)), el('b', {}, miles(g.stage[j].up)), el('b', {}, miles(u / AU_MI))]))] : []), el('div', { className: 'then' }, ...(shot0 ? [el('button', { type: 'button', onclick: () => openPhoto(m.shot, 0), ariaLabel: 'Open the photograph' }, el('img', { src: pic(`p/${shot0}-t.webp`), alt: '', width: 56, height: 56 }))] : []), el('p', {}, m.done)));
  const i = MISSIONS.indexOf(m), next = MISSIONS[i + 1]; $('sGo').textContent = next ? 'Next mission' : 'All missions'; g.act = () => { if (next) { G = null; begin(next); } else back(); }; $('sShow').textContent = 'Fly it again'; g.show = () => { $('sShow').textContent = 'Show me'; g.misses = 0; g.ghosts = []; g.day = g.day0; g.peeked = g.look; g.shown = false; toAim(); }; g.act0 = 1; fit(); chartSpeed(graph); $('sAgain').hidden = true;
}
function chartSpeed(e) { // how fast it went, and where the planets kicked it
  const h = G.hist, w = e.clientWidth || 300, H1 = 92; e.width = w * R; e.height = H1 * R; const x = e.getContext('2d'); x.scale(R, R); let top = 0; const n = h.length / 5, t0 = h[0], t1 = h.at(-5), pts = []; for (let i = 0; i < n; i++) { const v = Math.hypot(h[i * 5 + 3], h[i * 5 + 4]) * MPH; pts.push([h[i * 5], v]); } const kicks = G.m.legs.slice(0, G.m.away ? 1 : -1).map((l, i) => ({ name: THE(l.to), t: G.stage[i]?.L.t })).filter(k => k.t), calm = pts.filter(p => !kicks.some(k => Math.abs(p[0] - k.t) < 3) && (G.m.away || t1 - p[0] > (G.m.inner ? 1.5 : 30))); top = Math.max(...calm.map(p => p[1])) * 1.06; const low = Math.min(...calm.map(p => p[1])) * .8;
  const X = t => 2 + (w - 4) * (t - t0) / (t1 - t0), Y = v => 16 + (H1 - 22) * (1 - (clamp(v, low, top) - low) / (top - low)), col = getComputedStyle(root).getPropertyValue('--c'); x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); x.strokeStyle = col; x.lineWidth = 2; x.lineJoin = 'round'; x.stroke(); x.lineTo(X(t1), H1); x.lineTo(X(t0), H1); x.fillStyle = col; x.globalAlpha = .13; x.fill(); x.globalAlpha = 1;
  x.font = '500 13px Jost,system-ui,sans-serif'; x.fillStyle = '#f5f0e6'; for (const k of kicks) { const a = x.measureText(k.name).width; x.fillText(k.name, clamp(X(k.t) - a / 2, 2, w - a - 2), 12); x.fillStyle = '#ffffff40'; x.fillRect(X(k.t), 17, 1, H1 - 17); x.fillStyle = '#f5f0e6'; } const f = calm[0], z = calm.at(-1); x.fillStyle = '#beb6a9'; x.font = '400 13px Jost,system-ui,sans-serif'; const s = num(Math.round(z[1] / 100) * 100) + ' mph'; x.textAlign = 'right'; const zy = Y(z[1]); x.lineWidth = 4; x.strokeStyle = '#000c'; x.strokeText(s, w - 3, zy > 40 ? zy - 7 : zy + 17); x.fillText(s, w - 3, zy > 40 ? zy - 7 : zy + 17); x.textAlign = 'left'; x.lineWidth = 4; x.strokeStyle = '#000c'; x.textAlign = 'left'; if (!kicks.length || X(kicks[0].t) > 90) x.fillText(num(Math.round(f[1] / 100) * 100), 6, Math.min(H1 - 6, Y(f[1]) + 26));
}
/* Show me: the arrow, or the dot, moves by itself to a place that works. */
function showLaunch() { const g = G, w = g.m.how, d = day(w[0]); g.peeked = g.shown = true; g.auto = { t: 0, from: [g.day, g.push, g.rel], to: [d, w[1] / KMS, w[2] / 180 * Math.PI], run(k) { g.day = Math.round(lerp(this.from[0], this.to[0], k)); g.push = lerp(this.from[1], this.to[1], k); g.rel = lerp(this.from[2], this.to[2], k); $('sWhen').querySelector('input').value = g.day - day(g.m.from); plan(); }, end() { say(`This is how ${g.m.like} went. Press Launch.`, 5000); } }; }
function showPass() { const g = G, b = g.L.job.best; if (!b) return; g.peeked = true; g.auto = { t: 0, from: g.b, to: b[1], run(k) { g.b = lerp(this.from, this.to, k); turn(); }, end() { say('This one works. Press Fly it.', 4000); } }; }

/* ---------- fingers and keys ---------- */
const F = { id: null };
function grab(e) { if (F.id !== null || !G) return; if (G.phase === 'fly') return; if (G.phase !== 'aim' && G.phase !== 'pass') return; F.id = e.pointerId; F.x = e.clientX; F.y = e.clientY; F.t = e.timeStamp; F.v = 0; G.auto = null; G.held = true; cv.setPointerCapture?.(e.pointerId); dirty = true; }
function drag(e) {
  if (e.pointerId !== F.id || !G) return; const g = G, dx = e.clientX - F.x, dy = e.clientY - F.y, dt = Math.max(4, e.timeStamp - F.t); F.v = lerp(F.v, Math.hypot(dx, dy) / dt, .4); F.x = e.clientX; F.y = e.clientY; F.t = e.timeStamp; const fine = clamp(F.v * 2.4, .28, 1); // slow fingers get finer steps
  if (g.phase === 'aim') { const L = arrow(), a = heading(g.day), P = g.m.push / KMS; let x = g.push / P * L * Math.cos(a + g.rel) + dx * fine, y = g.push / P * L * Math.sin(a + g.rel) - dy * fine; aimAt(Math.hypot(x, y) / L * P, Math.atan2(y, x) - a); }
  else if (g.phase === 'pass') { const L = g.L, s = (dx * L.n[0] - dy * L.n[1]) / box.r * seen(g.b) * Math.min(1, fine * .9); g.b = clamp(g.b + s, -L.span, L.span); turn(); }
}
function drop(e) { if (e.pointerId === F.id) { F.id = null; if (G) G.held = false; dirty = true; } }
function aimAt(push, rel) { const g = G, P = g.m.push / KMS; g.push = clamp(push, P * .12, P); g.rel = rel - Math.PI * 2 * Math.round(rel / Math.PI / 2); plan(); }
function keys(e) {
  if (!G || e.ctrlKey || e.metaKey || e.altKey) return; const g = G, s = e.shiftKey ? .2 : 1, k = e.key; let did = true; g.auto = null;
  if (g.phase === 'aim') { const P = g.m.push / KMS; if (k === 'ArrowLeft') aimAt(g.push, g.rel + .035 * s); else if (k === 'ArrowRight') aimAt(g.push, g.rel - .035 * s); else if (k === 'ArrowUp') aimAt(g.push + P * .015 * s, g.rel); else if (k === 'ArrowDown') aimAt(g.push - P * .015 * s, g.rel); else did = false; }
  else if (g.phase === 'pass') { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[k]; if (d) { g.b = clamp(g.b + d * (g.L.n[0] >= 0 ? 1 : -1) * g.L.span * .012 * s, -g.L.span, g.L.span); turn(); } else did = false; } else did = false;
  if (!did && (k === 'Enter' || k === ' ')) { g.act?.(); did = true; } if (did) e.preventDefault();
}

/* ---------- the camera ---------- */
/** Points to keep in view, and how much room round them: r in Earth-Sun distances, or pad as a share of the box. */
function frame(pts, r = 0, pad = 0) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); let a = Math.min(...xs) - r, b = Math.max(...xs) + r, d = Math.min(...ys) - r, e = Math.max(...ys) + r; const m = Math.max(b - a, e - d) * pad + (pad ? .5 : 0); G.look0 = [a - m, b + m, d - m, e + m]; aimCam(); }
function aimCam() { const q = G.look0; if (!q) return; goal.k = Math.min((view.w - 24) / (q[1] - q[0]), (view.h - 24) / (q[3] - q[2])); if (G.phase === 'aim') goal.k = Math.min(goal.k, (Math.min(view.w, view.h) / 2 - arrow() - 24) / 1.02); /* room for the arrow all the way round */ goal.x = (q[0] + q[1]) / 2; goal.y = (q[2] + q[3]) / 2; }
const snap = () => { if (still || !G.seen) { Object.assign(cam, goal); G.seen = true; } };
const X = x => view.x + view.w / 2 + (x - cam.x) * cam.k, Y = y => view.y + view.h / 2 - (y - cam.y) * cam.k, arrow = () => clamp(Math.min(view.w, view.h) * .23, 62, 150), seen = b => G.L.crash * 2.5 + Math.abs(b) * 1.15;

/* ---------- flying ---------- */
function play(path, end, enc, then, o = {}) { const g = G; g.track = path; g.before = o.before || null; g.boom = undefined; g.boomAt = null; g.anim = { path, t: path[0], from: path[0], end, enc: enc.map(e => ({ ...e, rel: null })), then, age: 0, max: (end - path[0]) / clamp(3.4 + enc.length, 4, 7), said: 0, ...o, after: 0, close: 0 }; g.t = path[0]; for (const e of g.anim.enc) { const s = along(path, e.t), w = g.sky.where(e.i, e.t); e.v = Math.hypot(s[3] - w[2], s[4] - w[3]); } if (o.frame) { const p = along(path, end), q = g.look0; frame([[q[0], q[2]], [q[1], q[3]], [p[1], p[2]]]); } }
function fly(dt) { // time runs fast on the long stretches and slows down as a planet comes up
  const g = G, a = g.anim; if (g.L && g.L.job) search(g.L, 5); if (a.after > 0 || a.t >= a.end) { a.after += dt; if (a.after > (a.fast ? .05 : a.hold || .25)) { g.anim = null; g.t = a.end; a.then(); } return; }
  a.age += dt; let r = a.max; const e = a.near = a.enc.reduce((b, x) => !b || Math.abs(x.t - a.t) < Math.abs(b.t - a.t) ? x : b, null); if (e && !still) r = clamp(Math.abs(e.t - a.t) * 2.3 * ease(a.age / 1.5), e.d * 7 / e.v / 2.4, a.max); if (a.fast) r = Math.max(r * 4, a.max * 1.5); a.t = Math.min(a.end, a.t + r * dt); g.t = a.t;
  if (a.say && a.t > a.say[0]) { say(a.say[1], 2200); a.say = null; } if (e && !e.told && a.t > e.t + e.d * 5 / e.v && !a.boom) { e.told = true; if (a.end > e.t + 9) say(`${g.kick > 0 ? '+' : '−'}${mph(Math.abs(g.kick))} mph, from ${WORLDS[e.i].name}’s gravity`, 3600); }
}
function point(dt) { // where the camera looks: the whole map, or down beside a planet while the probe swings past
  const g = G, a = g.anim, m = still ? 1 : 1 - Math.exp(-dt * 3.2), w = g.wide ||= { ...goal }; w.x = lerp(w.x, goal.x, m); w.y = lerp(w.y, goal.y, m); w.k = Math.exp(lerp(Math.log(w.k), Math.log(goal.k), m)); let s = 0, e = a?.near || (g.phase === 'won' && g.last) || (g.phase === 'miss' && g.boomAt && g.last); if (a && a.near) g.last = a.near; if (g.phase === 'aim') g.last = null;
  if (e && !still) { const p = here(), o = g.sky.where(e.i, g.t), d = Math.hypot(p[1] - o[0], p[2] - o[1]), half = Math.min(view.w, view.h) * .3, k1 = Math.min(half * .85 / Math.max(e.d, WORLDS[e.i].r), 62 / WORLDS[e.i].r); const k = Math.exp(lerp(Math.log(w.k), Math.log(clamp(half / d, w.k, k1)), a ? ease(a.age / 1.5) : 1)); s = k1 > w.k ? Math.log(k / w.k) / Math.log(k1 / w.k) : 0; const f = ease(s * 2.2), sx = (o[0] - w.x) * w.k * (1 - f), sy = (o[1] - w.y) * w.k * (1 - f); let x = o[0] - sx / k, y = o[1] - sy / k, z = k; if (g.eye !== e) { g.turnover = g.eye ? { ...cam, t: 0 } : null; g.eye = e; } const v = g.turnover; if (v && v.t < 1) { v.t += dt / .9; const q = ease(v.t); z = Math.exp(lerp(Math.log(v.k), Math.log(k), q)); x = lerp(v.x, x, q); y = lerp(v.y, y, q); } cam.k = z; cam.x = x; cam.y = y; } // from one planet to the next without a jump
  else { Object.assign(cam, w); g.eye = null; } g.close = s; const moving = Math.abs(w.x - goal.x) * w.k + Math.abs(w.y - goal.y) * w.k + Math.abs(w.k / goal.k - 1) * 300 > .3; return moving;
}
const here = () => along(G.track, G.t);
function loop(now) {
  if (!open) return; requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (document.hidden) return; pace(raw); step(dt);
}
export function step(dt) {
  if (!G) { if (dirty) { dirty = false; idle(); } return; } const g = G;
  if (g.auto) { const a = g.auto; a.t = Math.min(1, a.t + dt / (still ? .01 : 1.5)); a.run(ease(a.t)); if (a.t >= 1) { g.auto = null; a.end(); } }
  if (g.anim) { fly(dt); dirty = true; } else if (g.phase === 'aim') g.t = g.day; if (G !== g) return; if (g.boom !== undefined && g.boom < 1.4) { g.boom += dt; dirty = true; } if (point(dt)) dirty = true; if (dirty) { dirty = false; draw(); }
}

/* ---------- drawing ---------- */
const INK = '#f5f0e6', SOFT = '#beb6a9';
function clear() { c.setTransform(R, 0, 0, R, 0, 0); c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round'; }
function idle() { clear(); }
let lx = 0, ly = 0, off = false, pen = false; // the pen skips steps too small to see and lines that stay out of the picture
function start0() { c.beginPath(); pen = false; }
function to(x, y, last) {
  if (!pen) { c.moveTo(x, y); pen = true; lx = x; ly = y; off = false; return; } const d = Math.abs(x - lx) + Math.abs(y - ly); if (d < 2.2 && !last) return;
  if (x < -40 && lx < -40 || x > W + 40 && lx > W + 40 || y < -40 && ly < -40 || y > H + 40 && ly > H + 40) { lx = x; ly = y; off = true; return; } if (off) { c.moveTo(lx, ly); off = false; } c.lineTo(x, y); lx = x; ly = y;
}
function trace(p, a, b, step = 5, ox = 1) { start0(); for (let i = a; i < b; i += step) to(X(p[i + ox]), Y(p[i + ox + 1]), i + step >= b); }
function stretch(path, t0, t1) { // a piece of a flight, ends cut clean
  start0(); const s = along(path, Math.max(t0, path[0])); to(X(s[1]), Y(s[2])); for (let i = 0; i < path.length; i += 5) if (path[i] > t0 && path[i] < t1) to(X(path[i + 1]), Y(path[i + 2])); const e = along(path, Math.min(t1, path[path.length - 5])); to(X(e[1]), Y(e[2]), true);
}
function label(t, x, y, { size = 14, color = INK, weight = 500, align = 'left' } = {}) { c.font = `${weight} ${size}px Jost,system-ui,sans-serif`; c.textAlign = align; c.lineWidth = 4; c.strokeStyle = '#000c'; c.strokeText(t, x, y); c.fillStyle = color; c.fillText(t, x, y); }
function disc(id, x, y, r, a = 1) { const i = pics[id]; c.globalAlpha = a; const s = r * (PIC[id] || 1); if (i.complete && i.naturalWidth) c.drawImage(i, x - s, y - s, s * 2, s * 2); else { c.fillStyle = WORLDS[at[id]]?.color || '#ffc46b'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.globalAlpha = 1; }
const sizeOf = i => Math.max(SIZE[WORLDS[i].id] * (view.w > 700 ? 1.25 : 1), WORLDS[i].r * cam.k);
function draw() {
  const g = G, m = g.m, t = g.phase === 'pass' ? g.L.t : g.t, wide = 1 - ease(g.close * 1.6 || 0), used = new Set(['earth', ...m.legs.map(l => l.to)]), now = m.legs[Math.min(m.legs.length - 1, g.phase === 'pass' ? g.k + 1 : g.k)].to; clear(); c.save(); c.beginPath(); c.rect(view.x, view.y - 52, view.w, view.h + 52); c.clip();
  WORLDS.forEach((w, i) => { c.globalAlpha = wide * (used.has(w.id) ? w.id === now ? .75 : .42 : .2); if (c.globalAlpha < .01) return; c.strokeStyle = used.has(w.id) ? w.color : '#fff'; c.lineWidth = w.id === now ? 1.4 : 1; trace(rings[i], 0, 482, 2, 0); c.stroke(); }); c.globalAlpha = 1;
  { const x = X(0), y = Y(0), r = clamp(.06 * cam.k, 7, 15), q = c.createRadialGradient(x, y, r * .5, x, y, r * 4.5); if (x > -80 && x < W + 80 && wide > .02) { q.addColorStop(0, '#ffc46b70'); q.addColorStop(1, '#ffc46b00'); c.globalAlpha = wide; c.fillStyle = q; c.fillRect(x - 70, y - 70, 140, 140); disc('sun', x, y, r, wide); } }
  for (const h of g.ghosts) { c.globalAlpha = .34 * wide; c.strokeStyle = INK; c.lineWidth = 1; c.setLineDash([2, 5]); trace(h.p, 0, h.p.length); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1;
  const col = '#ffb454'; // the arrow and the dot, the two things you move, look the same in every mission
  if (g.phase === 'aim') aimed(g, m, col); else if (g.phase === 'pass') passed(g, m, col); else flown(g, col);
  const tags = []; const where = WORLDS.map((w, i) => { const o = g.sky.where(i, t); return [X(o[0]), Y(o[1])]; }); // planets over the lines, names over the planets
  WORLDS.forEach((w, i) => { const [x, y] = where[i], r = sizeOf(i), key = used.has(w.id); if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return; const near1 = g.close > .35 ? (g.anim?.near || g.last)?.i === i : true; disc(w.id, x, y, key ? r : Math.min(r, SIZE[w.id] * .72), near1 ? key ? 1 : .6 : wide); if (x < view.x + 4 || x > view.x + view.w - 4 || y < 8 || y > view.y + view.h + 4) return; if (key && near1 && g.close < .6 || !key && w.def.el[0] * cam.k > 70 && wide > .5) tags.push([w, x, y, key ? r * (PIC[w.id] ? 1.6 : 1) : r, key]); });
  tags.sort((a, b) => b[4] - a[4]); const taken = []; for (const [w, x, y, r, key] of tags) { c.font = `500 ${key ? 14 : 13}px Jost,system-ui,sans-serif`; const n = c.measureText(w.name).width; let lx = x + r + 5, ly = y + 5; if (lx + n > view.x + view.w - 4) lx = x - r - 5 - n; const b = [lx - 3, ly - 14, lx + n + 3, ly + 5]; if (taken.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) { if (!key) continue; ly = y + r + 17; lx = x - n / 2; b[0] = lx - 3; b[1] = ly - 14; b[2] = lx + n + 3; b[3] = ly + 5; if (taken.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue; } taken.push(b); c.globalAlpha = key ? 1 : wide * .7; label(w.name, lx, ly, { size: key ? 14 : 13, color: key ? INK : SOFT }); } c.globalAlpha = 1;
  if (g.phase === 'aim') handle(g, m, col); else if (g.phase !== 'pass') ship(g); c.restore(); if (g.phase === 'pass') lens(g, m, col);
}
function aimed(g, m, col) {
  const leg = m.legs[0], t1 = g.r ? Math.min(g.f.end[0], g.r.t + (g.r.t - g.day) * .22) : g.f.end[0]; c.strokeStyle = INK; c.lineWidth = 2; c.setLineDash([7, 6]); stretch(g.f.path, g.day, g.r ? g.r.t : t1); c.stroke(); if (g.r) { c.globalAlpha = .3; stretch(g.f.path, g.r.t, t1); c.stroke(); c.globalAlpha = 1; } c.setLineDash([]);
  if (g.r) { c.fillStyle = INK; c.beginPath(); c.arc(X(g.r.x), Y(g.r.y), 3.6, 0, 7); c.fill(); } if (g.look) future(g, leg, g.z, g.r, g.f.path);
}
/** Look ahead: the planet where it will be when the probe comes by, and the ring it has to get inside. */
function future(g, leg, z, r, path) {
  const i = at[leg.to], tt = z.d < leg.reach || !r ? z.t : r.t, o = g.sky.where(i, tt), x = X(o[0]), y = Y(o[1]), ok = z.d < leg.reach, w = WORLDS[i]; c.strokeStyle = ok ? '#9be08a' : w.color; c.lineWidth = 1.6; c.globalAlpha = .9; c.beginPath(); c.arc(x, y, Math.max(leg.reach * cam.k, 5), 0, 7); c.stroke(); c.globalAlpha = 1; disc(leg.to, x, y, sizeOf(i) * .8, .62);
  if (!ok) { const p = along(path, tt); c.setLineDash([3, 4]); c.strokeStyle = w.color; c.beginPath(); c.moveTo(x, y); c.lineTo(X(p[1]), Y(p[2])); c.stroke(); c.setLineDash([]); } label(`${w.name} by then`, x, y - Math.max(leg.reach * cam.k, sizeOf(i)) - 7, { size: 13, align: 'center', color: ok ? '#b9efac' : INK });
}
function handle(g, m, col) { // the arrow you drag
  const e = g.sky.where(EARTH, g.day), x = X(e[0]), y = Y(e[1]), L = arrow(), h = heading(g.day), a = h + g.rel, q = g.push / (m.push / KMS) * L, tx = x + Math.cos(a) * q, ty = y - Math.sin(a) * q, r = SIZE.earth + 3; const way = Math.atan2(e[3], e[2]);
  { const s = 34, bx = x + Math.cos(way) * (r + 4), by = y - Math.sin(way) * (r + 4), ex = x + Math.cos(way) * (r + s), ey = y - Math.sin(way) * (r + s); c.strokeStyle = c.fillStyle = '#7fb2e6'; c.globalAlpha = .8; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.stroke(); tip(ex, ey, way, 7); c.globalAlpha = 1; if (m.id === 'mars') label('Earth’s own speed', ex + Math.cos(way) * 12, ey - Math.sin(way) * 12 + 4, { size: 12, color: '#a9cdf0', align: Math.cos(way) < -.3 ? 'right' : Math.cos(way) > .3 ? 'left' : 'center' }); }
  c.strokeStyle = '#ffffff2a'; c.lineWidth = 1; c.setLineDash([2, 6]); c.beginPath(); c.arc(x, y, L, 0, 7); c.stroke(); c.setLineDash([]); c.strokeStyle = c.fillStyle = col; c.lineWidth = 4; c.beginPath(); c.moveTo(x + Math.cos(a) * r, y - Math.sin(a) * r); c.lineTo(tx, ty); c.stroke();
  c.globalAlpha = g.held ? .4 : .22; c.beginPath(); c.arc(tx, ty, 21, 0, 7); c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(tx, ty, 9, 0, 7); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke();
}
function tip(x, y, a, s) { c.beginPath(); for (const [d, l] of [[0, s], [2.5, s], [-2.5, s]]) c.lineTo(x + Math.cos(a + d) * l, y - Math.sin(a + d) * l); c.closePath(); c.fill(); }
function passed(g, m, col) {
  const L = g.L, n = m.legs[g.k + 1], hit = g.pf.hit === L.i, f = g.pf; c.strokeStyle = INK; c.lineWidth = 2; c.globalAlpha = .55; if (g.hist.length) { trace(g.hist, 0, g.hist.length); c.stroke(); } c.globalAlpha = 1; if (!hit) { const t1 = m.away ? Math.min(f.end[0], L.t + 4200) : g.r ? g.r.t : f.end[0]; c.setLineDash([7, 6]); stretch(f.path, L.t, t1); c.stroke(); c.setLineDash([]); if (g.r) { c.fillStyle = INK; c.beginPath(); c.arc(X(g.r.x), Y(g.r.y), 3.6, 0, 7); c.fill(); } }
  if (g.look && n && !hit) future(g, n, g.y, g.r, f.path); { const o = g.sky.where(L.i, L.t), x = X(o[0]), y = Y(o[1]), r = sizeOf(L.i) * (PIC[WORLDS[L.i].id] ? 2 : 1) + 7; c.strokeStyle = '#ffffff90'; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
}
function lens(g, m, col) { // the close-up you steer in: true shape and true scale
  const L = g.L, w = WORLDS[L.i], { x: cx, y: cy, r: q } = box; if (q < 20) return; const s = q / seen(g.b), at2 = (x, y) => [cx + x * s, cy - y * s], hit = g.pf.hit === L.i; c.save(); c.beginPath(); c.arc(cx, cy, q, 0, 7); c.fillStyle = '#0c0b10'; c.fill(); c.clip();
  { const f = c.createRadialGradient(cx, cy, 0, cx, cy, q); f.addColorStop(0, w.color + '3c'); f.addColorStop(.5, w.color + '12'); f.addColorStop(1, w.color + '00'); c.fillStyle = f; c.fillRect(cx - q, cy - q, q * 2, q * 2); }
  c.lineWidth = 1; let was = 1e9; for (const id of MOONS[w.id] || []) { const b = BODIES.find(b => b.id === id), r = km(b.a) * s; if (r > q * 1.02 || r < 16) continue; c.strokeStyle = '#ffffff26'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); const a = Math.atan2(L.u[1], L.u[0]) + (g.b > 0 ? -.8 : .8); const y = cy - Math.sin(a) * r; if (Math.abs(y - was) > 13) { label(b.name, cx + Math.cos(a) * r + 4, y, { size: 12, color: SOFT, weight: 400 }); was = y; } }
  const line = b => at2(L.n[0] * b, L.n[1] * b), [ax, ay] = line(-L.span), [bx, by] = line(L.span); c.strokeStyle = '#ffffff55'; c.setLineDash([2, 5]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]); { const [x0, y0] = line(-L.crash), [x1, y1] = line(L.crash); c.strokeStyle = '#ff6a5a'; c.globalAlpha = .75; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.globalAlpha = 1; }
  { const [x, y] = line(g.b); c.strokeStyle = '#ffffff4a'; c.lineWidth = 1; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(x - L.u[0] * q * 2, y + L.u[1] * q * 2); c.lineTo(x, y); c.stroke(); c.setLineDash([]); } // the way it would go if the planet had no pull
  c.strokeStyle = hit ? '#ff8a7a' : INK; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i < g.rel2.length; i += 2) { const [x, y] = at2(g.rel2[i], g.rel2[i + 1]); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); disc(w.id, cx, cy, Math.max(w.r * s, 5));
  { const a = Math.atan2(L.planet[1], L.planet[0]), r = Math.max(w.r * s, 5) * (PIC[w.id] ? 1.7 : 1) + 6; c.strokeStyle = c.fillStyle = w.color; c.lineWidth = 2; const ex = cx + Math.cos(a) * (r + 30), ey = cy - Math.sin(a) * (r + 30); c.beginPath(); c.moveTo(cx + Math.cos(a) * r, cy - Math.sin(a) * r); c.lineTo(ex, ey); c.stroke(); tip(ex, ey, a, 7); }
  { const [x, y] = line(g.b); c.fillStyle = col; c.globalAlpha = g.held ? .42 : .24; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(x, y, 8.5, 0, 7); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 2; c.stroke(); } c.restore();
  c.strokeStyle = '#ffffff70'; c.lineWidth = 1.4; c.beginPath(); c.arc(cx, cy, q, 0, 7); c.stroke(); if (!hit) { const front = Math.sign(g.b) === L.ahead, t = front ? `In front of ${w.name}` : `Behind ${w.name}`; label(t, cx, cy + q - 12, { size: 14, align: 'center', color: front ? '#ffb3a6' : '#b9efac' }); }
}
function flown(g, col) {
  const a = g.anim, p = g.track, e = a?.near || g.last, f = ease((g.close - .3) * 4 || 0); c.strokeStyle = INK; c.lineWidth = 2; if (f < 1) { c.globalAlpha = (1 - f) * .9; if (g.before) { trace(g.before, 0, g.before.length); c.stroke(); } stretch(p, p[0], g.t); c.stroke(); c.globalAlpha = 1; }
  if (f > 0 && e) { // beside a planet the trail is drawn as the planet sees it
    e.rel ||= relative(p, e); const o = g.sky.where(e.i, g.t), q = e.rel, x0 = X(o[0]), y0 = Y(o[1]); c.globalAlpha = f * .35; c.setLineDash([4, 6]); start0(); for (let i = 0; i < q.length; i += 3) to(x0 + q[i + 1] * cam.k, y0 - q[i + 2] * cam.k, i + 3 >= q.length); c.stroke(); c.setLineDash([]); c.globalAlpha = f; c.lineWidth = 2.6; start0(); for (let i = 0; i < q.length && q[i] <= g.t; i += 3) to(x0 + q[i + 1] * cam.k, y0 - q[i + 2] * cam.k); const s = here(); to(X(s[1]), Y(s[2]), true); c.stroke(); c.globalAlpha = 1;
  }
  if (g.miss && g.phase === 'miss') { const { a: q, b: z } = g.miss, x = X(q[0]), y = Y(q[1]), x2 = X(z[0]), y2 = Y(z[1]); c.strokeStyle = '#ff8a7a'; c.lineWidth = 1.6; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); }
}
function relative(p, e) { const o = []; for (let i = 0; i < p.length; i += 5) { const w = G.sky.where(e.i, p[i]), x = p[i + 1] - w[0], y = p[i + 2] - w[1]; if (Math.abs(p[i] - e.t) < 200 && Math.hypot(x, y) < Math.max(e.d, WORLDS[e.i].r) * 60) o.push(p[i], x, y); } return o; }
function ship(g) {
  const s = here(); if (g.boom !== undefined && g.phase === 'miss' && g.boomAt) return burst(g); const x = X(s[1]), y = Y(s[2]); const q = c.createRadialGradient(x, y, 0, x, y, 13); q.addColorStop(0, '#ffffffb0'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(x - 13, y - 13, 26, 26); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill();
  if (!$('gauge').hidden) { const [b, , p] = $('gauge').children, v = num(Math.round(M.speed(s) * MPH / 10) * 10), d = date(g.t); if (b.textContent !== v) b.textContent = v; if (p.textContent !== d) p.textContent = d; }
}
function burst(g) { const o = g.sky.where(g.L ? g.L.i : 0, g.boomAt[0]), t = g.boom, x = X(g.boomAt[1]), y = Y(g.boomAt[2]); if (t > 1.3) return; c.globalAlpha = 1 - t / 1.3; c.strokeStyle = '#ffd9a0'; c.lineWidth = 3 * (1 - t / 1.3) + .5; c.beginPath(); c.arc(x, y, 6 + 46 * Math.sqrt(t), 0, 7); c.stroke(); c.fillStyle = '#ffb060'; for (let i = 0; i < 14; i++) { const a = i * 2.4, r = (20 + i * 5 % 40) * Math.sqrt(t) * 1.4; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 3 * (1 - t / 1.3) + .4, 0, 7); c.fill(); } c.globalAlpha = 1; }
export const inside = { get G() { return G; }, view, box, cam, X, Y, plan, turn, begin: id => begin(MISSIONS.find(m => m.id === id)), still, step, search }; // for the tests
