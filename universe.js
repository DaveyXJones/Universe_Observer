// Past Andromeda: every dot is a galaxy or quasar whose distance has been measured, set where it stands now, out to the oldest light.
// Light-years from the Sun. The camera sits at the origin, as in galaxy.js. "a" shrinks space, for winding time back.
import { THREE, smooth, clamp, texture } from './world.js';
import * as O from './orbits.js';
const V3 = THREE.Vector3, sky = (ra, dec) => O.toWorld(O.fromRaDec(ra, dec)), log = Math.log, FLAT = 'gl_Position.z = 0.;';
export const EDGE = 45.3e9, HORIZON = 46.2e9; // how far off the oldest light's starting place is now; how far off the start of everything is
export const RINGS = [[5, 6.06e9], [10, 15.86e9], [13, 28.54e9]]; // light that has traveled this many billion years set out from places that are now this far away
// How stretched space was when the universe was this old, in billions of years. Flat space, Planck's 2018 numbers.
export const AGES = [[.5, .0946], [1, .15], [2, .2386], [3, .3139], [4, .3824], [5, .4469], [6, .5092], [7, .5702], [8, .6309], [9, .6917], [10, .7532], [11, .8159], [12, .8802], [13, .9464], [13.8, 1]];

const DOTS = `attribute vec2 aInfo; uniform mat3 uAxes; uniform vec3 uCam; uniform float uSpan, uDpr, uK, uRef, uA; varying vec3 vT;
void main(){ vec3 p = uAxes * position * uSpan * uA - uCam; float d = length(p); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (p / d), 1.); ${FLAT}
  float b = clamp(uRef / d, .02, 3.); KIND gl_PointSize = s * uDpr; vT = c * uK; }`;
// Nearby: gold for galaxies full of old red stars, blue for those still making new ones. Galaxies in a crowd are drawn brighter, so the threads show.
const NEAR = `float w = aInfo.x, h = smoothstep(.42, .80, aInfo.y); vec3 c = mix(vec3(.22, .46, 1.), vec3(1., .56, .20), h) * (.035 + .40 * pow(w, 1.8)) * pow(b, 1.15); float s = clamp(1.25 + 1.5 * w * b, 1.2, 4.2);`;
const DEEP = `float k = aInfo.x * 255.; vec3 c = k < .5 ? vec3(1., .74, .36) : k < 1.5 ? vec3(1., .36, .16) : k < 2.5 ? vec3(.24, .50, 1.) : vec3(.55, 1., .72); c *= (.35 + .65 * aInfo.y) * pow(b, .9); float s = clamp(1.2 + .9 * b * aInfo.y, 1.2, 3.2);`;
const DOT = 'varying vec3 vT; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vT * exp(-d * d * 2.6), 1.); }';
// The oldest light, laid on the inside of a ball: Planck's map of the whole sky, turned to match the stars.
const SHELL = `varying vec3 vN; varying vec3 vP; uniform vec3 uCam; uniform float uR; void main(){ vN = position; vP = position * uR - uCam; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (vP / uR), 1.); ${FLAT} }`;
const GLOW = `uniform sampler2D tMap; uniform vec3 uN, uM, uS; uniform float uK, uRim, uLit; varying vec3 vN; varying vec3 vP;
void main(){ vec3 n = normalize(vN); vec2 q = vec2(.5 - atan(dot(n, uS), dot(n, uM)) / 6.2831853, .5 + asin(clamp(dot(n, uN), -1., 1.)) / 3.1415927); vec2 r = vec2(fract(q.x + .5), q.y);
  vec2 dx = dFdx(q), dy = dFdy(q), ex = dFdx(r), ey = dFdy(r); if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; }
  vec3 c = textureGrad(tMap, q, dx, dy).rgb; float mu = abs(dot(n, normalize(vP))), k = uRim > 0. ? pow(1. - mu, 3.) * uRim : uK;
  gl_FragColor = vec4(pow(c, vec3(1.25)) * uLit, k);
  #include <colorspace_fragment>
}`;
const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }, OVER = { ...ADD, blending: THREE.NormalBlending };

