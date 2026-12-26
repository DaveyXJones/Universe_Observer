// Where everything is. Vectors are ecliptic J2000 (x to the March equinox, z to ecliptic north) until toWorld().
export const RAD = Math.PI / 180, TAU = Math.PI * 2, AU_KM = 149597870.7, EARTH_KM = 6371.0084;
export const jd = ms => ms / 86400000 + 2440587.5;
const wrap = a => a - TAU * Math.floor(a / TAU);

const OB = 23.4392911 * RAD, cOb = Math.cos(OB), sOb = Math.sin(OB);
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const toWorld = v => [v[0], v[2], -v[1]]; // three.js has y up
/** Right ascension and declination (degrees, J2000 equator) to an ecliptic unit vector. */
export function fromRaDec(ra, dec) {
  const a = ra * RAD, d = dec * RAD, x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
  return [x, y * cOb + z * sOb, -y * sOb + z * cOb];
}

export function eccentric(M, e) {
  M = wrap(M + Math.PI) - Math.PI;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 8; i++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-10) break; }
  return E;
}

/** Orbital elements at a date. el: [a, e, I, L, long.peri, long.node] and rates a century; epoch is a Julian date. */
export function elementsAt(o, day) {
  const T = (day - (o.epoch || 2451545)) / 36525, v = o.el.map((x, i) => x + (o.rate[i] || 0) * T);
  const [a, e, I, L, peri, node] = v;
  return { a, e, I: I * RAD, node: node * RAD, w: (peri - node) * RAD, M: (L - peri) * RAD };
}
/** A point on an orbit from its eccentric anomaly, in units of el.a. */
export function onOrbit(k, E) {
  const x = k.a * (Math.cos(E) - k.e), y = k.a * Math.sqrt(1 - k.e * k.e) * Math.sin(E);
  const cw = Math.cos(k.w), sw = Math.sin(k.w), cn = Math.cos(k.node), sn = Math.sin(k.node), ci = Math.cos(k.I), si = Math.sin(k.I);
  return [(cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y, (cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y, sw * si * x + cw * si * y];
}
export function planetAt(o, day) {
  if (o.osc) return { v: smallAt(o.osc, day), turn: 0 };
  const k = elementsAt(o, day), E = eccentric(k.M, k.e);
  return { v: onOrbit(k, E), turn: wrap(E) / TAU };
}


/* ---------- comets and asteroids ---------- */
const GAUSS = .01720209895; // the Sun's pull, in AU and days
const clip = (x, m) => Math.max(-m, Math.min(m, x));
/** A place on any orbit, closed or open. k: [_, closest distance, e, tilt, node, angle to the closest point, date of the closest point]; pull is the square root of the mass at the middle. */
export function conicAt([, q, e, I, node, w, tp], day, pull = GAUSS) {
  const a = q / Math.abs(1 - e), n = pull / (a * Math.sqrt(a)); let M = n * (day - tp), x, y;
  if (e < 1) {
    M = wrap(M + Math.PI) - Math.PI; let E = e > .9 ? (Math.abs(M) < .1 ? Math.cbrt(6 * M) : M) : M + e * Math.sin(M); if (Math.abs(E) < Math.abs(M)) E = M;
    for (let i = 0; i < 40; i++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= clip(d, 1); if (Math.abs(d) < 1e-12) break; }
    x = a * (Math.cos(E) - e); y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  } else {
    let H = Math.asinh(M / e); for (let i = 0; i < 60; i++) { const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1); H -= clip(d, 1); if (Math.abs(d) < 1e-12) break; }
    x = a * (e - Math.cosh(H)); y = a * Math.sqrt(e * e - 1) * Math.sinh(H);
  }
  const cw = Math.cos(w * RAD), sw = Math.sin(w * RAD), cn = Math.cos(node * RAD), sn = Math.sin(node * RAD), ci = Math.cos(I * RAD), si = Math.sin(I * RAD);
  return [(cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y, (cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y, sw * si * x + cw * si * y];
}
/** Between two of the orbits on file, a comet slides smoothly from the one to the other. */
export function smallAt(osc, day) {
  let lo = 0, hi = osc.length - 1; if (day <= osc[0][0]) return conicAt(osc[0], day); if (day >= osc[hi][0]) return conicAt(osc[hi], day);
  while (hi - lo > 1) { const m = lo + hi >> 1; if (osc[m][0] <= day) lo = m; else hi = m; }
  const t = (day - osc[lo][0]) / (osc[hi][0] - osc[lo][0]), s = t * t * (3 - 2 * t), a = conicAt(osc[lo], day), b = conicAt(osc[hi], day); return a.map((x, i) => x + (b[i] - x) * s);
}
/** How fast it is going then, AU a day. */
export const paceAt = (osc, day) => { const a = smallAt(osc, day - .02), b = smallAt(osc, day + .02); return b.map((x, i) => (x - a[i]) / .04); };
/** The whole path that goes with a place and a speed: its closest point's direction, the direction of travel there, its width and e. */
export function pathOf(r, v) {
  const gm = GAUSS * GAUSS, R = len(r), h = cross(r, v), H = len(h), ev = add(cross(v, h).map(x => x / gm), r, -1 / R), e = len(ev), P = unit(ev), Q = unit(cross(h, P)); const p = H * H / gm;
  return { P, Q, p, e, n: h.map(x => x / H), nu: Math.atan2(dot(r, Q), dot(r, P)), at: nu => { const d = p / (1 + e * Math.cos(nu)), c = d * Math.cos(nu), s = d * Math.sin(nu); return [0, 1, 2].map(i => P[i] * c + Q[i] * s); } };
}

/** The Moon, kilometres from Earth: the largest terms of the standard lunar series, good to about a third of a degree. */
export function moonAt(day) {
  const d = day - 2451545, s = x => Math.sin(x * RAD), c = x => Math.cos(x * RAD);
  const L = 218.316 + 13.176396 * d, M = 134.963 + 13.064993 * d, F = 93.272 + 13.22935 * d, D = 297.85 + 12.190749 * d, S = 357.529 + 0.98560028 * d;
  const lon = L + 6.289 * s(M) + 1.274 * s(2 * D - M) + 0.658 * s(2 * D) + 0.214 * s(2 * M) - 0.186 * s(S) - 0.114 * s(2 * F);
  const lat = 5.128 * s(F) + 0.281 * s(M + F) + 0.278 * s(M - F) + 0.173 * s(2 * D - F);
  const r = 385001 - 20905 * c(M) - 3699 * c(2 * D - M) - 2956 * c(2 * D) - 570 * c(2 * M);
  // The series counts longitude from the equinox of the date; J2000's is a little behind it.
  const l = lon - 0.0000382 * d;
  return [r * c(lat) * c(l), r * c(lat) * s(l), r * s(lat)];
}

/** Other moons: a circle of the right size, period and tilt, set by where JPL Horizons had the moon on 25 Dec 2026. */
export function circleAt(o, day) {
  const a = TAU * (day - 2461399.5) / o.period, c = Math.cos(a), s = Math.sin(a);
  return [0, 1, 2].map(i => o.a * (o.x[i] * c + o.y[i] * s));
}
/** Turns a normal and a starting direction into the circle's two axes. */
export function circleFrom(pos, normal) {
  const n = unit(normal), x = unit(add(pos, n, -dot(pos, n)));
  return { x, y: cross(n, x), n };
}

/** North pole and prime meridian of a turning body: the axes of its map, in ecliptic coordinates. */
export function axes(spin, day, extra = 0) {
  const P = fromRaDec(spin.ra, spin.dec), Q = fromRaDec(spin.ra + 90, 0), R = cross(P, Q);
  const W = (spin.w + spin.rate * (day - 2451545)) * RAD + extra;
  return { P, Q, R, W: wrap(W) };
}
