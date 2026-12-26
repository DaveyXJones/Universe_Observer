// Fingers, mouse and wheel, turned into three wishes: turn, zoom and pick. Whatever is steering at the moment answers them.
import { clamp, lerp } from './world.js';

export const FINGERS = new Map();
export function hands(c, now) { // now() gives the rig in charge
  const F = FINGERS; let start = null, last = null, gapWas = 0, moved = 0, many = false, tapAt = 0, tapX = 0, tapY = 0;
  const mid = () => { const a = [...F.values()]; return a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) } : { ...a[0], d: 0 }; };
  c.addEventListener('pointerdown', e => {
    if (e.button > 0 || F.size > 1) return; const rig = now();
    try { c.setPointerCapture(e.pointerId); } catch { /* a finger already gone */ }
    F.set(e.pointerId, { x: e.clientX, y: e.clientY }); rig.nudge();
    if (F.size === 1) { start = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; many = false; rig.halt(); } else { many = true; gapWas = mid().d; }
    last = { ...mid(), t: performance.now() };
  });
  c.addEventListener('pointermove', e => {
    if (!F.has(e.pointerId)) return; F.set(e.pointerId, { x: e.clientX, y: e.clientY }); const rig = now();
    const m = mid(), t = performance.now(), dx = m.x - last.x, dy = m.y - last.y, dt = Math.max(1, t - last.t) / 1000; moved = Math.max(moved, Math.hypot(e.clientX - start.x, e.clientY - start.y));
    if (F.size > 1 && gapWas > 0 && m.d > 0) { const k = gapWas / m.d; rig.pinch(k ** 1.4, m.x, m.y); rig.vz = lerp(rig.vz, Math.log(k) / dt, .3); gapWas = m.d; }
    if (many || moved > 7) rig.drag(dx, dy, many ? 0 : dt);
    last = { ...m, t }; rig.touched = t;
  });
  const up = e => {
    if (!F.has(e.pointerId)) return; F.delete(e.pointerId); const t = performance.now(), rig = now(); rig.touched = t;
    if (F.size) { last = { ...mid(), t }; gapWas = 0; return; }
    if (last && t - last.t > 90) rig.halt(); rig.loose();
    if (e.type === 'pointerup' && !many && moved <= 9 && t - start.t < 500) {
      const twice = t - tapAt < 330 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 40; tapAt = twice ? 0 : t; tapX = e.clientX; tapY = e.clientY;
      rig.on.tap(e.clientX, e.clientY, twice);
    }
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { e.preventDefault(); const rig = now(); rig.nudge(); const k = Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1) * (e.ctrlKey ? .009 : .0016), -.5, .5)); rig.spot = [e.clientX, e.clientY]; rig.aim(e.clientX, e.clientY, k); rig.vz = clamp(rig.vz + Math.log(k) * 5, -9, 9); }, { passive: false });
  c.addEventListener('gesturestart', e => e.preventDefault()); c.addEventListener('contextmenu', e => e.preventDefault());
}
