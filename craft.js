// The two spacecraft that meet Apophis in 2029. Both are plans: Ramses has not left Earth yet.
// OSIRIS-APEX follows NASA's own planned path (JPL Horizons, as of September 2025). Nobody has published the path of Ramses, so its way there is one worked out for this page.
import * as THREE from './lib/three.module.min.js';
import FLY from './craftdata.js';
const jd = (y, m, d, h = 0) => Date.UTC(y, m - 1, d, h) / 864e5 + 2440587.5;
export const CRAFT = [
  { small: 'craft', craft: true, shape: true, id: 'ramses', name: 'Ramses', kind: 'European spacecraft, planned for 2028', color: '#ffd77a', km: .0042, osc: FLY.ramses, from: jd(2028, 5, 1), to: jd(2029, 8, 31), beside: { id: 'apophis', from: jd(2029, 2, 6), to: jd(2029, 2, 20), km: 5, aim: [.78, .58, .22] },
    vs: 'The body is about as big as a small car stood on end, with a solar wing on each side',
    text: 'Europe and Japan plan to launch Ramses in spring 2028. It should reach Apophis in February 2029 and fly beside it all the way past Earth, about 3 miles off, to see what our gravity does to it. A shoebox-size lander will feel for quakes.',
    note: 'A plan, not a photo: Ramses is still being built. Launch, arrival and distance are ESA’s and JAXA’s. Its path to Apophis isn’t published, so this page drew the one that fits those dates. The model is simple and made by hand.',
    rows: [['Launch', 'April or May 2028', 'planned, on Japan’s H3 rocket'], ['Reaches Apophis', 'February 2029', 'planned'], ['Distance on flyby day', 'About 3 miles', '5 km'], ['Body', '5 feet on each side', '1.6 meters'], ['Mission ends', 'August 31, 2029', 'planned']] },
  { small: 'craft', craft: true, shape: true, id: 'apex', name: 'OSIRIS-APEX', kind: 'NASA spacecraft, on its way', color: '#86e3b4', km: .0031, osc: FLY.apex, from: jd(2023, 9, 29), to: jd(2030, 12, 31), beside: { id: 'apophis', from: jd(2029, 5, 10), to: jd(2029, 6, 5), km: 12, aim: [.52, -.8, .3] },
    skim: { t: 2462240.462132, el: [7523.9747, 1.64973994, 167.69379, 89.2464, 307.38329, 2462240.462132] },
    vs: 'With its solar panels out, about as long as a big pickup truck',
    text: 'The craft that brought home a piece of Bennu in 2023, on its second trip. On April 13, 2029 it swings around Earth 80 minutes behind Apophis. That bends it onto nearly the same path, and in June it catches up to look for landslides and a changed spin.',
    note: 'Its path here is NASA’s own plan as of September 2025, so it may still change a little. The model is simple and made by hand.',
    rows: [['Left Bennu’s sample on Earth', 'September 24, 2023', ''], ['Swings past Earth', 'About 720 miles up', 'April 13, 2029, planned'], ['Arrives at Apophis', 'June 2029', 'planned'], ['Length with panels out', '20 feet', '6.2 meters'], ['Closest to the Sun', '47 million miles', 'closer than Venus']] },
];
/* ---------- simple models: every corner carries its color ---------- */
function build() { // x points to the Sun, sizes in metres
  const pos = [], nor = [], col = [], shine = [], add = (g, color, m, s = 0) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); const c = new THREE.Color(color), p = g.getAttribute('position'), n = g.getAttribute('normal'); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); shine.push(s); } };
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  const box = (w, h, d, color, x = 0, y = 0, z = 0, s = 0) => add(new THREE.BoxGeometry(w, h, d), color, at(x, y, z), s), rod = (r, l, color, x, y, z, rx = 0, ry = 0, rz = 0) => add(new THREE.CylinderGeometry(r, r, l, 10), color, at(x, y, z, rx, ry, rz));
  const dish = (r, color, x, y, z, rz) => { const pts = [...Array(9).keys()].map(i => new THREE.Vector2(r * i / 8, .3 * r * (i / 8) ** 2)); add(new THREE.LatheGeometry(pts, 28), color, at(x, y, z, 0, 0, rz), .15); add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p.x, p.y - .02)).reverse(), 28), '#8d8a86', at(x, y, z, 0, 0, rz)); };
  const wing = (z0, n, w, h, dir) => { for (let i = 0; i < n; i++) { const z = dir * (z0 + (i + .5) * w); box(.03, h, w * .965, '#141d3d', 0, 0, z, 1); for (let k = 1; k < 4; k++) box(.034, .014, w * .965, '#5b678f', 0, h * (k / 4 - .5), z); for (let k = 1; k < 4; k++) box(.034, h, .012, '#46527a', 0, 0, z + w * .965 * (k / 4 - .5)); box(.028, h * 1.012, .03, '#c9c4b8', 0, 0, z + w * .482); } rod(.03, z0, '#c9c4b8', 0, 0, dir * z0 / 2 * 1.1, Math.PI / 2); };
  return { box, rod, dish, wing, done(R) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.map(v => v / R), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aShine', new THREE.Float32BufferAttribute(shine, 1)); return g; } };
}
const MAKE = {
  ramses() { // after ESA's drawings of Ramses and its sister Hera: a dark cube, two long wings, one dish
    const m = build(); m.box(1.6, 1.6, 1.6, '#3b3a3d'); for (const [y, z] of [[.55, .55], [-.55, .55], [.55, -.55], [-.55, -.55]]) m.box(1.64, .1, .1, '#a39c8d', 0, y * 1.42, z * 1.42); m.box(.05, 1.3, 1.3, '#b08d4c', .81, 0, 0); m.wing(1.0, 3, 1.02, 1.35, 1); m.wing(1.0, 3, 1.02, 1.35, -1);
    m.dish(.56, '#e9e4da', 1.0, .1, 0, -Math.PI / 2); m.rod(.05, .3, '#77736c', .92, .1, 0, 0, 0, Math.PI / 2); m.box(.3, .22, .22, '#1b1b1d', -.9, .35, .3); m.box(.34, .3, .3, '#d8d2c4', -.88, -.3, -.25); m.rod(.07, .34, '#111', -1.0, .35, .3, 0, 0, Math.PI / 2); m.box(.36, .3, .2, '#c7a25c', 0, .9, .4); m.box(.36, .3, .2, '#c7a25c', 0, .9, -.4); return m.done(4.2);
  },
  apex() { // after NASA's drawings: a boxy gold and white body, a big dish toward the Sun, two square panels, the folded sampling arm underneath
    const m = build(); m.box(2.0, 2.1, 2.1, '#a8843f'); m.box(2.05, .5, 2.15, '#d6d0c2', 0, .82, 0); m.box(2.04, .16, 2.14, '#4b4742', 0, -.55, 0); m.box(.4, 1.3, 1.3, '#cfc8b8', -1.05, 0, 0); m.dish(1.05, '#efeae0', 1.35, 0, 0, -Math.PI / 2); m.rod(.09, .5, '#8d877b', 1.2, 0, 0, 0, 0, Math.PI / 2);
    m.wing(1.15, 1, 1.9, 2.1, 1); m.wing(1.15, 1, 1.9, 2.1, -1); m.rod(.05, 1.7, '#dcd6ca', -1.45, .5, .3, 0, 0, .25); m.rod(.05, 1.4, '#dcd6ca', -1.6, -.75, .3, 0, 0, -.5); m.rod(.17, .12, '#6c675f', -1.28, -1.4, .3); m.rod(.36, .5, '#e6e0d4', -1.4, -.1, -.45, 0, 0, Math.PI / 2); m.box(.32, .32, .5, '#26241f', -1.35, .55, -.4); return m.done(3.1);
  },
};
const VERT = /* glsl */`attribute vec3 aCol; attribute float aShine; varying vec3 vN, vC, vP; varying float vS; void main(){ vN = normal; vC = aCol; vS = aShine; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = /* glsl */`uniform vec3 uSun, uCam; uniform float uShade, uGlow; varying vec3 vN, vC, vP; varying float vS;
void main(){ vec3 n = normalize(vN), v = normalize(uCam - vP); if (dot(n, v) < 0.) n = -n; float d = max(dot(n, uSun), 0.), h = pow(max(dot(n, normalize(uSun + v)), 0.), 60.);
  vec3 c = vC * (.045 + 1.55 * d) + (vec3(.5, .62, 1.) * (vS * .10 + .015) * pow(1. - abs(dot(n, v)), 2.)) + vec3(1., .96, .88) * h * (.25 + 1.4 * vS) * step(.001, d) + vC * uGlow;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function dress(b) { // gives a spacecraft its shape and light in place of a ball with a map
  b.solid = MAKE[b.id](); const u = b.u; u.uGlow = { value: 0 }; b.mat = new THREE.ShaderMaterial({ uniforms: { uSun: u.uSun, uCam: u.uCam, uShade: u.uShade, uGlow: u.uGlow }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }); b.hasLow = true;
}
