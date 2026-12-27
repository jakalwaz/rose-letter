// The shape of the rose. Every petal is a strip of curves worked out here; there is no 3D model file.
const TURN = 2.399963; // the golden angle, which is how real petals avoid sitting on top of each other
const DEG = Math.PI / 180;
export const PETALS = 46, READ = 5; // READ: how many of the outermost petals carry lines big enough to read
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.min(1, Math.max(0, v));
export const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
// A curve through [t, value] knots.
const through = (knots, t) => { const k = Math.max(1, knots.findIndex(([at]) => at >= t)), [a, b] = [knots[k - 1], knots[k]], u = clamp((t - a[0]) / (b[0] - a[0])); return mix(a[1], b[1], (smooth(u) + u) / 2); };
// The same "random" number for the same petal every time.
const quirk = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

// Petal i, 0 in the heart. bloom goes from 0, a bud, to 1, open. The outside opens first.
// The last few are guard petals: long, and arching over and down the way they do on a rose that is fully out, so there is a page to read on each.
const INNER = PETALS - READ;
export function petal(i, bloom) {
  const guard = i >= INNER, t = Math.min(1, i / (INNER - 1)), open = smooth(bloom * 1.8 - (1 - i / (PETALS - 1)) * 0.8), at = (bud, full) => mix(bud, full, open), full = (knots, last) => (guard ? last : through(knots, t));
  return {
    t, open, turn: guard ? 0.5 + (i - INNER) * 144 * DEG + 0.05 * quirk(i, 2) : i * TURN + 0.09 * quirk(i, 2),
    long: full([[0, 1], [0.4, 1.06], [0.75, 1.1], [1, 1.07]], 1.53) * (1 + 0.03 * quirk(i, 1)) * at(guard ? 0.66 : 0.86, 1), wide: full([[0, 0.25], [0.4, 0.44], [0.8, 0.58], [1, 0.62]], 0.78) * (1 + 0.04 * quirk(i, 3)),
    cup: at(0.016 + 0.15 * t, full([[0, 0.02], [0.35, 0.15], [0.7, 0.34], [1, 0.4]], 0.44)),
    rise: DEG * at(mix(93, 97, t), full([[0, 97], [0.35, 91], [0.65, 82], [0.8, 72], [1, 44]], 31) + (guard ? 5 : 4) * quirk(i, 4)),
    lip: DEG * at(mix(4, 16, t), full([[0, 24], [0.35, 56], [0.65, 88], [0.85, 94], [1, 90]], 84) + 10 * quirk(i, 5)), roll: guard ? 0.45 : 0.7, bend: guard ? 1.2 : 1.5, fold: guard ? 0.035 * open : 0.008 * open,
    wrap: at(1, full([[0, 1], [0.6, 1.08], [1, 1.4]], 1.7)), wave: at(0.004, full([[0, 0.004], [0.5, 0.014], [1, 0.024]], 0.04)), rake: at(0.01, full([[0, 0.02], [1, 0.08]], 0.07)), tuck: at(0.012, mix(0.014, 0.03, t)), seed: quirk(i, 6) * 9, skew: 0.1 * quirk(i, 7),
  };
}
// Half the width of a petal at v, foot (0) to tip (1), where 1 is its widest.
export const girth = (v) => (v < 0.64 ? mix(0.26, 1, Math.sin((v / 0.64) * Math.PI / 2) ** 1.15) : 1 - 0.24 * ((v - 0.64) / 0.36) ** 2.6);
const crown = (s) => 1 - 0.27 * Math.abs(s) ** 3 + 0.014 * Math.exp(-((s / 0.16) ** 2)); // the rounded top, with the small point roses have
const across = (a, nu) => { const u = (a / nu) * 2 - 1; return u * (1.25 - 0.25 * u * u); }; // corners sit closer together near the edges, where the bending is

