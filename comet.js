// What makes a comet a comet: the glow round it, a straight tail of gas and a curved tail of dust.
// The dust leaves the comet grain by grain. Sunlight pushes each grain straight out, and because it then circles more slowly it falls behind, so the tail bends.
import * as THREE from './lib/three.module.min.js';
import { smooth, clamp } from './world.js';
import * as O from './orbits.js';
import { NOISE, OUT } from './shaders.js';

const V3 = THREE.Vector3, DUST = 7, STEPS = 40;
const VERT = /* glsl */`
attribute vec3 aR; // how far along, which side, which ribbon
uniform vec3 uOut, uLag, uEye; uniform float uLd, uLi, uBend, uComa, uThin, uDust;
varying vec2 vR; varying float vK, vW;
void main(){
  vR = aR.xy; vK = aR.z; vW = 1.;
  if (aR.z < -.5) { vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += aR.xy * uComa; gl_Position = projectionMatrix * c; return; }
  float u = aR.x, L, w; vec3 C, T;
  if (aR.z < .5) { vec3 d = normalize(uOut + uLag * .07); C = d * uLi * u; T = d; w = uLi * (.007 + .040 * u); }
  else {
    float b = mix(.12, 1., (aR.z - 1.) / ${(DUST - 1).toFixed(1)}), t = u; // b: how hard sunlight pushes this size of grain
    C = (uOut * t * t + uLag * uBend * t * t * t) * b * uLd; T = uOut * 2. * t + uLag * uBend * 3. * t * t + uOut * 1e-3;
    w = uLd * (.012 + .15 * b * t * t + .06 * t);
  }
  vec3 S = cross(normalize(T), normalize(uEye - C)); float l = length(S); vW = smoothstep(.0, .35, l) * .7 + .3;
  C += S / max(l, 1e-4) * aR.y * max(w, uThin * length(uEye - C));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(C, 1.);
}`;
const FRAG = /* glsl */`
#define OCT 3
uniform float uK, uTime, uDust, uGlow, uSeed; uniform vec3 uTint; varying vec2 vR; varying float vK, vW;
${NOISE}
void main(){
  vec3 c; float a;
  if (vK < -.5) { // the glow
    float d = length(vR); if (d >= 1.) discard;
    float g = .030 / (d + .018) + .10 * exp(-d * 7.); g *= pow(1. - d, 1.6);
    c = mix(vec3(.42, .86, .80), vec3(1., .96, .88), smoothstep(.22, .02, d)) * uTint; a = g * uGlow * 1.05;
  } else {
    float u = vR.x, v = vR.y, edge = exp(-v * v * 3.6) * (1. - smoothstep(.72, 1., abs(v)));
    if (vK < .5) { // gas, blown out by the wind from the Sun in thin streamers
      float f = fbm(vec3(v * 3.2 + uSeed, u * 1.3 - uTime * .10, uTime * .02)), s = noise(vec3(v * 9. + uSeed, u * .7 - uTime * .07, 3.));
      a = edge * pow(1. - u, 1.25) * (.30 + 1.1 * f * (.55 + .9 * s)) * (.55 + .8 * exp(-u * 9.)); c = mix(vec3(.40, .66, 1.), vec3(.16, .38, 1.), u); a *= .62;
    } else { // dust, shining in plain sunlight
      float b = (vK - 1.) / ${(DUST - 1).toFixed(1)}, f = noise(vec3(u * 15. - b * 2., b * 5. + uSeed, v * .8));
      a = edge * pow(1. - u, 1.7) * (.72 + .5 * f) * mix(1.15, .7, b) * uDust * .27; c = mix(vec3(1., .93, .80), vec3(1., .80, .58), u * .8);
    }
  }
  gl_FragColor = vec4(c * a * uK * vW, 1.);
  ${OUT}
}`;
// Jets rise from the side of the comet that the Sun is heating.
const JET_VERT = /* glsl */`
attribute vec3 aR; attribute vec3 aD; uniform vec3 uEye, uSun; uniform float uLong; varying vec2 vR; varying float vL;
void main(){ vR = aR.xy; vec3 C = aD * (.25 + uLong * aR.x) + uSun * 0., S = normalize(cross(aD, normalize(uEye - C))); C += S * aR.y * (.05 + aR.x * uLong * .10); vL = smoothstep(-.12, .5, dot(aD, uSun)); gl_Position = projectionMatrix * modelViewMatrix * vec4(C, 1.); }`;
const JET_FRAG = /* glsl */`
#define OCT 3
uniform float uK, uTime; varying vec2 vR; varying float vL;
${NOISE}
void main(){ float u = vR.x, a = exp(-vR.y * vR.y * 4.) * pow(1. - u, 2.2) * smoothstep(0., .06, u) * (.35 + 1.1 * fbm(vec3(vR.y * 2.2, u * 7. - uTime * .35, vL * 9.))) * vL * uK; gl_FragColor = vec4(vec3(.86, .93, 1.) * a * .34, 1.); ${OUT} }`;

