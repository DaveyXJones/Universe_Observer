// The photo hunt: a real photo is on show, and the way to find out what it is is to fly there. The page itself does the flying; this keeps the score, the clues and the words.
import { HUNTS } from './hunts.js';
import { PHOTOS } from './places.js';
import { openPhoto, shutPhoto } from './photo.js';
import { pic } from './thumbs.js';
const $ = id => document.getElementById(id), STAR = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1-5.4-3-5.4 3 1.1-6.1L3.2 9.6l6.1-.8z"/></svg>`;
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids); return e; }
const button = (id, text, run, more = {}) => { const b = el('button', { type: 'button', id, ...more }, text); b.onclick = run; return b; };
// book: { best: { hunt: [stars for each photo] }, found: { hunt: [true for each photo ever found] }, now: { hunt: [stars so far] } }
const book = (() => { try { const b = JSON.parse(localStorage.getItem('photohunt')) || {}; return { best: b.best || {}, found: b.found || {}, now: b.now || {} }; } catch { return { best: {}, found: {}, now: {} }; } })(), keep = () => { try { localStorage.setItem('photohunt', JSON.stringify(book)); } catch { /* private window: the stars last until it closes */ } };
const sum = a => (a || []).reduce((t, x) => t + (x || 0), 0), stars = (n, of = 3) => { const s = el('span', { className: 'stars', role: 'img', 'aria-label': `${n} of ${of} stars` }); s.innerHTML = Array.from({ length: of }, (_, i) => STAR(i < n)).join(''); return s; };
const shot = p => Array.isArray(p.photo) ? p.photo[5] : `p/${p.photo}.webp`, small = p => Array.isArray(p.photo) ? pic(`p/${p.at[0]}-t.webp`) : pic(`p/${p.photo}-t.webp`), title = p => Array.isArray(p.photo) ? p.photo[0] : PHOTOS[p.photo][0];

let host, G = null, open = false, root, bar, here = null, tall = 0;
export const on = () => !!G, menuOpen = () => open;
/** How much of the top of the view the photo and its buttons take. */
export const height = () => G && !open ? tall : 0;
export const state = () => ({ G, open, here, book, tall });

