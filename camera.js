// The camera: one finger turns, two pinch, a tap picks. Flights follow the smoothest path between two views,
// rising to take in both ends when they are far apart (van Wijk and Nuij, 2003).
import { THREE, spread, SUN_MAP, MOON_MAP, xlerp, smooth, clamp, lerp } from './world.js';
import { dot, unit, cross, TAU } from './orbits.js';
import { SHARP } from './data.js';
import { FINGERS } from './hands.js';

const FOV = 42, RHO = 1.15;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const mix3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
/** Part of the way from one direction to another, along the shortest arc. */
const slerp = (a, b, t) => { const c = clamp(dot(a, b), -1, 1), w = Math.acos(c), s = Math.sin(w); if (w < 1e-3) return unit(mix3(a, b, t)); if (s < 1e-5) return slerp(unit(a.map((x, i) => x + [1e-3, 2e-3, -1e-3][i])), b, t); return unit(a.map((x, i) => (x * Math.sin((1 - t) * w) + b[i] * Math.sin(t * w)) / s)); };
const near2 = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

export class Rig {
  constructor(canvas, world, near, on) {
    Object.assign(this, { canvas, world, near, on });
    this.dir = [1, 0, 0]; this.tilt = [0, 1, 0]; this.grip = 0; this.slow = 0; this.hold = null; this.spot = null; this.over = 0;
    this.cam = new THREE.PerspectiveCamera(FOV, 1, .1, 1e4);
    this.focus = world.by.sun; this.az = 1; this.el = .5; this.dist = 900; this.easy = 900;
    this.off = [0, 0, 0]; this.vaz = this.vel = 0; this.vz = 0; this.flight = null; this.shift = { x: 0, y: 0, tx: 0, ty: 0, w: 400, h: 600 }; this.room0 = 400;
    this.pull = 1; this.touched = 0; this.fingers = FINGERS;
  }
  // Where the camera stands, as a direction from the world it circles. Seen from the plane of the planets it is an angle round and an angle up.
  get az() { return Math.atan2(this.dir[2], this.dir[0]); } set az(a) { const c = Math.hypot(this.dir[0], this.dir[2]); this.dir = [c * Math.cos(a), this.dir[1], c * Math.sin(a)]; }
  get el() { return Math.asin(clamp(this.dir[1], -1, 1)); } set el(e) { const a = this.az; this.dir = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; }
  /** Height over the ground, as a share of the world's radius. */
  get high() { return this.dist / this.focus.r - this.land; }
  set high(h) { this.dist = this.focus.r * (this.land + h); }
  /** How far the ground straight below is from the middle, in radii: a little less than 1 toward flattened poles. */
  get land() { const b = this.focus; if (!b.axes || b.ob === 1) return 1; const s = dot(this.dir, b.axes[1]); return 1 / Math.sqrt(1 + s * s * (1 / (b.ob * b.ob) - 1)); }
  /** Turns the camera round the up axis, then up or down. */
  turn(a, e) {
    const R = this.tilt, lim = lerp(1.5, 1.566, this.grip), s = clamp(dot(this.dir, R), -1, 1), c = Math.sqrt(1 - s * s); if (c < 1e-6) { this.dir = unit(this.dir.map((x, i) => x + [1e-3, 2e-3, 1e-3][i])); return; }
    a /= lerp(1, Math.max(.05, c), this.grip); const H = this.dir.map((x, i) => (x - R[i] * s) / c), K = cross(R, H), t = clamp(Math.asin(s) + e, -lim, lim), C = Math.cos(a), S = Math.sin(a);
    this.dir = unit(H.map((x, i) => (x * C - K[i] * S) * Math.cos(t) + R[i] * Math.sin(t)));
  }
  /** Moves the camera over the ground toward a point on the screen, by a share of the way. */
  slide(x, y, share) {
    const s = this.shift, k = share * this.high * this.px(), dx = (x - this.w / 2 - s.x) * k, dy = (y - this.h / 2 - s.y) * k, X = unit(cross(this.tilt, this.dir)), Y = cross(this.dir, X);
    const m = Math.max(1, Math.hypot(dx, dy) / .2); this.dir = unit(this.dir.map((v, i) => v + (X[i] * dx - Y[i] * dy) / m));
  }

