// The sums behind Slingshot: a probe pulled by the Sun and all eight planets at once, with the planets where NASA's orbit data puts them.
// Flat: heights above Earth's orbit are left out. Units: the distance from Earth to the Sun (AU), days.
import { BODIES } from './data.js';
import * as O from './orbits.js';
export const AU_KM = 149597870.7, AU_MI = 92955807.3, MPH = AU_MI / 24; // one AU a day in miles an hour
export const GM_SUN = 2.9591220828559e-4;
const GM = { mercury: 22031.868551, venus: 324858.592, earth: 403503.235502, mars: 42828.375816, jupiter: 126712764.1, saturn: 37940584.8418, uranus: 5794556.4, neptune: 6836527.10058 }, UNIT = 86400 ** 2 / AU_KM ** 3; // km3/s2, planet with its moons
export const WORLDS = Object.keys(GM).map(id => { const def = BODIES.find(b => b.id === id); return { id, def, gm: GM[id] * UNIT, r: def.km / AU_KM, name: def.name, color: def.color }; }), at = Object.fromEntries(WORLDS.map((w, i) => [w.id, i]));
/** Planet places between two days, worked out once and read off quickly after that. */
export class Sky {
  constructor(from, to) {
    this.from = from; this.to = to; this.t = WORLDS.map((w, i) => { const h = [1, 2, 3, 5, 20, 30, 40, 40][i], n = Math.ceil((to - from) / h) + 3, p = new Float64Array(n * 4); for (let k = 0; k < n; k++) { const d = from + (k - 1) * h, a = O.planetAt(w.def, d).v, b = O.planetAt(w.def, d - .05).v, c = O.planetAt(w.def, d + .05).v; p[k * 4] = a[0]; p[k * 4 + 1] = a[1]; p[k * 4 + 2] = (c[0] - b[0]) / .1; p[k * 4 + 3] = (c[1] - b[1]) / .1; } return { h, p, n }; }); this.o = new Float64Array(4);
  }
  /** x, y and speed of planet i on a day. The same array comes back every time. */
  where(i, day) {
    const { h, p, n } = this.t[i], f = (day - this.from) / h + 1, k = Math.max(0, Math.min(n - 2, Math.floor(f))), s = f - k, a = k * 4, b = a + 4, s2 = s * s, s3 = s2 * s, A = 2 * s3 - 3 * s2 + 1, B = s3 - 2 * s2 + s, C = -2 * s3 + 3 * s2, D = s3 - s2, o = this.o;
    o[0] = A * p[a] + B * h * p[a + 2] + C * p[b] + D * h * p[b + 2]; o[1] = A * p[a + 1] + B * h * p[a + 3] + C * p[b + 1] + D * h * p[b + 3];
    const a1 = 6 * s2 - 6 * s, b1 = 3 * s2 - 4 * s + 1, d1 = 3 * s2 - 2 * s; o[2] = (a1 * (p[a] - p[b])) / h + b1 * p[a + 2] + d1 * p[b + 2]; o[3] = (a1 * (p[a + 1] - p[b + 1])) / h + b1 * p[a + 3] + d1 * p[b + 3]; return o;
  }
}
/**
 * Flies a probe from s = [x, y, vx, vy] on day t until a day, a crash, or stop() says so. mute: a planet that doesn't pull (Earth just after leaving it).
 * Returns the path as numbers in fives: day, x, y, vx, vy; and how near it came to each planet.
 */
