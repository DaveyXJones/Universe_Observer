// Ties the page together: loading, time, labels, the facts panel and the frame loop.
import { BODIES, CREDITS } from './data.js';
import * as O from './orbits.js';
import { World, THREE, xlerp, smooth, clamp, spread, SUN_MAP, MOON_MAP } from './world.js';
import { Rig } from './camera.js';
import { hands } from './hands.js';
import { Near, sitesOf, siteBy, toward } from './near.js';
import { PINS, SHOTS, MAPS, PHOTOS, ALBUM } from './places.js';
import { openPhoto } from './photo.js';
import { Galaxy, stopBy, SUN } from './galaxy.js';
import { STOPS, DEEP, SPEEDS, MILES_LY, AU_LY } from './stops.js';
import { earthThen } from './earth.js';
import { sizeAt } from './universe.js';
import * as Sling from './sling.js';
import * as Key from './keyhole.js';
import * as Stand from './stand.js';
import { VIEWS } from './views.js';
import * as Hole from './hole.js';
import * as Hunt from './hunt.js';
import { pic, thumbs } from './thumbs.js';
import { GROUPS, SMALL, SNAPS, SNAP_OF } from './small.js';
import { Dance, PAIRS, bell } from './dance.js';
import { CRAFT } from './craft.js';
Object.assign(PHOTOS, DEEP, SNAPS); for (const w in SNAP_OF) (ALBUM[w] ||= []).push(...SNAP_OF[w]);

const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const byId = Object.fromEntries(BODIES.map(b => [b.id, b])), kidsOf = id => BODIES.filter(b => b.parent === id);
const DOCK = ['sun', 'mercury', 'venus', 'earth', 'mars', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
const FACE = { halley: 'halley1', encke: 'encke1', chury: 'chury1', halebopp: 'halebopp1', swift: 'perseids', neowise: 'neowise1', a3: 'a31', tempel1: 'tempel1', wild2: 'wild1', hartley2: 'hartley1', borisov: 'borisov1', atlas3i: 'atlas1' }; // comets show a photograph on their button
const thumb = id => pic(FACE[id] ? `p/${FACE[id]}-t.webp` : `maps/thumb-${id}.webp`);
const RATES = [-31557600, -2629800, -604800, -86400, -3600, -600, 1, 600, 3600, 86400, 604800, 2629800, 31557600];
const RATE_TEXT = ['1 year a second', '1 month a second', '1 week a second', '1 day a second', '1 hour a second', '10 minutes a second'];
const rateText = i => i === 6 ? 'Real time' : i > 6 ? RATE_TEXT[12 - i] : RATE_TEXT[i] + ', backward';
const FIRST = Date.UTC(1800, 0, 1), LAST = Date.UTC(2100, 0, 1);

const st = { ms: Date.now(), speed: 7, paused: false, sel: undefined, site: null, stop: null, out: false, open: false, scale: 0, flat: false };
let world, rig, near, gal, gl, started = false, morph = null, intro = null, W = 1, H = 1, ratio = 1;
// Time slows to its real pace as the camera nears the ground, so the ground holds still.
const rate = () => { if (st.paused) return 0; if (st.pace) return st.pace; const r = RATES[st.speed], k = rig ? rig.slow : 0; return Math.sign(r) * Math.exp(Math.log(Math.abs(r)) * (1 - k)); };

/* ---------- the panel ---------- */
const num = (x, d = 0) => x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const MI = 1 / 1.609344;
const far = km => { const m = km * MI; return m >= 1e9 ? num(m / 1e9, 2) + ' billion miles' : m >= 1e6 ? num(m / 1e6, m < 1e8 ? 1 : 0) + ' million miles' : num(m < 1000 ? m : Math.round(m / 100) * 100) + ' miles'; };
const farKm = km => km >= 1e9 ? num(km / 1e9, 2) + ' billion km' : km >= 1e6 ? num(km / 1e6, km < 1e8 ? 1 : 0) + ' million km' : num(km < 1000 ? km : Math.round(km / 100) * 100) + ' km';
const span = d => d < 2 ? num(d * 24, 1) + ' hours' : d < 700 ? num(d, d < 20 ? 1 : 0) + ' days' : num(d / 365.25, d < 7000 ? 1 : 0) + ' years';
const light = km => { const s = km / 299792.458; return s < 90 ? num(s, 1) + ' seconds' : s < 5400 ? num(s / 60, 1) + ' minutes' : num(s / 3600, 1) + ' hours'; };
const wide = d => { const mi = 2 * d.km * MI; return [num(mi, mi < 20 ? 0 : 0) + ' miles', num(2 * d.km, 0) + ' km']; };
const grav = d => d.g || d.gm / (d.km * d.km) * 1000;

/** What a comet or asteroid is like, in numbers a person can picture. */
function smallFacts(d) {
  if (d.craft) return d.rows;
  const out = [['Size', ...d.span]], mum = byId[d.parent], oz = 2400 * d.g / 9.8, g = oz * 28.35, mph = d.escape * 2.236936, guess = d.guess ? 'a guess, nobody has weighed it' : '';
  if (mum) out.push([`Distance from ${mum.name}`, num(d.a * MI, 1) + ' miles', num(d.a, 1) + ' km'], [`Goes around ${mum.name} in`, span(d.period)]);
  else {
    const P = O.pathOf(O.smallAt(d.osc, O.jd(st.ms)), O.paceAt(d.osc, O.jd(st.ms))), q = P.p / (1 + P.e) * O.AU_KM, Q = P.p / (1 - P.e) * O.AU_KM; out.push(['One trip around the Sun', ...(d.trip || [d.years < 2 ? num(d.years * 12, 0) + ' months' : num(d.years, d.years < 10 ? 1 : 0) + ' years', ''])], ['Closest to the Sun', far(q), farKm(q)]);
    if (P.e < .99) out.push(['Farthest from the Sun', far(Q), farKm(Q)]);
  }
  if (d.spinDays) out.push(['Turns once in', d.spinDays < .05 ? num(d.spinDays * 1440) + ' minutes' : span(d.spinDays)]);
  out.push(['150 pounds on Earth weighs', !d.g ? 'Almost nothing' : oz >= 15.2 ? num(oz / 16, oz < 160 ? 1 : 0) + ' pounds' : oz > .9 ? num(oz, 1) + ' ounces' : g > 1.5 ? `As much as ${num(g)} paper clips` : g > .6 ? 'About as much as a paper clip' : 'Less than a paper clip', guess]);
  if (d.escape) out.push(['Throw a ball this fast and it never comes back', num(mph, mph < 10 ? 1 : 0) + ' miles an hour', mph < 1.2 ? 'slower than you walk' : mph < 4.2 ? 'about walking speed' : mph < 40 ? 'most people could do it' : 'nobody could']);
  return out;
}
function facts(d) {
  if (d.small) return smallFacts(d);
  const [a, b] = wide(d), out = [['Width', a, b]], mum = byId[d.parent];
  if (mum) out.push([`Distance from ${mum.id === 'moon' ? 'the ' : ''}${mum.name}`, far(d.a), farKm(d.a)], [`Goes around ${mum.name} in`, span(d.period)]);
  else if (d.id !== 'sun') out.push(['Average distance from the Sun', far(d.el[0] * O.AU_KM), farKm(d.el[0] * O.AU_KM)], ['One year', span(d.year * 365.25)]);
  if (d.spinDays) out.push(['Turns once in', span(Math.abs(d.spinDays)), d.spinNote || (d.spinDays < 0 && d.id !== 'pluto' ? 'backward' : '')]);
  const w = 150 * grav(d) / 9.8;
  out.push(['150 pounds on Earth weighs', w < 1 ? 'Under 1 pound' : num(w) + (Math.round(w) === 1 ? ' pound' : ' pounds'), /^(jupiter|saturn|uranus|neptune)$/.test(d.id) ? 'at the cloud tops' : '']);
  if (d.temp != null) out.push([d.id === 'sun' ? 'Surface temperature' : 'Average temperature', num(d.id === 'sun' ? 10000 : Math.round(d.temp * 1.8 + 32)).replace('-', '−') + ' °F', (d.id === 'sun' ? '5,500' : num(d.temp).replace('-', '−')) + ' °C']);
  if (d.moons != null) out.push(['Known moons', d.moons ? num(d.moons) : 'None', d.moons > 30 ? 'December 2026 count' : '']);
  if (d.tilt != null) out.push(['Tilt', num(d.tilt, 1) + '°', d.tilt > 90 ? 'more than fully on its side' : '']);
  return out;
}
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; }
function goButton(id) { const d = byId[id], b = el('button', { type: 'button' }, el('img', { src: thumb(id), alt: '', loading: 'lazy', width: 38, height: 38 }), el('span', {}, d.name)); b.dataset.id = id; b.style.setProperty('--glow', d.color); b.onclick = () => go(id); return b; }