// Walks each column of the petal from foot to tip, bending as it goes.
function petalGrid(p, nu, nv) {
  const out = new Float32Array((nu + 1) * (nv + 1) * 3), c = Math.cos(p.turn), k = Math.sin(p.turn), row = nu + 1;
  const rows = Array.from({ length: nv + 1 }, (_, b) => { const v = b / nv; return { v, half: p.wide * girth(v), edge: smooth((v - 0.35) / 0.65), slack: 0.12 * p.t * (1 - v) }; }); // the same for every column
  for (let a = 0; a <= nu; a++) {
    const s = across(a, nu), step = (p.long * crown(s)) / nv, foot = Math.min(0.6, p.cup / (0.66 * p.long)), roll = p.roll - 0.2 * s * s, rolled = p.lip * (1 + 0.35 * s * s);
    const ruffle = p.wave * (Math.sin(s * 4.1 + p.seed) + 0.5 * Math.sin(s * 9.3 + p.seed * 2.1)), crease = p.fold * (0.7 * Math.sin(s * 6 + p.seed) * s * s - Math.exp(-((s / 0.16) ** 2))), slant = (p.rake + p.skew * p.wide * 0.4) * s;
    let r = 0.03 + 0.03 * p.t, y = -0.03 * p.t;
    for (let b = 0; b <= nv; b++) {
      const { v, half, edge, slack } = rows[b], round = Math.max(0.02, r * p.wrap + slack), ang = (s * half) / round, ripple = ruffle * edge;
      const d = r - round + (round + p.tuck * s) * Math.cos(ang) + ripple, side = (round + p.tuck * s) * Math.sin(ang), h = y + ripple * 0.6 + crease * edge + slant * v, o = (b * row + a) * 3;
      out[o] = k * d + c * side; out[o + 1] = h; out[o + 2] = c * d - k * side;
      const w = (b + 0.5) / nv, curl = clamp((w - roll) / (1 - roll)), lean = mix(14 * DEG, p.rise, smooth(w / foot)) - (curl > 0 ? rolled * curl ** p.bend : 0);
      r += Math.cos(lean) * step; y += Math.sin(lean) * step;
    }
  }
  return out;
}

// The green parts.
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((v) => v / n); };
const hump = (v, at, wide, tall) => tall * Math.exp(-(((v - at) / wide) ** 2));
export const stemAt = (v) => [0.17 * Math.sin(v * 2.9) - 0.03 * Math.sin(v * 9), 0.02 - v * 3.6, 0.1 * Math.sin(v * 3.6)];
const stemThick = (v) => 0.03 + 0.006 * v + hump(v, 0.021, 0.017, 0.085) + hump(v, 0.31, 0.015, 0.007) + hump(v, 0.5, 0.015, 0.007);