export function fly(sky, t, s, end, { mute = -1, quiet = -1, stop, every = 0 } = {}) {
  let [x, y, u, v] = s; const path = [t, x, y, u, v], near = WORLDS.map(() => ({ d: Infinity, t, i: 0 })), P = new Float64Array(3), n = WORLDS.length; let hit = null, steps = 0, scale = 0, last = t;
  const pull = (day, X, Y) => { const r2 = X * X + Y * Y, r = Math.sqrt(r2), k = -GM_SUN / (r2 * r); let ax = X * k, ay = Y * k, q = r2 * r / GM_SUN; for (let i = 0; i < n; i++) { const o = sky.where(i, day), dx = o[0] - X, dy = o[1] - Y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2); if (first) { P[0] = d; const c = near[i]; if (d < c.d) { c.d = d; c.t = day; c.i = path.length / 5 - 1; } if (d < WORLDS[i].r && i !== mute && i !== quiet) hit = i; } if (i === mute || i === quiet) continue; const g = WORLDS[i].gm / (d2 * d); ax += dx * g; ay += dy * g; const w = d2 * d / WORLDS[i].gm; if (w < q) q = w; } P[1] = ax; P[2] = ay; if (first) scale = q; };
  let first = true; pull(t, x, y);
  while (t < end && !hit && hit !== 0 && steps++ < 20000) {
    const h = Math.min(end - t, 12, .028 * Math.sqrt(scale)); let a1 = P[1], b1 = P[2]; first = false;
    pull(t + h / 2, x + u * h / 2, y + v * h / 2); const u2 = u + a1 * h / 2, v2 = v + b1 * h / 2, a2 = P[1], b2 = P[2];
    pull(t + h / 2, x + u2 * h / 2, y + v2 * h / 2); const u3 = u + a2 * h / 2, v3 = v + b2 * h / 2, a3 = P[1], b3 = P[2];
    pull(t + h, x + u3 * h, y + v3 * h); const u4 = u + a3 * h, v4 = v + b3 * h, a4 = P[1], b4 = P[2];
    x += h / 6 * (u + 2 * u2 + 2 * u3 + u4); y += h / 6 * (v + 2 * v2 + 2 * v3 + v4); u += h / 6 * (a1 + 2 * a2 + 2 * a3 + a4); v += h / 6 * (b1 + 2 * b2 + 2 * b3 + b4); t += h; path.push(t, x, y, u, v); first = true; pull(t, x, y); if (stop && stop(t, x, y, u, v, near)) break;
  }
  return { path, near, hit: hit === null ? null : hit, end: [t, x, y, u, v], steps };
}

/* ---------- the flight plan ---------- */
export const EARTH = at.earth, KMS = AU_KM / 86400; // one AU a day in km a second
const TAU = Math.PI * 2, wrap = a => a - TAU * Math.round(a / TAU);
export const JD = s => Date.parse(s) / 864e5 + 2440587.5;
/** A probe just free of Earth: Earth's own speed plus the rocket's push. */
export function leave(sky, day, push, ang) { const e = sky.where(EARTH, day); return [e[0], e[1], e[2] + push * Math.cos(ang), e[3] + push * Math.sin(ang)]; }
/** The state part-way along a path. */
export function along(path, t) {
  let a = 0, b = path.length / 5 - 1; if (t <= path[0]) return path.slice(0, 5); if (t >= path[b * 5]) return path.slice(b * 5); while (b - a > 1) { const m = (a + b) >> 1; path[m * 5] <= t ? a = m : b = m; }
  const p = a * 5, q = b * 5, h = path[q] - path[p], s = (t - path[p]) / h, s2 = s * s, s3 = s2 * s, A = 2 * s3 - 3 * s2 + 1, B = (s3 - 2 * s2 + s) * h, C = 3 * s2 - 2 * s3, D = (s3 - s2) * h, o = [t];
  for (let i = 1; i < 3; i++) o.push(A * path[p + i] + B * path[p + i + 2] + C * path[q + i] + D * path[q + i + 2]); for (let i = 3; i < 5; i++) o.push(path[p + i] + (path[q + i] - path[p + i]) * s); return o;
}
/** How a path passes a planet: nearest moment, how far off, and the speed past it. Looks between two days; takes the first pass closer than reach, or else the closest of all. */
export function meet(sky, path, i, { from = -Infinity, reach = 0 } = {}) {
  let best = null, was = Infinity, fell = false; const n = path.length / 5; const look = k => { let t = path[k * 5]; for (let j = 0; j < 4; j++) { const s = along(path, t), o = sky.where(i, t), x = s[1] - o[0], y = s[2] - o[1], u = s[3] - o[2], v = s[4] - o[3], dt = -(x * u + y * v) / (u * u + v * v), lo = path[Math.max(0, k - 1) * 5], hi = path[Math.min(n - 1, k + 1) * 5]; t = Math.max(lo, Math.min(hi, t + dt)); } const s = along(path, t), o = sky.where(i, t); return { t, x: s[1] - o[0], y: s[2] - o[1], u: s[3] - o[2], v: s[4] - o[3], d: Math.hypot(s[1] - o[0], s[2] - o[1]) }; };
  for (let k = 0; k < n; k++) { const t = path[k * 5]; if (t < from) continue; const o = sky.where(i, t), d = Math.hypot(path[k * 5 + 1] - o[0], path[k * 5 + 2] - o[1]); if (d > was && fell) { const m = look(k - 1); if (!best || m.d < best.d) best = m; if (m.d < reach) return m; } fell = d < was; was = d; }
  const m = look(n - 1); if (!best || m.d < best.d) best = m; return best;
}
/** Where and when a path first gets to a planet's own road round the Sun, and how early (+) or late (-) that is, in days. */
export function road(sky, path, i, from = -Infinity) {
  const w = WORLDS[i], T = w.def.year * 365.25; let was = 0;
  const gap = (t, x, y) => { let q = t; const L = Math.atan2(y, x); for (let j = 0; j < 5; j++) { const o = sky.where(i, q), l = Math.atan2(o[1], o[0]), r2 = o[0] * o[0] + o[1] * o[1], rate = (o[0] * o[3] - o[1] * o[2]) / r2; q += Math.max(-T / 6, Math.min(T / 6, wrap(L - l) / rate)); if (q < sky.from) q = sky.from; if (q > sky.to) q = sky.to; } const o = sky.where(i, q); return { r: Math.hypot(o[0], o[1]), late: t - q }; };
  for (let k = 0; k < path.length / 5; k++) { const p = k * 5, t = path[p]; if (t < from) continue; const x = path[p + 1], y = path[p + 2], r = Math.hypot(x, y), g = gap(t, x, y), side = Math.sign(r - g.r); if (was && side !== was) { let a = path[p - 5], b = t; for (let j = 0; j < 20; j++) { const m = (a + b) / 2, s = along(path, m), z = gap(m, s[1], s[2]); Math.sign(Math.hypot(s[1], s[2]) - z.r) === was ? a = m : b = m; } const s = along(path, b), z = gap(b, s[1], s[2]); return { t: b, x: s[1], y: s[2], late: z.late }; } was = side; }
  return null;
}
/**
 * Lines a probe up for a pass. From a state on the way to planet i it works out the small push that puts it on any aim point,
 * and returns fly-by-aim: b is the aim, sideways from the planet's middle, as if the planet had no pull.
 */
