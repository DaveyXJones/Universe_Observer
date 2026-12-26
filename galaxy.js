// The way out: everything beyond the solar system, in light-years, with the Sun in the middle.
// The camera always sits at the origin and the galaxy moves round it, so one view can hold a star's surface and a whole galaxy.
import { THREE, smooth, clamp, lerp, texture } from './world.js';
import * as O from './orbits.js';
import { STOPS, AU_LY, SUN_LY } from './stops.js';
import { NOISE, OUT, SKY_VERT, SKY_FRAG, STAR_VERT, STAR_FRAG, GLOW_VERT, GLOW_FRAG } from './shaders.js';
import { FINGERS } from './hands.js';
import { Universe, RINGS } from './universe.js';

const FOV = 42, RHO = 1.15, V3 = THREE.Vector3, { dot, unit, cross, len, TAU } = O;
const sub = (a, b) => a.map((x, i) => x - b[i]), mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), along = (a, d, k) => a.map((x, i) => x + d[i] * k);
const slerp = (a, b, t) => { const c = clamp(dot(a, b), -1, 1), w = Math.acos(c), s = Math.sin(w); if (w < 1e-3) return unit(a.map((x, i) => x + (b[i] - x) * t)); if (s < 1e-5) return slerp(unit(along(a, [1e-3, 2e-3, -1e-3], 1)), b, t); return unit(a.map((x, i) => (x * Math.sin((1 - t) * w) + b[i] * Math.sin(t * w)) / s)); };
const sky = (ra, dec) => O.toWorld(O.fromRaDec(ra, dec));
const NCP = sky(0, 90), NORTH = sky(192.85948, 27.12825), MID = sky(266.40499, -28.93617), SIDE = cross(NORTH, MID); // the sky's pole; the galaxy's pole, its middle, and the way the Sun is moving round it
export const SUN = { id: 'outside', name: 'The Sun, from outside', tag: 'Sun', kind: 'Home', look: 'home', color: '#ffd79a', ly: 0, pos: [0, 0, 0], text: 'From out here every planet is lost in the Sun’s glare, and the Sun is one bright star among the others. The next nearest is 4.25 light-years away. A light-year is how far light travels in a year: 5.9 trillion miles.' };
// NASA's drawing of the Milky Way, seen from the galaxy's north: where the Sun and the middle fall on it. The gap between them sets its scale.
const MAP = { sun: [.4965, .7525], mid: [.4965, .5528] }, CENTER_LY = 26700, MAP_LY = CENTER_LY / (MAP.sun[1] - MAP.mid[1]);
const onMap = (u, v, z = 0) => { const x = (MAP.sun[1] - v) * MAP_LY, y = (MAP.sun[0] - u) * MAP_LY; return [0, 1, 2].map(i => MID[i] * x + SIDE[i] * y + NORTH[i] * z); };

for (const s of STOPS) {
  if (s.look === 'map') { s.pos = along([0, 0, 0], MID, CENTER_LY); s.wide = 118000; continue; }
  if (s.look === 'far') { s.pos = [0, 0, 0]; continue; }
  if (s.at3) { const X = sky(0, 0), Y = sky(90, 0), Z = sky(0, 90); s.pos = [0, 1, 2].map(i => X[i] * s.at3[0] + Y[i] * s.at3[1] + Z[i] * s.at3[2]); s.way = unit(s.pos); continue; }
  s.way = sky(s.ra, s.dec); s.pos = s.way.map(x => x * s.ly);
  if (s.look === 'photo') { s.wide = 2 * s.ly * Math.tan(s.arc / 120 * Math.PI / 180); s.right = unit(cross(s.way, s.id === 'center' ? NORTH : NCP)); s.up = cross(s.right, s.way); if (s.at) s.pos = along(along(s.pos, s.right, (.5 - s.at[0]) * s.wide), s.up, (s.at[1] - .5) * s.wide / 2); }
}
export const stopBy = Object.fromEntries(STOPS.map(s => [s.id, s])); stopBy.outside = SUN;

