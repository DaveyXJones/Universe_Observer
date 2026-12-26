// How light runs round a black hole that does not spin. Lengths are in event-horizon radii, so the horizon is at 1.
// The bending is the same all the way round, so a ray depends only on its angle to the line to the middle. One table of rays, made on the spot, serves every dot on the screen.
// Along a ray, with u = 1 / distance and p the angle gone round the middle: (du/dp)^2 = 1/b^2 - u^2 + u^3, so u'' = -u + 1.5 u^2.
export const ROWS = 256, COLS = 256, TURNS = 3.4 * Math.PI, OUT = 0, IN = 1;
/** An observer: distance r, energy e (1: fell from far away), hovering when e*e = 1 - 1/r. */
export const observer = (r, e) => ({ r, e, p: Math.sqrt(Math.max(0, e * e - (1 - 1 / r))) });
/** The ray seen at an angle a from the line to the middle, followed back to where it came from. */
export const slope = (o, a) => { const s = Math.sin(a), m = Math.cos(a); return { u: 1 / o.r, v: (m * o.e - o.p) / (s * o.r), b: o.r * s / (o.e - o.p * m) }; };
/** Whether that ray comes from the hole itself. */
export function dark(o, a) { const { v, b } = slope(o, a), out = Math.sign(o.e - o.p * Math.cos(a)); if (out < 0) return true; const bc = 1.5 * Math.sqrt(3); if (o.r > 1.5) return v > 0 && b < bc; return !(v < 0 && b < bc); }
/** The angle that parts the dark from the bright. */
export function edge(o) {
  // At the edge b = 3*sqrt(3)/2: r sin a = bc (e - p cos a), so r sin a + bc p cos a = bc e.
  const bc = 1.5 * Math.sqrt(3), A = o.r, B = bc * o.p, C = bc * o.e, R = Math.hypot(A, B), base = Math.atan2(A, B), d = Math.acos(Math.min(1, C / R));
  // Two answers: outside 1.5 the smaller angle, inside it the larger one.
  return o.r > 1.5 ? base - d : base + d;
}
const pow3 = t => t * t * t;
/** Angle of row i: rows crowd toward the edge, where rays wind round and round. Half of them are inside the dark, half outside. */
export const angleOf = (i, half, ed) => { const t = (i + .5) / half; return ed + (Math.PI - ed) * pow3(t); };
/**
 * Fills the table. Each row is one ray outside the dark: u at even steps of p. Past its end (the sky) u is 0.
 * ends: for each row, the angle p at which it leaves for the sky.
 */
export function trace(o, tab, ends, inTab) {
  const ed = edge(o), dp = TURNS / (COLS - 1);
  const go = (a, row, T, E) => {
    let { u, v } = slope(o, a), p = 0, end = -1; const sub = 1, h = dp / sub; T[row * COLS] = u;
    for (let k = 1; k < COLS; k++) {
      if (end < 0) for (let s = 0; s < sub; s++) { // Runge and Kutta's fourth-order step
        const f = x => x * (1.5 * x - 1), k1u = v, k1v = f(u), k2u = v + h / 2 * k1v, k2v = f(u + h / 2 * k1u), k3u = v + h / 2 * k2v, k3v = f(u + h / 2 * k2u), k4u = v + h * k3v, k4v = f(u + h * k3u), u1 = u + h / 6 * (k1u + 2 * k2u + 2 * k3u + k4u), v1 = v + h / 6 * (k1v + 2 * k2v + 2 * k3v + k4v);
        if (u1 <= 0) { end = p + h * u / (u - u1); u = 0; v = v1; break; } if (u1 > 40) { end = 1e3; u = 40; break; } u = u1; v = v1; p += h;
      }
      T[row * COLS + k] = end < 0 ? u : end === 1e3 ? 40 : 0;
    }
    if (E) E[row] = end < 0 ? 1e3 : end;
  };
  for (let i = 0; i < ROWS; i++) go(angleOf(i, ROWS, ed), i, tab, ends);
  if (inTab) for (let i = 0; i < ROWS; i++) { const t = (i + .5) / ROWS; go(Math.max(1e-4, ed * (1 - pow3(t))), i, inTab, null); }
  return ed;
}