const title = t => { $('name').textContent = t; $('name').classList.toggle('long', t.length > 13); };
function show(id) { // fills the panel; null is the whole system
  if (id === st.sel && !st.site && !st.stop && !st.card) return; leaveCard(); st.sel = id; if (st.ride != null && id && !byId[id].small) { setSpeed(st.ride); st.ride = null; } /* a ride's fast clock ends with the ride */ st.site = null; st.stop = null; $('more').hidden = false; document.body.classList.remove('site');
  const d = byId[id], sys = !d; document.body.classList.toggle('system', sys);
  $('homeText').textContent = sys ? 'Solar system' : 'Whole system'; $('panel').hidden = sys || !$('clock').hidden;
  for (const b of $('dock').children) { const on = !sys && (b.dataset.id === id || b.dataset.id === d.parent || d.small && b.dataset.id === (d.craft ? 'asteroid' : d.small) + 's'); b.setAttribute('aria-current', on); if (on) slide(b); }
  if (location.hash.slice(1) !== (id || '')) location.replace('#' + (id || ''));
  document.documentElement.style.setProperty('--c', d ? d.color : '#ffc46b');
  if (sys) { layout(); onward(); return; }
  title(d.name); $('kind').textContent = d.kind; $('text').textContent = d.text; $('homeText').textContent = 'Whole system';
  $('veil').hidden = !d.veil || st.flat; if (d.veil && world) $('veil').textContent = d.veil[world.by[id].veilTo ? 0 : 1];
  $('facts').replaceChildren(...facts(d).map(([k, v, s]) => el('div', {}, el('dt', {}, k), el('dd', {}, v, ...(s ? [el('small', {}, s)] : [])))));
  const live = el('div', { className: 'wide', id: 'live' }, el('dt', {}, 'On the date shown'), el('dd')); if (id !== 'moon' || true) $('facts').append(live);
  compare(d); see(id);
  const fam = d.craft ? ['apophis', ...CRAFT.filter(k => k !== d).map(k => k.id)] : d.small ? [...(d.parent ? [d.parent] : kidsOf(id).map(k => k.id)), ...SMALL.filter(k => k.small === d.small && k !== d && !k.parent && k.id !== d.parent).map(k => k.id)] : d.parent ? [d.parent, ...kidsOf(d.parent).map(k => k.id).filter(k => k !== id)] : kidsOf(id).map(k => k.id);
  $('moons').replaceChildren(...(fam.length ? [el('p', {}, d.craft ? 'They meet here' : d.small ? d.small === 'comet' ? 'More comets' : 'More asteroids' : d.parent ? 'Nearby' : 'Moons to visit'), el('div', { className: 'chips' }, ...fam.map(goButton))] : []));
  $('note').textContent = d.note; $('deep').scrollTop = 0; nowFacts(); layout(); hail(d.name);
  if (st.flat) { const f = $('flat'); f.querySelector('img').src = thumb(id); }
}
const chip = (src, text, run, photo) => { const b = el('button', { type: 'button', className: photo ? 'photo' : '' }, el('img', { src, alt: '', loading: 'lazy', width: 48, height: 48 }), el('span', {}, text)); b.onclick = run; return b; };
const album = (list, i = 0) => openPhoto(list, i);
function see(id) { // the strip of places to fly down to and photographs to open
  const s = siteBy[id], w = s ? s.world : id, pics = s ? s.photos || [] : ALBUM[id] || [], here = sitesOf[w] || [];
  const go2 = s ? here.filter(x => x !== s) : here, places = st.flat ? [] : go2.map(x => chip(pic(`p/${x.id}-t.webp`), SHORT[x.id] || x.name, () => dive(x.id, !!VIEWS[x.id] && !Hunt.on())));
  const here1 = s && VIEWS[s.id] && !st.flat ? [chip(pic(`p/${s.id}-t.webp`), 'Stand here and look around', () => playStand(s.id))] : []; for (const c of here1) c.classList.add('go');
  const photos = pics.map((p, i) => chip(pic(`p/${p}-t.webp`), PHOTOS[p][0], () => album(pics, i), true));
  const d = byId[id], b = world?.by[id], extra = !d?.small || st.flat ? [] : [...(b.tail?.k > .1 ? [chip(pic(`maps/thumb-${id}.webp`), 'Down to the comet itself', () => { if (!rig.flight) rig.fly(b, rig.frame(b, true), still); })] : []), ...(d.watch || []).map(([t, when, speed]) => chip(thumb(speed ? id : when === 'keyhole' ? 'apophis' : 'earth'), t, () => speed ? jump(id, when, speed) : card(when))), ...(id === 'apophis' ? Object.values(YEARS).map(yearChip) : []), ...(d.craft ? [chip(thumb('apophis'), 'Go to Apophis', () => go('apophis')), chip(thumb('earth'), 'The day it skims past Earth', () => card('apophis2029'))] : id === 'apophis' ? CRAFT.map(c => chip(thumb(c.id), c.name, () => go(c.id))) : [])];
  for (const c of extra) c.classList.add('go');
  $('see').replaceChildren(...(s ? [...here1, ...photos, ...places] : [...extra, ...places, ...photos])); $('see').scrollLeft = 0;
}
const SHORT = { airey: 'Stand beside Perseverance', rubin: 'Stand beside Curiosity', gusev: 'Stand beside Spirit', meridiani: 'Stand beside Opportunity', ares: 'Stand beside Pathfinder', jezero: 'Perseverance landing', gale: 'Curiosity landing', apollo17: 'Apollo 17 landing', apollo11: 'Apollo 11 landing', caloris: 'The Spider', meteor: 'Meteor Crater', sputnik: 'Edge of the heart' };
const THE = { moon: 'the Moon', sun: 'the Sun' };
function showSite(id) { // the panel for one place on the ground
  const s = siteBy[id], d = byId[s.world]; if (st.sel !== s.world) show(s.world); st.site = id; document.body.classList.add('site'); deep(false); if (!$('clock').hidden) clock(false);
  $('homeText').textContent = d.name; title(SHORT[id] && s.name.includes(',') ? s.name.split(', where')[0] : s.name); $('name').classList.remove('long'); $('kind').textContent = `On ${THE[d.id] || d.name}`; $('text').textContent = s.text; $('veil').hidden = true;
  if (location.hash.slice(1) !== id) location.replace('#' + id); see(id); layout(); hail($('name').textContent);
}
function compare(d) {
  const r = d.km / O.EARTH_KM, box = $('size'); box.hidden = d.id === 'earth'; if (box.hidden) return; if (d.small) return box.replaceChildren(el('p', {}, d.vs + '.'));
  const shot = (id, px) => el('img', { src: id === 'saturn' ? pic('maps/thumb-saturnball.webp') : thumb(id), alt: '', style: `width:${px}px;height:${px}px` });
  const text = r >= 1 ? `${num(r, r < 10 ? 1 : 0)} times as wide as Earth` : r > .01 ? `${num(r * 100, r < .1 ? 1 : 0)}% as wide as Earth` : `About ${num(2 * d.km * MI)} miles across: you could drive around it in an afternoon`;
  const kids = []; // the pictures keep the true ratio of the two widths
  if (d.id === 'sun') { const s = shot('sun', 763); s.style.cssText += ';margin:0 0 0 -663px'; const w = el('span', { style: 'width:100px;height:110px;overflow:hidden;display:flex;align-items:center;flex:none' }, s); kids.push(w, shot('earth', 7)); }
  else if (r > .01) { const big = r >= 1 ? Math.min(118, 30 * r) : 74, other = r >= 1 ? big / r : big * r; kids.push(...(r >= 1 ? [shot(d.id, big), shot('earth', other)] : [shot('earth', big), shot(d.id, Math.max(1, other))])); }
  box.replaceChildren(...(kids.length ? [el('div', { className: 'pair' }, ...kids)] : []), el('p', {}, text));
}
function nowFacts() {
  const box = $('live'), d = byId[st.sel]; if (!box || !d) return;
  const dark = world?.by[d.id].dark; $('kind').textContent = d.kind + (dark ? `, in ${byId[d.parent].name}’s shadow right now` : '');
  const day = O.jd(st.ms), at = b => b.id === 'sun' ? [0, 0, 0] : O.planetAt(b.parent ? byId[b.parent] : b, day).v, me = at(d), e = at(byId.earth), dd = box.lastElementChild;
  let a, s;
  if (d.id === 'moon') { const km = O.len(O.moonAt(day)); a = `${num(km * MI)} miles from Earth`; s = `${num(km)} km. Its light takes ${light(km)} to reach us.`; }
  else if (d.id === 'earth') { const km = O.len(me) * O.AU_KM; a = `${far(km)} from the Sun`; s = `Sunlight takes ${light(km)} to get here.`; }
  else if (d.craft) { const b = world.by[d.id], E = world.by.earth, km = b.gone ? 0 : O.len(O.add(b.ecl, E.ecl, -1)) * O.AU_KM, h = b.host; a = b.gone ? day < d.from ? 'Not launched yet' : 'The plan ends before this date' : `${far(km)} from Earth`; s = b.gone ? '' : b.dock > .99 ? `Flying beside Apophis, about ${num(d.beside.km * MI)} miles away.` : `${far(O.len(O.add(b.ecl, h.ecl, -1)) * O.AU_KM)} from Apophis.`; }
  else if (d.small) { const n = byId[d.parent] || d, km = O.len(me) * O.AU_KM, v = O.len(O.paceAt(n.osc, day)) * O.AU_KM / 24 * MI; a = `${far(km)} from the Sun`; s = `${far(world.by[n.id].near > .5 ? O.len(world.by[n.id].rel) : O.len(O.add(me, e, -1)) * O.AU_KM)} from Earth, moving at ${num(Number(v.toPrecision(3)))} miles an hour.`; }
  else { const km = O.len(O.add(me, e, -1)) * O.AU_KM; a = `${far(km)} from Earth`; s = `Its light takes ${light(km)} to reach us.`; }
  dd.replaceChildren(a, el('small', {}, s));
}
function slide(b) { const p = b.parentElement; p.scrollTo({ left: b.offsetLeft - (b.offsetParent === p ? 0 : p.offsetLeft) - p.clientWidth / 2 + b.offsetWidth / 2, behavior: still ? 'auto' : 'smooth' }); }
function deep(open) { st.open = open; $('deep').hidden = !open || !!(st.out && $('more').hidden); $('more').setAttribute('aria-expanded', open); $('more').firstElementChild.textContent = open ? 'Less' : 'Facts'; layout(); }

let toastAt; const toast = (t, ms = 4200) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastAt); toastAt = setTimeout(() => e.classList.remove('on'), ms); };

/* ---------- getting about ---------- */
/** A spacecraft is only there while its mission runs, so going to one outside those years moves the clock to the day of the pass. */
function planned(b) { const day = O.jd(st.ms); if (day > b.def.from && day < b.def.to) return; st.ms = (byId.apophis.skim.t - .12 - 2440587.5) * 864e5; st.ride ??= st.speed; setSpeed(7); world.place(st.ms, 0, 0); toast(`${b.def.name} is a plan, so the clock is at ${DAY.format(st.ms)}.`, 5200); }
function go(id, view) {
  if (st.flat) { show(id); return; }
  if (morph || !started) return; intro = null; const b = world.by[id]; if (rig.fingers.size) return;
  if (b.def.craft) { planned(b); world.yield(b, 0, 0); world.grow(rig.cam.position, rig.px()); }
  show(id); world.visit(b); layout(); if (b.parent) world.grow(rig.cam.position, rig.px());
  rig.fly(b, view, still); if (still) world.sharpen();
}
/** Flies down to a place on the ground. */
function dive(id, enter) { // enter: once down there, step into the view from the ground
  st.enter = enter ? id : null;
  const s = siteBy[id], b = world?.by[s.world]; if (st.flat || morph || !started || rig.fingers.size) return; intro = null;
  if (rig.focus !== b || rig.flight && !rig.flight.aim) { go(s.world); st.next = id; return; }
  st.next = null; if (b.def.veil) b.veilTo = 0; showSite(id); near.dive = s;
  rig.glide(() => near.out(b, s.dir), 1.25 * s.lv[s.lv.length - 1][0] / b.eq * Math.max(1, Math.min(1.5, 520 / rig.shift.h)), s, still);
}
/** Back up from a place to the world it is on. */
function rise() { const s = siteBy[st.site], b = world.by[s.world], v = rig.frame(b), d = [Math.cos(v.el) * Math.cos(v.az), Math.sin(v.el), Math.cos(v.el) * Math.sin(v.az)]; show(s.world); near.dive = null; rig.glide(() => d, v.dist / b.r - rig.land, null, still); }
function up() { if (st.out) return comeHome(); if (st.card && !st.flat) return home(); if (st.site && !st.flat) { if (!rig.flight) rise(); } else home(); }
/** Moves the clock to a comet's visit and goes along with it. */
function jump(id, when, speed) {
  if (morph || !started || rig.fingers.size) return; intro = null; st.ms = when; st.ride ??= st.speed; setSpeed(speed); world.place(when, 0, 0); if (rig.focus.id !== 'sun') { rig.fly(world.by.sun, { az: rig.az, el: rig.el, dist: rig.dist }, true); rig.dist = Math.max(rig.dist, 60); }
  st.sel = undefined; const b = world.by[id], q = Math.min(...b.def.osc.map(k => k[1])); if (b.tail) { b.tail.k = b.tail.power(b.au); b.tail.place(world.day, rig.px(), (r, L) => spread(SUN_MAP, r + L, world.s) - spread(SUN_MAP, r, world.s), 1, 0); }
  const v = rig.frame(b); go(id, { az: v.az, el: Math.max(.5, Math.abs(v.el)) * (v.el < 0 ? -1 : 1), dist: rig.fit(spread(SUN_MAP, Math.max(1.1, q * 1.08), world.s), .96) }); // far enough out that the Sun is in the picture
  toast(`The clock is at ${DAY.format(when)}. ${speed === 10 ? 'A week' : 'A day'} goes by every second.`, 5200);
}

/* ---------- comets, asteroids, the dance: things to watch that are not one world ---------- */
let dance = null;
// The years that once worried people, and the closest pass after 2029. at: the nearest moment in JPL's list; for 2068 the day of the hit that was once feared.
const year = (id, at, au, name, chip, text) => ({ id, small: 'asteroid', solo: 'apophis', name, chip, kind: '', color: '#e0a07a', dock: 'asteroids', text, at, km: au * O.AU_KM,
  see: () => [chip2('keyhole', 'The keyhole it will miss'), chip2('apophis2029', 'The pass in 2029', 'earth'), ...Object.values(YEARS).filter(c => c.id !== id).map(yearChip)],
  view() { st.ms = (at - 14 - 2440587.5) * 864e5; st.told = 0; st.ride ??= st.speed; setSpeed(9); world.place(st.ms, 0, 0); rig.fly(world.by.sun, { az: rig.az, el: W < H ? 1.25 : 1.1, dist: rig.fit(spread(SUN_MAP, 1.24, world.s), .97) }, still); } });
