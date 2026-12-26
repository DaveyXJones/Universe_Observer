// Close to the ground: sharper squares of map under the camera, and real pictures laid where the real places are.
import { THREE, smooth, clamp, texture, forget } from './world.js';
import { SITES, SOFT } from './places.js';
import { SHARP } from './data.js';
import { SITE_VERT, SITE_FRAG } from './shaders.js';
import { dot, unit, cross } from './orbits.js';

const RAD = Math.PI / 180, V3 = THREE.Vector3;
/** Which way a place lies from the middle of its world, in the world's own frame. */
export const toward = (lat, lon) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), Math.sin(lat * RAD), -c * Math.sin(lon * RAD)]; };
export const siteBy = Object.fromEntries(SITES.map(s => [s.id, s]));
export const sitesOf = {}; for (const s of SITES) { (sitesOf[s.world] ||= []).push(s); s.dir = toward(s.lat, s.lon); }
const EARTH_GAIN = 1.95; // pictures of Earth come from another satellite than its map, already bright

const sheet = u => new THREE.ShaderMaterial({ uniforms: u, vertexShader: SITE_VERT, fragmentShader: SITE_FRAG, transparent: true, depthTest: false, depthWrite: false });

export class Near {
  constructor(world, gl) { this.world = world; this.gl = gl; this.tiles = [0, 1, 2, 3].map(slot => ({ slot, key: null })); this.queue = []; this.dive = null; this.at = 0; this.blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.blank.needsUpdate = true; this.keep(world.scene); }
  /** One sheet that never shows. It has the pictures' program ready before the first landing, and keeps it, so nothing halts on the way down. */
  keep(scene) { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['aUp', 3], ['uv', 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n * 3), n)); const m = new THREE.Mesh(g, sheet({ tMap: { value: this.blank }, uA: { value: 0 }, uTone: { value: 1 }, uEven: { value: 0 }, uExpo: { value: 1 }, uGain: { value: 1 }, uSun: { value: new V3(0, 1, 0) }, uCam: { value: new V3(0, 2, 0) } })); m.visible = false; scene.add(m); }

  // Worlds are a little flat at the poles. A place at latitude f sits where the map puts it on that flattened ball, so directions are bent to match.
  /** Where a place stands from the middle of its world, in space, in radii. */
  spot(b, d) { const A = b.axes, y = d[1] * b.ob; return [0, 1, 2].map(i => A[0][i] * d[0] + A[1][i] * y + A[2][i] * d[2]); }
  out(b, d) { return unit(this.spot(b, d)); }
  into(b, v) { const A = b.axes; return unit([dot(v, A[0]), dot(v, A[1]) / b.ob, dot(v, A[2])]); }

  /** How soft the map is over a spot: 0 where a spacecraft came close, up to 3 where none did. */
  soft(b, d) {
    const m = SOFT[b.id]; if (!m) return 0; const x = (Math.atan2(-d[2], d[0]) / RAD + 180) / 10 - .5, y = clamp((90 - Math.asin(clamp(d[1], -1, 1)) / RAD) / 10 - .5, 0, 17), i = Math.floor(x), j = Math.min(16, Math.floor(y)), u = x - i, v = y - j;
    const at = (c, r) => +m[r * 36 + (c + 36) % 36]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  }
  /** The lowest the camera may go over a spot, as a share of the world's radius: down to the ground at the places with pictures, higher where only the map is left. */
  floor(b, d, px) {
    const wide = SHARP[b.id], own = b.def.shape ? .9 : wide ? Math.min(.85, (wide > 1600 ? .19 : .26) * 1.6 ** this.soft(b, d)) : clamp(2 * Math.PI / (b.u.uTexel.value > 1 / 1500 ? 1024 : 1 / b.u.uTexel.value) / (px * (b.look.gas ? 6 : 4)), .22, 1.1);
    let low = own;
    for (const s of sitesOf[b.id] || []) {
      const c = dot(d, s.dir); if (c < .8) continue; const w = s.lv[s.lv.length - 1][0] / b.eq, gap = Math.sqrt(Math.max(0, 2 - 2 * c));
      const h = Math.max(.85 * w, 1.6 * gap); if (h < low) low = h;
    }
    return low;
  }
  /** The place nearest the middle of the view, if one is on the screen. */
  closest(b, d, reach) {
    let best = null, gap = reach;
    for (const s of sitesOf[b.id] || []) { const g = Math.sqrt(Math.max(0, 2 - 2 * dot(d, s.dir))); if (g < gap) { gap = g; best = s; } }
    return best && { site: best, gap };
  }

  patch(s, k) { // one picture of a place, as a small curved sheet
    const b = this.world.by[s.world], [km] = s.lv[k], w = km / b.eq, n = w > .02 ? 28 : 6, c = s.dir, pos = [], uv = [], up = [], idx = [];
    const E = unit(cross([0, 1, 0], c)), N = cross(c, E);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = (i / n - .5) * w, y = (j / n - .5) * w, a = Math.hypot(x, y), sa = a > 1e-12 ? Math.sin(a) / a : 1, dn = -2 * Math.sin(a / 2) ** 2;
      const p = [0, 1, 2].map(q => c[q] * dn + sa * (x * E[q] + y * N[q])); pos.push(...p); up.push(...p.map((v, q) => v + c[q])); uv.push(i / n, j / n);
      if (i < n && j < n) { const o = j * (n + 1) + i; idx.push(o, o + 1, o + n + 2, o, o + n + 2, o + n + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aUp', new THREE.Float32BufferAttribute(up, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const U = b.u, u = { tMap: { value: null }, uA: { value: 0 }, uTone: { value: Math.pow(s.lv[k][1], 2.2) }, uEven: U.uEven, uExpo: U.uExpo, uGain: b.id === 'earth' ? { value: EARTH_GAIN } : U.uGain, uSun: U.uSun, uCam: U.uCam };
    const m = new THREE.Mesh(g, sheet(u));
    m.frustumCulled = false; m.renderOrder = 1.2 + k * .01; m.visible = false; b.group.add(m); return { mesh: m, u, url: `n/${s.id}-${k}.webp`, state: 0 };
  }

  /** Once a frame. b: the world beside the camera; d: the camera's direction in that world's frame; h: its height, as a share of the radius. */
  step(b, d, h, dt, calm) {
    const old = this.b; if (old && old !== b) this.leave(old); this.b = b; const U = b.u, wide = SHARP[b.id];
    if (wide) { U.uEven.value = smooth(.9, .22, h / 1.6 ** this.soft(b, d)); U.uSky.value = smooth(.22, .6, h); }
    // Squares of the sharpest map, nearest first.
    if (wide && h < .95 && b.hasLow) {
      const lat = Math.asin(clamp(d[1], -1, 1)) / RAD, lon = Math.atan2(-d[2], d[0]) / RAD, want = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
        const y = clamp(lat, 45 - r * 45, 90 - r * 45), mid = -157.5 + c * 45; let g = ((lon - mid + 540) % 360) - 180; const x = Math.max(0, Math.abs(g) - 22.5), e = toward(y, lon + Math.sign(-g) * x);
        want.push([1 - dot(d, e) + (this.tiles.some(t => t.key === `${b.id}-${c}${r}`) ? -.004 : 0), c, r]);
      }
      want.sort((p, q) => p[0] - q[0]); const keep = new Set(want.slice(0, 4).map(w => `${b.id}-${w[1]}${w[2]}`));
      for (const t of this.tiles) if (t.key) { t.going = !keep.has(t.key); if (t.going && !t.tex) this.drop(t); }
      for (const [, c, r] of want.slice(0, 4)) { const key = `${b.id}-${c}${r}`; if (this.tiles.some(t => t.key === key)) continue; const t = this.tiles.find(t => !t.key); if (t) this.fetch(t, key, c, r, b); }
    } else if (h > 1.3) for (const t of this.tiles) if (t.key) this.drop(t);
    for (const t of this.tiles) if (t.tex) { t.a = clamp(t.a + (t.going ? -dt * 3 : dt * 2.2), 0, 1); if (t.going && !t.a) { this.drop(t); continue; } if (wide) U.uN.value[t.slot].z = t.a * t.a * (3 - 2 * t.a); }

    // Pictures of places.
    let shown = null, expo = 0, mix = 0, pulls = 0, reach = 0;
    for (const s of sitesOf[b.id] || []) {
      const c = dot(d, s.dir), gap = Math.sqrt(Math.max(0, 2 - 2 * c)), w0 = s.lv[0][0] / b.eq, mine = this.dive === s;
      const close = mine || (c > .3 && gap < w0 * .6 + h * .7);
      if (!close && !s.sheets) continue; s.sheets ||= [];
      s.lv.forEach((lv, k) => {
        const w = lv[0] / b.eq, want = close && (mine || (h < Math.min(3.8 * w, .9) && gap < w + h * .8)), sh = s.sheets[k];
        if (want && !sh) { const n = s.sheets[k] = this.patch(s, k); this.bring(n.url, k, t => { if (s.sheets?.[k] !== n) { t.dispose(); return; } n.u.tMap.value = t; n.state = 1; }, { wrap: false, aniso: 4 }); }
        else if (sh && !want && (!close || h > 7 * w || gap > 3 * w + h)) { this.shed(sh, b); s.sheets[k] = null; }
        if (sh?.state) {
          const see = h < Math.min(4.2 * w, 1.1); sh.see = clamp((sh.see || 0) + (see ? dt * 2.4 : -dt * 3), 0, 1); sh.u.uA.value = smooth(0, 1, sh.see); sh.mesh.visible = sh.see > 0;
          if (sh.mesh.visible) { sh.mesh.scale.set(b.r, b.r * b.ob, b.r); sh.mesh.position.set(s.dir[0] * b.r, s.dir[1] * b.r * b.ob, s.dir[2] * b.r); }
          if (sh.see > .5 && gap < w * .5 && w > .35 * h && (!shown || w <= shown.w)) shown = { site: s, k, w }; // where two places overlap, the sharper picture is the one on top
        }
      });
      if (s.sheets.every(x => !x) && !close) { s.sheets = null; continue; }
      // Dark ground is brightened, bright ground toned down, as an eye would do on the way.
      const near = smooth(w0, .4 * w0, gap); if (near > 0 && b.id !== 'earth') {
        const L = Math.log(h), F = s.lv.map(l => 1.9 * Math.log(112 / l[2])), X = s.lv.map(l => Math.log(1.3 * l[0] / b.eq)); let e;
        if (L >= X[0]) e = F[0] * smooth(Math.log(4.5 * w0), X[0], L); else { e = F[F.length - 1]; for (let k = 1; k < X.length; k++) if (L >= X[k]) { e = F[k] + (F[k - 1] - F[k]) * (L - X[k]) / (X[k - 1] - X[k]); break; } }
        const pull = near / (gap * gap + h * h * .1); mix += pull * e; pulls += pull; reach = Math.max(reach, near); // two places side by side share it, the nearer one more
      }
    }
    if (pulls) expo = mix / pulls * reach;
    U.uExpo.value = b.id === 'earth' ? 1 - .36 * U.uEven.value : Math.exp(expo); this.shown = shown;
    if (this.queue.length && calm !== false && (this.at += dt) > .12) { this.at = 0; this.queue.shift()(); }
  }
  /** Loads a picture, then hands it to the graphics card in turn, one at a time, so the view never stutters. */
  bring(url, rank, then, opt) {
    const got = texture(url, opt); forget(url); // each asker gets its own copy, since each throws its own away
    got.then(t => { const job = () => { this.gl.initTexture(t); then(t); }; job.rank = rank; this.queue.push(job); this.queue.sort((a, b) => a.rank - b.rank); }).catch(() => {});
  }
  fetch(t, key, c, r, b) {
    t.key = key; t.a = 0; t.going = false; t.world = b;
    this.bring(`n/${key}.webp`, 5, x => { if (t.key !== key) { x.dispose(); return; } t.tex = x; b.u['tN' + t.slot].value = x; b.u.uN.value[t.slot].set(c, r, 0, 0); }, { wrap: false });
  }
  drop(t) { const U = t.world.u; U.uN.value[t.slot].set(-9, -9, 0, 0); U['tN' + t.slot].value = this.blank; t.tex?.dispose(); t.tex = null; t.key = null; }
  shed(sh, b) { b.group.remove(sh.mesh); sh.mesh.geometry.dispose(); sh.mesh.material.dispose(); sh.u.tMap.value?.dispose(); }
  leave(b) {
    for (const t of this.tiles) if (t.key) this.drop(t);
    for (const s of sitesOf[b.id] || []) if (s.sheets) { s.sheets.forEach(x => x && this.shed(x, b)); s.sheets = null; }
    b.u.uEven.value = 0; b.u.uExpo.value = 1; b.u.uSky.value = 1; this.shown = null;
  }
}