function build() {
  root = $('huntMenu'); bar = $('hunt'); root.tabIndex = -1;
  const back = button('huntBack', '', () => leave()); back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Solar system</span>'; root.append(el('header', {}, back), el('section', { id: 'huntList' }));
  const im = button('huntPic', '', peek, { 'aria-label': 'Look at the photo up close' }); im.append(el('img', { alt: '', draggable: false }));
  const end = button('huntEnd', '', menu, { 'aria-label': 'Stop this hunt' }); end.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  bar.append(im, el('div', { id: 'huntWords' }, el('p', { id: 'huntHead' }), el('p', { id: 'huntSay', role: 'status' })), end, el('div', { id: 'huntRow' }, button('huntGo', '', check), button('huntClue', '', clue)));
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); leave(); } });
  new ResizeObserver(() => { const h = bar.offsetHeight; if (h !== tall) { tall = h; document.documentElement.style.setProperty('--hunt', h + 'px'); if (G) host.layout(); } }).observe(bar);
}
export function start(h) { host = h; if (!root) build(); menu(); }
/** Closes the list of hunts and goes back to looking around. */
function leave() { shut(); host.leave(); }
export function shut() { open = false; if (!root) return; root.hidden = true; document.body.classList.remove('huntmenu'); }
function stop() { G = null; if (!bar) return; bar.hidden = true; document.body.classList.remove('hunting'); }
function menu(done) {
  const was = G; stop(); host.list(); open = true; root.hidden = false; document.body.classList.add('huntmenu'); const all = HUNTS.reduce((t, h) => t + sum(book.best[h.id]), 0), n = done === true && was ? sum(was.got) : 0;
  const line = done === true && was ? el('div', { id: 'huntDone' }, el('h2', {}, `You found all five: ${was.hunt.name}`), el('p', {}, `${n} of 15 stars. ${n === 15 ? 'That’s every star there is.' : n >= 11 ? 'That took a sharp eye.' : 'Hunt again whenever you like. The photos stay where they are.'}`)) : null;
  $('huntList').replaceChildren(el('h1', {}, 'Photo hunt'), ...(line ? [line] : [el('p', {}, 'Real photos, taken by astronauts, rovers, spacecraft and telescopes. Look closely, fly to the place you think it is, and check.')]), el('div', { id: 'huntRounds' }, ...HUNTS.map(h => {
    const best = book.best[h.id], at = (book.now[h.id] || []).length, b = button('', '', () => begin(h)); b.removeAttribute('id'); b.dataset.id = h.id; const found = book.found[h.id] || [];
    b.append(el('span', { className: 'way' }, ...h.photos.map((p, i) => el('img', { src: small(p), alt: '', width: 46, height: 46, className: found[i] ? 'found' : '' }))), el('b', {}, h.name), el('small', {}, at ? `${at} of 5 found. Go on with photo ${at + 1}.` : h.sub), ...(best ? [el('span', { className: 'sum', role: 'img', 'aria-label': `${sum(best)} of 15 stars` })] : [])); if (best) b.lastChild.innerHTML = `${sum(best)}<i>/15</i>${STAR(1)}`; return b;
  })), el('p', { className: 'key' }, `Three stars for finding a photo right away. Each clue and each wrong guess costs one.${all ? ` You have ${all} of ${HUNTS.length * 15} stars.` : ''}`)); $('huntList').scrollTop = 0; root.focus({ preventScroll: true });
}
function begin(h) {
  shut(); G = { hunt: h, got: [...(book.now[h.id] || [])], i: 0 }; document.body.classList.add('hunting'); bar.hidden = false; host.leave(); host.begin(!!h.out); next();
}
function next() { // puts up the next photo
  if (G.got.length >= G.hunt.photos.length) { const h = G.hunt, b = book.best[h.id]; if (!b || sum(G.got) > sum(b)) book.best[h.id] = G.got; delete book.now[h.id]; keep(); return menu(true); }
  Object.assign(G, { i: G.got.length, left: 3, clues: 0, found: false, given: false, tried: {}, say: '' }); G.p = G.hunt.photos[G.i];
  const im = $('huntPic').querySelector('img'), src = shot(G.p); im.src = small(G.p); const big = new Image(); big.onload = () => { if (G?.p && shot(G.p) === src) im.src = src; }; big.src = src; tell(); bar.classList.remove('no');
}
/** Tells the hunt where the page is: { kind, id, name } or null for nowhere in particular. */
export function at(place) { if (!G || open) return; if (place?.id === here?.id && place?.kind === here?.kind) return; here = place; bar.classList.remove('no'); tell(); }
function tell() {
  $('huntHead').replaceChildren(`Photo ${G.i + 1} of ${G.hunt.photos.length}`, stars(G.found ? G.got[G.i] : G.given ? 0 : G.left)); $('huntSay').textContent = G.say || G.hunt.ask;
  const go = $('huntGo'), c = $('huntClue'); bar.classList.toggle('found', G.found); go.disabled = !G.found && !here; go.textContent = G.found ? G.got.length < G.hunt.photos.length ? 'Next photo' : 'See your stars' : here ? `Check ${here.name}` : 'Fly somewhere first';
  c.hidden = G.found || G.given; c.textContent = ['Clue', 'Next clue', 'Show me'][G.clues];
}
const say = t => { G.say = t; tell(); }, cost = () => { G.left = Math.max(1, G.left - 1); };
function peek() { openPhoto([G.p.photo], 0, G.found ? null : { ask: G.say || G.hunt.ask }); }
function clue() { if (G.clues < 2) { cost(); G.clues++; return say(G.p.clues[G.clues - 1]); } G.given = true; host.go(G.p.at[0]); say('This is the way there. Have a look around, then check it.'); }
function check() {
  if (G.found) return next(); if (!here) return; if (G.p.at.includes(here.id)) return right();
  const known = G.tried[here.id], [t, free] = far(here, G.p); G.tried[here.id] = true; if (!known && !free) cost(); bar.classList.remove('no'); void bar.offsetWidth; bar.classList.add('no'); say(t);
}
function right() {
  G.got[G.i] = G.given ? 0 : G.left; G.found = true; (book.found[G.hunt.id] ||= [])[G.i] = true; book.now[G.hunt.id] = G.got; keep(); const last = G.got.length >= G.hunt.photos.length; say(title(G.p));
  openPhoto([G.p.photo], 0, { top: [el('p', { id: 'huntGot' }, el('b', {}, G.given ? 'Now you know this one' : ['', 'You found it!', 'Well spotted!', 'Straight there!'][G.got[G.i]]), stars(G.got[G.i]))], end: [button('huntOn', last ? 'See your stars' : 'Next photo', () => { shutPhoto(); next(); }), button('huntStay', 'Look around first', shutPhoto)] });
}
/** What a wrong guess teaches: which way to go from here. The second value is true if it costs nothing. */
const AU = { sun: 0, mercury: .39, venus: .72, earth: 1, mars: 1.52, ceres: 2.77, jupiter: 5.2, saturn: 9.54, uranus: 19.2, neptune: 30.1, pluto: 39.5 };
function far(g, p) {
  const a = host.place(p.at[0]), no = `Not ${g.the || g.name}.`, root = x => x.parent || x.world; if (p.near?.[g.id]) return [p.near[g.id]];
  if (a.kind === 'stop' || g.kind === 'stop') { if (a.kind !== g.kind) return [a.kind === 'stop' ? `${no} This is far outside the solar system.` : `${no} Go back home. This is in the solar system.`]; return [`${no} The one you want is ${a.ly > g.ly * 1.15 ? 'farther from home' : a.ly < g.ly / 1.15 ? 'closer to home' : 'about as far away'}.`]; }
  if (a.world === g.world) return a.kind === 'site' && g.kind === 'world' ? ['Right world! Now fly down to the exact spot.', true] : a.kind === 'world' ? ['Right world! Go back up and check from there.', true] : ['Right world, but not this spot. Try another one here.'];
  if (a.small !== g.small) return [a.small ? `${no} This one is much smaller. Look in ${a.small === 'comet' ? 'Comets' : 'Asteroids'}.` : `${no} This one is bigger and rounder.`]; if (a.small) return [`${no} It’s ${a.small === 'comet' ? 'a comet' : 'an asteroid'}, but another one.`];
  if (root(a) === root(g)) return [a.parent && g.parent ? `${no} You’re at the right planet, but it’s another moon.` : a.parent ? g.world === 'earth' && p.photo === 'earth2' ? 'Earth is in the photo, so the camera was somewhere else.' : `Close! It’s one of ${g.name}’s moons.` : `Close! It’s what ${g.name} circles.`];
  return [`${no} Go ${AU[root(a)] > AU[root(g)] ? 'farther from' : 'closer to'} the Sun.`];
}