export class Universe {
  constructor(gal, axes) { // axes: the galaxy's pole, its middle, and the way round, all as seen from the Sun
    this.gal = gal; this.axes = axes; this.a = 1; this.thin = 1; const v = x => ({ value: x }), m = new THREE.Matrix3(), X = sky(0, 0), Y = sky(90, 0), Z = sky(0, 90); m.set(X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]);
    const set = kind => { const u = { uAxes: v(m), uCam: v(new V3()), uSpan: v(1), uDpr: v(1), uK: v(0), uRef: v(1), uA: v(1) }; return { u, vert: DOTS.replace('KIND', kind) }; }; this.near = set(NEAR); this.deep = set(DEEP);
    this.shellU = { tMap: v(null), uCam: v(new V3()), uR: v(EDGE), uN: v(new V3(...axes.north)), uM: v(new V3(...axes.mid)), uS: v(new V3(...axes.side)), uK: v(0), uRim: v(0), uLit: v(1) };
    const ball = new THREE.SphereGeometry(1, 96, 64); this.wall = gal.mesh(ball, SHELL, GLOW, this.shellU, -7, THREE.Mesh, { ...OVER, side: THREE.BackSide }); this.rimU = { ...this.shellU, uK: v(0), uRim: v(0) }; this.rim = gal.mesh(ball, SHELL, GLOW, this.rimU, 1, THREE.Mesh, { ...ADD, side: THREE.FrontSide }); this.wall.visible = this.rim.visible = false;
    this.rings = RINGS.map(([, r]) => ({ ...gal.ring(r, '#8f9cc8'), x: axes.mid, y: axes.side }));
  }
  /** Fetches the two lists of galaxies and the map of the oldest light, one after another, once the camera is on its way out here. */
  load() {
    if (this.busy) return; const next = [[this.near, 'data/web.json'], [this.deep, 'data/deep.json']].find(([l]) => !l.mesh); if (!next && this.shellU.tMap.value) return; if (this.failed > 5) return; this.busy = true;
    (next ? fetch(next[1]).then(r => { if (!r.ok) throw new Error(next[1]); return r.json(); }).then(j => this.set(next[0], j)) : texture('p/cmbmap.webp', { aniso: 4 }).then(t => { this.gal.gl.initTexture(t); this.shellU.tMap.value = this.rimU.tMap.value = t; }))
      .catch(() => { this.failed = (this.failed || 0) + 1; }).then(() => { this.busy = false; });
  }
  set(l, j) {
    const raw = Uint8Array.from(atob(j.b64), c => c.charCodeAt(0)), n = raw.length / 8, g = new THREE.BufferGeometry(), i16 = new THREE.InterleavedBuffer(new Int16Array(raw.buffer), 4), u8 = new THREE.InterleavedBuffer(raw, 8);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(i16, 3, 0, true)); g.setAttribute('aInfo', new THREE.InterleavedBufferAttribute(u8, 2, 6, true)); l.count = n; l.u.uSpan.value = j.span * 1e6; l.mesh = this.gal.mesh(g, l.vert, DOT, l.u, -6, THREE.Points); l.k = 0;
  }
  draw(C, dt, dpr, dist, home, focus) {
    const L = log(home), D = log(dist), a = this.a, out = focus.id === 'oldest' || focus.id === 'universe'; if (home > 2e5 || focus.ly > 1e6 || focus.look === 'far') this.load();
    const show = (l, k, ref) => { if (!l.mesh) return; l.k += (k - l.k) * Math.min(1, dt * 3 || 1); l.mesh.visible = l.k > .004; if (!l.mesh.visible) return; const u = l.u; u.uCam.value.set(...C); u.uDpr.value = dpr; u.uK.value = l.k; u.uRef.value = ref; u.uA.value = a; l.mesh.geometry.setDrawRange(0, Math.round(l.count * this.thin)); };
    const more = 1 / Math.sqrt(this.thin), ref = Math.max(dist * a ** .5, 3e8);
    show(this.near, more * (focus.look === 'photo' && dist < focus.ly ? .4 : 1) * (1 + 11 * (1 - smooth(log(1.2e8), log(2.4e9), Math.max(D, L)))) * smooth(log(2e5), log(3e6), L) * (1 - .72 * smooth(log(2.5e9), log(9e9), L)) * (1 - smooth(log(1.5e10), log(5e10), D)), ref);
    show(this.deep, more * .5 * smooth(log(1.2e9), log(6e9), Math.max(L, D)) * Math.min(1, (2.2e10 / dist) ** 1.3) * (focus.id === 'oldest' ? .30 : 1), Math.max(ref, 6e9 * a));
    { const k = this.shellU.tMap.value ? Math.max(smooth(3.6e10, 4.4e10, home), out ? smooth(1.6e10, 3.4e10, Math.max(home, dist)) : 0) : 0; this.kw = (this.kw || 0) + (k - (this.kw || 0)) * Math.min(1, dt * 2 || 1); this.wall.visible = this.kw > .004;
      if (this.wall.visible) { this.shellU.uCam.value.set(...C); this.shellU.uR.value = this.rimU.uR.value = EDGE * a; this.shellU.uK.value = this.kw; this.shellU.uLit.value = clamp(.80 - .56 * smooth(4.6e10, 9e10, home / a), .2, 1); } this.rim.visible = this.wall.visible && home > EDGE * a * 1.02; if (this.rim.visible) { this.rimU.uCam.value.set(...C); this.rimU.uRim.value = .5 * this.kw; } }
    const rel = C.map(x => -x), kr = out && focus.id === 'universe' && a > .97 ? smooth(4e10, 7e10, home) : 0; this.kr = (this.kr || 0) + (kr - (this.kr || 0)) * Math.min(1, dt * 2 || 1); for (const r of this.rings) this.gal.place(r, rel, this.kr * .9);
  }
}
/** The universe's age, in billions of years, when space was "a" as stretched as now, and the other way round. */
export const ageAt = a => { let i = 1; while (i < AGES.length - 1 && AGES[i][1] < a) i++; const [t0, a0] = AGES[i - 1], [t1, a1] = AGES[i]; return t0 + (t1 - t0) * clamp((a - a0) / (a1 - a0), 0, 1); };
export const sizeAt = t => { let i = 1; while (i < AGES.length - 1 && AGES[i][0] < t) i++; const [t0, a0] = AGES[i - 1], [t1, a1] = AGES[i]; return a0 + (a1 - a0) * clamp((t - t0) / (t1 - t0), 0, 1); };
