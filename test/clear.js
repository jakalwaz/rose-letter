// Checks that nothing stands between the reader and a page: straight lines from the eye to the petal, against every other petal.
import { MOVING, petal, PETALS, READ } from '../site/js/rose.js';
import { STOPS, camera } from '../site/js/camera.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function hits(from, way, [a, b, c]) {
  const e = sub(b, a), f = sub(c, a), h = cross(way, f), d = dot(e, h);
  if (Math.abs(d) < 1e-9) return false;
  const s = sub(from, a), u = dot(s, h) / d, q = cross(s, e), v = dot(way, q) / d, t = dot(f, q) / d;
  return u >= 0 && v >= 0 && u + v <= 1 && t > 0.03 && t < 1;
}
export function gridOf(id) { const part = MOVING[id], g = part.points(1); return { ...part, at: (a, b) => { const o = (b * (part.nu + 1) + a) * 3; return [g[o], g[o + 1], g[o + 2]]; } }; }
const others = MOVING.slice(PETALS - 24, PETALS).map((p) => {
  const g = gridOf(p.id), out = [];
  for (let b = 0; b < g.nv; b += 2) for (let a = 0; a < g.nu; a += 2) { const q = [g.at(a, b), g.at(a + 2, b), g.at(a, b + 2), g.at(a + 2, b + 2)]; out.push([q[0], q[1], q[2]], [q[2], q[1], q[3]]); }
  return { id: p.id, faces: out };
});
// How far along the petal, at share s of its half width, the view first becomes clear.
export function clearFrom(stop, s, aspect = 0.5) {
  const g = gridOf(stop.id), { eye } = camera(1, stop.yaw, 0, aspect), a = Math.round(((s + 1) / 2) * g.nu);
  let first = 1;
  for (let b = g.nv - 1; b > 0; b--) {
    const p = g.at(a, b), way = sub(eye, p);
    if (others.some((o) => o.id !== stop.id && o.faces.some((f) => hits(p, way, f)))) break;
    first = b / g.nv;
  }
  return first;
}
if (process.argv[1]?.endsWith('clear.js')) for (const stop of STOPS) console.log(stop.id - PETALS + READ, stop.yaw.toFixed(2), petal(stop.id, 1).rise.toFixed(2), [-0.5, -0.3, 0, 0.3, 0.5].map((s) => clearFrom(stop, s).toFixed(2)).join(' '));