const chip2 = (id, t, face = 'apophis') => chip(thumb(face), t, () => card(id));
const YEARS = {
  apophis2036: year('apophis2036', 2464779.85494, .309738, 'Apophis in 2036', '2036, once feared', 'For years nobody could rule out a hit on April 13, 2036. It would have taken a trip through a tiny keyhole in 2029. New measurements ruled that out in January 2013. In truth it gets to the meeting place 18 days ahead of us, and the nearest it comes that year is 29 million miles.'),
  apophis2051: year('apophis2051', 2470281.58704, .04149, 'Apophis in 2051', '2051, the closest one after', 'Between 2029 and 2100, this is as close as it gets: 3.9 million miles in April 2051. That is still 16 times as far away as the Moon.'),
  apophis2068: year('apophis2068', 2476483.1, 0, 'Apophis in 2068', '2068, the last worry', 'The last date on the worry list was April 12, 2068. Radar crossed it off in March 2021, and NASA now says no hit for at least 100 years. In fact Apophis spends all of 2068 far from us. It never comes closer than 114 million miles, which is farther away than the Sun.'),
};
const CARDS = {
  comets: { ...GROUPS.comets, see: () => [chip(thumb('halley'), 'Watch Halley in 2061', () => jump('halley', byId.halley.watch[0][1], 10)), chip(thumb('halebopp'), 'Watch Hale–Bopp in 1997', () => jump('halebopp', byId.halebopp.watch[0][1], 10))], view: () => { const v = rig.overview(); v.dist *= 1.06; rig.fly(world.by.sun, v, still); } },
  asteroids: { ...GROUPS.asteroids, see: () => [chip(thumb('earth'), 'Apophis skims past Earth, 2029', () => card('apophis2029'))], view: () => rig.fly(world.by.sun, { az: rig.az, el: W < H ? .95 : .7, dist: rig.fit(spread(SUN_MAP, 5.5, world.s), W < H ? .99 : 1.12) }, still) },
  ...YEARS,
  apophis2029: { id: 'apophis2029', small: 'asteroid', name: 'Apophis skims past Earth', color: '#e0a07a', kind: 'April 13, 2029', dock: 'asteroids',
    text: 'Apophis is as wide as the Eiffel Tower is tall, and it comes inside the blue ring where TV satellites circle. Ramses should be beside it. 80 minutes later OSIRIS-APEX, on the green path, swings around Earth to go after it. It can’t hit us, but our pull bends its path for good.',
    see: () => [chip(thumb('ramses'), 'Watch from Ramses', fromRamses), chip(thumb('apophis'), 'The keyhole it will miss', () => card('keyhole')), chip(thumb('apophis'), 'Go to Apophis', () => go('apophis')), chip(thumb('apex'), 'OSIRIS-APEX', () => go('apex')), chip(thumb('earth'), 'Again', () => card('apophis2029')), ...Object.values(YEARS).map(yearChip)],
    view: () => {
      const s = byId.apophis.skim, E = world.by.earth, p = t => O.conicAt([0, ...s.el], s.t + t, 5.4548476e7); st.ms = (s.t - .55 - 2440587.5) * 864e5; st.told = 0; st.ride ??= st.speed; setSpeed(8); world.place(st.ms, 0, 0); world.visit(E); world.lumps(world.by.apophis);
      const n = O.toWorld(O.unit(O.cross(p(-.3), p(.3)))), k = n[1] < 0 ? -1 : 1, out = O.toWorld(O.unit(p(0))), d = O.unit(n.map((x, i) => x * k + out[i] * .45)); rig.fly(E, { az: Math.atan2(d[2], d[0]), el: Math.asin(d[1]), dist: rig.fit(spread(MOON_MAP, 26, world.s) * E.base, .98) }, still);
    } },
  dance: { id: 'dance', name: 'Planet dance', color: '#ffd98a', kind: '', text: '', view: () => step2(PAIRS[0]) },
};
function card(id) {
  if (id === 'keyhole') return playKey(); if (st.flat || morph || !started || rig.fingers.size) return; if (st.out) { inward(); } const c = CARDS[id]; leaveCard(); intro = null; st.sel = null; st.site = st.stop = null; st.card = id; near.dive = null; world.group = c.small || (id === 'dance' ? 'dance' : null); world.solo = c.solo || null; if (id === 'apophis2029' || c.solo) world.group = null; $('toast').classList.remove('on');
  document.body.classList.remove('system', 'site'); if (!$('clock').hidden) clock(false); deep(false); $('more').hidden = true; $('veil').hidden = true; $('homeText').textContent = 'Whole system'; $('panel').hidden = false; if (location.hash.slice(1) !== id) location.replace('#' + id);
  for (const b of $('dock').children) { const on = b.dataset.id === (c.dock || id); b.setAttribute('aria-current', on); if (on) slide(b); } document.documentElement.style.setProperty('--c', c.color);
  title(c.name); $('kind').textContent = c.kind; $('text').textContent = c.text; const mates = SMALL.filter(d => c.see && !c.dock && d.small === c.small && !d.parent); $('see').replaceChildren(...(c.see ? c.see() : []).map(x => (x.classList.add('go'), x)), ...mates.map(d => chip(thumb(d.id), d.tag || d.name, () => go(d.id)))); $('see').scrollLeft = 0; layout(); c.view(); layout(); hail(c.name);
}
function leaveCard() { if (!st.card) return; if (st.dance) endDance(); st.card = null; if (world) world.group = world.solo = null; }
let liveAt = 0;
function live() { // the line under the title keeps count
  if (performance.now() - liveAt < 150) return; liveAt = performance.now(); let t;
  if (st.card === 'apophis2029') { const b = world.by.apophis, x = world.by.apex, km = b.near ? O.len(b.rel) - 6371 : 0, k2 = x.near ? O.len(x.rel) - 6371 : 0, day = world.day, T = [b.def.skim.t, x.def.skim.t]; t = km ? `${far(km)} above the ground` + (k2 && day > T[0] ? `, OSIRIS-APEX ${far(k2)}` : '') : CARDS.apophis2029.kind;
    if (st.told === 0 && day > T[0] && day < T[0] + .2) { st.told = 1; toast(`The closest moment: ${far(31640)} above the ground, and Ramses right beside it.`, 4600); } else if (st.told === 1 && day > T[1] && day < T[1] + .3) { st.told = 2; toast('OSIRIS-APEX skims 720 miles up. Earth’s pull turns it after Apophis.', 5200); } }
  else if (world.solo) { const a = world.by[world.solo], km = O.len(O.add(a.ecl, world.by.earth.ecl, -1)) * O.AU_KM; t = `${a.def.name} is ${far(km)} from Earth`; const c = CARDS[st.card]; if (st.told === 0 && world.day > c.at) { st.told = 1; toast(st.card === 'apophis2068' ? 'April 12, 2068: nothing happens.' : `The nearest it comes in ${DAY.format(st.ms).slice(-4)}: ${far(c.km)}.`, 5200); } }
  else if (st.dance && dance.pair) { const p = dance.pair; t = dance.done ? `${p.name}: lined up ${dance.met} times` : `${p.name}: year ${Math.min(Math.ceil(p.years), Math.floor(dance.year) + 1)} of ${Math.round(p.years)}, lined up ${dance.met} ${dance.met === 1 ? 'time' : 'times'}`; }
  if (t && $('kind').textContent !== t) $('kind').textContent = t;
}
/** Beside Ramses on the big day, at the moment when Earth comes up behind Apophis. */
function fromRamses() {
  if (morph || !started || rig.fingers.size) return; const T = byId.apophis.skim.t, at = d => O.conicAt([0, ...byId.apophis.skim.el], d, 5.4548476e7); let best = [9]; world.place((T - 2440587.5) * 864e5, 0, 0); const out = O.unit(world.by.ramses.by.map(x => -x)); // from Ramses toward Apophis
  for (let d = T - .3; d < T + .3; d += .002) { const e = O.unit(at(d).map(x => -x)), a = Math.acos(clamp(O.dot(e, out), -1, 1)), q = Math.abs(a - .42) + Math.abs(d - T) * .6; if (q < best[0]) best = [q, d]; }
  st.ms = (best[1] - .035 - 2440587.5) * 864e5; st.ride ??= st.speed; setSpeed(7); world.place(st.ms, 0, 0); go('ramses');
}
const yearChip = c => chip(thumb('apophis'), c.chip, () => card(c.id));
function step2(p) { // starts one pair of dancers
  dance ||= new Dance(world, { meet: n => { if (st.sound) bell(n - 1); }, done: p => toast(p.end, 6500) });
  st.dance = p; const days = p.years * 365.25; if (st.ms + days * 864e5 > LAST) st.ms = LAST - days * 864e5 * 1.02; st.paused = false; st.pace = days / 27 * 86400; showPlay(); dance.start(p, O.jd(st.ms)); $('text').textContent = p.text;
  $('see').replaceChildren(...PAIRS.map(q => { const c = chip(thumb(q.b === 'earth' ? q.a : q.b), q.name, () => step2(q)); if (q === p) c.classList.add('go'); return c; }), (() => { const c = chip(pic('p/sun1-t.webp'), st.sound ? 'Turn the bells off' : 'Ring a bell when they line up', () => { st.sound = !st.sound; if (st.sound) bell(0); c.lastChild.textContent = st.sound ? 'Turn the bells off' : 'Ring a bell when they line up'; }); return c; })()); layout();
  rig.fly(world.by.sun, { az: rig.az, el: 1.46, dist: rig.fit(spread(SUN_MAP, byId[p.b].el[0] * (1 + byId[p.b].el[1]), world.s), .97) }, still);
}
function endDance() { st.dance = null; st.pace = 0; dance?.stop(); setSpeed(st.speed); }
/** The name of a dot in the belt, if one is under the finger. */
function rockAt(x, y) {
  const B = world.belt; if (!B || rig.focus.id !== 'sun' || rig.flight || morph) return false; const v = P.v; let best = -1, gap = 18;
  for (let i = 0; i < B.n; i++) { v.set(...world.rock(i)).project(rig.cam); if (v.z > 1 || v.z < -1) continue; const d = Math.hypot((v.x + 1) / 2 * W - x, (1 - v.y) / 2 * H - y) - B.orb[i * 4 + 3] * 5; if (d < gap) { gap = d; best = i; } } if (best < 0) return false;
  const [, no, name] = /^(\d+) (.*)$/.exec(B.names[best]) || [0, '', B.names[best]], a = B.orb[best * 4], mi = B.wide(best) * MI, yr = 360 / B.orb[best * 4 + 1] / 365.25; st.rock = { i: best, until: performance.now() + 9000, name }; rockTag.textContent = name;
  toast(`${name}${no ? `, number ${num(+no)}` : ''}: ${mi ? `about ${num(Number(mi.toPrecision(2)), mi < 10 ? 1 : 0)} miles wide, ` : ''}once around the Sun in ${num(yr, yr < 10 ? 1 : 0)} years.${a > 4.9 && a < 5.5 ? ' It shares Jupiter’s orbit.' : a > 25 ? ' It circles out past Neptune.' : a > 5.8 ? ' It wanders between the giant planets.' : ''}`, 6500); return true;
}
let rockTag;
function rockName() { const r = st.rock, on = r && performance.now() < r.until && rig.focus.id === 'sun' && !morph && !st.bare; if (on) { const v = P.v.set(...world.rock(r.i)).project(rig.cam); rockTag.style.transform = `translate(${(v.x + 1) / 2 * W + 6}px,${(1 - v.y) / 2 * H - 9}px)`; } rockTag.style.opacity = on ? 1 : 0; if (!on) st.rock = null; }
function home() { if (st.out) return comeHome(); if (st.flat) { show(null); return; } if (morph || !started) return; intro = null; show(null); rig.fly(world.by.sun, rig.overview(), still); }
function pick(x, y, reach = 24) { // the body or name under a finger; nearer things win
  let best = null, score = 1e9;
  for (const b of world.list) {
    if (!b.onScreen || b.gone || b.shown < .3 || b.small && b !== rig.focus && !b.tag?.on && !b.tag?.dot && b.px < 4) continue;
    const d = Math.hypot(b.sx - x, b.sy - y), t = b.tag; let q = d <= b.px ? (b.far / 1e9) - 50 + (b.px > 60 ? 40 : 0) : d - b.px;
    if (t?.on && !st.bare && x > t.x - 6 && x < t.x + t.w + 6 && y > t.y - 10 && y < t.y + 28) q = Math.min(q, 4); if (b.small && !world.group && b !== rig.focus && q > 0) q += 6;
    if (q < reach && q < score && !hidden(b)) { score = q; best = b; }
  }
  return best;
}
/** The marks on the ground of the world in view: places to land on, and spots with a photograph. */
function pins() {
  const b = rig.focus, own = !rig.flight || rig.flight.aim ? [...(sitesOf[b.id] || []), ...PINS.filter(p => p.world === b.id)] : [], use = b.px > 95 && !morph && started, v = P.v, C = rig.cam.position, taken = [];
  for (const p of own) if (!p.tag) { p.dir ||= toward(p.lat, p.lon); p.tag = el('b', { className: 'pin' + (p.photo ? ' photo' : '') }, SHORT[p.id] || p.name); $('tags').append(p.tag); p.w = p.tag.offsetWidth; }
  const list = own.map(p => { const d = near.spot(b, p.dir), g = b.pos.map((x, i) => x + d[i] * b.r), to = [C.x - g[0], C.y - g[1], C.z - g[2]], m = Math.hypot(...to); p.face = O.dot(d, to) / m; v.set(...g).project(rig.cam); p.sx = (v.x + 1) / 2 * W; p.sy = (1 - v.y) / 2 * H; return p; }).sort((a, c) => c.face - a.face);
  for (const p of list) {
    let on = use && p.face > .32 && !(p.photo && Hunt.on()) && (p.photo || rig.high > 1.5 * p.lv[0][0] / b.eq) && st.site !== p.id && p.sx > 6 && p.sx < W - 8 && p.sy > 50 + (side() ? 0 : Hunt.height()) && p.sy < H - footH() - 8; const back = p.sx + p.w > W - 4 && p.sx > p.w, x = Math.round(back ? p.sx + 6 - p.w : p.sx - 6), y = Math.round(p.sy - 9);
    if (back !== !!p.back) { p.back = back; p.tag.classList.toggle('back', back); }
    if (on) { const r = [x, y, x + p.w, y + 18]; if (taken.some(q => r[0] < q[2] + 6 && r[2] > q[0] - 6 && r[1] < q[3] + 3 && r[3] > q[1] - 3)) on = false; else taken.push(r); }
    if (on) p.tag.style.transform = `translate(${x}px,${y}px)`; if (on !== p.on) { p.on = on; p.tag.style.opacity = on ? 1 : 0; } p.x = x; p.y = y;
  }
  for (const p of (pins.old || [])) if (!own.includes(p) && p.on) { p.on = false; p.tag.style.opacity = 0; } pins.old = own;
}
const pinAt = (x, y) => st.bare ? undefined : (pins.old || []).find(p => p.on && x > p.x - 10 && x < p.x + p.w + 10 && y > p.y - 13 && y < p.y + 31);
function press(p) { if (p.photo) album(ALBUM[p.world], ALBUM[p.world].indexOf(p.photo)); else dive(p.id, !!VIEWS[p.id] && !Hunt.on()); }

