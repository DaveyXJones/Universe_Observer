// The solar system itself: where each body is, how big it is drawn, and how it is lit.
import * as THREE from './lib/three.module.min.js';
import { BODIES, LARGE, SHARP } from './data.js';
import * as O from './orbits.js';
import * as S from './shaders.js';
import { LUMPS } from './small.js';
import { Tail } from './comet.js';
import { dress } from './craft.js';

const V3 = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const xlerp = (a, b, t) => t <= 0 ? a : t >= 1 ? b : Math.exp(lerp(Math.log(a), Math.log(b), t));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// One drawn unit is one Earth radius. True scale uses real sizes and distances; the easy scale squeezes both.
const AU = O.AU_KM / O.EARTH_KM;
const SUN_MAP = [0, 78, 0.42, AU], MOON_MAP = [0.9, 1, 0.55, 1];
const spread = (m, r, s) => xlerp(m[0] + m[1] * Math.pow(r, m[2]), m[3] * r, s);

const LOOK = {
  sun: {},
  mercury: { gain: 2.1, bump: 1.6 },
  venus: { gain: .92, wrap: .22, atm: [1, .84, .56], k: .5, h: .012, top: .06, back: 3, bump: .7, dusk: [1, .72, .42] },
  earth: { gain: 2.5, wrap: .05, atm: [.24, .50, 1], k: 1, h: .0115, top: .065, back: 2.6, bump: .7, dusk: [1, .62, .36] },
  moon: { gain: 1.95, bump: 1.5 },
  mars: { gain: 1.9, wrap: .04, atm: [.92, .60, .42], k: .34, h: .010, top: .05, back: 1.6, bump: 1.1, dusk: [.9, .72, .66] },
  phobos: { gain: 1.3, bump: 1 }, deimos: { gain: 1.3, bump: 1 }, ceres: { gain: 1.9, bump: 1.6 },
  jupiter: { gain: 1.12, wrap: .05, gas: 1, bands: 15, atm: [.95, .78, .62], k: .22, h: .006, top: .03, back: 1, dusk: [1, .78, .6] },
  io: { gain: 1.7, bump: 1 }, europa: { gain: 1.75, bump: 1 }, ganymede: { gain: 1.5, bump: 1.2 }, callisto: { gain: 1.6, bump: 1.3 },
  saturn: { gain: .98, wrap: .07, gas: .55, bands: 11, atm: [1, .86, .62], k: .26, h: .007, top: .035, back: 1.2, dusk: [1, .8, .6] },
  titan: { gain: 1.0, wrap: .16, atm: [1, .62, .26], k: .7, h: .028, top: .15, back: 3.4, bump: .3, dusk: [1, .66, .4] },
  uranus: { gain: 1.0, wrap: .10, gas: .12, bands: 6, atm: [.62, .92, 1], k: .4, h: .010, top: .05, back: 1.6, dusk: [.8, .92, 1] },
  neptune: { gain: 1.45, wrap: .10, gas: .5, bands: 7, atm: [.42, .66, 1], k: .5, h: .010, top: .05, back: 1.8, dusk: [.7, .84, 1] },
  triton: { gain: 1.75, bump: 1, atm: [.6, .75, 1], k: .05, h: .008, top: .04, back: 4 },
  pluto: { gain: 1.9, bump: 1.1, atm: [.36, .56, 1], k: .10, h: .016, top: .09, back: 9 },
};
const DARK = { gain: 1.75, bump: 1.2 };
const RINGS = { saturn: { in: 74794, out: 137035, grain: 1, gain: 1.0, alpha: 1 }, uranus: { in: 41500, out: 51500, grain: 0, gain: .8, alpha: 1 } };
const URANUS_RINGS = [[41837, .3, 2], [42234, .3, 2], [42571, .3, 2], [44718, .45, 3], [45661, .45, 3], [47176, .3, 2], [47627, .42, 2], [48300, .42, 2], [50024, .14, 2], [51149, .75, 9]];

const EARTH_PULL = Math.sqrt(398600.4418) * 86400; // kilometres and days
const store = {}; // address -> promise of a texture
export const forget = url => { delete store[url]; };
// The squares of the sharpest maps travel four to a file, one picture after another. This takes one of them out.
const packs = new Map(), SQUARE = /^n\/([a-z]+)-(\d)(\d)\.webp$/;
async function square([, id, c, r]) {
  const url = `n/${id}-p${(r >> 1) * 4 + (c >> 1)}.webp`; let p = packs.get(url); packs.delete(url);
  p ||= fetch(url).then(a => { if (!a.ok) throw new Error('Could not load ' + url); return a.arrayBuffer(); }); packs.set(url, p); p.catch(() => packs.delete(url));
  if (packs.size > 5) packs.delete(packs.keys().next().value);
  const buf = await p, v = new DataView(buf); let at = 0; for (let i = (r & 1) * 2 + (c & 1); i > 0; i--) at += v.getUint32(at + 4, true) + 8;
  return createImageBitmap(new Blob([buf.slice(at, at + v.getUint32(at + 4, true) + 8)], { type: 'image/webp' }), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
export function texture(url, { srgb = true, mips = true, wrap = true, aniso = 8 } = {}) {
  const part = SQUARE.exec(url);
  if (part) return store[url] ||= square(part).then(im => {
    const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.ClampToEdgeWrapping; t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.onUpdate = () => { im.close(); t.onUpdate = null; }; t.needsUpdate = true; return t;
  }).catch(e => { delete store[url]; throw e; });
  return store[url] ||= new Promise((ok, no) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => {
      const t = new THREE.Texture(im);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso;
      t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      t.needsUpdate = true; ok(t);
    });
    im.onerror = () => { delete store[url]; no(new Error('Could not load ' + url)); };
    im.src = url;
  });
}
function plain(color) {
  const c = new THREE.Color(color), t = new THREE.DataTexture(new Uint8Array([c.r * 255, c.g * 255, c.b * 255, 255]), 1, 1);
  t.needsUpdate = true; return t; // THREE.Color is already linear
}

