import { BOARD, CITY_X0, CITY_Z0, CITY_Z1, MOUNTAINS, PITCH, STREET } from "./config";

// ─── Landscape functions ─────────────────────────────────────────────────────
// Pure, deterministic terrain maths shared by the generator (tree placement,
// clipping) and the scene (meshes), so everything lines up exactly.

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function hash2(x: number, z: number) {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function vnoise(x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function ridged(x: number, z: number) {
  let sum = 0;
  let amp = 0.6;
  let f = 1;
  for (let i = 0; i < 4; i++) {
    const n = 1 - Math.abs(vnoise(x * f + i * 17.3, z * f - i * 9.1) * 2 - 1);
    sum += n * n * amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum;
}

export const noise2 = vnoise;

// ─── River ───────────────────────────────────────────────────────────────────
// Rises high in the range, winds down through the foothills, cuts between
// columns 5 and 6 of the city (clear of every landmark) and meets the sea.

const RX = CITY_X0 + 6 * PITCH - STREET / 2;

const CONTROL: [number, number][] = [
  [RX + 9, MOUNTAINS.z0 + 5],
  [RX + 3, MOUNTAINS.z0 + 11],
  [RX + 7, MOUNTAINS.z0 + 18],
  [RX + 1, MOUNTAINS.z1 - 7],
  [RX - 1.5, MOUNTAINS.z1],
  [RX + 1.2, CITY_Z0 + 6],
  [RX - 2.2, CITY_Z0 + 16],
  [RX + 1.4, CITY_Z0 + 27],
  [RX - 1.6, CITY_Z0 + 37],
  [RX - 0.6, CITY_Z1 + 5],
  [RX - 3, CITY_Z1 + 11],
];

export function catmull(pts: [number, number][], perSeg: number) {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export interface RiverPoint {
  x: number;
  z: number;
  /** 0 at the spring, 1 at the mouth. */
  u: number;
  /** Arc length from the spring. */
  s: number;
  halfW: number;
}

export const RIVER: RiverPoint[] = (() => {
  const raw = catmull(CONTROL, 14);
  const s: number[] = [0];
  for (let i = 1; i < raw.length; i++) {
    s.push(s[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  }
  const total = s[s.length - 1];
  return raw.map(([x, z], i) => {
    const u = s[i] / total;
    return {
      x,
      z,
      u,
      s: s[i],
      halfW: 0.35 + 1.75 * smooth(0, 0.42, u) + 0.9 * smooth(0.86, 1, u),
    };
  });
})();

const RIVER_MIN_X = Math.min(...RIVER.map((p) => p.x)) - 3;
const RIVER_MAX_X = Math.max(...RIVER.map((p) => p.x)) + 3;

/** Distance to the river centreline plus the river's half-width there. */
export function riverQuery(x: number, z: number) {
  let best = Infinity;
  let halfW = 0;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const a = RIVER[i];
    const b = RIVER[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (d < best) {
      best = d;
      halfW = a.halfW + (b.halfW - a.halfW) * t;
    }
  }
  return { d: best, halfW };
}

/** True when (x, z) is in the river or on its immediate bank. */
export function inRiver(x: number, z: number, margin = 0.3) {
  if (x < RIVER_MIN_X || x > RIVER_MAX_X) return false;
  const q = riverQuery(x, z);
  return q.d < q.halfW + margin;
}

/** X position of the river where it crosses the line z = const (city reach). */
export function riverCrossing(z: number) {
  for (let i = 0; i < RIVER.length - 1; i++) {
    const a = RIVER[i];
    const b = RIVER[i + 1];
    if ((a.z - z) * (b.z - z) <= 0 && a.z !== b.z) {
      const t = (z - a.z) / (b.z - a.z);
      return { x: a.x + (b.x - a.x) * t, halfW: a.halfW + (b.halfW - a.halfW) * t };
    }
  }
  return null;
}

/** Valley floor height: the river descends from the range to sea level. */
export function riverFloor(z: number) {
  return Math.max(0, MOUNTAINS.z1 - z) * 0.07;
}

// ─── Mountains ───────────────────────────────────────────────────────────────

function rawRange(x: number, z: number) {
  const t = (MOUNTAINS.z1 - z) / (MOUNTAINS.z1 - MOUNTAINS.z0);
  if (t <= 0) return 0;
  const env = smooth(0, 0.62, t);
  const ends = smooth(BOARD.x0, BOARD.x0 + 14, x) * smooth(BOARD.x1, BOARD.x1 - 14, x);
  const r = ridged(x * 0.055 + 3.1, z * 0.075);
  const hills = vnoise(x * 0.2 + 11, z * 0.2 - 4) * 0.9;
  return env * ends * (1.4 + 11 * r * r + hills);
}

/** Final terrain height, with the river valley carved through the range. */
export function terrainHeight(x: number, z: number) {
  const h = rawRange(x, z);
  if (h <= 0) return 0;
  if (x < RIVER_MIN_X - 10 || x > RIVER_MAX_X + 10) return h;
  const q = riverQuery(x, z);
  const k = smooth(q.halfW + 1.1, q.halfW + 9, q.d);
  return riverFloor(z) * (1 - k) + h * k;
}

// ─── Coast ───────────────────────────────────────────────────────────────────

/** Waterline of the beach: a gently irregular curve in front of the sea wall. */
export function shoreZ(x: number) {
  return (
    CITY_Z1 +
    7.2 +
    1.5 * Math.sin(x * 0.075 + 0.6) +
    0.7 * Math.sin(x * 0.21 + 2.1) +
    0.3 * Math.sin(x * 0.53)
  );
}