/* ---------- what the ground picture is ---------- */
const FEET = [[5280, 'mile', 'miles'], [1, 'foot', 'feet']];
const metres = m => m >= 1000 ? num(m / 1000, m < 1e4 ? 1 : 0) + ' km' : m >= 1 ? num(m, m < 10 ? 1 : 0) + ' m' : num(m * 100) + ' cm';
const feet = m => { const f = m / .3048; return f >= 5280 * .8 ? num(f / 5280, f < 5280 * 10 ? 1 : 0) + (Math.round(f / 528) === 10 ? ' mile' : ' miles') : f >= 1.5 ? num(f, f < 10 ? 1 : 0) + ' feet' : num(f * 12) + ' inches'; };
let capWas = '';
function caption() {
  const b = rig.focus, h = rig.high, on = started && !morph && b.id !== 'sun' && !b.def.shape && (!rig.flight || rig.flight.aim) && (MAPS[b.id] || st.site) && h < .62; $('cap').hidden = !on; if (!on) { capWas = ''; return; }
  const km = h * rig.px() * b.eq, max = Math.min(120, W * .3) * km * 1000 / .3048; let L = 10 ** Math.floor(Math.log10(max >= 5280 ? max / 5280 : max)), unit = max >= 5280 ? 5280 : 1; L *= max / unit >= 5 * L ? 5 : max / unit >= 2 * L ? 2 : 1;
  $('rule').style.width = L * unit * .3048 / 1000 / km + 'px'; const m = L * unit * .3048, sh = near.shown; let from, dotM;
  if (sh) { const lv = sh.site.lv[sh.k], S = SHOTS[lv[3]]; dotM = Math.max(S[2] * (lv[3] === 'gal' || lv[3] === 'cas' ? 1 : 1), lv[0] * 1000 / 1024); from = `${S[0]}, ${S[1] || sh.site.day}. One dot is ${feet(dotM)} (${metres(dotM)}) wide.`; }
  else { const S = MAPS[b.id]; from = S ? `Map from ${S[0]}, ${S[1]}.${S[2] ? ' ' + S[2] : ''}` : ''; }
  if (near.dive && st.site && (near.dive.sheets || []).some(x => x && !x.state)) from += ' Sharper pictures are on their way.';
  const t = `${num(L)} ${unit === 1 ? 'feet' : L === 1 ? 'mile' : 'miles'} (${metres(m)})|${from}`; if (t !== capWas) { capWas = t; const [a, c] = t.split('|'); $('ruleText').textContent = a; $('capText').textContent = c; }
}
/* ---------- out to the stars ---------- */
const GATE = 20, thumbOf = s => pic(`p/${s.photo || s.id}-t.webp`); // how far past the edge of the solar system the stars take over
const perUnit = () => 30 * AU_LY / spread(SUN_MAP, 30, world.s); // light-years to one drawn unit, so Neptune's road keeps its size on the way across
function outward(s, quick) { // hands the camera from the solar system to the galaxy
  if (!gal) { gal = new Galaxy(gl, world, { tap: gtap, stop: showStop, more: signs.add, arrive() { layout(); if (st.homing) { st.homing = false; inward(); rig.fly(world.by.sun, rig.overview(), still); } }, past(p) { if (Hunt.on()) return; if (p.photo) openPhoto([p.photo, ...(p.more || [])]); else if (p.look === 'spot') toast('The survey measured where each galaxy is. Most have never had a close-up picture.'); }, rim() { toast('Nobody has ever seen past this edge. It may go on forever, or not.'); }, edge() { if (!st.edged) { st.edged = true; toast('Every picture of it was taken from home, so there is no side view to show.'); } }, way: (a, b, d) => rig.way(a, b, d) }); signs.make(); }
  leaveCard(); const k = perUnit(); intro = null; st.out = true; st.homing = false; if (!$('clock').hidden) clock(false); document.body.classList.add('galaxy'); document.body.classList.remove('system', 'site'); signs.measure(); gal.focus = s || SUN; gal.load(); gal.size(W, H);
  Object.assign(gal, { gate: rig.edge() * GATE * k, focus: SUN, off: [0, 0, 0], dir: rig.dir, tilt: [0, 1, 0], dist: Math.max(rig.dist, rig.edge() * GATE) * k, vz: rig.vz, k: 0, flight: null, home: .05, pull: 1, fitted: 0 }); Object.assign(gal.shift, rig.shift);
  if (near.b) { near.leave(near.b); near.b = null; } if (s && s !== SUN) gal.go(s, quick); else showStop(SUN);
}
function inward() { // and back
  st.cruise = false; document.body.classList.remove('cruise'); const k = perUnit(); st.out = false; st.stop = null; document.body.classList.remove('galaxy'); rig.focus = world.by.sun; rig.off = [0, 0, 0]; rig.flight = null; rig.dir = gal.dir; rig.tilt = [0, 1, 0]; Object.assign(rig.shift, { x: gal.shift.x, y: gal.shift.y }); rig.dist = Math.min(gal.dist / k, rig.edge() * GATE * .97); rig.vz = Math.min(0, gal.vz); rig.byHand = true; rig.hold = null; rig.pull = 1; rig.room0 = rig.narrow; st.sel = undefined; show(null);
}
function travel(id, quick) { // goes to a stop from wherever the camera is
  const s = stopBy[id]; if (st.flat || morph || !started || !s || rig.fingers.size) return; if (st.out) return gal.go(s, quick); if (quick) { rig.fly(world.by.sun, rig.overview(), true); return outward(s, true); }
  intro = null; show(null); st.leaving = s; rig.fly(world.by.sun, { az: rig.az, el: rig.el, dist: rig.edge() * GATE * 1.01 });
}
function comeHome() { if (gal.flight && st.homing) return; if (still) { inward(); rig.fly(world.by.sun, rig.overview(), true); return; } st.homing = true; gal.go(SUN); }
function gtap(x, y, twice) { const s = gal.at(x, y); if (gal.flight) return; if (s === SUN && gal.focus !== SUN) return comeHome(); if (s && s !== gal.focus) gal.go(s, still); else if (s?.photo && !twice && s.look === 'photo' && !Hunt.on()) openPhoto([s.photo, ...(s.more || [])]); else if (twice) gal.vz = -4; else if (st.open && !side() && !st.bare) deep(false); }
const years = y => y < 1 / 365.25 * 2 ? num(y * 8766, 1) + ' hours' : y < 2 ? num(y * 365.25) + ' days' : y < 1e6 ? num(y < 100 ? y : Number(y.toPrecision(2)), y < 10 ? 2 : 0) + ' years' : y < 1e9 ? num(Number((y / 1e6).toPrecision(2)), 1) + ' million years' : y < 1e12 ? num(Number((y / 1e9).toPrecision(y < 2e10 && y > 1e10 ? 3 : 2)), 1) + ' billion years' : num(Number((y / 1e12).toPrecision(2)), 1) + ' trillion years';
const lightYears = l => l >= 1e9 ? num(l / 1e9, l < 9.95e9 ? 1 : 0) + ' billion light-years' : l < .02 ? 'About ' + num(l * 365.25, 0) + ' light-day' : l < 1e6 ? num(l, l < 10 ? 2 : 0) + ' light-years' : num(l / 1e6, 1) + ' million light-years';
const miles = l => { const m = l * MILES_LY; return m < 1e12 ? num(m / 1e9, 0) + ' billion miles' : m < 1e15 ? num(m / 1e12, m < 1e14 ? 1 : 0) + ' trillion miles' : m < 1e18 ? num(m / 1e15, m < 1e17 ? 1 : 0) + ' quadrillion miles' : num(m / 1e18, m < 1e20 ? 1 : 0) + ' quintillion miles'; };
const apart = (a, b) => Math.hypot(...a.pos.map((x, i) => x - b.pos[i])), WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'], rough = x => x >= 10 ? num(Number(x.toPrecision(2))) : num(x, x < 3 ? 1 : 0);
const NEWS = { 'Alpha Centauri': 'Two stars circle each other here, both a lot like the Sun. Proxima Centauri belongs with them, much farther out: three stars in one family, the nearest to ours.', 'TRAPPIST-1': 'Seven planets about the size of Earth, all so close in that they would fit inside Mercury’s orbit. Three of them get the right amount of warmth for liquid water, if they have air. They were found by the tiny dips in light as they cross the star.' };
function about(s) { // a few true sentences for a star out of the catalogue
  if (NEWS[s.name]) return NEWS[s.name]; const l = s.lum, shine = l >= 1.3 ? `It gives off about ${rough(l)} times as much visible light as the Sun` : l > .7 ? 'It gives off about as much visible light as the Sun' : l > .36 ? 'It gives off about half of the Sun’s visible light' : `It gives off only about 1/${num(Number((1 / l).toPrecision(2)))} of the Sun’s visible light`, eye = s.bare ? ', and you can see it without a telescope.' : ', so you need a telescope to see it.';
  if (!(s.known.length || s.known > 0)) return shine + eye; const many = s.known.length || s.known, y = s.known.length && s.known.map(d => d > 700 ? null : d), list = y && y.every(Boolean) ? y.map(d => num(d, d < 10 ? 1 : 0)) : null;
  const long = !y ? '' : list ? ` ${many > 1 ? 'Their years last' : 'Its year lasts'} ${list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0]} of our days.` : many === 1 ? ` Its year lasts about ${num(s.known[0] / 365.25, s.known[0] < 3652 ? 1 : 0)} of ours.` : ` Their years run from ${num(s.known[0], s.known[0] < 10 ? 1 : 0)} days to about ${num(s.known.at(-1) / 365.25, s.known.at(-1) < 3652 ? 1 : 0)} of our years.`;
  return `At least ${WORDS[many].toLowerCase()} planet${many > 1 ? 's circle' : ' circles'} this star.${long} ${many > 1 ? 'They were' : 'It was'} found by ${{ tug: 'the small tug on the star', dip: 'the small dip in light when a planet crosses the star', both: 'the tug on the star and the dip in its light', seen: 'taking its picture' }[s.how]}. ${shine}${eye}`;
}
function showStop(s) { // the panel for one stop
  if (s !== SUN) st.homing = false; $('cap').hidden = false; st.sel = null; st.site = null; st.stop = s.id; $('homeText').textContent = 'Solar system'; $('panel').hidden = false; $('kind').classList.remove('then'); st.then = false; { const t = earthThen(s), b = $('then'); b.hidden = !t; b.setAttribute('aria-pressed', false); if (t) b.replaceChildren(el('small', {}, 'On Earth when this light left'), t[0]); } $('wind').hidden = s.id !== 'universe'; if (gal.cosmos.a !== 1 || s.id === 'universe') wind(1); $('veil').hidden = true; document.documentElement.style.setProperty('--c', s.color); if (location.hash.slice(1) !== s.id) location.replace('#' + s.id);
  title(s.name); $('name').classList.remove('long'); $('kind').textContent = s.kind; $('text').textContent = s.near ? about(s) : s.text; st.been = [...(st.been || []).slice(-12), s]; const i = STOPS.indexOf(s), next = s.near ? gal.items.filter(o => (o.near || o.heat) && !st.been.includes(o)).sort((a, b) => apart(s, a) - apart(s, b))[0] : STOPS[i + 1], go2 = next && chip(next.near ? next.heat < 4300 ? pic('p/proxima-t.webp') : pic('p/sirius-t.webp') : thumbOf(next), next.name, () => gal.go(next, still)); if (go2) { go2.classList.add('next'); go2.lastChild.prepend(el('small', {}, s.near ? 'Close by' : i < 0 ? 'First stop' : 'Next stop')); }
  const list = [s.photo, ...(s.more || [])].filter(Boolean); $('see').replaceChildren(...(go2 ? [go2] : [chip(thumb('sun'), 'Back home', comeHome)]), ...(s.id === 'center' || s.id === 'm87' || s.id === 'quasar' ? [holeChip()] : []), ...(s.id === 'voyager' ? [chip(thumb('jupiter'), 'Fly its route yourself', playSling)] : []), ...list.map((p, j) => chip(pic(`p/${p}-t.webp`), DEEP[p][0], () => openPhoto(list, j), true))); $('see').scrollLeft = 0;
  const d = s.ly || (s.look === 'map' ? 26700 : 0), rows = []; $('more').hidden = !d && s.look !== 'far';
  if (s.z) rows.push(['Distance now', lightYears(d), ''], ['Its light has traveled for', years(s.ago), ''], ['Distance when the light set out', lightYears(d / (1 + s.z)), 'space has stretched since'], ['The light has been stretched', num(1 + s.z, s.z > 100 ? 0 : 1) + ' times', `a redshift of ${num(s.z, 2)}`]);
  else if (s.look === 'far') rows.push(...(s.id === 'web' ? [['Farthest galaxies in this map', '1.4 billion light-years', ''], ['Galaxies drawn', '170,000', 'each at least a third as bright as ours'], ['Measured with', 'DESI', '5,000 robot-aimed fibers on a telescope in Arizona']] : [['From us to the edge', '46 billion light-years', 'in every direction'], ['Age', '13.8 billion years', ''], ['Galaxies and quasars drawn', '370,000', 'out of millions measured'], ['Where the oldest light set out', '41 million light-years', 'that is how near it was to us then']]));
  else if (d) {
    rows.push([s.look === 'map' ? 'To its center' : 'Distance from the Sun', lightYears(d), miles(d)], ['The light arriving now left', years(d) + ' ago', '']); for (const [k, v, n] of SPEEDS) rows.push([k, years(d * 670616629 / v), n]);
    if (s.wide) rows.push([s.look === 'map' ? 'Width' : 'Width of the picture', 'About ' + lightYears(s.look === 'map' ? 1e5 : Number(s.wide.toPrecision(2))), '']);
  }
  $('size').hidden = true; $('moons').replaceChildren(); $('facts').replaceChildren(...rows.map(([k, v, n]) => el('div', {}, el('dt', {}, k), el('dd', {}, v, ...(n ? [el('small', {}, n)] : []))))); $('note').textContent = s.id === 'universe' ? 'How can the edge be 46 billion light-years away if the universe is only 13.8 billion years old? Because space kept stretching while the light was on its way. The light has been traveling for 13.8 billion years. In that time, the place it came from was carried off much farther. Galaxies don’t fly through space to do that. The space between them grows, like dough between raisins in the oven.' : s.id === 'web' ? 'The color is each galaxy’s own, made stronger. Gold ones are full of old stars and like to crowd together. Blue ones still make new stars, and keep more to themselves. Threads that point straight at us are partly an illusion: galaxies in a crowd move fast, which blurs their measured distance.' : s.id === 'oldest' ? 'You are inside a ball, looking across it at the far wall. Seen from home, this light comes from every side at once.' : s.id === 'quasar' ? 'NASA’s pages say 2.5 billion light-years, which goes by how dim it looks. The figure here is how far away it is now.' : s.z ? 'So far away, “distance” needs care, because space stretches while light is on its way. That is why there are three figures.' : s.near ? 'The surface is drawn. Its color follows the star’s type, and its size is typical for that type.' : s.look === 'star' ? 'The star and its planet are drawn at their true sizes and distance from each other.' : ''; $('deep').scrollTop = 0;
  for (const b of $('gdock').children) { const on = b.dataset.id === s.id; b.setAttribute('aria-current', on); if (on) slide(b); } layout(); hail(s.name);
}
/** Turns the panel's text over to what was happening on Earth when this light left, and back. */
function flip() { const s = stopBy[st.stop], t = s && earthThen(s); if (!t) return; st.then = !st.then; $('then').setAttribute('aria-pressed', st.then); $('kind').classList.toggle('then', st.then); $('kind').textContent = st.then ? t[2] : s.kind; $('text').textContent = st.then ? t[1] : s.near ? about(s) : s.text; layout(); }
/** Clears every word off the view, and brings them back. It stays the way it was left while you travel. */
function tuck(on = !st.bare) {
  if (st.flat || on === !!st.bare) return; st.bare = on; intro = null; document.body.classList.toggle('bare', on); for (const b of document.querySelectorAll('.tuck')) { b.lastChild.textContent = on ? 'Show text' : 'Hide text'; b.setAttribute('aria-pressed', on); }
  $('toast').classList.remove('on'); layout(); if (on) { onward(); wake(); if (!st.tucked) { st.tucked = true; toast('The button up here brings the words back.', 2600); } }
}
let wakeAt; const wake = () => { if (!st.bare) return; document.body.classList.add('awake'); clearTimeout(wakeAt); wakeAt = setTimeout(() => document.body.classList.remove('awake'), 3600); }; // the two buttons left on the view fade while nobody touches it
/** With the words away, one arrow leads on to the next place, and its name shows for a moment. */
function onward() { const next = $('see').querySelector('.next'), row = byId[st.sel]?.small ? SMALL.filter(d => d.small === byId[st.sel].small && !d.parent).map(d => d.id) : DOCK, i = row.indexOf(st.sel), id = i > -1 && row[i + 1], b = $('onward'); b.hidden = !(st.out ? next : id && !st.site); b.onclick = () => { wake(); st.out ? next.click() : go(id); }; b.setAttribute('aria-label', 'On to ' + (st.out ? next?.lastChild.lastChild.textContent : byId[id]?.name)); }
const hail = name => { if (st.bare && started) { onward(); wake(); toast(name, 2600); } };
function wind(k) { // runs time backward: space draws together by as much as it has stretched since
  const t = .5 + 13.3 * k, a = k > .999 ? 1 : sizeAt(t); gal.cosmos.a = a; if ($('age').valueAsNumber !== k) $('age').value = k; $('ageText').textContent = k > .999 ? 'Today, 13.8 billion years after the start. Drag to wind time back.' : `${num(t, 1)} billion years after the start. Everything was ${num(1 / a, 1)} times closer together.`; $('age').setAttribute('aria-valuetext', $('ageText').textContent);
}
/** The names of the stops, and how far the camera has come. */
function signs() {
  const first = s => s === SUN || s.look === 'map' && gal.home > 3e6 ? 0 : 1;
  const taken = [], cover = gal.flight ? null : gal.focus, disc = !cover ? 0 : cover.look === 'photo' ? cover.half * .95 : cover.look === 'star' ? cover.r / (gal.px() * cover.far) + 46 : 0, behind = s => disc > 0 && s.far > cover.far && Math.hypot(s.sx - cover.sx, s.sy - cover.sy) < disc, wall = st.wall, near1 = gal.items.filter(s => s.seen && !behind(s) && (s !== gal.focus || s.look === 'dot') && (s.look !== 'planet' || s.host === gal.focus && !gal.flight && s.ring.line.visible) && (s.look !== 'map' || gal.home > 20000)).sort((a, b) => first(a) - first(b) || a.far - b.far), top = 48, floor = H - footH() - 6; let shown = 0;
  for (const s of gal.items) { const t = s.sign; if (!near1.includes(s)) { if (t.on) { t.on = false; t.e.style.opacity = 0; } s.box = null; } }
  for (const s of near1) {
    const t = s.sign, g = s.look === 'photo' ? Math.min(s.half, 60) * .7 : 5, x = Math.round(s.sx + g + 4), y = Math.round(s.sy - 9 - g * .5), r = [x, y, x + t.w, y + 18]; let on = !(disc && s !== cover && cover.look === 'star' && Math.hypot(clamp(cover.sx, x, x + t.w) - cover.sx, clamp(cover.sy, y, y + 18) - cover.sy) < disc - 36) && !(wall && x < wall.right && x + t.w > wall.left && y + 18 > wall.top) && s.half < Math.min(W, H) * .3 && y > top && y < floor - 16 && x > 4 && x < W - (s.look === 'mark' ? t.w + 4 : 24) && shown < clamp(W * H / 42000, 9, 16) && !(gal.flight && s.far > gal.home * 3 + 1);
    if (on && taken.some(q => r[0] < q[2] + 6 && r[2] > q[0] - 6 && r[1] < q[3] + 2 && r[3] > q[1] - 2)) on = false; if (on) { taken.push(r); shown++; t.e.style.transform = `translate(${x}px,${y}px)`; } if (on !== t.on) { t.on = on; t.e.style.opacity = on ? 1 : 0; } s.box = on && !st.bare ? r : null;
  }
  { const on = !!gal.flight?.grand && gal.flight.t < .97; if (on !== !!st.cruise) { st.cruise = on; document.body.classList.toggle('cruise', on); layout(); } } const fast = gal.flight && gal.speed > 2; $('cap').hidden = false; const F = gal.focus, l = gal.flight ? gal.home : F === SUN || /map|far/.test(F.look) ? Number(gal.home.toPrecision(gal.home < 100 ? 2 : 3)) : F.ly, far1 = F.look === 'dot' && !gal.flight ? 'About 1 light-day from the Sun' : l < .02 ? `${num(l / AU_LY)} times as far from the Sun as Earth` : !gal.flight && F.id === 'universe' && l > 6e10 ? gal.cosmos.a < .985 ? `Back then this ball was ${num(92.4 * gal.cosmos.a, 0)} billion light-years across` : 'The whole ball is 92 billion light-years across' : `${lightYears(l)} from the Sun`, v = gal.speed, big = v >= 1e15 ? num(v / 1e15, 0) + ' quadrillion' : v >= 1e12 ? num(v / 1e12, 0) + ' trillion' : v >= 1e9 ? num(v / 1e9, 0) + ' billion' : v >= 1e6 ? num(v / 1e6, 0) + ' million' : num(Number(v.toPrecision(2)));
  if ($('ruleText').textContent !== far1) $('ruleText').textContent = far1; const c = fast ? `${big} times faster than light. Nothing real can do that.` : ''; if ($('capText').textContent !== c) $('capText').textContent = c; capWas = '';
}
signs.add = list => { for (const s of list) { const e = el('b', {}, s.tag || s.name); $('signs').append(e); s.sign = { e, on: false, w: 0 }; } for (const s of list) s.sign.w = s.sign.e.offsetWidth; }; signs.make = () => signs.add(gal.items); signs.measure = () => { for (const s of gal.items) s.sign.w = s.sign.e.offsetWidth; };
function gdraw(dt) {
  gal.step(dt, still); if (!gal.flight && gal.focus === SUN && gal.byHand && gal.dist < gal.gate * .93) return inward();
  gal.draw(dt, ratio); signs();
}
function hidden(b) { for (const o of world.list) if (o !== b && o.onScreen && o.far < b.far && o.px > b.px && Math.hypot(o.sx - b.sx, o.sy - b.sy) < o.px * .98) return true; return false; }