const grid = (nu, nv, at) => { const out = new Float32Array((nu + 1) * (nv + 1) * 3); for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) out.set(at((a / nu) * 2 - 1, b / nv), (b * (nu + 1) + a) * 3); return out; };
function tube(path, thick) {
  return (s, v) => {
    const way = unit(add(path(v + 0.01), path(v - 0.01), -1)), x = unit(cross(way, Math.abs(way[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), y = cross(way, x), a = s * Math.PI, r = thick(v);
    return add(add(path(v), x, Math.cos(a) * r), y, Math.sin(a) * r);
  };
}
// A leaflet: folded along its middle, drooping at the tip, with teeth down both sides.
const TEETH = 13;
const leafEdge = (v) => Math.sin(Math.PI * v ** 0.8) ** 0.85 * (1 - 0.13 * ((v * TEETH) % 1));
function leaflet(from, way, long, twist) {
  const w = unit(way), x = unit(cross([0, 1, 0], w)), n = cross(w, x);
  return (s, v) => {
    const side = s * 0.34 * long * (v < 1 ? leafEdge(v) : 0), out = v * long, lift = 0.3 * Math.abs(side) - 0.42 * out * v - 0.02 * long * Math.sin(v * 21) * Math.abs(s) + side * twist * v;
    return add(add(add(from, w, out), x, side), n, lift);
  };
}
const SPRAYS = [{ at: 0.31, turn: 1.15, long: 1.1, pairs: [0.45, 0.78] }, { at: 0.5, turn: -1.85, long: 1.2, pairs: [0.45, 0.78] }, { at: 0.17, turn: -0.75, long: 0.42, pairs: [0.62] }];
function spray({ at, turn, long, pairs }, k) {
  const out = [Math.sin(turn), 0, Math.cos(turn)], from = stemAt(at), path = (v) => add(add(from, out, long * 0.62 * v), [0, 1, 0], long * (0.5 * v - 0.34 * v * v)), size = long * 0.46;
  return [
    { kind: 2, id: 20 + k, nu: 6, nv: 10, wide: 0.05, long, at: tube(path, (v) => 0.014 - 0.006 * v) },
    ...[[1, 0], ...pairs.flatMap((v) => [[v, 1], [v, -1]])].map(([v, side], j) => {
      const way = unit(add(path(v + 0.01), path(v - 0.01), -1)), x = unit(cross([0, 1, 0], way)), to = side ? add(add(way, [0, 1, 0], 0.1), x, side * 1.5) : way, big = size * (side ? mix(0.66, 0.86, v) : 1);
      return { kind: 1, id: 30 + k * 8 + j, nu: 8, nv: 78, wide: 0.34 * big, long: big, at: leaflet(path(v), to, big, side * 0.5 + 0.2 * quirk(j, k)) };
    }),
  ];
}
const THORNS = [[0.2, 2.6], [0.27, -0.4], [0.37, 3.4], [0.43, 0.6], [0.58, 1.9], [0.66, -1.2]];
function thorn([at, turn], k) {
  const out = [Math.sin(turn), 0, Math.cos(turn)], size = 0.1 + 0.025 * quirk(k, 9), path = (v) => add(add(stemAt(at), out, 0.022 + size * v), [0, 1, 0], 0.03 * (1 - v) - size * 0.55 * v * v);
  return { kind: 3, id: 60 + k, nu: 6, nv: 6, wide: 0.05, long: size, at: tube(path, (v) => 0.034 * (1 - v) ** 1.4 + 0.0005) };
}
const SEPALS = 5;
function sepal(i, bloom) {
  const turn = i * ((2 * Math.PI) / SEPALS) + 0.4, open = smooth(bloom * 1.6), fold = mix(-1.1, 0.75, open) + 0.25 * quirk(i, 8), long = 0.62 + 0.08 * quirk(i, 9);
  return (s, v) => {
    const out = 0.075 + (mix(0.32, 0.8, open) * long * Math.sin(v * 1.5)) / 1.5, side = s * 0.105 * Math.sin(Math.PI * Math.min(1, 0.3 + 0.7 * v));
    return [Math.sin(turn) * out + Math.cos(turn) * side, -0.05 - fold * long * v * v * 0.7 + 0.5 * Math.abs(side), Math.cos(turn) * out - Math.sin(turn) * side];
  };
}

// Kinds the painter knows: 0 petal, 1 leaf or sepal, 2 stem, 3 thorn. The moving parts come first, so only they are sent again while it blooms.
const NU = 22, NV = 26, fine = (i) => (i >= INNER ? [36, 38] : [NU, NV]); // the petals you go close to are smoother
export const PARTS = [
  ...Array.from({ length: PETALS }, (_, i) => { const [nu, nv] = fine(i), { wide, long } = petal(i, 1); return { kind: 0, id: i, nu, nv, moves: true, wide, long, points: (bloom) => petalGrid(petal(i, bloom), nu, nv) }; }),
  ...Array.from({ length: SEPALS }, (_, i) => ({ kind: 1, id: 10 + i, nu: 4, nv: 14, moves: true, wide: 0.1, long: 0.6, points: (bloom) => grid(4, 14, sepal(i, bloom)) })),
  ...[{ kind: 2, id: 0, nu: 12, nv: 140, wide: 0.1, long: 5, at: tube((v) => stemAt(v * 1.4), (v) => stemThick(v * 1.4)) }, ...SPRAYS.flatMap(spray), ...THORNS.map(thorn)].map((p) => ({ ...p, points: () => grid(p.nu, p.nv, p.at) })),
];
const count = (parts) => parts.reduce((n, p) => n + (p.nu + 1) * (p.nv + 1), 0);
export const CORNERS = count(PARTS), MOVING = PARTS.filter((p) => p.moves);

// For each corner: x y z, then the way it faces.
export function mesh(bloom, parts = PARTS) {
  const out = new Float32Array(count(parts) * 6);
  let o = 0;
  for (const part of parts) {
    const { nu, nv } = part, g = part.points(bloom), row = nu + 1;
    for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++, o += 6) {
      const l = (b * row + Math.max(0, a - 1)) * 3, r = (b * row + Math.min(nu, a + 1)) * 3, d = (Math.max(0, b - 1) * row + a) * 3, u = (Math.min(nv, b + 1) * row + a) * 3, h = (b * row + a) * 3;
      const ax = g[r] - g[l], ay = g[r + 1] - g[l + 1], az = g[r + 2] - g[l + 2], bx = g[u] - g[d], by = g[u + 1] - g[d + 1], bz = g[u + 2] - g[d + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, n = Math.hypot(x, y, z) || 1;
      out[o] = g[h]; out[o + 1] = g[h + 1]; out[o + 2] = g[h + 2]; out[o + 3] = x / n; out[o + 4] = y / n; out[o + 5] = z / n;
    }
  }
  return out;
}
// What never changes: how far across and along its part each corner is, then kind, number, half width, length.
export const skin = () => new Float32Array(PARTS.flatMap(({ kind, id, nu, nv, wide, long }) => Array.from({ length: (nu + 1) * (nv + 1) }, (_, k) => {
  const a = k % (nu + 1);
  return [kind ? (a / nu) * 2 - 1 : across(a, nu), Math.floor(k / (nu + 1)) / nv, kind, id, wide, long];
}).flat()));
export function triangles() {
  const out = [];
  let first = 0;
  for (const p of PARTS) {
    for (let b = 0; b < p.nv; b++) for (let a = 0; a < p.nu; a++) { const k = first + b * (p.nu + 1) + a, up = k + p.nu + 1; out.push(k, k + 1, up, up, k + 1, up + 1); }
    first += count([p]);
  }
  return new Uint16Array(out);
}