  // Sizes that matter around a body, near to far: its edge, its moons, its road round the Sun, the whole system.
  knots(b, s) {
    const w = this.world, r = xlerp(b.easyR, b.trueR, s), sun = v => spread(SUN_MAP, v, s);
    if (b.id === 'sun') return [r, sun(.387) * 4, sun(30) * 1.6, sun(52) * 1.8];
    // Close to a body, only its own size matters, so a change of scale leaves the view of it as it was.
    if (!b.parent) { const au = b.au || b.def.el[0]; return [r, r * 12, sun(au), sun(Math.max(60, au * 1.6))]; }
    const road = z => spread(MOON_MAP, b.def.a / b.parent.eq, z) * xlerp(b.parent.easyR, b.parent.trueR, z);
    return [r, r * Math.min(12, .8 * road(0) / b.easyR), road(s), sun(b.au || 1)];
  }
  level(d = this.dist, s = this.world.s, b = this.focus) {
    const k = this.knots(b, s), L = Math.log, x = L(d);
    for (let i = 0; i < 3; i++) if (x < L(k[i + 1]) || i === 2) return i + (x - L(k[i])) / (L(k[i + 1]) - L(k[i]));
  }
  at(level, s, b = this.focus) {
    const k = this.knots(b, s).map(Math.log), i = clamp(Math.floor(level), 0, 2); return Math.exp(k[i] + (k[i + 1] - k[i]) * (level - i));
  }

  /** 1 is beside a planet, 2 is as far from it as the Sun is; moons count from their planet. */
  reach() { const l = this.level(); return this.focus.parent ? l - 1 : l; }

  get narrow() { return Math.min(this.shift.w, this.shift.h); }
  px() { return 2 * Math.tan(FOV * Math.PI / 360) / this.h; } // drawn units to a pixel, one unit away
  fit(r, share) { return r / Math.sin(Math.atan(share * this.narrow / 2 * this.px())); }
  least(b = this.focus) {
    if (b === this.focus && b.id !== 'sun' && !b.def.shape && b.axes) return b.r * (this.land + this.near.floor(b, this.near.into(b, this.dir), this.px()));
    return Math.min(b.r, b.base * 1.02) * (b.def.shape ? 1.9 : 1.22);
  }
  /** The edge of the solar system view. Past it, everything shrinks toward one star, and from there the way leads out to the others. */
  edge() { return this.at(3, this.world.s, this.world.by.sun) * 2.6 * Math.max(1, 700 / this.narrow * .6); }
  most() { return this.edge() * (this.room || 1); }

  overview() { const s = this.world.s; return { az: this.az, el: this.w < this.h ? .74 : .42, dist: this.fit(spread(SUN_MAP, 30, s), this.w < this.h ? .98 : 1.7) }; }