/* ---------- names ---------- */
function tags() { rockTag = el('b', { className: 'rock' }); $('tags').append(rockTag); for (const b of world.list) { const e = el('b', { className: b.parent || b.small ? 'moon' : '' }, b.def.tag || b.def.name), i = el('i', { className: b.small ? 'small' : '' }); i.style.background = b.def.color; $('tags').append(i, e); b.tag = { e, i, on: false, w: 0 }; } measure(); }
function measure() { for (const b of world.list) b.tag.w = b.tag.e.offsetWidth; if (gal) signs.measure(); }
const P = { v: null };
function names() {
  const v = P.v ||= new THREE.Vector3(), cam = rig.cam, taken = [], f = rig.focus, sel = st.sel && world.by[st.sel], top = 46, floor = H - footH() + 6;
  for (const b of world.list) {
    v.set(...b.pos).project(cam); b.onScreen = v.z < 1 && v.z > -1; b.sx = (v.x + 1) / 2 * W; b.sy = (1 - v.y) / 2 * H;
    b.onScreen &&= b.sx > -b.px - 40 && b.sx < W + b.px + 40 && b.sy > -b.px - 40 && b.sy < H + b.px + 40;
  }
  if (st.rock) rockName(); const order = [...world.list].sort((a, b) => rank(b) - rank(a));
  function rank(b) { return (b === sel ? 100 : 0) + (world.solo === b.id ? 30 : 0) + (sel && (b.parent === sel || sel.parent === b || b.parent && b.parent === sel.parent) ? 40 : 0) + (b.parent ? 0 : b.small ? (b.tail?.k > .12 ? 14 : world.group === b.small ? 24 : 2) : 20) + Math.log10(b.def.km); }
  for (const b of order) {
    const t = b.tag, tiny = b.px < 2.2, mine = b.small ? b === sel || b.parent === sel || sel?.parent === b || b.near > .3 && (f.id === 'earth' || f.id === 'moon') || b.def.craft && !b.gone && (b.dock > .3 && (sel === b.host || sel?.host === b.host) || sel?.id === 'apophis') || sel?.def.craft && sel.host === b || world.solo === b.id || f.id === 'sun' && (world.group ? world.group === b.small && !b.parent : b.tail?.k > .12) : !b.parent || sel === b || sel === b.parent || (sel?.parent && sel.parent === b.parent);
    let on = b.onScreen && !b.gone && b.shown > .5 && world.fade > .55 && mine && b.px < Math.min(W, H) * (b === sel ? .06 : .2) && !hidden(b) && !(b.id === 'ceres' && !sel && world.s < 1 && W < 600 && rig.level() > 2.4);
    if (b.id === 'apophis') { const w = world.by.ramses.dock > .5 && !sel?.small && world.fade > .5 ? 'Apophis and Ramses' : 'Apophis'; if (t.word !== w) { t.word = w; t.e.textContent = w; t.w = t.e.offsetWidth; } }
    let x = Math.round((b.sx + Math.min(b.px, 60) * .72 + 7) * 2) / 2; const y = Math.round((b.sy - 9 - Math.min(b.px, 60) * .5) * 2) / 2;
    const dot = on && world.fade > .55 && tiny && b.sy < floor && b.sy > top; // a dot stands in for what is too small to see
    if (y < top - 6 || y > floor - 14 || x > W - 24 || x < 4) on = false;
    if (on && b.small && x + t.w > W - 4) x = Math.max(6, Math.round(b.sx - Math.min(b.px, 60) * .72 - 7 - t.w));
    if (on && world.solo && b.id === 'earth') { const r = [x, y, x + t.w, y + 18], hit = taken.some(q => r[0] < q[2] + 5 && r[2] > q[0] - 5 && r[1] < q[3] && r[3] > q[1]); if (hit) x = Math.max(6, b.sx - t.w - 12); }
    if (on) { const r = [x, y, x + t.w, y + 18]; if (taken.some(q => r[0] < q[2] + 5 && r[2] > q[0] - 5 && r[1] < q[3] && r[3] > q[1])) on = false; else taken.push(r); }
    if (on) t.e.style.transform = `translate(${x}px,${y}px)`; if (dot) t.i.style.transform = `translate(${b.sx}px,${b.sy}px)`;
    if (on !== t.on) { t.on = on; t.e.style.opacity = on ? 1 : 0; } if (dot !== t.dot) { t.dot = dot; t.i.style.opacity = dot ? 1 : 0; }
    t.x = x; t.y = y;
  }
}