const S_BELT = { get v() { return S.BELT_VERT; }, get f() { return S.BELT_FRAG; } };
export class World {
  constructor(gl) {
    this.gl = gl; this.tails = []; this.group = null; this.scene = new THREE.Scene(); this.s = 0; this.clock = 0;
    this.list = BODIES.map(def => ({ def, id: def.id, kids: [], pos: [0, 0, 0], rel: [0, 0, 0], axes: null, turn: 0, veil: def.veil ? 1 : 0, veilTo: def.veil ? 1 : 0 }));
    this.by = Object.fromEntries(this.list.map(b => [b.id, b]));
    this.sphere = new THREE.SphereGeometry(1, 144, 80); this.mid = new THREE.SphereGeometry(1, 48, 28); this.tiny = new THREE.SphereGeometry(1, 16, 10); // far worlds make do with fewer corners
    for (const b of this.list) if (b.def.parent) { b.parent = this.by[b.def.parent]; b.parent.kids.push(b); }
    for (const b of this.list) this.make(b);
    this.sky();
  }

  make(b) {
    const d = b.def, look = b.look = d.look || LOOK[b.id] || DARK; b.small = d.small;
    b.eq = d.eq || d.km; b.ob = d.polar ? d.polar / b.eq : 1;
    b.easyR = b.id === 'sun' ? 14 : d.beside ? this.by[d.beside.id].easyR * d.km / this.by[d.beside.id].def.km : b.small && b.parent ? b.parent.easyR * d.km / b.parent.def.km : Math.pow(d.km / O.EARTH_KM, b.parent ? .7 : .55) * (b.eq / d.km);
    b.trueR = b.eq / O.EARTH_KM; b.r = b.easyR; b.shown = 1; b.spinShown = null;
    b.group = new THREE.Group(); this.scene.add(b.group);
    const U = b.u = {
      tLow: { value: plain(d.color) }, tHigh: { value: null }, uHigh: { value: 0 }, uTexel: { value: 1 / 1024 },
      tRing: { value: null }, tClouds: { value: null }, tNight: { value: null }, tWater: { value: null },
      uCam: { value: new V3() }, uSun: { value: new V3(1, 0, 0) }, uOb: { value: b.ob }, uTime: { value: 0 },
      uAtm: { value: new V3(...(look.atm || [0, 0, 0])) }, uDusk: { value: new V3(...(look.dusk || [1, 1, 1])) }, uAtmK: { value: look.k || 0 }, uWrap: { value: look.wrap || 0 },
      uOcc: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uOccN: { value: 0 }, uPen: { value: .005 },
      uGain: { value: look.gain || 1 }, uBump: { value: look.bump || 0 }, uVeil: { value: b.veil }, uFill: { value: 0 }, uShade: { value: 0 }, uFlow: { value: look.gas || 0 }, uBands: { value: look.bands || 1 },
      uRingIn: { value: 1 }, uRingOut: { value: 2 }, uEven: { value: 0 }, uExpo: { value: 1 }, uSky: { value: 1 },
    };
    b.low = U.tLow.value;
    const defines = {};
    if (look.atm) defines.ATMOS = 1;
    if (look.gas) defines.GAS = 1;
    if (b.id === 'earth') { defines.EARTH = 1; const k = plain('#000'); U.tClouds.value = U.tNight.value = U.tWater.value = k; }
    if (d.veil) defines.VEIL = 1;
    if (b.id === 'titan') defines.TITAN = 1;
    if (RINGS[b.id]) { defines.RINGED = 1; const R = RINGS[b.id]; U.uRingIn.value = R.in / b.eq; U.uRingOut.value = R.out / b.eq; }
    if (LUMPS[b.id]) { d.shape = true; defines.SHAPED = 1; }
    if (d.shape) defines.SHAPED = 1;
    if (look.tint) { defines.TINT = 1; U.uTint = { value: new V3(...look.tint) }; } if (d.map) { defines.ROUGH = 1; U.uTexel.value = 1 / 2048; }
    if (SHARP[b.id]) { defines.NEAR = 1; const none = plain('#000'); for (let i = 0; i < 4; i++) U['tN' + i] = { value: none }; U.uN = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(-9, -9, 0, 0)) }; U.uSide = { value: SHARP[b.id] }; }
    b.mat = new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: S.BODY_VERT, fragmentShader: b.id === 'sun' ? S.SUN_FRAG : S.BODY_FRAG });
    if (d.craft) dress(b);
    b.mesh = new THREE.Mesh(b.solid || this.sphere, b.mat); b.mesh.frustumCulled = false; b.group.add(b.mesh);

    if (look.atm) {
      b.airU = { uOb: U.uOb, uCamS: { value: new V3() }, uSunS: { value: new V3() }, uAtm: U.uAtm, uDusk: U.uDusk, uH: { value: look.h }, uTop: { value: look.top }, uK: { value: look.k * 1.15 }, uBack: { value: look.back } };
      b.air = new THREE.Mesh(this.sphere, new THREE.ShaderMaterial({ uniforms: b.airU, vertexShader: S.AIR_VERT, fragmentShader: S.AIR_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      b.air.frustumCulled = false; b.air.renderOrder = 4; b.group.add(b.air);
    }
    if (RINGS[b.id]) {
      const R = RINGS[b.id], a = U.uRingIn.value, z = U.uRingOut.value * 1.002, n = 256, pos = [], idx = [];
      for (let i = 0; i <= n; i++) { const t = i / n * O.TAU, c = Math.cos(t), s = Math.sin(t); pos.push(a * c, 0, a * s, z * c, 0, z * s); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      b.ringU = { tRing: U.tRing, uCam: U.uCam, uSun: U.uSun, uOb: U.uOb, uRingIn: U.uRingIn, uRingOut: U.uRingOut, uGain: { value: R.gain }, uGrain: { value: R.grain }, uAlpha: { value: R.alpha } };
      b.ring = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: b.ringU, vertexShader: S.RING_VERT, fragmentShader: S.RING_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
      b.ring.frustumCulled = false; b.ring.renderOrder = 5; b.group.add(b.ring);
    }
    if (b.id !== 'sun') b.line = this.line(b);
    if (d.tail) this.tails.push(b.tail = new Tail(this.scene, b, this.tails.length));
  }

  line(b) {
    const n = b.parent ? 160 : 400, g = new THREE.InstancedBufferGeometry(), f = (s) => new THREE.InstancedBufferAttribute(new Float32Array(n * s), s);
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    g.setAttribute('aA', f(3)); g.setAttribute('aB', f(3)); g.setAttribute('aT', f(2));
    const t = g.getAttribute('aT'); for (let i = 0; i < n; i++) t.setXY(i, i / n, (i + 1) / n);
    const m = b.parent ? MOON_MAP : SUN_MAP, c = new THREE.Color(b.def.color).convertLinearToSRGB();
    const u = { uS: { value: 0 }, uMap: { value: new THREE.Vector4(...m) }, uRes: { value: new THREE.Vector2(1, 1) }, uWidth: { value: 1.5 }, uNear: { value: .1 }, uTint: { value: new V3(c.r, c.g, c.b) }, uHead: { value: 0 }, uK: { value: 0 }, uFadeA: { value: 0 }, uFadeB: { value: 1 } };
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: S.LINE_VERT, fragmentShader: S.LINE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false; mesh.renderOrder = 2; this.scene.add(mesh);
    return { mesh, u, n, built: null };
  }
  trace(b, point, key) { // point(t) gives a place on the orbit for t from 0 to 1
    const l = b.line; if (l.built === key) return; l.built = key;
    const A = l.mesh.geometry.getAttribute('aA'), B = l.mesh.geometry.getAttribute('aB'); let last = O.toWorld(point(0));
    for (let i = 0; i < l.n; i++) { const p = O.toWorld(point((i + 1) / l.n)); A.setXYZ(i, ...last); B.setXYZ(i, ...p); last = p; }
    A.needsUpdate = B.needsUpdate = true;
  }

  sky() {
    const s = this.scene;
    // Galactic axes seen from the ecliptic, turned the way three.js looks at things.
    const north = O.toWorld(O.fromRaDec(192.85948, 27.12825)), mid = O.toWorld(O.fromRaDec(266.40499, -28.93617)), side = O.cross(north, mid);
    const gal = new THREE.Matrix3().set(...mid, ...side, ...north);
    this.skyU = { tSky: { value: plain('#000') }, uGal: { value: gal }, uK: { value: .4 } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ uniforms: this.skyU, vertexShader: S.SKY_VERT, fragmentShader: S.SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false }));
    m.frustumCulled = false; m.renderOrder = -10; s.add(m);

    const card = new THREE.PlaneGeometry(2, 2), glow = (rays, test) => {
      const u = { uSize: { value: 1 }, uR: { value: .1 }, uTime: { value: 0 }, uK: { value: 1 }, uRays: { value: rays } };
      const g = new THREE.Mesh(card, new THREE.ShaderMaterial({ uniforms: u, vertexShader: S.GLOW_VERT, fragmentShader: S.GLOW_FRAG, transparent: true, depthWrite: false, depthTest: test, blending: THREE.AdditiveBlending }));
      g.frustumCulled = false; g.renderOrder = test ? 1 : 9; s.add(g); return { mesh: g, u };
    };
    this.corona = glow(1, true); this.flare = glow(0, false);

    this.extra = this.line({ parent: this.by.earth, def: { color: '#e0a07a' } }); this.ring = this.line({ parent: this.by.earth, def: { color: '#9fd0ff' } }); this.second = this.line({ parent: this.by.earth, def: { color: '#86e3b4' } }); this.gapLine = this.line({ def: { color: '#ffffff' } }); // Apophis's path past Earth, and the ring where TV satellites circle
  }
  /** Seven thousand real asteroids. They arrive after the first picture is up. */
  async rocks() {
    const j = await fetch('data/rocks.json').then(r => { if (!r.ok) throw new Error('rocks'); return r.json(); }), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
    const n = j.n, f = new Float32Array(raw(j.f)), q = new Uint16Array(raw(j.u)), orb = new Float32Array(n * 4), turn = new Float32Array(n * 4), S = 65535;
    for (let i = 0; i < n; i++) {
      const u = i * 7, H = q[u + 5] / 1000 - 2, far = f[i * 2] > 25; orb.set([f[i * 2], f[i * 2 + 1], q[u] / S, clamp((far ? 1.25 : 1.12) - (H - (far ? 3 : 6)) * (far ? .13 : .115), .28, 1.2)], i * 4); turn.set([q[u + 1] / S, q[u + 2] / S, q[u + 3] / S, q[u + 4] / S], i * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aOrb', new THREE.BufferAttribute(orb, 4)); g.setAttribute('aTurn', new THREE.BufferAttribute(turn, 4));
    const u = { uS: { value: 0 }, uMap: { value: new THREE.Vector4(...SUN_MAP) }, uDays: { value: 0 }, uDpr: { value: 1 }, uH: { value: 800 }, uK: { value: 0 }, uLift: { value: 0 } };
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: S_BELT.v, fragmentShader: S_BELT.f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    p.frustumCulled = false; p.renderOrder = 1; this.scene.add(p); this.belt = { mesh: p, u, n, orb, turn, epoch: j.epoch, names: j.names.split('|'), wide: i => q[i * 7 + 6] / 10 };
  }
  /** Where one of them is on the date shown, as the graphics card has it. */
  rock(i) {
    const B = this.belt, o = B.orb, t = B.turn, k = i * 4, a = o[k], e = o[k + 2], M = ((t[k + 3] + o[k + 1] / 360 * (this.day - B.epoch)) % 1) * O.TAU, E = O.eccentric(M, e), v = O.onOrbit({ a, e, I: t[k] * Math.PI, node: t[k + 1] * O.TAU, w: t[k + 2] * O.TAU }, E), r = O.len(v), f = spread(SUN_MAP, r, this.s) / r; return O.toWorld(v).map(x => x * f);
  }

  async load(step) {
    const first = ['sun', 'mercury', 'venus', 'earth', 'mars', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'moon'];
    const jobs = first.map(id => () => texture(`maps/${id}-s.webp`).then(t => this.low(this.by[id], t)));
    const E = this.by.earth.u;
    jobs.push(() => texture('maps/clouds-s.webp', { srgb: false }).then(t => { E.tClouds.value = t; }), () => texture('maps/night-s.webp', { srgb: false }).then(t => { E.tNight.value = t; }), () => texture('maps/water-l.webp', { srgb: false }).then(t => { E.tWater.value = t; }),
      () => texture('maps/saturn-ring.png', { wrap: false, aniso: 1 }).then(t => { this.by.saturn.u.tRing.value = t; }),
      () => texture('maps/milkyway.webp', { mips: false }).then(t => { this.skyU.tSky.value = t; }),
      () => fetch('data/stars.json').then(r => { if (!r.ok) throw new Error('stars'); return r.json(); }).then(j => this.stars(Uint8Array.from(atob(j.b64), c => c.charCodeAt(0)).buffer)));
    this.uranusRing();
    let done = 0, lost = 0;
    await Promise.all(jobs.map(j => j().catch(() => { lost++; }).then(() => step(++done / jobs.length))));
    return lost;
  }
  low(b, t) { b.low = t; b.u.tLow.value = t; b.hasLow = true; }

  stars(buf) {
    const a = new Int16Array(buf), n = a.length / 4, pos = new Float32Array(n * 3), tint = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const v = O.toWorld(O.fromRaDec(a[i * 4] / 32767 * 180 + 180, a[i * 4 + 1] / 32767 * 90)), mag = a[i * 4 + 2] / 100, bv = clamp(a[i * 4 + 3] / 100, -.4, 2);
      pos.set(v, i * 3);
      const t = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)), w = clamp((t - 3000) / 9000, 0, 1); // Ballesteros's rule for color and heat
      const c = [lerp(1, .68, smooth(.45, 1, w)), lerp(.62, .84, smooth(0, .5, w)) + .12 * smooth(.2, .4, w), lerp(.36, 1, smooth(0, .42, w))];
      const f = Math.pow(10, -.4 * (mag - 3.2)); // brightness against a third-magnitude star
      tint.set([...c, clamp(1.5 * Math.pow(f, .27), .55, 5)], i * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4));
    this.starGeo = g; this.starU = { uDpr: { value: 1 }, uK: { value: 1 } };
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.starU, vertexShader: S.STAR_VERT, fragmentShader: S.STAR_FRAG, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    p.frustumCulled = false; p.renderOrder = -9; this.scene.add(p);
  }
  uranusRing() {
    const R = RINGS.uranus, n = 2048, d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) d.set([150, 150, 156, 0], i * 4);
    for (let [km, a, w] of URANUS_RINGS) { const c = (km - R.in) / (R.out - R.in) * n; w *= 3; for (let i = Math.floor(c - w); i <= c + w; i++) { const k = 1 - Math.abs(i - c) / w; if (k > 0) d[i * 4 + 3] = Math.max(d[i * 4 + 3], 255 * a * Math.min(1, k * 1.6)); } }
    const t = new THREE.DataTexture(d, n, 1); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.by.uranus.u.tRing.value = t;
  }

  /** Fetches the maps a visit needs: the body itself in full, its neighbours small. Lets go of large maps no longer in view. */
  visit(b) {
    const near = new Set([b, b.parent, ...b.kids, ...(b.parent ? b.parent.kids : [])]);
    for (const x of near) if (x && !x.hasLow && !x.asked) { x.asked = true; texture(x.def.map ? `maps/${x.def.map}.webp` : `maps/${x.id}-s.webp`).then(t => this.low(x, t)).catch(() => { x.asked = false; }); }
    if (near.has(this.by.phobos)) this.shapes(); if (b.def.craft) { const h = this.by[b.def.beside.id]; this.lumps(h); if (!h.hasLow && !h.asked) { h.asked = true; texture(`maps/${h.def.map}.webp`).then(t => this.low(h, t)).catch(() => { h.asked = false; }); } } else if (b.small) this.lumps(b.kids[0] || b.parent || b, b);
    this.want = b;
    for (const x of this.list) if (x !== b && x !== b.parent && x.u.tHigh.value) {
      if (x.id === 'earth') continue; // Earth is the one people come back to
      x.u.uHigh.value = 0; x.u.uTexel.value = 1 / 1024; const t = x.u.tHigh.value; x.u.tHigh.value = null; delete store[`maps/${x.id}-l.webp`]; t.dispose();
    }
  }
  /** Called once the camera has settled, so the work of uploading a large map never shakes a flight. */
  sharpen() {
    const b = this.want; if (!b || b.id === 'sun' || !LARGE[b.id] || b.u.tHigh.value || b.asking) return;
    b.asking = true;
    const jobs = [texture(`maps/${b.id}-l.webp`)];
    if (b.id === 'earth') jobs.push(texture('maps/clouds-l.webp', { srgb: false }), texture('maps/night-l.webp', { srgb: false }));
    Promise.all(jobs).then(([t, c, n]) => {
      b.asking = false; if (this.want !== b) return;
      this.gl.initTexture(t); b.u.tHigh.value = t; b.u.uTexel.value = 1 / LARGE[b.id];
      if (c) { b.u.tClouds.value = c; b.u.tNight.value = n; }
    }).catch(() => { b.asking = false; });
  }
  shapes() {
    if (this.shaped) return; this.shaped = true;
    fetch('data/shapes.json').then(r => r.json()).then(all => {
      for (const id in all) {
        const { lon, lat, r } = all[id]; this.solid(this.by[id], lon, lat, (x, y) => r[y * lon + x % lon] / 1000);
      }
    }).catch(() => { this.shaped = false; });
  }

  /** The shapes of the comets and asteroids: a grid of heights for each, all in one file. */
  lumps(...want) {
    this.lumpy ||= fetch('data/lumps.json').then(r => { if (!r.ok) throw new Error('lumps'); return r.json(); }).then(j => Uint8Array.from(atob(j.b64), c => c.charCodeAt(0)).buffer).catch(e => { this.lumpy = null; throw e; });
    this.lumpy.then(buf => { for (const b of want) if (LUMPS[b.id] && !b.lump) { const [at, top, move = 0] = LUMPS[b.id], W = 144, H = 80, r = new Uint16Array(buf, at * W * (H + 1) * 2, W * (H + 1)); b.lump = true; this.solid(b, W, H, (x, y) => r[y * W + x % W] / 65535 * top / b.def.km, move / b.def.km); } }).catch(() => {});
  }
  solid(b, lon, lat, high, move = 0) {
    const g = new THREE.SphereGeometry(1, lon, lat), p = g.getAttribute('position');
    for (let y = 0; y <= lat; y++) for (let x = 0; x <= lon; x++) { const i = y * (lon + 1) + x, k = high(x, y); p.setXYZ(i, p.getX(i) * k + move, p.getY(i) * k, p.getZ(i) * k); }
    g.computeVertexNormals(); const n = g.getAttribute('normal'); // join the seam
    for (let y = 0; y <= lat; y++) { const a = y * (lon + 1), b = a + lon, v = new V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
    b.solid = b.mesh.geometry = g;
  }

  /** Puts every body in its place. rate is simulated seconds for each real one. */
  place(ms, dt, rate) {
    const day = O.jd(ms), s = this.s, first = dt === 0; this.day = day;
    for (const b of this.list) {
      const d = b.def; b.base = xlerp(b.easyR, b.trueR, s);
      if (b.id === 'sun') { b.pos = [0, 0, 0]; b.au = 0; }
      else if (!b.parent) {
        const k = O.planetAt(d, d.craft ? clamp(day, d.from, d.to) : day); b.near = 0;
        if (d.craft) { b.gone = day < d.from || day > d.to; b.host = this.by[d.beside.id]; b.dock = b.gone ? 0 : smooth(d.beside.from, d.beside.to, day); if (b.dock) { const u = O.unit(b.host.ecl.map(x => -x)), side = O.unit(O.cross([0, 0, 1], u)), up = O.cross(u, side), [p, q, r] = d.beside.aim; b.by = [0, 1, 2].map(i => (u[i] * p + side[i] * q + up[i] * r) * d.beside.km); k.v = O.add(k.v, O.add(O.add(b.host.ecl, b.by, 1 / O.AU_KM), k.v, -1), b.dock); } } // once there, it keeps its place beside the asteroid
        if (d.skim && Math.abs(day - d.skim.t) < 3) { const gap = Math.abs(day - d.skim.t), E = this.by.earth.ecl, w = smooth(3, 1.6, gap), far = O.add(k.v, E, -1).map(x => x * O.AU_KM); b.near = smooth(2.9, 1.7, gap); b.rel = O.conicAt([0, ...d.skim.el], day, EARTH_PULL).map((x, i) => lerp(far[i], x, w)); k.v = O.add(E, b.rel, 1 / O.AU_KM); } // close to Earth it is Earth's pull that bends its path
        const r = O.len(k.v), q = spread(SUN_MAP, r, s) / r; b.ecl = k.v; b.au = r; b.turn = k.turn;
        b.home = b.pos = O.toWorld(k.v).map(x => x * q); b.sunward = O.unit(b.pos.map(x => -x));
      }
    }
    // Bodies that would spin or circle too fast to follow are held to a speed the eye can.
    const follow = (b, key, target, cap) => {
      const own = key === 'spinShown' ? b.def.spin.rate / 360 : 1 / b.def.period, real = O.TAU * rate / 86400 * own, have = b[key]; // radians a second
      if (first || have == null) { b[key] = target; return; }
      if (Math.abs(real) <= cap) { let gap = (target - have) % O.TAU; if (gap > Math.PI) gap -= O.TAU; if (gap < -Math.PI) gap += O.TAU; b[key] = have + gap * Math.min(1, dt * 5 + (Math.abs(gap) < cap * dt * 3 + .02 ? 1 : 0)); }
      else b[key] = have + Math.sign(real) * cap * dt;
    };
    for (const b of this.list) {
      const d = b.def;
      if (!b.parent) {
        if (d.craft) { b.axes = this.frame(b.ecl.map(x => -x), [0, 0, 1]); b.pole = [0, 0, 1]; continue; }
        const a = O.axes(d.spin, day);
        follow(b, 'spinShown', a.W, 1.1);
        const c = Math.cos(b.spinShown), q = Math.sin(b.spinShown), X = O.add(a.Q.map(v => v * c), a.R, q);
        b.axes = this.frame(X, a.P); b.pole = a.P;
      } else {
        const p = b.parent;
        if (b.id === 'moon') { const v = O.moonAt(day); b.rel = v; b.turn = .5; b.normal = [0, 0, 1]; }
        else {
          if (!b.circle) this.settle(b);
          follow(b, 'orbShown', O.TAU * ((day - 2461399.5) / d.period % 1), 1.6);
          const c = Math.cos(b.orbShown), q = Math.sin(b.orbShown); b.rel = b.circle.x.map((v, i) => d.a * (v * c + b.circle.y[i] * q));
          b.normal = b.circle.n; b.turn = ((b.orbShown / O.TAU) % 1 + 1) % 1;
        }
        b.au = p.au; b.sunward = p.sunward;
        const side = b.id === 'moon' ? [0, 0, 1] : O.dot(b.normal, p.pole) < 0 ? b.normal.map(v => -v) : b.normal;
        b.axes = this.frame(b.rel.map(v => -v), side);
      }
    }
  }
  frame(X, P) { X = O.unit(O.add(X, P, -O.dot(X, P))); const x = O.toWorld(X), y = O.toWorld(P); return [x, y, O.cross(x, y)]; }
  settle(b) {
    const d = b.def, p = b.parent;
    if (d.pos) {
      let n = O.cross(d.pos[0], d.pos[1]); if ((1 / d.period) % 1 > .5) n = n.map(v => -v);
      b.circle = O.circleFrom(d.pos[0], n);
    } else { const way = p.id === 'uranus' ? -1 : 1, a = O.axes(p.def.spin, this.day); b.circle = O.circleFrom(a.Q, a.P.map(v => v * way)); }
  }

  /** Lets the world being visited, and its planet, take their full size; all planets do in the wide view. */
  yield(focus, wide, dt) {
    const host = focus.dock > .3 ? focus.host : null, E = this.by.earth, close = (focus.near || 0) > .3 || (host?.near || 0) > .3;
    for (const b of this.list) { const to = b === focus || b === focus.parent || b === host || b === E && close ? 1 : b.parent ? 0 : wide, k = dt ? 1 - Math.exp(-dt * 2.6) : 1; b.own = (b.own ?? to) + (to - (b.own ?? to)) * k; if (Math.abs(to - b.own) < 1e-4) b.own = to; }
  }
  /** Decides how large each body is drawn, once the camera is known, then sets moons around their planets. */
  grow(cam, px) { // px: drawn units covered by one screen pixel, one unit in front of the camera
    const e = 1 - this.s;
    for (const b of this.list) {
      if (!b.parent) {
        const D = Math.hypot(b.pos[0] - cam.x, b.pos[1] - cam.y, b.pos[2] - cam.z);
        // Squeezed together, neighbours would loom behind the world being visited, so they hold back.
        const far = Math.min(b.base, D * (b.id === 'sun' ? .045 : .0045)), r = xlerp(xlerp(far, b.base, b.own), b.base, this.s) * (b.id === 'sun' ? lerp(1, .3, (this.hush || 0) * (1 - this.s)) : 1);
        if (b.near) { const p = this.by.earth, km = O.len(b.rel), f = spread(MOON_MAP, km / p.eq, this.s) * p.r / km, w = O.toWorld(b.rel); b.pos = b.home.map((x, i) => lerp(x, p.pos[i] + w[i] * f, b.near)); }
        if (b.dock) { const p = b.host, km = b.def.beside.km, f = spread(MOON_MAP, km / p.eq, this.s) * p.r / km, w = O.toWorld(b.by); b.pos = b.pos.map((x, i) => lerp(x, p.pos[i] + w[i] * f, b.dock)); }
        const least = b.def.craft ? 0 : b.id === 'sun' ? lerp(9, 5, this.hush || 0) : 3.6 * Math.pow(b.easyR, .55) * (this.fade ?? 1); b.r = Math.pow(r ** 3 + (least * px * D * e) ** 3, 1 / 3);
      }
    }
    for (const b of this.list) if (b.parent) {
      const p = b.parent, km = O.len(b.rel), f = spread(MOON_MAP, km / p.eq, this.s) * p.r / km, w = O.toWorld(b.rel);
      b.pos = [p.pos[0] + w[0] * f, p.pos[1] + w[1] * f, p.pos[2] + w[2] * f]; b.r = b.base * p.r / p.base; b.orbit = km * f;
      const D = Math.hypot(b.pos[0] - cam.x, b.pos[1] - cam.y, b.pos[2] - cam.z); b.r = xlerp(Math.min(b.r, D * .022), b.r, Math.max(b.own, this.s));
    }
  }

  /** Hands the lights, shadows and lines to the graphics card for one frame. */
  light(cam, view) {
    const { px, dist, focus, dt, w, h, dpr } = view, C = [cam.x, cam.y, cam.z], sun = this.by.sun; this.clock += dt;
    let nearest = Infinity;
    for (const b of this.list) {
      const v = [C[0] - b.pos[0], C[1] - b.pos[1], C[2] - b.pos[2]], D = b.far = O.len(v), U = b.u, A = b.axes;
      nearest = Math.min(nearest, D - b.r * 1.02); b.px = b.r / (px * Math.max(D, 1e-9));
      const system = b.parent ? smooth(9, 26, b.orbit / (px * D)) : 1; b.shown = system;
      b.group.visible = system > 0 && b.px > .12 && !b.gone;
      b.group.position.set(...b.pos);
      if (b.group.visible) {
        const g = b.px < 5 && !b.def.craft ? this.tiny : b.solid || (b.px < 36 ? this.mid : this.sphere); if (b.mesh.geometry !== g) { b.mesh.geometry = g; if (b.air) b.air.geometry = g; }
        const m = new THREE.Matrix4().makeBasis(new V3(...A[0]), new V3(...A[1]), new V3(...A[2])); b.group.quaternion.setFromRotationMatrix(m);
        b.mesh.scale.set(b.r, b.r * b.ob, b.r); if (b.def.shape) b.mesh.scale.setScalar(b.r);
        U.uCam.value.set(O.dot(v, A[0]) / b.r, O.dot(v, A[1]) / b.r, O.dot(v, A[2]) / b.r);
        U.uTime.value = this.clock; U.uFill.value = .16 * smooth(34, 9, b.px); // tiny worlds keep a little light on the far side
        if (U.tHigh.value && U.uHigh.value < 1) U.uHigh.value = Math.min(1, U.uHigh.value + dt * 1.6);
        if (b.veil !== b.veilTo) { b.veil = b.veilTo > b.veil ? Math.min(b.veilTo, b.veil + dt * .7) : Math.max(b.veilTo, b.veil - dt * .7); U.uVeil.value = b.veil; }
        if (b !== sun) { const L = b.sunward; U.uSun.value.set(O.dot(L, A[0]), O.dot(L, A[1]), O.dot(L, A[2])); this.shadows(b); }
        if (b.air) { const c = U.uCam.value, l = U.uSun.value, top = 1 + b.look.top; b.air.visible = b.px > 2; b.air.scale.set(b.r * top, b.r * b.ob * top, b.r * top); b.airU.uCamS.value.set(c.x, c.y / b.ob, c.z); b.airU.uSunS.value.set(l.x, l.y, l.z); }
        if (b.ring) b.ring.scale.setScalar(b.r);
      }
      if (b.line) this.drawLine(b, view);
    }
    { const to = this.group === 'dance' ? 1 : 0; this.hush = (this.hush || 0) + (to - (this.hush || 0)) * (dt ? 1 - Math.exp(-dt * 2.4) : 1); if (this.hush < 1e-3) this.hush = 0; } // the dance needs the middle clear
    // The Sun's glow. The part spread by the eye fades as a planet slides in front.
    const D = sun.far, own = sun.r, eff = Math.max(own, 1.3 * px * D);
    let seen = 1;
    for (const b of this.list) if (b !== sun && b.far < D && b.px > 1) {
      const t = [b.pos[0] - C[0], b.pos[1] - C[1], b.pos[2] - C[2]], along = (t[0] * -C[0] + t[1] * -C[1] + t[2] * -C[2]) / D;
      if (along > 0) { const miss = Math.sqrt(Math.max(0, O.dot(t, t) - along * along)), R = b.r, soft = Math.max(own / D * along, R * .015); seen *= smooth(R - soft, R + soft, miss); }
    }
    this.seen = lerp(this.seen ?? seen, seen, Math.min(1, dt * 14 || 1));
    const c = this.corona.u, f = this.flare.u;
    c.uSize.value = eff * 9; c.uR.value = own / (eff * 9) * (own < eff ? 1 : 1); c.uR.value = Math.max(c.uR.value, .06); c.uTime.value = this.clock; const loom = smooth(.2, .6, own / D); c.uK.value = lerp(1.25, .4, loom) * lerp(1, .5, this.hush || 0); this.skyU.uK.value = lerp(.40, .05, loom);
    const big = smooth(.17, .03, own / D); // no veil of light when the Sun already fills the view
    f.uSize.value = Math.max(eff * 5, px * D * Math.min(w, h) * .42); f.uR.value = eff / f.uSize.value; f.uK.value = .8 * this.seen * big * lerp(1, .35, this.hush || 0); f.uTime.value = this.clock;
    this.flare.mesh.visible = f.uK.value > .01;
    const near = focus.id === 'sun' ? 1 : smooth(1.6, 3, view.level), fade = this.fade ?? 1;
    if (this.belt) { const u = this.belt.u, up = this.group === 'asteroid' ? 1 : 0; u.uS.value = this.s; u.uDays.value = this.day - this.belt.epoch; u.uDpr.value = dpr; u.uH.value = h; this.lift = (this.lift ?? 0) + (up - (this.lift ?? 0)) * Math.min(1, dt * 3); u.uLift.value = this.lift * .8; u.uK.value = lerp(.42, .85, near) * lerp(1, .8, this.s) * (1 + this.lift * .75) * fade * (1 - .85 * (this.hush || 0)); this.belt.mesh.visible = u.uK.value > .01; }
    const out = (r, L) => spread(SUN_MAP, r + L, this.s) - spread(SUN_MAP, r, this.s); for (const t of this.tails) { t.place(this.day, px, out, fade, this.clock, this.s); t.eye(cam); }
    this.passing(view); this.measureGap(view);
    if (this.starU) this.starU.uDpr.value = dpr;
    return nearest;
  }
  drawLine(b, { focus, dist, w, h, dpr, near, level, px }) {
    const l = b.line, u = l.u, d = b.def; let k;
    if (b.parent) {
      const mine = focus === b || focus === b.parent || focus.parent === b.parent;
      k = mine ? (focus.parent && focus !== b ? .3 : .7) * smooth(24, 70, b.orbit / Math.max(1e-9, px * b.parent.far)) : 0;
      if (k > 0) {
        const p = b.parent, q = 1 / p.eq;
        if (b.id === 'moon') this.trace(b, t => O.moonAt(this.day + (t - .5) * d.period).map(x => x * q), Math.round(this.day * 4));
        else this.trace(b, t => { const a = t * O.TAU, c = Math.cos(a), s = Math.sin(a); return b.circle.x.map((x, i) => d.a * q * (x * c + b.circle.y[i] * s)); }, 1);
        l.mesh.position.set(...p.pos); l.mesh.scale.setScalar(p.r);
      }
      u.uFadeA.value = focus === b ? dist * 1.1 : dist * .12; u.uFadeB.value = focus === b ? dist * 3.2 : dist * .3;
    } else if (b.small) {
      const wideView = focus.id === 'sun', mine = focus === b || focus.parent === b, team = wideView && this.group === b.small, live = b.tail ? smooth(.05, .3, b.tail.k) : 0;
      k = mine ? .95 - .5 * live : team ? (b.small === 'comet' ? .34 + .5 * live : .26) : wideView && !this.group ? .5 * live : 0; k *= (1 - (b.near || 0)) * (1 - (b.dock || 0)); if (b.gone) k = 0; if (this.solo && wideView && this.solo === b.id) k = .95; b.traced = k > .004;
      if (b.traced) this.follow(b);
      u.uFadeA.value = mine ? Math.min(dist * 2, b.r * 30) : 0; u.uFadeB.value = mine ? Math.min(dist * 9, b.r * 90) : 1e-3;
    } else {
      const o = focus.id === 'sun' ? 1 : smooth(1.0, 2.1, level);
      k = lerp(.16, .85, o) * (b.id === 'ceres' ? .5 : 1) * (this.group ? .42 : 1);
      this.trace(b, t => O.onOrbit(O.elementsAt(d, this.day), t * O.TAU), Math.round(this.day / 1800));
      const f = focus.parent || focus, R = f.r;
      u.uFadeA.value = focus.id === 'sun' ? 0 : Math.min(dist * 2, R * 30); u.uFadeB.value = focus.id === 'sun' ? 1e-3 : Math.min(dist * 9, R * 90);
    }
    k *= this.fade ?? 1; l.mesh.visible = k > .004;
    u.uK.value = k; u.uS.value = this.s; u.uHead.value = b.turn; u.uRes.value.set(w * dpr, h * dpr); u.uWidth.value = 1.5 * dpr; u.uNear.value = near;
  }
  /** How long a comet's tail is right now, drawn. */
  tailLength(b) { const t = b.def.tail, k = b.tail.k, L = t.L * Math.pow(Math.min(k / Math.min(1, t.A), 1.3), .75) * Math.max(1, b.au); return spread(SUN_MAP, b.au + L, this.s) - spread(SUN_MAP, b.au, this.s); }
  /** Draws the whole path of a comet or asteroid through the place where it is now. Long, thin orbits get their points where they bend. */
  follow(b) {
    const l = b.line, key = Math.round(this.day / 45) + '|' + (this.s > .5), P = b.path;
    if (l.built !== key || !P) {
      l.built = key; const p = b.path = O.pathOf(b.ecl, O.paceAt(b.def.osc, this.day)), far = 120, c = (p.p / far - 1) / p.e, lim = c > -1 ? Math.acos(clamp(c, -1, 1)) : Math.PI, m = 700, S = [], nu = [], pts = []; let sum = 0, last;
      for (let i = 0; i <= m; i++) { const x = i / m * 2 - 1, a = lim * (p.e > .8 ? Math.sign(x) * (1 - Math.pow(1 - Math.abs(x), 1.6)) : x), v = p.at(a), r = O.len(v), f = spread(SUN_MAP, r, this.s) / r, w = v.map(y => y * f); if (last) sum += O.len(O.add(w, last, -1)); last = w; nu.push(a); S.push(sum); pts.push(v); }
      const A = l.mesh.geometry.getAttribute('aA'), B = l.mesh.geometry.getAttribute('aB'); let j = 0, was = O.toWorld(pts[0]);
      for (let i = 0; i < l.n; i++) { const want = (i + 1) / l.n * sum; while (j < m - 1 && S[j + 1] < want) j++; const t = clamp((want - S[j]) / (S[j + 1] - S[j] || 1), 0, 1), v = O.toWorld(p.at(lerp(nu[j], nu[j + 1], t))); A.setXYZ(i, ...was); B.setXYZ(i, ...v); was = v; }
      A.needsUpdate = B.needsUpdate = true; p.S = S; p.nus = nu; p.sum = sum;
    }
    const p = b.path, a = Math.atan2(O.dot(b.ecl, p.Q), O.dot(b.ecl, p.P)); let lo = 0, hi = p.nus.length - 1; while (hi - lo > 1) { const q = lo + hi >> 1; if (p.nus[q] <= a) lo = q; else hi = q; }
    b.turn = (p.S[lo] + (p.S[hi] - p.S[lo]) * clamp((a - p.nus[lo]) / (p.nus[hi] - p.nus[lo] || 1), 0, 1)) / p.sum;
  }
  /** April 2029: the path of Apophis past Earth, drawn the way moons are, with the ring where TV satellites circle. */
  passing({ focus, w, h, dpr, near, dist }) {
    const a = this.by.apophis, E = this.by.earth, on = a.near * (focus === E || focus === a || focus.parent === E ? 1 : 0), put = (l, point, key, k, head) => {
      l.mesh.visible = on > .01; if (!l.mesh.visible) return; const b = { line: l }; this.trace(b, point, key); l.mesh.position.set(...E.pos); l.mesh.scale.setScalar(E.r); const u = l.u; u.uK.value = k * on; u.uS.value = this.s; u.uHead.value = head; u.uRes.value.set(w * dpr, h * dpr); u.uWidth.value = 1.7 * dpr; u.uNear.value = near; u.uFadeA.value = 0; u.uFadeB.value = 1e-3;
    };
    const q = 1 / E.eq, half = 1.6, skim = (l, s, k, m) => put(l, t => O.conicAt([0, ...s.el], s.t + Math.sinh((t * 2 - 1) * m) / Math.sinh(m) * half, EARTH_PULL).map(x => x * q), 1, k, .5 + Math.asinh(clamp((this.day - s.t) / half, -1, 1) * Math.sinh(m)) / (2 * m)); skim(this.extra, a.def.skim, 1, 4); skim(this.second, this.by.apex.def.skim, .9, 5.5);
    put(this.ring, t => { const A = O.axes(E.def.spin, 2462240.4), c = Math.cos(t * O.TAU) * 42164 * q, n = Math.sin(t * O.TAU) * 42164 * q; return A.Q.map((x, i) => x * c + A.R[i] * n); }, 1, .75, this.day % 1);
  }
  /** A line from Earth to the asteroid whose far passes are being shown. */
  measureGap({ focus, w, h, dpr, near }) {
    const l = this.gapLine, a = this.solo && focus.id === 'sun' ? this.by[this.solo] : null, u = l.u; l.mesh.visible = !!a && this.s < 1e9; if (!a) return; const p = this.by.earth.ecl, d = O.add(a.ecl, p, -1); l.built = null; this.trace({ line: l }, t => O.add(p, d, t), 1);
    u.uK.value = .55 * (this.fade ?? 1); u.uS.value = this.s; u.uHead.value = 1; u.uRes.value.set(w * dpr, h * dpr); u.uWidth.value = 1.3 * dpr; u.uNear.value = near; u.uFadeA.value = 0; u.uFadeB.value = 1e-3;
  }
  shadows(b) {
    const U = b.u, L = b.sunward, A = b.axes; let n = 0; U.uPen.value = .00465 / b.au;
    const put = (v, r) => { // v: kilometres from this body, in ecliptic coordinates
      const w = O.toWorld(v).map(x => x / b.eq), t = O.dot(w, L); if (t <= 0 || n > 3) return;
      const m = Math.sqrt(Math.max(0, O.dot(w, w) - t * t)), R = r / b.eq; if (m > 1 + R + t * U.uPen.value) return;
      U.uOcc.value[n++].set(O.dot(w, A[0]), O.dot(w, A[1]), O.dot(w, A[2]), R);
    };
    if (b.parent) { put(b.rel.map(x => -x), b.parent.eq); b.dark = n > 0; U.uShade.value = .26; } else for (const k of b.kids) put(k.rel, k.def.km);
    U.uOccN.value = n;
  }
}
export { THREE, spread, SUN_MAP, MOON_MAP, xlerp, smooth, clamp, lerp };