  /** Picks an angle worth arriving at: sunlit from the side, rings open, and for a moon, its planet in the frame. */
  frame(b, close) {
    if (b.tail?.k > .1 && !close) { // a comet with tails is worth seeing whole: from the side, a little above its path
      const u = b.tail.u, A = [u.uOut.value.x, u.uOut.value.y, u.uOut.value.z], B = [u.uLag.value.x, u.uLag.value.y, u.uLag.value.z]; let N = unit(cross(A, B)); if (N[1] < 0) N = N.map(x => -x); const v = unit(N.map((x, i) => x + A[i] * .18 - B[i] * .42)), L = this.world.tailLength(b);
      return { az: Math.atan2(v[2], v[0]), el: clamp(Math.asin(v[1]), -1.35, 1.35), dist: this.fit(L * 1.15, .98) };
    }
    if (b.dock > .5) { // a spacecraft beside its asteroid: look past the one at the other, and at Earth behind them if it is there
      const h = b.host, away = p => unit(b.pos.map((x, i) => x - p.pos[i])), d = away(h), E = this.world.by.earth, e = (h.near || 0) > .5 ? away(E) : null, side = unit(cross(d, [0, 1, 0])), half = Math.atan(this.shift.w / 2 * this.px()), up = Math.atan(this.shift.h / 2 * this.px()), seen = Math.asin(clamp(h.r / Math.hypot(...b.pos.map((x, i) => x - h.pos[i])), 0, 1));
      let s = 1; if (e) s = dot(cross(d, [0, 1, 0]), e) > 0 ? -1 : 1; const a = Math.max(half * .5, Math.min(half * .62, seen * .9 + half * .2)) * s, v = unit(d.map((x, i) => x + side[i] * Math.tan(a) + (i === 1 ? Math.tan(up * .34) : 0)));
      return { az: Math.atan2(v[2], v[0]), el: clamp(Math.asin(v[1]), -1.35, 1.35), dist: this.fit(b.base, .34) };
    }
    if (b.id === 'sun') return { az: this.az + .5, el: .12, dist: this.fit(b.base, .66) };
    const L = b.sunward, base = Math.atan2(L[2], L[0]), P = b.axes[1], half = Math.atan(this.narrow / 2 * this.px());
    const share = b.ring && b.id === 'saturn' ? .44 : b.def.shape ? (b.small ? .46 : .56) : .70, dist = this.fit(b.base, share); let best = null;
    const mum = b.parent, to = mum && unit(mum.pos.map((x, i) => x - b.pos[i])), wide = mum && Math.atan2(mum.base, b.orbit || 1);
    for (let i = 0; i < 48; i++) for (const el of [-.32, -.14, .05, .2, .36]) {
      const az = base + i / 48 * TAU, v = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], c = dot(v, L);
      let q = -3.2 * (c - .64) ** 2 - .1 * Math.abs(near2(az - this.az)) - (c < .15 ? 2 : 0);
      if (b.ring) { const o = dot(v, P), up = dot(L, P); q -= 5 * (Math.abs(o) - .3) ** 2 + (o * up < 0 ? .9 : 0); } else if (!mum) q -= 1.2 * (el - .14) ** 2;
      if (b.def.seen) q -= 4 * (dot(v, P) - b.def.seen) ** 2; // turn the photographed half this way
      if (mum) { const a = Math.acos(clamp(-dot(v, to), -1, 1)), want = Math.min(wide * .75 + half * .75, wide + half * .5); q += .9 * Math.exp(-(((a - want) / (half * .5)) ** 2)) - (a < wide * .5 && wide < 1 ? .4 : 0); }
      if (!best || q > best.q) best = { q, az, el };
    }
    return { az: best.az, el: best.el, dist };
  }

  fly(b, view, quick) {
    const w = this.world, from = this.center(), d0 = this.dist; view ||= this.frame(b);
    const d1 = view.dist, daz = near2(view.az - this.az), gap = Math.hypot(...b.pos.map((x, i) => x - from[i]));
    this.vaz = this.vel = this.vz = 0; this.pull = 1; this.room0 = this.narrow; this.byHand = false; this.hold = null; this.near.dive = null;
    if (quick) { this.focus = b; this.off = [0, 0, 0]; this.az = view.az; this.el = view.el; this.dist = d1; this.flight = null; return; }
    const path = this.way(d0, d1, gap);
    this.flight = { t: 0, T: clamp(.9 + path.S * .42, 1.5, 4.6), path, from: this.focus, fromOff: this.off.slice(), az0: this.az, daz, el0: this.el, del: view.el - this.el, d1 };
    this.focus = b; this.off = [0, 0, 0];
  }
  /** Flies along the ground and up or down over the world being circled. aim() gives the way to face, in space; high the height to reach, as a share of the radius. */
  glide(aim, high, hold, quick) {
    const b = this.focus, h0 = Math.max(this.high, 1e-7), h1 = high, D = Math.acos(clamp(dot(this.dir, aim()), -1, 1)); this.halt(); this.pull = 1; this.off = [0, 0, 0]; this.byHand = false; this.hold = hold;
    if (quick) { this.dir = aim(); this.high = h1; this.flight = null; this.on.arrive(b); return; }
    const p = this.way(h0, h1, D); this.flight = { t: 0, T: clamp(1 + p.S * .62, 1.6, 7.5), path: p, aim, from: b, fromOff: [0, 0, 0], u: 0, h1 };
  }
  way(d0, d1, D) { // the smoothest path between two heights a distance D apart
    if (D < Math.max(d0, d1) * 1e-3) { const S = Math.abs(Math.log(d1 / d0)) / RHO; return { S: Math.max(S, .5), at: t => ({ u: t, d: d0 * Math.pow(d1 / d0, t) }) }; }
    const r2 = RHO * RHO, b0 = (d1 * d1 - d0 * d0 + r2 * r2 * D * D) / (2 * d0 * r2 * D), b1 = (d1 * d1 - d0 * d0 - r2 * r2 * D * D) / (2 * d1 * r2 * D);
    const a0 = -Math.asinh(b0), a1 = -Math.asinh(b1), S = (a1 - a0) / RHO; // asinh keeps its footing over a million-to-one zoom
    return { S, at: t => { const s = t * S, x = RHO * s + a0; return { u: clamp(d0 / (r2 * D) * (Math.cosh(a0) * Math.tanh(x) - Math.sinh(a0)), 0, 1), d: d0 * Math.cosh(a0) / Math.cosh(x) }; } };
  }
  /** The space for the picture changed: keep the world the same share of it. */
  refit() { if (this.flight) return; this.pull *= this.room0 / this.narrow; this.room0 = this.narrow; }
  /** Changes what the camera circles without moving the camera. */
  hand(b) { if (b === this.focus) return; const c = this.center(); this.focus = b; this.off = c.map((x, i) => x - b.pos[i]); this.on.focus(b, true); }

  center() {
    const f = this.flight, b = this.focus;
    if (!f) return b.pos.map((x, i) => x + this.off[i]);
    const u = f.now?.u ?? 0; return b.pos.map((x, i) => lerp(f.from.pos[i] + f.fromOff[i], x, u));
  }

  step(dt, still) {
    const w = this.world, f = this.flight, b = this.focus, sharp = SHARP[b.id];
    // Close by, the camera turns with the world, takes the world's own north as up, and time slows, so the ground holds still.
    const h = this.high, held = !!this.hold, inWay = f && !f.aim;
    const grip = b.id === 'sun' || inWay ? 0 : held ? 1 : sharp ? smooth(1.2, .5, h) : smooth(2.4, 1.4, h);
    if (this.was?.b === b && grip > 0 && !(f?.aim)) { const A = this.was.A, B = b.axes, q = [dot(this.dir, A[0]), dot(this.dir, A[1]), dot(this.dir, A[2])], to = [0, 1, 2].map(i => B[0][i] * q[0] + B[1][i] * q[1] + B[2][i] * q[2]); this.dir = unit(mix3(this.dir, to, grip)); }
    if (this.was?.b === b && !f && grip > .99) this.dist += (b.r - this.was.r) * (this.dist / this.was.r); // the ground may still be settling to its size
    this.was = { b, A: b.axes, r: b.r }; this.grip = grip;
    const want = grip > 0 && sharp ? unit(mix3([0, 1, 0], b.axes[1], grip)) : [0, 1, 0], k0 = dt ? 1 - Math.exp(-dt * 3.5) : 1;
    this.tilt = !f && grip === 1 && dot(this.tilt, want) > .99999 ? want : slerp(this.tilt, want, k0); this.slow += (Math.max(grip, held ? 1 : 0) - this.slow) * (dt ? 1 - Math.exp(-dt * 4) : 1);
    if (f?.aim) {
      f.t = Math.min(1, f.t + dt / f.T); const t = f.t * f.t * f.t * (f.t * (f.t * 6 - 15) + 10), p = f.path.at(t); this.dir = slerp(this.dir, f.aim(), f.u >= 1 ? 1 : clamp((p.u - f.u) / (1 - f.u), 0, 1)); f.u = p.u; this.high = p.d;
      if (f.t >= 1) { this.flight = null; this.dir = f.aim(); this.high = f.h1; this.on.arrive(b); }
    } else if (f) {
      f.t = Math.min(1, f.t + dt / f.T); const t = ease(f.t); f.now = f.path.at(t);
      this.dist = f.now.d; const e = f.el0 + f.del * t, a = f.az0 + f.daz * t; this.dir = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
      if (f.t >= 1) { this.flight = null; this.dist = f.d1; this.on.arrive(this.focus); }
    } else {
      const press = this.fingers.size;
      if (!press) { this.turn(this.vaz * dt, this.vel * dt); const k = Math.exp(-dt * 3.4); this.vaz *= k; this.vel *= k; }
      if (!press && Math.abs(this.vz) > 1e-4) { const k = Math.exp(this.vz * dt); this.zoom(k, ...(this.spot || [])); this.vz *= Math.exp(-dt * 7); } else this.spot = null;
      if (Math.abs(this.pull - 1) > .002) { const q = Math.pow(this.pull, 1 - Math.exp(-dt * 6)); this.dist *= lerp(1, q, smooth(.4, 1.5, h)); this.pull /= q; }
      const k = Math.exp(-dt * 3.2); this.off = this.off.map(x => Math.abs(x) < this.dist * 1e-5 ? 0 : x * k);
      if (!still && !press && performance.now() - this.touched > 5000) this.turn(dt * (b.id === 'sun' ? .010 : .006) * (1 - this.grip), 0);
      const low = this.least(), top = this.most();
      if (this.dist < low) { const g = b.r * this.land, a = this.dist - g; this.dist = dt && this.grip > .5 && a > b.r * 1e-5 ? g + a * Math.pow((low - g) / a, 1 - Math.exp(-dt * 7)) : low; } // rises gently when the ground below runs out of detail
      this.dist = Math.min(this.dist, top); this.over = Math.max(0, this.over - dt * .5);
    }
    if (this.el > 1.5 || this.el < -1.5) if (this.grip < .5) this.el = clamp(this.el, -1.5, 1.5);
    const s = this.shift, k = dt ? 1 - Math.exp(-dt * 6) : 1; s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
  }
  /** Keeps the view steady while the scale changes. */
  morph(s0, s1, d0) { return xlerp(d0, this.at(this.level(d0, s0), s1), 1); }

  apply() {
    const c = this.center(), d = this.dist, v = this.dir;
    this.cam.position.set(c[0] + d * v[0], c[1] + d * v[1], c[2] + d * v[2]);
    this.cam.up.set(...this.tilt); this.cam.lookAt(c[0], c[1], c[2]); this.cam.updateMatrixWorld();
  }
  lens(near) {
    const c = this.cam, low = this.high * this.focus.r * .3; c.near = this.flight && !this.flight.aim ? Math.max(near * .35, this.dist * 2e-3, 1e-4) : Math.max(Math.min(near * .35, Math.max(low, 1e-7)), 1e-7); c.far = Math.max(this.edge() * 3, this.dist * 3, 6000);
    c.aspect = this.w / this.h; c.setViewOffset(this.w, this.h, -this.shift.x, -this.shift.y, this.w, this.h);
  }
  size(w, h) { this.w = w; this.h = h; }

  zoom(k, x, y) { // k above 1 moves away; x and y say which spot to hold still
    if (this.flight) return; this.byHand = true; const w = this.world, b = this.focus; if (w.s > 0 && w.s < 1) return;
    const g = b.id === 'sun' ? 1 : smooth(.25, 2, this.high), low = this.least(), was = this.dist, r = b.r * this.land;
    if (x != null && this.grip > 0) this.slide(x, y, (1 - k) * this.grip);
    if (k < 1 && this.grip > .5) { // a place with pictures draws the camera in as it comes down
      const d = this.near.into(b, this.dir), c = this.near.closest(b, d, this.high * .5); if (c) this.dir = slerp(this.dir, this.near.out(b, c.site.dir), clamp((1 - k) * 1.6, 0, 1));
    }
    this.dist = clamp(this.dist + (k - 1) * (this.dist - r + r * g), Math.min(low, was), this.most());
    if (k > 1 && b.id === 'sun') { // the whole system is a place to stop: it takes a second pull to leave for the stars
      const E = this.edge(), t = performance.now(), fresh = t - (this.push || 0) > 260; this.push = t; if (was <= E * 1.0001 && this.dist > E && !(fresh && was > E * .985)) { this.dist = Math.max(was, E); this.vz = 0; this.on.wall?.(); }
    }
    if (k < 1 && this.dist <= low * 1.0005) { this.over += 1 - k; if (this.over > .5) { this.over = -1.5; this.on.past?.(b); } }
    const L = this.level();
    if (k > 1) { this.over = 0; if (this.hold && this.on.rise) this.on.rise(); if (b.parent && L > 2.15) this.hand(b.parent); else if (!b.parent && b.id !== 'sun' && L > (b.small ? 2.15 : 1.8)) this.hand(w.by.sun); }
  }
  aim(x, y, k) { // zooming in heads for whatever is under the fingers
    if (k >= 1 || this.flight) return; const b = this.on.under(x, y); if (b && b !== this.focus && (this.focus.id === 'sun' ? this.level() > 1 : this.level() > .9)) this.hand(b);
  }
  turnRate() { const g = this.grip, a = this.high * this.px(); return lerp(clamp(a * 1.25, .0004, .0062), a, g); }
  nudge() { this.touched = performance.now(); this.on.touch(); }

  // What the hands ask for.
  halt() { this.vaz = this.vel = this.vz = 0; }
  loose() { const m = Math.min(5, this.turnRate() * 1600); this.vaz = clamp(this.vaz, -m, m); this.vel = clamp(this.vel, -m, m); this.vz = clamp(this.vz, -5, 5); }
  pinch(k, x, y) {
    if (this.flight?.aim && Math.abs(k - 1) > .004) { this.flight = null; this.on.arrive(this.focus); } // a pinch takes over from a flight along the ground
    this.spot = null; this.aim(x, y, k); this.zoom(k, x, y);
  }
  drag(dx, dy, dt) {
    if (this.flight) return; const r = this.turnRate(); this.turn(dx * r, dy * r); if (!dt) { this.vaz = this.vel = 0; return; } // two fingers leave no spin behind
    this.vaz = lerp(this.vaz, dx * r / dt, .35); this.vel = lerp(this.vel, dy * r / dt, .35);
  }
}