/* ---------- time ---------- */
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), HOUR = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
let told = '';
function tell() {
  const d = new Date(st.ms), fast = Math.abs(rate()) >= 86400, t = DAY.format(d) + (fast ? '' : ', ' + HOUR.format(d));
  if (t !== told) $('dateText').textContent = told = t;
}
function setSpeed(i) { st.speed = i; st.paused = false; st.pace = 0; $('speed').value = i; $('speedText').textContent = rateText(i); $('speed').setAttribute('aria-valuetext', rateText(i)); showPlay(); }
function showPlay() { $('play').setAttribute('aria-label', st.paused ? 'Start time' : 'Pause time'); $('playIcon').setAttribute('d', st.paused ? 'M8 5l11 7-11 7z' : 'M8 5v14M16 5v14'); $('rateText').textContent = st.paused ? 'Paused' : st.pace ? num(st.pace / 86400 / 30.4375, st.pace < 2e8 ? 1 : 0) + ' months a second' : slowed ? 'Real time, this close' : rateText(st.speed); }
let slowed = false;
function clock(open) { $('clock').hidden = !open; $('date').setAttribute('aria-expanded', open); $('panel').hidden = open || !st.sel; layout(); }

/* ---------- scale ---------- */
function setScale(to) {
  if (morph || rig.flight || !started) return;
  st.scale = to; $('scale').setAttribute('aria-checked', !!to); intro = null; if (st.dance) endDance();
  morph = { t: 0, from: world.s, to, level: rig.level(), span: still ? .01 : 3.4 };
  toast(to ? 'Real sizes, real distances. Dots mark worlds too small to see. Tap one to go there.' : 'Squeezed again, so everything shows.', 5200);
}

/* ---------- layout ---------- */
const side = () => matchMedia('(min-width:860px),(min-aspect-ratio:13/10) and (max-height:560px),(min-width:680px) and (min-aspect-ratio:9/10)').matches;
let foot = 0; const footH = () => foot;
function layout() {
  Hunt.at(place()); const hunt = st.bare || side() ? 0 : Hunt.height();
  const bare = st.bare, F = $('foot'), p = $('panel'), c = $('clock'), open = bare ? null : !p.hidden ? p : !c.hidden ? c : null, wide = side(), all = bare ? 0 : F.offsetHeight; foot = all;
  $('cap').style.bottom = (wide ? all + 8 : all - (open ? 24 : -4)) + 'px';
  if (!rig) return; const s = rig.shift, top = (bare ? 0 : 48) + hunt, box = open?.getBoundingClientRect(); $('cap').classList.toggle('off', !!(st.out && !wide && box && box.top + 34 < (st.stop === 'universe' ? 90 : 130) + hunt));
  st.wall = wide && box ? box : null;
  const l = wide && box ? box.right : 0, cap = $('cap'), floor = H - (bare ? 0 : wide ? all - 14 : all - (open ? 26 : 16)), over = st.out && box && !st.cruise && !cap.hidden && !cap.classList.contains('off') ? clamp(floor - top - 230, 0, cap.offsetHeight + 4) : 0, bottom = floor - over; // a stop's picture ends where the line about its distance begins
  s.w = W - l; s.h = Math.max(120, bottom - top); if (!started) rig.room0 = rig.narrow; else if (!morph && !st.out) rig.refit();
  s.tx = l / 2; s.ty = (top + bottom) / 2 - H / 2; if (gal) { const { tx, ty, w, h } = s; Object.assign(gal.shift, st.cruise ? { tx: 0, ty: 0 } : { tx, ty, w, h }); if (st.out) gal.refit(); }
}
function resize() {
  W = innerWidth; H = innerHeight; if (!gl) return;
  rig.size(W, H); gal?.size(W, H); gl.setPixelRatio(ratio); gl.setSize(W, H, false); layout(); rig.shift.x = rig.shift.tx; rig.shift.y = rig.shift.ty; if (world.list[0].tag) measure();
}