// Wide views with the Milky Way in the middle, one for each scale. Zooming by hand passes from one to the next.
const STAGES = [['galaxy', 1.6e8], ['web', 1.3e10], ['universe', Infinity]], centered = s => s.look === 'map' || s.look === 'far';
const stageAt = (d, now) => { const i = STAGES.findIndex(([, m]) => d < m), j = STAGES.findIndex(([id]) => id === now?.id); return stopBy[STAGES[j >= 0 && i !== j && (i > j ? d < STAGES[j][1] * 1.25 : d > STAGES[i][1] * .8) ? j : i][0]]; };
const FLAT = 'gl_Position.z = 0.;'; // nothing here hides anything else, so depth is left out
const CARD_VERT = `uniform vec3 uC, uX, uY; varying vec2 vU; void main(){ vU = uv; vec3 p = uC + uX * position.x + uY * position.y; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.); ${FLAT} }`;
const CARD_FRAG = `uniform sampler2D tMap; uniform float uK, uSoft; varying vec2 vU;
void main(){ vec2 q = abs(vU - .5) * 2.; float r = pow(pow(q.x, 3.4) + pow(q.y, 3.4), 1. / 3.4), a = 1. - smoothstep(1. - uSoft, 1., r);
  gl_FragColor = vec4(texture2D(tMap, vU).rgb, a * uK);
  #include <colorspace_fragment>
}`;
const DUST_VERT = `attribute vec4 aTint; uniform vec3 uCam; uniform float uDpr, uK, uPx; varying vec3 vT;
void main(){ vec3 p = position - uCam; float d = length(p); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.); ${FLAT}
  float s = aTint.a * 34. / (uPx * d); gl_PointSize = clamp(s, 1.25, 3.4) * uDpr; vT = aTint.rgb * uK * clamp(s * s, .10, 1.) * smoothstep(20., 160., d); }`;
const DUST_FRAG = 'varying vec3 vT; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vT * exp(-d * d * 3.), 1.); }';
const BALL_VERT = `uniform vec3 uC; uniform float uR; varying vec3 vN; varying vec3 vP; void main(){ vN = position; vP = uC + position * uR; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * vP, 1.); ${FLAT} }`;
const BALL_FRAG = `#define OCT 4
uniform vec3 uTint; uniform float uTime; varying vec3 vN; varying vec3 vP; ${NOISE}
void main(){ vec3 n = normalize(vN); float mu = dot(n, normalize(-vP)); if (mu <= 0.) discard;
  float c = fbm(n * 22. + uTime * .05) + .5 * fbm(n * 6. - uTime * .03); float heat = .62 + .75 * (c - .62);
  vec3 col = uTint * uTint * heat * (.30 + .70 * pow(mu, .6)) * 1.05 + vec3(.4) * pow(max(heat - .62, 0.), 2.);
  gl_FragColor = vec4(col, 1.); ${OUT} }`;
// Real stars at their real distances. M: true brightness (absolute magnitude); how bright each looks is worked out from here, for wherever the camera is.
const NEAR_VERT = `attribute vec4 aTint; uniform vec3 uCam; uniform float uDpr, uK, uFloor; varying vec4 vT; varying float vS;
void main(){ vec3 p = position - uCam; float d = max(length(p), 1e-5); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (p / d), 1.); ${FLAT}
  float m = aTint.a + 5. * log(d / 32.6156) / log(10.), f = uFloor * exp(-d / 70.), s = max(f, clamp(2. * pow(10., -.108 * (m - 3.2)), .55, 5.)); vS = max(2., s * 1.35) * uDpr; gl_PointSize = vS;
  float k = max(smoothstep(7., 6., m), min(1., f)); vT = vec4(aTint.rgb, min(1., .12 + s * s / 3.2) * uK * k * smoothstep(.0004, .004, d)); }`;
const LINE_VERT = `uniform vec3 uC, uX, uY; void main(){ vec3 p = uC + uX * position.x + uY * position.y; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.); ${FLAT} }`;
const LINE_FRAG = 'uniform vec3 uTint; uniform float uK; void main(){ gl_FragColor = vec4(uTint * uK, 1.); }';
const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }, OVER = { ...ADD, blending: THREE.NormalBlending };
const HALO_FRAG = `uniform float uR, uK; uniform vec3 uTint; varying vec2 vC; void main(){ float d = length(vC); if (d > 1.) discard; float x = max(d - uR * .96, 0.) / uR; float g = (.62 * exp(-x * 5.) + .16 / (1. + x * x * 3.5) + .03 / (1. + x * .8)) * (1. - smoothstep(.55, 1., d)); if (uR > .1) g *= mix(.18, 1., smoothstep(uR * .9, uR * 1.02, d)); gl_FragColor = vec4(mix(uTint, vec3(1.), .35 * exp(-x * 2.)) * g * uK, 1.); ${OUT} }`;
const hue = k => { const w = clamp((k - 2600) / 8000, 0, 1); return [1, lerp(.42, .88, smooth(0, .45, w)), lerp(.16, 1, smooth(.05, .7, w))].map((x, i) => i ? x : lerp(1, .74, smooth(.45, 1, w))); };

const heatOf = bv => 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)); // Ballesteros's rule for color and heat
const tintOf = bv => { const w = clamp((heatOf(clamp(bv, -.4, 2)) - 3000) / 9000, 0, 1); return [lerp(1, .68, smooth(.45, 1, w)), lerp(.62, .84, smooth(0, .5, w)) + .12 * smooth(.2, .4, w), lerp(.36, 1, smooth(0, .42, w))]; };
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