function ribbons(n, dirs) { // strips of quads, one after another
  const R = [], D = [], I = []; for (let k = 0; k < n; k++) for (let i = 0; i <= STEPS; i++) for (const v of [-1, 0, 1]) { R.push(i / STEPS, v, k); if (dirs) D.push(...dirs[k]); if (i < STEPS && v < 1) { const o = R.length / 3 - 1; I.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); } }
  if (!dirs) { const o = R.length / 3; R.push(-1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 3)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(R.length), 3)); if (dirs) g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3)); g.setIndex(I); return g;
}
let shared; const val = x => ({ value: x });
export class Tail {
  constructor(scene, b, seed) {
    this.b = b; this.k = 0; this.len = 0; shared ||= ribbons(DUST + 1);
    this.u = { uOut: val(new V3(1, 0, 0)), uLag: val(new V3(0, 0, 1)), uEye: val(new V3()), uLd: val(1), uLi: val(1), uBend: val(.5), uComa: val(1), uThin: val(0), uK: val(0), uGlow: val(1), uDust: val(b.def.tail.dust), uTime: val(0), uSeed: val(seed * 7.3), uTint: val(new V3(1, 1, 1)) };
    this.mesh = new THREE.Mesh(shared, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh);
    if (b.def.small !== 'comet') return;
    const dirs = []; for (let i = 0; i < 9; i++) { const y = Math.sin(i * 2.4 + seed) * .8, a = i * 2.39996 + seed, c = Math.sqrt(1 - y * y); dirs.push([c * Math.cos(a), y, c * Math.sin(a)]); }
    this.ju = { uEye: val(new V3()), uSun: val(new V3(1, 0, 0)), uK: val(0), uTime: this.u.uTime, uLong: val(4) };
    this.jets = new THREE.Mesh(ribbons(9, dirs), new THREE.ShaderMaterial({ uniforms: this.ju, vertexShader: JET_VERT, fragmentShader: JET_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.jets.frustumCulled = false; this.jets.renderOrder = 6; this.jets.visible = false; b.group.add(this.jets);
  }
  /** How strongly it steams at this distance from the Sun: a little past Mars, a lot inside Earth's orbit. */
  power(au) { const t = this.b.def.tail; return clamp(t.A * Math.pow(1.15 / Math.max(au, .3), 2.1), 0, 1.25) * smooth(6.5, 3.4, au / Math.max(1, t.A)); }
  /** Points the tails. d: how far the camera is; stretch(au) turns a length out from the Sun into a drawn one. */
  place(day, px, stretch, fade, clock, s = 0) {
    const b = this.b, t = b.def.tail, k = this.k = this.power(b.au); this.mesh.visible = k > .012 && fade > .02; if (!this.mesh.visible) { this.len = 0; if (this.jets) this.jets.visible = false; return; }
    const v = O.paceAt(b.def.osc, day), r = b.ecl, R = b.au, out = r.map(x => x / R), side = O.add(v, out, -O.dot(v, out)), w = O.len(side) / R; // radians a day
    const L = t.L * Math.pow(Math.min(k / Math.min(1, t.A), 1.3), .75) * Math.max(1, R), g = .0002959 / (R * R), T = Math.sqrt(2 * L / g), D = b.far; // the days a light grain needs to get that far
    const real = stretch(R, L), show = (1 - s) * px * D * 92 * Math.sqrt(Math.min(1, k)) * Math.pow(Math.min(1, t.L / .3), .35); this.len = Math.max(real, show); this.real = real;
    const u = this.u; u.uOut.value.set(...O.toWorld(out)); u.uLag.value.set(...O.toWorld(O.unit(side).map(x => -x))); u.uBend.value = Math.min(1.15, 2 / 3 * w * T); u.uLd.value = this.len; u.uLi.value = this.len * 1.75; u.uThin.value = px * 1.2;
    u.uComa.value = this.len * .30; const by = smooth(.03, .5, D / this.len); u.uK.value = Math.min(1.1, .25 + k) * smooth(.012, .10, k) * fade * by; // up close the camera is inside the tail, where it is too thin to see u.uTime.value = clock; const into = D / u.uComa.value; u.uGlow.value = smooth(.0, .5, into) * .92 + .03 / Math.max(by, .1);
  }
  eye(cam) {
    const b = this.b, e = [cam.x - b.pos[0], cam.y - b.pos[1], cam.z - b.pos[2]]; if (this.mesh.visible) { this.mesh.position.set(...b.pos); this.u.uEye.value.set(...e); }
    if (this.jets) { const j = this.k * smooth(140, 40, b.far / b.r); this.jets.visible = b.group.visible && j > .02; if (this.jets.visible) { this.jets.scale.setScalar(b.r); this.ju.uK.value = Math.min(1, j * 1.3); this.ju.uEye.value.copy(b.u.uCam.value); this.ju.uSun.value.copy(b.u.uSun.value); } }
  }
}