/* ---------- the loop ---------- */
let last = 0, slow = 0, count = 0, softer = 0, tick = 0, settled = 0;
// Now and then a browser changes the size of the window (a phone unfolding) and never says so. Every view listens for that message, so send it when it's missing.
function sized() { if (innerWidth !== W || innerHeight !== H) dispatchEvent(new Event('resize')); }
function frame(now) {
  requestAnimationFrame(frame); sized(); if (document.hidden || Sling.playing() || Key.playing() || Stand.playing() || Hole.playing() || Hunt.menuOpen()) { last = now; return; }
  const raw = (now - last) / 1000 || 0; last = now; if (softer && !rig.flight && !rig.fingers.size) { ratio = softer; softer = 0; gl.setPixelRatio(ratio); gl.setSize(W, H, false); } draw(Math.min(.1, raw)); // a new size wipes the picture, so it comes before the drawing, never after
  // Give up a little sharpness rather than smoothness, if the device is struggling.
  if (raw > .001 && raw < .5) { slow += raw; if (++count === 50) { const f = slow / count; if (f > .026 && ratio > 1) softer = Math.max(1, ratio * .84); slow = count = 0; } }
}
function ground(b, dt) { // everything that depends on how close the camera is
  const d = near.into(b, rig.dir), h = rig.high; near.step(b, d, h, dt, !rig.flight || h < 2);
  if (b.def.veil && SHARPER[b.id] && h < .8 && b.veilTo) { b.veilTo = 0; $('veil').textContent = b.def.veil[1]; }
  if (rig.flight || morph) return;
  if (st.site) { const s = siteBy[st.site], c = near.closest(b, d, 9), w = s.lv[0][0] / b.eq; if (s.world !== b.id || h > 5 * w || c.gap > .8 * w + h && c.site.id !== s.id) { near.dive = null; rig.hold = null; show(b.id); } }
  if (!st.site) { const c = near.closest(b, d, 9); if (c && h < 1.4 * c.site.lv[0][0] / b.eq && c.gap < .35 * c.site.lv[0][0] / b.eq) { near.dive = c.site; showSite(c.site.id); } }
}
const SHARPER = MAPS;
function past(b) { // the finger keeps zooming though the ground is as close as it gets
  if (st.site) { if (VIEWS[st.site]) playStand(st.site); return; } const own = ALBUM[b.id], again = st.pushed === b.id, soft = near.soft(b, near.into(b, rig.dir)) > 1; st.pushed = b.id;
  if (own && (again || !MAPS[b.id]) && !Hunt.on()) { st.pushed = null; album(own); return; }
  toast(soft ? 'Spacecraft have only seen this part from far away, so the map ends here.' : sitesOf[b.id] ? 'This is as sharp as the map gets here. The marked places go farther down.' : MAPS[b.id] ? 'This is as sharp as the map gets.' : 'No spacecraft has sent back anything sharper of this one.');
}
function draw(dt) {
  if (intro) {
    intro.t = Math.min(1, intro.t + dt / intro.T); const k = 1 - Math.pow(1 - intro.t, 3); st.ms = intro.end - intro.back * (1 - k); if (intro.t >= 1) intro = null;
  } else st.ms += rate() * 1000 * dt;
  const craft = !st.out && world.by[st.sel]?.def.craft ? world.by[st.sel].def : null; if (craft && !st.paused) { const c = clamp(O.jd(st.ms), craft.from + .01, craft.to - .01); if (c !== O.jd(st.ms) && Math.abs(c - O.jd(st.ms)) > 1e-6) { const end = O.jd(st.ms) > c; st.ms = (c - 2440587.5) * 864e5; st.paused = true; showPlay(); toast(end ? `The plan for ${craft.name} ends here, so time stops.` : `${craft.name} sets out here, so time stops.`); } }
  if (st.ms < FIRST || st.ms > LAST) { st.ms = clamp(st.ms, FIRST, LAST); if (!st.paused) { st.paused = true; showPlay(); toast('The orbit data covers the years 1800 to 2100, so time stops here.'); } }
  if (st.out) { gdraw(dt); if (st.out) return; }
  world.fade = rig.focus.id === 'sun' && !morph ? 1 - smooth(1.4, 7, rig.dist / rig.edge()) : 1;
  world.place(st.ms, dt, intro ? intro.back / intro.T / 1000 * 3 * Math.pow(1 - intro.t, 2) : rate());
  if (morph) {
    morph.t = Math.min(1, morph.t + dt / morph.span); const t = morph.t, e = t * t * (3 - 2 * t); world.s = morph.from + (morph.to - morph.from) * e;
    rig.dist = xlerp(rig.at(morph.level, 0), rig.at(morph.level, 1), world.s); if (t >= 1) { world.s = morph.to; morph = null; }
  }
  { const f = rig.focus; world.yield(f, f.id === 'sun' ? 1 : smooth(1.15, 1.9, rig.reach()), dt); }
  world.grow(rig.cam.position, rig.px()); rig.step(dt, still); rig.apply(); world.grow(rig.cam.position, rig.px()); rig.apply();
  const level = rig.level(), gap = world.light(rig.cam.position, { px: rig.px(), dist: rig.dist, focus: rig.focus, dt, w: W, h: H, dpr: ratio, near: rig.cam.near, level: rig.reach() });
  { const b = rig.focus; if (b.id !== 'sun' && !(rig.flight && !rig.flight.aim)) ground(b, dt); else if (near.b) { near.leave(near.b); near.b = null; } }
  rig.lens(gap); gl.render(world.scene, rig.cam); names(); pins(); caption();
  if (started && !morph && !intro && rig.focus.id === 'sun' && !rig.flight && rig.dist > rig.edge() * GATE) outward(st.leaving); if (!rig.flight) st.leaving = null;
  if (!rig.flight && !morph && started) { // zooming by hand can change what the page is about
    if (rig.focus.id === 'sun' && rig.byHand && !st.dance) { if (st.sel !== null && level > 1) show(null); else if (st.sel === null && level < .72) show('sun'); }
    if ((settled += dt) > .35) world.sharpen();
  } else settled = 0;
  const s1 = !st.paused && !st.pace && Math.abs(RATES[st.speed]) > 1 && rig.slow > .5; if (s1 !== slowed) { slowed = s1; showPlay(); }
  if (dance && st.dance) dance.step(world.day, ratio); if (st.card) live(); tell(); if ((tick += dt) > 1 && st.sel && !st.site) { tick = 0; nowFacts(); }
}

