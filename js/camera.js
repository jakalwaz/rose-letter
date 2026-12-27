// Where you stand: close goes from 0, the whole flower, through looking down into it, to 1, reading a petal.
import { MOVING, PETALS, READ, mesh, smooth } from './rose.js';

const HALF = 0.35; // half the height of the view, in radians
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((v) => v / n); };
const mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const round = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); // the short way round

// The part of a petal that carries its lines: how far along it (0 foot, 1 tip) the first and last rows may sit.
export const PAGE = { from: 0.635, to: 0.96 };

const LEAN = 0.12; // stand a little outside the petal, so the heart of the flower is not in the way
// One stop for each petal you can read, in order round the flower.
export const STOPS = MOVING.slice(PETALS - READ, PETALS).map((part) => {
  const m = mesh(1, [part]), at = (v) => { const o = (Math.round(v * part.nv) * (part.nu + 1) + part.nu / 2) * 6; return [...m.slice(o, o + 3)]; };
  const top = at(PAGE.from), end = at(PAGE.to), middle = blend(blend(top, end, 0.5), at((PAGE.from + PAGE.to) / 2), 0.7), up = unit(add(top, end, -1));
  const yaw = Math.atan2(middle[0], middle[2]), right = [Math.cos(yaw), 0, -Math.sin(yaw)], face = unit(cross(up, right).map((v, _, all) => v * Math.sign(all[1]))), dir = unit(add(face, [Math.sin(yaw), 0, Math.cos(yaw)], LEAN));
  return { id: part.id, yaw, middle, up, dir, wide: part.wide, tall: Math.hypot(...add(top, end, -1)) };
}).sort((a, b) => a.yaw - b.yaw);

export const nearestStop = (yaw) => STOPS.reduce((best, s) => (Math.abs(round(s.yaw - yaw)) < Math.abs(round(best.yaw - yaw)) ? s : best));
export const stopAfter = (stop, way) => STOPS[(STOPS.indexOf(stop) + way + STOPS.length) % STOPS.length];
export const toward = (yaw, stop) => yaw + round(stop.yaw - yaw); // the short way round to a petal

function reading(yaw, tilt, aspect) {
  const k = STOPS.findIndex((s) => s.yaw > round(yaw)), b = STOPS[k < 0 ? 0 : k], a = STOPS.at((k < 0 ? 0 : k) - 1), span = round(b.yaw - a.yaw + 1e-9), t = smooth(round(yaw - a.yaw) / (span < 0 ? span + 2 * Math.PI : span));
  const pose = (s) => ({ target: s.middle, up: s.up, dir: unit(add(s.dir, s.up, -tilt)), far: Math.max((s.wide * 0.68) / (Math.tan(HALF) * aspect), (s.tall * 0.92) / Math.tan(HALF)) });
  const p = pose(a), q = pose(b), lift = aspect < 0.7 ? 0.1 : 0; // on a tall screen, leave less empty night below
  return { target: add(blend(p.target, q.target, t), blend(p.up, q.up, t), lift * mix(p.far, q.far, t)), up: blend(p.up, q.up, t), dir: blend(p.dir, q.dir, t), far: mix(p.far, q.far, t) * (1 + 0.5 * t * (1 - t)) };
}
function orbit(y, far, down, yaw) {
  const d = Math.min(1.5, Math.max(-0.35, down));
  return { target: [0, y, 0], up: [-Math.sin(yaw) * Math.sin(d), Math.cos(d), -Math.cos(yaw) * Math.sin(d)], dir: [Math.sin(yaw) * Math.cos(d), Math.sin(d), Math.cos(yaw) * Math.cos(d)], far };
}
const MID = 0.45;
export function camera(close, yaw, tilt, aspect) {
  const narrow = Math.max(1, 0.72 / aspect), whole = orbit(-0.3, 5.1 * Math.max(1, 0.8 / aspect), 0.34 + tilt, yaw), above = orbit(0.3, 4.4 * narrow, 0.95 + tilt, yaw);
  const [a, b, t] = close < MID ? [whole, above, smooth(close / MID)] : [above, reading(yaw, tilt * 0.4, aspect), smooth((close - MID) / (1 - MID))];
  const target = blend(a.target, b.target, t), z = unit(blend(a.dir, b.dir, t)), x = unit(cross(blend(a.up, b.up, t), z)), y = cross(z, x), far = Math.exp(mix(Math.log(a.far), Math.log(b.far), t));
  return { eye: add(target, z, far), matrix: project(add(target, z, far), x, y, z, aspect) };
}
function project(eye, x, y, z, aspect) {
  const f = 1 / Math.tan(HALF), near = 0.05, deep = 40, view = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2], -dot(x, eye), -dot(y, eye), -dot(z, eye)];
  const c2 = (deep + near) / (near - deep), c3 = (2 * deep * near) / (near - deep);
  return new Float32Array([0, 1, 2, 3].flatMap((c) => { const [vx, vy, vz] = view.slice(c * 3, c * 3 + 3), w = c === 3 ? 1 : 0; return [(vx * f) / aspect, vy * f, vz * c2 + w * c3, -vz]; }));
}
// A flat view of a ball of space from one direction, for shadows.
export function shine(way, middle, size) {
  const z = unit(way), x = unit(cross(Math.abs(z[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], z)), y = cross(z, x);
  return new Float32Array([...[0, 1, 2].flatMap((c) => [x[c] / size, y[c] / size, -z[c] / size, 0]), -dot(x, middle) / size, -dot(y, middle) / size, dot(z, middle) / size, 1]);
}