export class Galaxy {
  constructor(gl, world, on) {
    Object.assign(this, { gl, world, on }); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(FOV, 1, 1, 10);
    this.focus = SUN; this.off = [0, 0, 0]; this.dir = [0, .5, .86]; this.tilt = [0, 1, 0]; this.dist = .1; this.vaz = this.vel = this.vz = 0; this.flight = null; this.fingers = FINGERS; this.touched = 0; this.time = 0; this.speed = 0; this.k = 0;
    this.shift = { x: 0, y: 0, tx: 0, ty: 0, w: 400, h: 600 }; this.pull = 1; this.fitted = 0; this.worlds = STOPS.flatMap(s => (s.planets || []).map(p => ({ id: s.id + p.name, name: `${s.name.split(' ')[0]} ${p.name}`, look: 'planet', host: s, p, color: '#ffd0b0', pos: s.pos }))); this.marks = RINGS.map(([t, r], i) => ({ id: 'mark' + i, look: 'mark', name: `${t} billion years ago`, color: '#8f9cc8', ly: r, pos: along([0, 0, 0], unit(along(MID, SIDE, [-.35, .15, .55][i])), r) })); this.items = [SUN, ...STOPS, ...this.worlds, ...this.marks]; this.build();
  }
  mesh(g, vertexShader, fragmentShader, uniforms, order, kind = THREE.Mesh, extra = ADD) { const m = new kind(g, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...extra })); m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return m; }
  build() {
    const w = this.world, card = new THREE.PlaneGeometry(1, 1), v = x => ({ value: x });
    this.skyU = { tSky: w.skyU.tSky, uGal: w.skyU.uGal, uK: v(.4) }; this.mesh(new THREE.SphereGeometry(1, 24, 16), SKY_VERT, SKY_FRAG, this.skyU, -10, THREE.Mesh, { side: THREE.BackSide, depthTest: false, depthWrite: false });
    if (w.starGeo) { this.starU = { uDpr: v(1), uK: v(1) }; this.flatSky = this.mesh(w.starGeo, STAR_VERT, STAR_FRAG, this.starU, -9, THREE.Points); }
    // The places themselves, as points of light that never shrink away.
    this.dotU = { uDpr: v(1), uK: v(1) }; this.dotMesh = this.mesh(this.spots(), STAR_VERT, STAR_FRAG, this.dotU, 4, THREE.Points);
    // The drawing of the galaxy, flat, with loose stars strewn through its thickness once the picture has arrived.
    this.discU = { tMap: v(null), uC: v(new V3()), uX: v(new V3()), uY: v(new V3()), uK: v(0), uSoft: v(.02) }; this.disc = this.mesh(card, CARD_VERT, CARD_FRAG, this.discU, 0); this.disc.visible = false;
    for (const s of STOPS) {
      if (s.look === 'photo') { s.u = { tMap: v(null), uC: v(new V3()), uX: v(new V3()), uY: v(new V3()), uK: v(0), uSoft: v(/hr8799|fomalhaut/.test(s.id) ? .1 : .42) }; s.mesh = this.mesh(card, CARD_VERT, CARD_FRAG, s.u, 2, THREE.Mesh, /hr8799|fomalhaut/.test(s.id) ? ADD : OVER); s.mesh.visible = false; }
      if (s.look === 'star') this.light(s);
    }
    this.cosmos = new Universe(this, { north: NORTH, mid: MID, side: SIDE }); this.sunGlow = this.glow(); const X = [1, 0, 0], Y = [0, 0, 1];
    this.roads = [.387, .723, 1, 1.524, 5.2, 9.55, 19.2, 30.07].map(a => ({ ...this.ring(a * AU_LY, '#8fa0c8'), x: X, y: Y }));
  }
  spots() { const n = this.items.length, g = this.dots = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); return g; }
  light(s) { // gives a star its surface, its glow and the roads of its planets
        const v = x => ({ value: x }); s.look = 'star'; s.r = s.size * SUN_LY; s.tint = hue(s.heat); s.u = { uC: v(new V3()), uR: v(1), uTint: v(new V3(...s.tint)), uTime: v(0) }; s.mesh = this.mesh(new THREE.SphereGeometry(1, 64, 40), BALL_VERT, BALL_FRAG, s.u, 3, THREE.Mesh, { depthTest: false, depthWrite: false, side: THREE.FrontSide });
        s.glow = this.glow(s.tint); const a = unit(cross(s.way, [.3, 1, .2])), b = cross(s.way, a), tip = unit(along(a, s.way, .9)); s.rings = (s.planets || []).map(p => ({ p, x: tip, y: b, ...this.ring(p.au * AU_LY, s.color) })); for (const w of this.worlds) if (w.host === s) w.ring = s.rings.find(r => r.p === w.p);
  }
  /** Sets out the real stars round the Sun once their list has arrived. Those move from the flat sky of home to their true places. */
  meet(j) {
    const D = new DataView(bytes(j.b64)), n = D.byteLength / 10, pos = [], tint = []; for (let i = 0; i < n; i++) { const o = i * 10, d = sky(D.getUint16(o, true) / 65535 * 360, D.getInt16(o + 2, true) / 32767 * 90), l = D.getUint16(o + 4, true) / 64; pos.push(...d.map(x => x * l)); tint.push(...tintOf(D.getInt16(o + 8, true) / 100), D.getInt16(o + 6, true) / 100); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 4)); this.nearU = { uCam: { value: new V3() }, uDpr: { value: 1 }, uK: { value: 1 }, uFloor: { value: 0 } }; this.near = this.mesh(g, NEAR_VERT, STAR_FRAG, this.nearU, -8, THREE.Points);
    if (this.flatSky) { const out = new Set(new Uint16Array(bytes(j.drop))), a = this.world.starGeo.attributes, P = [], T = []; for (let i = 0; i < a.position.count; i++) if (!out.has(i)) { P.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); T.push(a.aTint.getX(i), a.aTint.getY(i), a.aTint.getZ(i), a.aTint.getW(i)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('aTint', new THREE.Float32BufferAttribute(T, 4)); this.flatSky.geometry = q; }
    this.neighbors = j.named.map(([name, ra, dec, ly, kind, bv, size, lum, bare, known, how]) => { const way = sky(ra, dec), c = tintOf(bv); return { id: 'star-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, kind, look: 'near', near: true, way, ly, pos: way.map(x => x * ly), heat: heatOf(bv), size, lum, bare, known, how, color: '#' + new THREE.Color(...c.map(x => .35 + .65 * x)).getHexString() }; });
    for (const s of this.neighbors) stopBy[s.id] = s; this.items.push(...this.neighbors); this.dotMesh.geometry = this.spots(); this.on.more(this.neighbors);
  }
  glow(tint) { const u = { uSize: { value: 1 }, uR: { value: .06 }, uTime: { value: 0 }, uK: { value: 0 }, uRays: { value: 0 }, uTint: { value: new V3(...(tint || [1, 1, 1])) } }, m = this.mesh(new THREE.PlaneGeometry(2, 2), GLOW_VERT, tint ? HALO_FRAG : GLOW_FRAG, u, 5); return { u, m }; }
  ring(r, color) {
    const pts = []; for (let i = 0; i < 160; i++) pts.push(Math.cos(i / 160 * TAU), Math.sin(i / 160 * TAU), 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const c = new THREE.Color(color), u = { uC: { value: new V3() }, uX: { value: new V3() }, uY: { value: new V3() }, uTint: { value: new V3(c.r, c.g, c.b) }, uK: { value: 0 } }; return { r, u, line: this.mesh(g, LINE_VERT, LINE_FRAG, u, 1, THREE.LineLoop) };
  }
  /** Fetches the drawing of the galaxy once, and each picture when the camera is on its way there or can see it. */
  load() {
    if (!this.near && !this.met) { this.met = true; fetch('data/near.json').then(r => { if (!r.ok) throw new Error('near'); return r.json(); }).then(j => this.meet(j)).catch(() => { this.met = !!this.near; }); }
    if (this.asked) return; this.asked = true; texture('p/milkyway.webp', { wrap: false }).then(t => { this.gl.initTexture(t); this.discU.tMap.value = t; this.strew(t.image); }).catch(() => { this.asked = false; });
  }
  want() {
    const f = this.focus, next = STOPS[STOPS.indexOf(f) + 1], near = STOPS.filter(s => s.look === 'photo' && !s.busy && !s.u.tMap.value && !(s.failed > 2)), s = near.includes(f) ? f : this.flight ? null : near.find(x => x.seen && x.half > 9) || (near.includes(next) ? next : null); if (!s || STOPS.some(x => x.busy)) return;
    s.busy = true; texture(`p/${s.photo}.webp`, { wrap: false }).then(t => {
      const im = t.image; s.tall = s.wide * im.height / im.width; this.gl.initTexture(t); s.u.tMap.value = t; s.a = 0; if (s === this.focus && !this.byHand) this.settle(s);
      this.kept = [...(this.kept || []), s]; for (const o of this.kept.slice()) if (this.kept.length > 7 && o !== this.focus && !(o.half > 9 && o.seen)) { o.u.tMap.value.dispose(); o.u.tMap.value = null; this.kept.splice(this.kept.indexOf(o), 1); } // phones have only so much memory for pictures
    }).catch(() => { s.failed = (s.failed || 0) + 1; }).then(() => { s.busy = false; });
  }
  settle(s) { const v = this.view(s); this.fitted = v.dist; this.pull = 1; if (this.flight) { this.flight.d1 = v.dist; return; } this.dist = v.dist; } // the picture's own shape sets how far off to stand
  strew(im) { // loose stars, thick where the drawing is bright; the drawing says where, chance says which
    const n = 240, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, n, n); let d; try { d = x.getImageData(0, 0, n, n).data; } catch { return; }
    let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, bell = () => (rnd() + rnd() + rnd() - 1.5) / 1.5, pos = [], tint = [], many = 42000;
    for (let tries = 0; pos.length < many * 3 && tries < 2e6; tries++) {
      const u = rnd(), v = rnd(), i = ((v * n | 0) * n + (u * n | 0)) * 4, L = (d[i] + d[i + 1] + d[i + 2]) / 765; if (rnd() > L ** 1.7 * 1.6) continue;
      const r = Math.hypot(u - MAP.mid[0], v - MAP.mid[1]) * MAP_LY, z = bell() * (r < 9000 ? lerp(5200, 900, r / 9000) : 900), k = .55 + .45 * rnd();
      pos.push(...onMap(u, v, z)); tint.push((d[i] / 255) ** 1.4 * k + .05, (d[i + 1] / 255) ** 1.4 * k + .05, (d[i + 2] / 255) ** 1.4 * k + .06, .5 + 1.6 * rnd() ** 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 4));
    this.dustU = { uCam: { value: new V3() }, uDpr: { value: 1 }, uK: { value: 0 }, uPx: { value: .001 } }; this.dust = this.mesh(g, DUST_VERT, DUST_FRAG, this.dustU, 1, THREE.Points);
  }

  /* ---------- steering ---------- */
  get narrow() { return Math.min(this.shift.w, this.shift.h); }
  px() { return 2 * Math.tan(FOV * Math.PI / 360) / this.h; }
  fit(half, share) { return half / Math.tan(Math.atan(share * this.narrow / 2 * this.px())); }
  /** Where to stand to look at a place: on the Sun's side of a picture, above the galaxy for the whole of it. */
  view(s) {
    if (s.look === 'home') return { dir: this.dir, dist: this.gate * 1.4, up: [0, 1, 0] };
    if (s.look === 'map') return { dir: unit(along(along(NORTH, MID, -.62), SIDE, .16)), dist: this.fit(s.wide / 2, 1.02), up: s.keep || MID };
    if (s.id === 'web') return { dir: unit(along(along(MID, SIDE, .55), NORTH, .30)), dist: this.fit(s.wide / 2, 1.0), up: s.keep || NORTH };
    if (s.id === 'universe') return { dir: unit(along(along(MID, SIDE, .55), NORTH, .42)), dist: s.wide / 2 / Math.sin(Math.atan(.96 * this.narrow / 2 * this.px())), up: s.keep || NORTH };
    if (s.id === 'wall') return { dir: unit(along(along(s.way.map(x => -x), NCP, .85), SIDE, .2)), dist: this.fit(s.wide / 2, 1.05), up: NCP };
    if (s.id === 'oldest') return { dir: s.way.map(x => -x), dist: 7.6e10, up: NORTH };
    if (s.look === 'photo') { const im = s.u.tMap.value?.image, tall = im ? im.height / im.width : 1; return { dir: unit(along(s.way.map(x => -x), s.up, .10)), dist: Math.max(this.fit(s.wide / 2, .98 * this.shift.w / this.narrow), this.fit(s.wide * tall / 2, .92 * this.shift.h / this.narrow)), up: s.up }; }
    if (s.look === 'star') return { dir: unit(along(s.way.map(x => -x), NCP, .35)), dist: this.fit(s.planets ? s.planets[0].au * AU_LY * 1.1 : s.r * 5, .8), up: [0, 1, 0] };
    return { dir: unit(along(s.way, [0, 1, 0], .9)), dist: s.ly * 3.4, up: [0, 1, 0] };
  }
  least(s = this.focus) { const v = s.look === 'photo' && this.view(s).dist, im = v && s.u.tMap.value?.image; return v ? v * (im ? clamp(s.wide / (this.px() * v) * (this.dpr || 2) / im.width / 2.1, .28, .62) : .62) : // as near as the picture stays sharp
      s.look === 'spot' ? s.ly * .06 : s.look === 'far' ? 9000 : s.look === 'star' ? s.r * 1.5 : s.look === 'dot' ? s.ly * .8 : s.look === 'map' ? 9000 : this.gate * .8; }
  most() { return 4e11; }
  center() { const f = this.flight; return f ? mix(f.c0, this.focus.pos, f.now?.u ?? 0) : this.focus.pos.map((x, i) => x + this.off[i]); }
  go(s, quick) {
    if (s.look === 'near') this.light(s); s.keep = null; this.halt(); this.byHand = false; this.on.stop(s); const v = this.view(s); this.pull = 1; this.fitted = v.dist; const c0 = this.center(), D = len(sub(s.pos, c0));
    if (quick) { this.focus = s; this.off = [0, 0, 0]; Object.assign(this, { dir: v.dir, dist: v.dist, tilt: v.up, flight: null }); return; }
    const p = this.on.way(this.dist, v.dist, D); const grand = centered(s) && v.dist > this.dist * 1e6; this.flight = { t: 0, grand, T: grand ? 22 : clamp(1.6 + p.S * .40, 3, s.ly > 1e7 || s.look === 'far' ? 13 : 10), path: p, c0, d1: v.dist, dir0: this.dir, dir1: v.dir, up0: this.tilt, up1: v.up, now: { u: 0 } }; this.focus = s; this.off = [0, 0, 0];
  }
  /** The space for the picture changed: keep it the same share of that space. */
  refit() { if (this.flight || this.focus.look === 'home') return; const d = this.view(this.focus).dist; if (!this.byHand) this.pull = d / this.dist; else if (this.fitted > 0) this.pull *= d / this.fitted; this.fitted = d; }
  hand(s) { if (s === this.focus) return; if (s.look === 'near') this.light(s); const c = this.center(); if (centered(s)) s.keep = this.tilt.slice(); this.focus = s; this.off = sub(c, s.pos); this.fitted = 0; this.on.stop(s); }
  turn(a, e) {
    const R = this.tilt, s = clamp(dot(this.dir, R), -1, 1), c = Math.sqrt(1 - s * s); if (c < 1e-4) { this.dir = unit(along(this.dir, [1e-3, 2e-3, 1e-3], 1)); return; }
    const H = this.dir.map((x, i) => (x - R[i] * s) / c), K = cross(R, H), t = clamp(Math.asin(s) + e, -1.5, 1.5), C = Math.cos(a), S = Math.sin(a); let d = unit(H.map((x, i) => (x * C - K[i] * S) * Math.cos(t) + R[i] * Math.sin(t)));
    if (this.focus.look === 'photo') { const f = this.focus.way.map(x => -x), w = Math.acos(clamp(dot(d, f), -1, 1)); if (w > .95) { d = slerp(f, d, .95 / w); this.on.edge(); } } // a flat picture has no side to show
    this.dir = d;
  }
  zoom(k) {
    if (this.flight) return; this.byHand = true; const s = this.focus, low = this.least(), was = this.dist; this.dist = clamp(was * k, Math.min(low, was), this.most());
    if (k < 1 && this.dist <= low * 1.001) { this.over = (this.over || 0) + 1 - k; if (this.over > .5) { this.over = -1.5; this.on.past(s); } } else if (k > 1) this.over = 0;
    if (k > 1 && this.dist >= this.most() * .999) { this.rim = (this.rim || 0) + k - 1; if (this.rim > .3) { this.rim = -2; this.on.rim(); } } else this.rim = Math.min(0, this.rim || 0);
    if (centered(s)) { const t = stageAt(this.dist, s); if (t !== s && (k > 1) === (this.dist > was)) this.hand(t); } else if (k > 1 && this.dist > Math.max(30000, (s.ly || 0) * 1.3)) this.hand(stageAt(this.dist));
  }
  aim(x, y, k) { if (k >= 1 || this.flight) return; const s = this.at(x, y, 70), f = this.focus, m = stopBy.galaxy; if (s && centered(f) && f.look === 'far' && (centered(s) || Math.hypot(s.sx - m.sx, s.sy - m.sy) < 60)) return; if (s && s !== f && this.dist > this.view(s).dist * 1.5 && (centered(f) || Math.hypot(s.sx - f.sx, s.sy - f.sy) > 40)) this.hand(s); }
  at(x, y, reach = 26) { let best = null, q = reach; for (const s of this.items) { if (!s.seen || s.look === 'planet' || s.look === 'mark') continue; const b = s.box, d = b && x > b[0] - 8 && x < b[2] + 8 && y > b[1] - 12 && y < b[3] + 12 ? 0 : Math.max(1, Math.hypot(s.sx - x, s.sy - y) - (s.look === 'photo' ? s.half * .8 : 0)) + (b || s.half > 30 ? 0 : 10); if (d < q) { q = d; best = s; } } return best; }
  nudge() { this.touched = performance.now(); }
  halt() { this.vaz = this.vel = this.vz = 0; }
  loose() { this.vaz = clamp(this.vaz, -4, 4); this.vel = clamp(this.vel, -4, 4); this.vz = clamp(this.vz, -5, 5); }
  pinch(k, x, y) { this.aim(x, y, k); this.zoom(k); }
  drag(dx, dy, dt) { if (this.flight) return; const r = .0052; this.turn(dx * r, dy * r); if (!dt) { this.vaz = this.vel = 0; return; } this.vaz = lerp(this.vaz, dx * r / dt, .35); this.vel = lerp(this.vel, dy * r / dt, .35); }

  step(dt, still) {
    const f = this.flight, c0 = this.center(), d0 = this.dist, was = along(c0, this.dir, d0); this.time += dt;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.T); const t = f.t, e = f.grand ? (t < .1 ? t * t / .18 : t > .9 ? 1 - (1 - t) ** 2 / .18 : (t - .05) / .9) : t * t * t * (t * (t * 6 - 15) + 10); f.now = f.path.at(e); this.dist = f.now.d; const q = smooth(.05, .95, t); this.dir = slerp(f.dir0, f.dir1, q); this.tilt = slerp(f.up0, f.up1, q);
      if (t >= 1) { this.flight = null; this.dist = f.d1; this.on.arrive(this.focus); }
    } else {
      const press = this.fingers.size; if (!press) { this.turn(this.vaz * dt, this.vel * dt); const k = Math.exp(-dt * 3.4); this.vaz *= k; this.vel *= k; if (Math.abs(this.vz) > 1e-4) { this.zoom(Math.exp(this.vz * dt)); this.vz *= Math.exp(-dt * 7); } }
      const k = Math.exp(-dt * 2.6); this.off = this.off.map(x => Math.abs(x) < this.dist * 1e-6 ? 0 : x * k); if (!still && !press && performance.now() - this.touched > 6000 && this.focus.look !== 'photo') this.turn(dt * .012, 0);
      const up = this.view(this.focus).up; if (dot(up, this.tilt) < .99999) this.tilt = slerp(this.tilt, up, 1 - Math.exp(-dt * 2)); this.dist = clamp(this.dist, this.least() * .999, this.most()); this.over = Math.max(0, (this.over || 0) - dt * .5) || Math.min(0, this.over + dt * .5);
      if (Math.abs(this.pull - 1) > .002 && !press) { const q = Math.pow(this.pull, 1 - Math.exp(-dt * 6)); this.dist = clamp(this.dist * q, Math.min(this.dist, this.least()), this.most()); this.pull /= q; }
    }
    const now = along(this.center(), this.dir, this.dist), v = dt ? len(sub(now, was)) / dt * 31557600 : 0; this.speed = lerp(this.speed, v, .3); this.home = len(now); // light-years a second, turned into times the speed of light
    const s = this.shift, k = dt ? 1 - Math.exp(-dt * 6) : 1; s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k; this.over = Math.max(-1.5, this.over || 0);
  }

  draw(dt, dpr) {
    this.dpr = dpr;
    const cam = this.cam, C = along(this.center(), this.dir, this.dist), px = this.px(), R = this.home; this.k = Math.min(1, this.k + dt * 2);
    cam.position.set(0, 0, 0); cam.up.set(...this.tilt); cam.lookAt(-this.dir[0], -this.dir[1], -this.dir[2]); cam.updateMatrixWorld(); cam.near = this.dist * 1e-3; cam.far = this.dist * 1e3; cam.aspect = this.w / this.h; cam.setViewOffset(this.w, this.h, -this.shift.x, -this.shift.y, this.w, this.h);
    // The sky of home is only right near home. Farther out it gives way to the galaxy's own shape.
    this.skyU.uK.value = .40 * (1 - smooth(Math.log(1800), Math.log(9000), Math.log(R + 1e-9))); if (this.starU) { this.starU.uDpr.value = dpr; this.starU.uK.value = 1 - smooth(Math.log(4), Math.log(400), Math.log(R + 1e-9)); }
    const out = smooth(Math.log(90), Math.log(2500), Math.log(R + 1e-9)), high = Math.abs(dot(C, NORTH)), mid = len(sub(C, stopBy.galaxy.pos)), far = 1 - .55 * smooth(3e5, 3e6, mid);
    if (this.near) { const u = this.nearU, k = 1 - smooth(Math.log(700), Math.log(3000), Math.log(R + 1e-9)); this.near.visible = k > .003; u.uCam.value.set(...C); u.uDpr.value = dpr; u.uK.value = k; u.uFloor.value = 2.3 * smooth(.3, 6, R); }
    const gone = 1 - smooth(4e6, 3e7, mid); if (this.dustU) { this.dust.visible = out > 0 && gone > .003; this.dustU.uCam.value.set(...C); this.dustU.uDpr.value = dpr; this.dustU.uPx.value = px; this.dustU.uK.value = out * lerp(1, .5, smooth(20000, 90000, mid)) * far * gone; }
    { const u = this.discU, k = smooth(1500, 16000, high) * smooth(.03, .28, high / mid) * gone; this.disc.visible = !!u.tMap.value && k > .003; if (this.disc.visible) { u.uC.value.set(...sub(onMap(.5, .5), C)); u.uX.value.set(...SIDE.map(x => -x * MAP_LY)); u.uY.value.set(...MID.map(x => x * MAP_LY)); u.uK.value = k * .95 * far; } }
    const P = this.dots.getAttribute('position'), T = this.dots.getAttribute('aTint'), col = new THREE.Color();
    for (const w of this.worlds) { const a = this.time * TAU / (w.p.days * 1.5), r = w.ring; w.pos = along(along(w.host.pos, r.x, Math.cos(a) * r.r), r.y, Math.sin(a) * r.r); } // a day passes in a second and a half
    this.items.forEach((s, i) => {
      s.here = this.cosmos.a < .985 && s.look !== 'map' ? 0 : s === SUN ? 1 - smooth(2e6, 6e6, R) : s.look === 'map' ? smooth(2e6, 9e6, R) : s.look === 'far' || s.look === 'mark' || !s.ly || s.id === 'oldest' && s !== this.focus ? 0 : s === this.focus ? 1 : smooth(s.ly / 400, s.ly / 200, R) * (1 - smooth(Math.max(s.ly * 45, 2e6), Math.max(s.ly * 90, 5e6), R)); if (s.ly < 3e6 && R < 3e6 && s.look !== 'mark') s.here = 1; const rel = sub(s.pos, C), D = len(rel) || 1e-12, half = (s.wide || 0) / 2 / (px * D); s.rel = rel; s.far = D; s.half = half; P.setXYZ(i, ...rel.map(x => x / D)); col.set(s.color);
      let a = s.near ? 0 : s.look === 'map' ? 3.4 * s.here : s.look === 'spot' ? 0 : s.look === 'planet' ? 2.6 * smooth(14, 40, s.ring.r / (px * D)) : s.look === 'dot' ? 3.4 : s === SUN ? lerp(1.7, 3.2, smooth(1e4, 1e5, this.home)) : 1.8; if (s.look === 'photo' && s.u.tMap.value) a *= smooth(26, 5, half); if (s.look === 'star') a *= smooth(6, 1.5, s.r / (px * D)); a *= s.here; T.setXYZW(i, col.r, col.g, col.b, a);
      if (s.look === 'photo') {
        const u = s.u, face = Math.abs(dot(rel, s.way) / D), k = u.tMap.value ? smooth(1.2, 9, half) * smooth(.12, .5, face) * (s === this.focus || half < 1400 ? 1 : 0) : 0; s.mesh.visible = k > .003; s.a = lerp(s.a ?? k, k, Math.min(1, dt * 5 || 1));
        if (s.mesh.visible) { u.uC.value.set(...rel); u.uX.value.set(...s.right.map(x => x * s.wide)); u.uY.value.set(...s.up.map(x => x * s.tall)); u.uK.value = s.a; }
      }
      if (s.look === 'star') {
        const own = s.r / (px * D); s.mesh.visible = own > .7; s.u.uC.value.set(...rel); s.u.uR.value = s.r; s.u.uTime.value = this.time; const g = s.glow, eff = Math.max(s.r, 1.6 * px * D), show = smooth(Math.log(3e-2), Math.log(1e-5), Math.log(D)); g.m.visible = show > .01; g.m.position.set(...rel); g.u.uSize.value = eff * 9; g.u.uR.value = Math.max(.06, s.r / (eff * 9)); g.u.uK.value = show * (own > 40 ? .35 : .8); g.u.uTime.value = this.time;
        for (const r of s.rings) this.place(r, rel, s.look === 'star' ? smooth(3, 14, r.r / (px * D)) * .5 : 0);
      }
    });
    this.cosmos.draw(C, dt, dpr, this.dist, R, this.focus); P.needsUpdate = T.needsUpdate = true; this.dotU.uDpr.value = dpr;
    { const rel = sub([0, 0, 0], C), D = len(rel), g = this.sunGlow, big = lerp(.42, .03, smooth(Math.log(.04), Math.log(3), Math.log(D))); g.m.visible = D < 40; g.m.position.set(...rel); g.u.uSize.value = px * D * Math.min(this.w, this.h) * big; g.u.uR.value = .06; g.u.uK.value = .8 * (1 - smooth(6, 40, D)); g.u.uTime.value = this.time;
      for (const r of this.roads) this.place(r, rel, smooth(5, 16, r.r / (px * D)) * .30 * this.k); }
    this.gl.render(this.scene, cam); this.where(); this.want();
  }
  place(r, rel, k) { r.line.visible = k > .004; if (!r.line.visible) return; r.u.uC.value.set(...rel); r.u.uX.value.set(...r.x.map(x => x * r.r)); r.u.uY.value.set(...r.y.map(x => x * r.r)); r.u.uK.value = k; }
  where() { // places on the screen, for the names and for fingers
    const v = new V3(); for (const s of this.items) { v.set(...s.rel).multiplyScalar(1 / s.far).applyMatrix4(this.cam.matrixWorldInverse); s.seen = v.z < -.05; const p = this.px(); s.sx = this.w / 2 + this.shift.x + v.x / -v.z / p; s.sy = this.h / 2 + this.shift.y - v.y / -v.z / p; if (s.look === 'dot' && s !== this.focus && Math.hypot(s.sx - SUN.sx, s.sy - SUN.sy) < 60) s.seen = false; if (s.near && s !== this.focus && (s.far > 45 || this.home > 160)) s.seen = false; if (s.look === 'far') s.seen = false; else if (s.look === 'mark') s.seen &&= this.cosmos.kr > .4; else if (s.look !== 'map' && s.look !== 'planet' && s !== SUN && s.here < .5 || s === SUN && s.here < .5) s.seen = false; s.seen &&= s.sx > -20 && s.sx < this.w + 20 && s.sy > -20 && s.sy < this.h + 20; }
  }
  size(w, h) { this.w = w; this.h = h; }
}
