// The planet dance: every few days a line is drawn between two planets, from where the one is to where the other is, and the lines pile up into a figure.
import * as THREE from './lib/three.module.min.js';
import * as O from './orbits.js';
import { LINE_VERT } from './shaders.js';
// years: how long until both are back where they began, near enough. every: days between lines. meets: how often the inner one laps the outer one in that time.
export const PAIRS = [
  { id: 'venus-earth', a: 'venus', b: 'earth', years: 8, every: 5, meets: 5, name: 'Venus and Earth', end: 'Eight years, five petals. Then they start over, almost exactly on the same lines.',
    text: 'Every five days a line joins the two planets. In 8 years Earth goes around the Sun 8 times and Venus 13 times, so Venus laps us 5 times. That makes a flower with five petals. People tracked this rhythm in the sky thousands of years ago.' },
  { id: 'earth-mars', a: 'earth', b: 'mars', years: 15, every: 9, meets: 7, name: 'Earth and Mars', end: 'Fifteen years, seven loops. They are not quite even, because the orbit of Mars is off center.',
    text: 'Earth laps Mars about every 26 months. That is when Mars looks biggest and brightest, and when spacecraft leave for it. Watch how lopsided the figure is: the orbit of Mars is clearly off center, which is how Kepler found out that orbits are not circles.' },
  { id: 'mercury-earth', a: 'mercury', b: 'earth', years: 7, every: 3, meets: 22, name: 'Mercury and Earth', end: 'Seven years, and Mercury has lapped us 22 times.',
    text: 'Mercury races around the Sun in 88 days and laps Earth about three times a year. In 7 years that makes a lace collar with 22 loops.' },
  { id: 'earth-jupiter', a: 'earth', b: 'jupiter', years: 12, every: 7, meets: 11, name: 'Earth and Jupiter', end: 'Twelve years: once around for Jupiter, and Earth has lapped it 11 times.',
    text: 'Jupiter needs 12 years for one trip around the Sun. Earth catches up with it every 13 months, so Jupiter is at its best in our night sky about a month later each year.' },
  { id: 'jupiter-saturn', a: 'jupiter', b: 'saturn', years: 59.6, every: 36, meets: 3, name: 'Jupiter and Saturn', end: 'Sixty years, three meetings, one triangle.',
    text: 'The two giants line up only once every 20 years, a third of the way around the sky from the time before. Kepler drew this very triangle in 1595 and spent his life looking for the music in it.' },
];
const FRAG = /* glsl */`uniform vec3 uA, uB; uniform float uK, uWidth; varying float vT, vSide, vZ, vNew;
void main(){ float a = (.17 + .83 * vNew) * uK * (1. - smoothstep(uWidth * .5 - .4, uWidth * .5 + .8, abs(vSide))) * (.45 + .55 * abs(vT * 2. - 1.)); if (a < .003) discard; gl_FragColor = vec4(mix(uA, uB, vT) * a, 1.); }`;
const N = 880;
export class Dance {
  constructor(world, hooks) {
    this.world = world; this.hooks = hooks; const g = new THREE.InstancedBufferGeometry(), f = s => new THREE.InstancedBufferAttribute(new Float32Array(N * s), s);
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; g.setAttribute('aA', this.A = f(3)); g.setAttribute('aB', this.B = f(3)); g.setAttribute('aT', this.T = f(2)); g.setAttribute('aN', this.M = f(1));
    const m = world.by.earth.line.u, v = x => ({ value: x }); this.u = { uS: v(0), uMap: v(m.uMap.value), uRes: m.uRes, uWidth: v(1.3), uNear: m.uNear, uN: v(0), uK: v(1), uA: v(new THREE.Vector3()), uB: v(new THREE.Vector3()) };
    const vert = LINE_VERT.replace('attribute vec2 aT;', 'attribute vec2 aT; attribute float aN; uniform float uN;').replace('varying float vT,', 'varying float vNew, vT,').replace('  vT = ', '  vNew = smoothstep(10., 0., uN - aN); vT = ');
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1.5; this.mesh.visible = false; world.scene.add(this.mesh); this.pair = null;
  }
  get span() { return this.pair.years * 365.25; }
  start(pair, day) {
    this.pair = pair; this.n = 0; this.at = this.day0 = day; this.met = this.rung = 0; this.cap = Math.min(N, Math.ceil(this.span / pair.every)); this.done = false; this.gap = this.angle(day); this.mesh.geometry.instanceCount = 0; this.mesh.visible = true;
    for (const [k, id] of [['uA', pair.a], ['uB', pair.b]]) { const c = new THREE.Color(this.world.by[id].def.color).convertLinearToSRGB(); this.u[k].value.set(c.r, c.g, c.b); } this.line(day);
  }
  stop() { this.pair = null; this.mesh.visible = false; }
  spot(id, day) { return O.planetAt(this.world.by[id].def, day).v; }
  angle(day) { const p = this.spot(this.pair.a, day), q = this.spot(this.pair.b, day), d = Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]); return d - O.TAU * Math.round(d / O.TAU); } // how far the inner planet is ahead
  line(day) {
    const i = this.n++ % this.cap; this.A.setXYZ(i, ...O.toWorld(this.spot(this.pair.a, day))); this.B.setXYZ(i, ...O.toWorld(this.spot(this.pair.b, day))); this.T.setXY(i, 0, 1); this.M.setX(i, this.n); this.A.needsUpdate = this.B.needsUpdate = this.T.needsUpdate = this.M.needsUpdate = true; this.mesh.geometry.instanceCount = Math.min(this.n, this.cap);
  }
  step(day, dpr) {
    if (!this.pair) return; const e = this.pair.every, way = Math.sign(day - this.at); if (Math.abs(day - this.at) > e * 120) this.at = day - way * e; // the clock was moved
    while (Math.abs(day - this.at) >= e) { this.at += way * e; this.line(this.at); const g = this.angle(this.at); if (Math.abs(g) < 1.5 && Math.abs(this.gap) < 1.5 && g * this.gap <= 0 && g !== this.gap) { this.rung = (this.rung || 0) + 1; if (!this.done) this.met++; this.hooks.meet(this.rung); } this.gap = g; }
    this.u.uS.value = this.world.s; this.u.uN.value = this.n; this.u.uWidth.value = 1.25 * dpr; if (!this.done && this.n > this.cap) { this.done = true; this.hooks.done(this.pair); }
  }
  get year() { return Math.min(this.pair.years, (this.at - this.day0) / 365.25); }
}
// A small bell for every time the two line up. Made here, note by note, and only after somebody asks for sound.
let ctx; const NOTES = [0, 4, 7, 9, 12, 16, 19, 21, 24];
export function bell(i) {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); const t = ctx.currentTime + .02, f = 261.63 * 2 ** (NOTES[i % NOTES.length] / 12), out = ctx.createGain(); out.gain.value = .16; out.connect(ctx.destination);
  for (const [k, g, d] of [[1, 1, 2.6], [2.01, .42, 1.6], [3.98, .16, .8], [.5, .3, 3]]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = f * k; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(a).connect(out); o.start(t); o.stop(t + d + .1); }
}