/* ---------- starting ---------- */
function plainPage(why) {
  st.flat = true; $('tuck').hidden = true; if (location.hash === '#slingshot') setTimeout(playSling); if (location.hash === '#keyhole') setTimeout(() => playKey(true)); for (const b of $('dock').querySelectorAll('[data-id=out],[data-id=all],[data-id=comets],[data-id=asteroids],[data-id=dance],[data-id=blackhole],[data-id=photohunt]')) b.remove(); $('space').hidden = true; $('tags').hidden = true; $('row').hidden = true; $('flat').hidden = false; $('flat').querySelector('p').textContent = why;
  $('cover').classList.add('gone'); show(null); show('earth'); deep(true);
}
async function boot(state) {
  await thumbs;
  const told = location.hash.slice(1), stand = told.startsWith('stand-') && VIEWS[told.slice(6)] ? told.slice(6) : null, asked = stand || told; $('dock').append(...DOCK.map(goButton)); { const far1 = (s, run) => { const b = el('button', { type: 'button' }, el('img', { src: thumbOf(s), alt: '', loading: 'lazy', width: 38, height: 38 }), el('span', {}, s.short || s.name)); b.dataset.id = s.id; b.style.setProperty('--glow', s.color); b.onclick = run; return b; }; const g = far1({ ...stopBy.galaxy, name: 'Galaxy' }, () => travel('proxima')); g.dataset.id = 'out'; const u = far1({ ...stopBy.universe, name: 'Universe', short: '' }, () => travel('universe')); u.dataset.id = 'all'; { const b = el('button', { type: 'button' }, el('span', {}, 'Slingshot')); b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="15" cy="20" r="6.5"/><path d="M5 36C2 20 6 7 17 7c8 0 11 8 18-3"/><path d="M29 3.4l6.4.2-1.6 6.1"/></svg>'); b.dataset.id = 'play'; b.style.setProperty('--glow', '#ffc46b'); b.onclick = playSling; $('dock').prepend(b); } { const c = (id, name, icon, run) => { const b = el('button', { type: 'button' }, el('span', {}, name)); b.insertAdjacentHTML('afterbegin', icon); b.dataset.id = id; b.style.setProperty('--glow', CARDS[id].color); b.onclick = run; return b; }, im = p => `<img src="${pic(p)}" alt="" width="38" height="38">`; $('dock').children[0].after(c('comets', 'Comets', im('p/halebopp1-t.webp').replace('<img', '<img class="round"'), () => card('comets')), c('asteroids', 'Asteroids', im('maps/thumb-eros.webp'), () => card('asteroids')), c('dance', 'Dance', '<svg viewBox="0 0 38 38" aria-hidden="true"><g stroke-width="1.3">' + [0, 1, 2, 3, 4].map(i => `<ellipse cx="19" cy="10.6" rx="5.2" ry="8.4" transform="rotate(${i * 72} 19 19)"/>`).join('') + '</g></svg>', () => card('dance'))); } { const b = el('button', { type: 'button' }, el('span', {}, 'Black hole')); b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="7.2"/><path d="M10 21C10 11 14 7.6 19 7.6S28 11 28 21"/><path d="M12 17.6C5 18.7 1.6 20.6 2.6 22.4c2 3.5 30.800 3.5 32.800 0 1-1.800-2.400-3.700-9.400-4.800"/></svg>'); b.dataset.id = 'blackhole'; b.style.setProperty('--glow', '#ffb26b'); b.onclick = () => playHole(); $('dock').prepend(b); } { const b = el('button', { type: 'button' }, el('span', {}, 'Photo hunt')); b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 38 38" aria-hidden="true"><path d="M4 13.500V6.500h7M27 6.500h7v7M34 24.500v7h-7M11 31.500H4v-7"/><path d="M10 26l6-8 4.500 5.500 3-3.500 5 6z"/><circle cx="25.500" cy="13.500" r="2.400"/></svg>'); b.dataset.id = 'photohunt'; b.style.setProperty('--glow', '#ffc46b'); b.onclick = () => playHunt(); $('dock').prepend(b); } $('dock').prepend(g, u); $('gdock').append(...STOPS.map(s => far1(s, () => gal.go(s, still)))); } $('credits').innerHTML = CREDITS.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('home').onclick = up; $('more').onclick = () => deep(!st.open); $('top').onclick = e => { if (!e.target.closest('button')) deep(!st.open); };
  for (const b of document.querySelectorAll('.tuck')) b.onclick = () => tuck(); for (const n of ['pointerdown', 'pointerup', 'wheel']) addEventListener(n, wake, { passive: true, capture: true });
  $('then').onclick = flip; $('age').oninput = e => { gal.nudge(); wind(e.target.valueAsNumber); }; $('play').onclick = () => { st.paused = !st.paused; intro = null; showPlay(); }; $('date').onclick = () => clock($('clock').hidden);
  $('speed').oninput = e => { intro = null; st.ride = null; setSpeed(+e.target.value); }; $('now').onclick = () => { intro = null; st.ride = null; st.ms = Date.now(); setSpeed(6); };
  $('scale').onclick = () => setScale(st.scale ? 0 : 1); $('about').onclick = () => $('sheet').showModal(); $('shut').onclick = () => $('sheet').close(); $('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').close(); };
  $('veil').onclick = () => { const b = world.by[st.sel]; b.veilTo = b.veilTo ? 0 : 1; $('veil').textContent = b.def.veil[b.veilTo ? 0 : 1]; };
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id === 'slingshot') return playSling(); if (id === 'keyhole') return playKey(); if (id === 'photohunt') return playHunt(); if (Hunt.menuOpen()) Hunt.shut(); if (id.startsWith('blackhole')) return playHole(HOLE_PART[id]); if (Hole.playing()) { Hole.stop(); resize(); } if (id.startsWith('stand-')) return playStand(id.slice(6)); if (Stand.playing()) { Stand.stop(); resize(); } if (Sling.playing()) Sling.stop(); if (Key.playing()) Key.stop(); if ((id || null) === (st.card || st.stop || st.site || st.sel)) return; if (CARDS[id]) { if (id !== st.card) card(id); return; } if (stopBy[id]) return travel(id); if (st.out) { if (!id) return comeHome(); inward(); } if (siteBy[id]) dive(id); else if (byId[id]) go(id); else if (!id) home(); });
  setSpeed(state?.speed ?? 7);

  const canvas = $('space'), ctx = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
  if (!ctx) return plainPage('This device can’t draw the 3D view here, so these are the facts and pictures without it.');
  gl = new THREE.WebGLRenderer({ canvas, context: ctx, antialias: true, alpha: false });
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1; gl.setClearColor(0, 1);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); $('cover').hidden = false; $('cover').classList.remove('gone'); $('coverText').textContent = 'The 3D view stopped. This can happen when a phone runs short of memory.'; $('bar').hidden = true; $('again').hidden = false; $('again').onclick = () => location.reload(); });
  world = new World(gl); near = new Near(world, gl);
  rig = new Rig(canvas, world, near, { wall() { if (!st.walled) { st.walled = true; toast('That’s the whole solar system. Zoom out again to leave for the stars.'); } },
    tap(x, y, twice) { if (intro) { intro = null; } const p = pinAt(x, y); if (p) return press(p); const b = pick(x, y); if (b && (b !== rig.focus || st.sel === null)) go(b.id); else if (b && b.tail && b === rig.focus && !rig.flight && rig.dist > b.r * 60) rig.fly(b, rig.frame(b, true), still); else if (!b && !twice && !st.bare && rockAt(x, y)) return; else if (twice && !rig.flight) { rig.spot = [x, y]; rig.vz = -4.5; } else if (!b && st.open && !side() && !st.bare) deep(false); },
    touch() { st.enter = null; if (!$('clock').hidden && !side()) clock(false); }, focus(b) { if (b.id !== 'sun') { show(b.id); world.visit(b); } }, arrive() { settled = 0; layout(); if (st.next) { const id = st.next, on = st.enter === id; st.next = null; setTimeout(() => dive(id, on), 350); } else if (st.enter && st.enter === st.site) { const id = st.enter; setTimeout(() => { if (st.enter === id && st.site === id && !rig.flight && !rig.fingers.size) playStand(id); }, still ? 0 : 1100); } }, past, under: (x, y) => pick(x, y, 60),
  });
  hands(canvas, () => st.out ? gal : rig); rig.room = GATE * 1.05;
  ratio = Math.min(devicePixelRatio || 1, 2); addEventListener('resize', resize); resize(); tags();
  canvas.addEventListener('keydown', keys);

  const lost = await world.load(k => { $('bar').firstElementChild.style.transform = `scaleX(${.04 + .96 * k})`; });
  if (lost > 4) { $('coverText').textContent = 'Most of the planet maps did not arrive. Check the connection and try again.'; $('again').hidden = false; $('again').onclick = () => location.reload(); return; }
  world.place(st.ms, 0, 0); world.yield(rig.focus, 1, 0); world.grow(rig.cam.position, rig.px());
  show(null); document.fonts?.ready.then(() => { measure(); layout(); });
  const spot = siteBy[state?.site] ? state.site : siteBy[asked] ? asked : null, want = spot ? siteBy[spot].world : byId[state?.sel] ? state.sel : byId[asked] ? asked : null;
  if (state?.ms) st.ms = state.ms; if (state?.scale) { st.scale = world.s = 1; $('scale').setAttribute('aria-checked', true); }
  started = true;
  const place = stopBy[state?.stop] ? state.stop : stopBy[asked] ? asked : null;
  world.rocks().catch(() => {});
  if (place) travel(place, true); else if (CARDS[asked] && !state) { rig.fly(world.by.sun, rig.overview(), true); card(asked); }
  else if (want || still || state || asked === 'slingshot' || asked === 'keyhole' || asked === 'photohunt') { rig.fly(world.by.sun, rig.overview(), true); if (want) { if (world.by[want].def.craft) planned(world.by[want]); show(want); world.visit(world.by[want]); layout(); rig.shift.x = rig.shift.tx; rig.shift.y = rig.shift.ty; world.yield(world.by[want], 0, 0); world.grow(rig.cam.position, rig.px()); rig.fly(world.by[want], null, true); if (state?.open) deep(true); if (spot) st.next = spot; } }
  else { // open on the Sun's edge, then pull back while the planets sweep to where they are today
    rig.az = -.6; rig.el = .05; rig.dist = world.by.sun.base * 2.1; world.visit(world.by.sun);
    const v = rig.overview(); v.az = rig.az + 1.5; rig.fly(world.by.sun, v); rig.flight.T = 6; intro = { t: 0, T: 6.4, end: Date.now(), back: 420 * 86400000 };
  }
  // Prepare every kind of surface now, so nothing stutters on the first visit.
  try { await gl.compileAsync(world.scene, rig.cam); } catch { /* it will happen as needed */ }
  if (st.next) rig.on.arrive(); if (asked === 'slingshot') playSling(); if (asked === 'keyhole') playKey(true); if (asked === 'photohunt') playHunt(true); if (asked.startsWith('blackhole') && !state) setTimeout(() => playHole(HOLE_PART[asked], true), 60); if (state?.bare) tuck(true); if (stand && !state) setTimeout(() => playStand(stand), 380); // the way down to the place starts first, and goes on when you step back out
  $('cover').classList.add('gone'); setTimeout(() => $('cover').hidden = $('cover').classList.contains('gone'), 1300);
  window.solar = { sized, Hunt, playHunt, Sling, Key, Stand, Hole, playHole, playStand, card, fromRamses, jump, rockAt, get dance() { return dance; }, bare: tuck, st, world, rig, near, go, home, dive, rise, up, album, draw, setScale, show, names, resize, travel, get gal() { return gal; }, get busy() { return !!(rig.flight || morph || intro || st.out && gal.flight); }, stop() { this.halt = true; } };
  requestAnimationFrame(t => { last = t; frame(t); });
}
/** Steps from the picture taken from orbit into the one taken on the ground, drawn by the same machinery. */
const HOLE_PART = { 'blackhole-fall': 'fall', 'blackhole-size': 'size', 'blackhole-photos': 'tele' };
const holeChip = () => { const c = chip(pic('p/hole-t.webp'), 'Fly around a black hole', () => playHole()); c.classList.add('go'); return c; };
function playHole(first, boot) {
  if (Hole.playing() || Key.playing() || Sling.playing() || !gl) return; intro = null; Stand.stop(); const was = boot ? '' : location.hash.startsWith('#blackhole') ? '' : location.hash, s = st.out && stopBy[st.stop]; if (!location.hash.startsWith('#blackhole')) location.replace('#blackhole');
  Hole.start(world, s ? s.name : st.sel ? byId[st.sel].name : 'Solar system', st.bare, quiet => { location.replace(was || '#'); resize(); if (!!st.bare !== quiet) tuck(quiet); $('space').focus({ preventScroll: true }); }, first);
}
function playStand(id) {
  if (!VIEWS[id] || Stand.playing() === id || Key.playing() || Sling.playing()) return; intro = null; st.enter = null; Stand.stop(); if (st.site !== id && !st.flat) { near.dive = siteBy[id]; showSite(id); } if (location.hash !== '#stand-' + id) location.replace('#stand-' + id);
  Stand.start(gl, id, siteBy[id].name.split(', where')[0], st.bare, quiet => { location.replace('#' + id); resize(); if (!!st.bare !== quiet) tuck(quiet); $('space').focus({ preventScroll: true }); });
}
/** Opens the keyhole over the page, the same way. */
function playKey(first) { if (Key.playing() || Sling.playing()) return; intro = null; const was = first ? '#keyhole' : location.hash; if (location.hash !== '#keyhole') location.replace('#keyhole'); Key.start(() => { location.replace(was === '#keyhole' ? '#apophis' : was || '#'); if (!st.flat) resize(); $('space').focus({ preventScroll: true }); if (was === '#keyhole' && !st.flat && !st.sel) go('apophis'); }); }
/** Where the page is, in the words the photo hunt needs. */
const spotOf = id => { const s = siteBy[id], b = byId[id], o = stopBy[id]; return s ? { kind: 'site', id, name: s.name.split(',')[0].replace(/^The /, '').replace(/[“”]/g, ''), the: s.name.split(',')[0].replace(/^The /, 'the ').replace(/^(Apollo 1[17])/, 'the $1').replace(/^(Grand Canyon)/, 'the $1').replace(/^Pancake/, 'the pancake'), world: s.world, parent: byId[s.world].parent } : b ? { kind: 'world', id, name: THE[id] || b.name, world: id, parent: b.parent, small: b.small } : o ? { kind: 'stop', id, name: o.name, the: o.name.replace(/^Center/, 'the center').replace(/^(The|Pillars|Cosmic|Large)\b|^(?!Galaxy|Stephan|Webb|Quasar)(?=.*(Nebula|Galaxy|Cluster|Wall)$)/, m => m === 'The' ? 'the' : 'the ' + m), ly: o.ly || 26700 } : null; };
function place() { if (!Hunt.on()) return null; if (st.out) { const s = gal?.focus; return !st.stop || s === SUN ? null : spotOf(st.stop) || { kind: 'stop', id: st.stop, name: s.name, ly: s.ly || 26700 }; } return st.card ? null : spotOf(st.site) || spotOf(st.sel); }
/** Opens the list of photo hunts. A hunt itself is played on the page, by flying about. */
function playHunt(first) {
  if (Sling.playing() || Key.playing() || Hole.playing() || Stand.playing() || Hunt.menuOpen()) return; intro = null; const was = first || location.hash === '#photohunt' ? '' : location.hash; if (location.hash !== '#photohunt') location.replace('#photohunt'); if (st.bare) tuck(false); if (!$('clock').hidden) clock(false); deep(false);
  Hunt.start({ layout, place: spotOf, list() { if (location.hash !== '#photohunt') location.replace('#photohunt'); }, leave() { location.replace('#' + (st.card || st.stop || st.site || st.sel || was.slice(1) || '')); layout(); $('space').focus({ preventScroll: true }); },
    begin(out) { document.body.classList.toggle('far', out); if (out) { if (!st.out) travel('proxima'); } else if (st.out) comeHome(); else if (st.sel || st.card) home(); else layout(); },
    go(id) { if (stopBy[id]) travel(id); else { if (st.out) inward(); if (siteBy[id]) dive(id); else go(id); } } });
}
/** Opens the slingshot game over the page; everything behind it rests until it closes. */
function playSling() { if (Sling.playing()) return; intro = null; const was = location.hash; if (was !== '#slingshot') location.replace('#slingshot'); Sling.start(() => { location.replace(was === '#slingshot' ? '#' : was || '#'); if (!st.flat) resize(); $('space').focus({ preventScroll: true }); }); }

function keys(e) {
  if (e.key === 'h' && !e.ctrlKey && !e.metaKey) return tuck(); if (e.key === 'Escape' && st.bare) { e.preventDefault(); return tuck(false); } if (st.bare) wake();
  if (st.out) { const k = e.key, t = { ArrowLeft: [.09, 0], ArrowRight: [-.09, 0], ArrowUp: [0, .09], ArrowDown: [0, -.09] }[k], i = STOPS.findIndex(s => s.id === st.stop); gal.nudge(); if (t) { if (!gal.flight) gal.turn(...t); } else if (k === '+' || k === '=') gal.vz -= 1.6; else if (k === '-' || k === '_') gal.vz += 1.6; else if (k === 'Escape' || k === '0') comeHome(); else if (k === 'n' && STOPS[i + 1]) gal.go(STOPS[i + 1], still); else return; e.preventDefault(); return; }
  const k = e.key, r = Math.min(.09, rig.turnRate() * 60); rig.touched = performance.now(); let used = true;
  if (k === 'ArrowLeft') rig.turn(r, 0); else if (k === 'ArrowRight') rig.turn(-r, 0); else if (k === 'ArrowUp') rig.turn(0, r); else if (k === 'ArrowDown') rig.turn(0, -r);
  else if (k === '+' || k === '=') rig.vz -= 1.6; else if (k === '-' || k === '_') rig.vz += 1.6; else if (k === 'Escape') up(); else if (k === '0') home(); else if (k === ' ') $('play').click();
  else if (/^[1-9]$/.test(k)) go(['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'][k - 1]); else used = false;
  if (used) e.preventDefault();
}

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ sel: st.sel ?? null, site: st.site, stop: st.out ? st.stop : null, ms: st.ms, speed: st.speed, scale: st.scale, open: st.open, bare: !!st.bare }));
if (hot?.ready) hot.ready(s => boot(s && 'speed' in s ? s : null)); else boot(hot?.data && 'speed' in hot.data ? hot.data : null);