export function lineUp(sky, s0, i, m, end) {
  const [t0, ...s] = s0, to = (dv, q) => { const f = fly(sky, t0, [s[0], s[1], s[2] + dv[0], s[3] + dv[1]], m.t, { mute: EARTH, quiet: i }), e = f.end, o = sky.where(i, m.t); return [e[1] - o[0], e[2] - o[1], e[3] - o[2], e[4] - o[3]]; };
  const e = 1e-5, p0 = to([0, 0]), px = to([e, 0]), py = to([0, e]), J = [(px[0] - p0[0]) / e, (py[0] - p0[0]) / e, (px[1] - p0[1]) / e, (py[1] - p0[1]) / e], det = J[0] * J[3] - J[1] * J[2], inv = (x, y) => [(J[3] * x - J[1] * y) / det, (J[0] * y - J[2] * x) / det];
  let c = inv(-p0[0], -p0[1]); for (let k = 0; k < 3; k++) { const q = to(c), z = inv(-q[0], -q[1]); c = [c[0] + z[0], c[1] + z[1]]; } const q = to(c), v = Math.hypot(q[2], q[3]), n = [-q[3] / v, q[2] / v]; // n points left of the way it is going
  const W = WORLDS[i], crash = W.r * Math.sqrt(1 + 2 * W.gm / (W.r * v * v)), o = sky.where(i, m.t), ahead = Math.sign(n[0] * o[2] + n[1] * o[3]);
  return { i, t: m.t, t0, s0, v, n, u: [q[2] / v, q[3] / v], crash, ahead, nudge: Math.hypot(...c), planet: [o[2], o[3]], aimFor: r => r * Math.sqrt(1 + 2 * W.gm / (r * v * v)), push(b) { const d = inv(n[0] * b, n[1] * b); return [s[0], s[1], s[2] + c[0] + d[0], s[3] + c[1] + d[1]]; }, fly(b, till = end) { return fly(sky, t0, this.push(b), till, { mute: EARTH }); } };
}
/** Fast enough never to come back? Above zero means yes. */
export const spare = s => (s[3] * s[3] + s[4] * s[4]) / 2 - GM_SUN / Math.hypot(s[1], s[2]);
export const speed = s => Math.hypot(s[3], s[4]);
