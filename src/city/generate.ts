import {
  BLOCK,
  BOARD,
  CITY_X0,
  CITY_X1,
  CITY_Z0,
  CITY_Z1,
  COLS,
  DOWNTOWN,
  INTRO,
  MAX_GENERIC_HEIGHT,
  MOUNTAINS,
  OCEAN_Z1,
  PITCH,
  ROWS,
  SEAWALL_Z,
  STREET,
  blockRect,
  type Rect,
} from "./config";
import {
  COMMONS,
  LANDMARK_CENTERS,
  MELON_HOUSE,
  PARK_BLOCKS,
  isReservedBlock,
} from "./layout";
import {
  RIVER,
  catmull,
  inRiver,
  noise2,
  riverCrossing,
  riverQuery,
  shoreZ,
  terrainHeight,
} from "./geo";
import { skylineHeight, urbanity } from "./urban";

// ─── Output types ─────────────────────────────────────────────────────────────

/** Instanced boxes: base-centre offset, size, and (delay, seed) animation data. */
export interface BoxSet {
  offset: Float32Array;
  size: Float32Array;
  anim: Float32Array;
  count: number;
}

/** Boxes that travel along a straight path: (dirX, dirZ, length, speed). */
export interface MovingBoxSet extends BoxSet {
  move: Float32Array;
}

/** Line segments that "draw" themselves: per-vertex (delay, t, duration). */
export interface LineSet {
  position: Float32Array;
  draw: Float32Array;
}

export interface TickSet {
  position: Float32Array;
  seed: Float32Array;
}

export interface Boat {
  x0: number;
  x1: number;
  z: number;
  speed: number;
  phase: number;
  scale: number;
}

export interface CityData {
  boxes: BoxSet;
  trees: BoxSet;
  /** Trees out in the landscape, drawn softer than the city's street trees. */
  forest: BoxSet;
  cars: MovingBoxSet;
  ground: LineSet;
  /** Triangles of the organic road ribbons (y = terrain height, unscaled). */
  roads: Float32Array;
  ticks: TickSet;
  boats: Boat[];
  /** The cruise ship moored in the harbour (long axis along X, bow at +X). */
  ship: { x: number; z: number; length: number; beam: number };
}

export type Quality = "high" | "low";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

class BoxBuilder {
  offset: number[] = [];
  size: number[] = [];
  anim: number[] = [];
  move: number[] = [];

  push(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    delay: number,
    seed: number,
  ) {
    this.offset.push(x, y, z);
    this.size.push(w, h, d);
    this.anim.push(delay, seed);
  }

  build(): BoxSet {
    return {
      offset: new Float32Array(this.offset),
      size: new Float32Array(this.size),
      anim: new Float32Array(this.anim),
      count: this.offset.length / 3,
    };
  }
}

class LineBuilder {
  position: number[] = [];
  draw: number[] = [];

  seg(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    delay: number,
    dur = 0.5,
  ) {
    this.position.push(ax, ay, az, bx, by, bz);
    this.draw.push(delay, 0, dur, delay, 1, dur);
  }

  /** Ground-level segment with any part crossing the river removed. */
  cseg(ax: number, az: number, bx: number, bz: number, delay: number, dur = 0.5) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / 0.25));
    let start = -1;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const wet = i < n && inRiver(ax + (bx - ax) * ((i + 0.5) / n), az + (bz - az) * ((i + 0.5) / n));
      if (!wet && start < 0 && i < n) start = i;
      if ((wet || i === n) && start >= 0) {
        const t0 = start / n;
        if (t > t0) {
          this.seg(
            ax + (bx - ax) * t0, 0, az + (bz - az) * t0,
            ax + (bx - ax) * t, 0, az + (bz - az) * t,
            delay, dur,
          );
        }
        start = -1;
      }
    }
  }

  /** Long lines are split so they draw progressively across the board. */
  line(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    delayAt: (x: number, z: number) => number,
    step = 6,
  ) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / step));
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const x0 = ax + (bx - ax) * t0;
      const z0 = az + (bz - az) * t0;
      const x1 = ax + (bx - ax) * t1;
      const z1 = az + (bz - az) * t1;
      this.cseg(x0, z0, x1, z1, delayAt((x0 + x1) / 2, (z0 + z1) / 2), 0.35);
    }
  }

  dashed(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    delayAt: (x: number, z: number) => number,
    dash = 0.7,
    gap = 0.5,
  ) {
    const len = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / len;
    const uz = (bz - az) / len;
    for (let s = 0; s < len; s += dash + gap) {
      const e = Math.min(len, s + dash);
      const x0 = ax + ux * s;
      const z0 = az + uz * s;
      this.cseg(x0, z0, ax + ux * e, az + uz * e, delayAt(x0, z0), 0.2);
    }
  }

  rect(r: { x0: number; z0: number; x1: number; z1: number }, delay: number) {
    this.cseg(r.x0, r.z0, r.x1, r.z0, delay);
    this.cseg(r.x1, r.z0, r.x1, r.z1, delay + 0.08);
    this.cseg(r.x1, r.z1, r.x0, r.z1, delay + 0.16);
    this.cseg(r.x0, r.z1, r.x0, r.z0, delay + 0.24);
  }

  build(): LineSet {
    return {
      position: new Float32Array(this.position),
      draw: new Float32Array(this.draw),
    };
  }
}

// ─── Occupancy ───────────────────────────────────────────────────────────────
// A fine grid over the board so organic roads, houses, fields and woods never
// overlap each other or the city blocks.

const OCC_CELL = 0.25;

class Occupancy {
  nx = Math.ceil((BOARD.x1 - BOARD.x0) / OCC_CELL);
  nz = Math.ceil((BOARD.z1 - BOARD.z0) / OCC_CELL);
  cells = new Uint8Array(this.nx * this.nz);

  private span(x0: number, z0: number, x1: number, z1: number) {
    return [
      Math.max(0, Math.floor((x0 - BOARD.x0) / OCC_CELL)),
      Math.min(this.nx - 1, Math.floor((x1 - BOARD.x0) / OCC_CELL)),
      Math.max(0, Math.floor((z0 - BOARD.z0) / OCC_CELL)),
      Math.min(this.nz - 1, Math.floor((z1 - BOARD.z0) / OCC_CELL)),
    ];
  }

  take(x0: number, z0: number, x1: number, z1: number) {
    const [i0, i1, j0, j1] = this.span(x0, z0, x1, z1);
    for (let j = j0; j <= j1; j++) this.cells.fill(1, j * this.nx + i0, j * this.nx + i1 + 1);
  }

  free(x0: number, z0: number, x1: number, z1: number) {
    if (x0 < BOARD.x0 + 0.5 || x1 > BOARD.x1 - 0.5 || z0 < BOARD.z0 + 0.5 || z1 > BOARD.z1) return false;
    const [i0, i1, j0, j1] = this.span(x0, z0, x1, z1);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) if (this.cells[j * this.nx + i]) return false;
    }
    return true;
  }
}

type Pt = [number, number];
interface Sample {
  x: number;
  z: number;
  tx: number;
  tz: number;
}

/** Evenly spaced points (with unit tangents) along a polyline. */
function resample(pts: Pt[], step: number): Sample[] {
  const out: Sample[] = [];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    const tx = (bx - ax) / len;
    const tz = (bz - az) / len;
    let s = carry;
    for (; s <= len; s += step) out.push({ x: ax + tx * s, z: az + tz * s, tx, tz });
    carry = s - len;
  }
  return out;
}

function smoothPts(pts: Pt[], iterations = 4): Pt[] {
  let p = pts;
  for (let k = 0; k < iterations; k++) {
    p = p.map((q, i) =>
      i === 0 || i === p.length - 1
        ? q
        : [(p[i - 1][0] + q[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + q[1] * 2 + p[i + 1][1]) / 4],
    );
  }
  return p;
}

// ─── Generator ───────────────────────────────────────────────────────────────

type BlockKind = "dense" | "mid" | "houses" | "green" | "open" | "reserved";

/** Centreline of the waterfront boulevard running in front of the city. */
const COAST_Z = CITY_Z1 + 1.5;

export function generateCity(quality: Quality): CityData {
  const rng = mulberry32(1337);
  const rand = (a: number, b: number) => a + rng() * (b - a);
  const low = quality === "low";

  const boxes = new BoxBuilder();
  const trees = new BoxBuilder();
  const forest = new BoxBuilder();
  const cars = new BoxBuilder();
  const lines = new LineBuilder();
  const occ = new Occupancy();

  const maxDist = Math.hypot(CITY_X1 - DOWNTOWN.x + 30, CITY_Z1 - DOWNTOWN.z + 30);
  const distNorm = (x: number, z: number) =>
    Math.min(1, Math.hypot(x - DOWNTOWN.x, z - DOWNTOWN.z) / maxDist);
  const groundDelay = (x: number, z: number) =>
    INTRO.ground + distNorm(x, z) * INTRO.groundSpread;
  const detailDelay = () => INTRO.details + rng() * INTRO.detailSpread;
  // Anything sitting on the hills waits until the terrain has risen.
  const RISEN = INTRO.ground + 1.45;
  const landDelay = (x: number, z: number) =>
    terrainHeight(x, z) > 0.02 ? Math.max(RISEN, groundDelay(x, z)) : groundDelay(x, z);
  const buildDelay = (x: number, z: number, y = 0) =>
    Math.max(INTRO.build + distNorm(x, z) * INTRO.buildSpread, y > 0.02 ? RISEN : 0) +
    rng() * 0.4;

  const addTree = (x: number, z: number, scale = 1, y = 0) => {
    if (inRiver(x, z, 0.35)) return;
    const r = rand(0.32, 0.5) * scale;
    if (y > 0) {
      forest.push(x, y + r * 0.9 + 0.2, z, r, r * 1.3, r, detailDelay(), rng());
      return;
    }
    trees.push(x, r * 0.9 + 0.35, z, r, r * 1.15, r, detailDelay(), rng());
    lines.seg(x, 0, z, x, 0.4, z, INTRO.details, 0.3);
  };

  // ── City blocks: classified by urbanity so the grid frays at the edges ──
  const kinds: BlockKind[][] = [];
  for (let c = 0; c < COLS; c++) {
    kinds[c] = [];
    for (let r = 0; r < ROWS; r++) {
      const b = blockRect(c, r);
      const u = urbanity(b.cx, b.cz);
      kinds[c][r] = isReservedBlock(c, r)
        ? "reserved"
        : u >= 0.5
          ? "dense"
          : u >= 0.27
            ? "mid"
            : u >= 0.12
              ? "houses"
              : "open";
    }
  }
  const kindAt = (c: number, r: number): BlockKind =>
    c < 0 || c >= COLS || r < 0 || r >= ROWS ? "open" : kinds[c][r];
  const isBuilt = (c: number, r: number) => kindAt(c, r) !== "open";
  const NEIGHBOURS: Pt[] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const n = NEIGHBOURS.filter(([dc, dr]) => isBuilt(c + dc, r + dr)).length;
      // Drop stray blocks in the fields; enclosed gaps become city parks.
      if (kinds[c][r] === "houses" && n === 0) kinds[c][r] = "open";
      else if (kinds[c][r] === "open" && n >= 3) kinds[c][r] = "green";
    }
  }

  // ── Buildings ────────────────────────────────────────────────────────────
  const addBuilding = (lot: Rect, cap: number) => {
    const m = 0.12;
    const w = lot.x1 - lot.x0 - m * 2;
    const d = lot.z1 - lot.z0 - m * 2;
    if (w < 0.5 || d < 0.5) return;
    for (const u of [0, 0.5, 1]) {
      for (const v of [0, 0.5, 1]) {
        if (inRiver(lot.x0 + (lot.x1 - lot.x0) * u, lot.z0 + (lot.z1 - lot.z0) * v, 0.45)) return;
      }
    }
    if (rng() < 0.035) {
      addTree(lot.cx, lot.cz, 0.9);
      return;
    }

    let h = Math.min(cap, skylineHeight(lot.cx, lot.cz));
    h *= 0.5 + rng() * 0.85;
    if (rng() < 0.05) h *= 1.4;
    const near = Math.min(
      ...LANDMARK_CENTERS.map((c) => Math.hypot(lot.cx - c.x, lot.cz - c.z)),
    );
    h *= 0.3 + 0.7 * smoothstep(5, 15, near);
    // Keep the riverfront low so the water stays visible from the camera.
    const rq = riverQuery(lot.cx, lot.cz);
    h *= 0.35 + 0.65 * smoothstep(rq.halfW + 1, rq.halfW + 9, rq.d);
    if (Math.min(w, d) < 1.1) h = Math.min(h, 5);
    h = Math.min(MAX_GENERIC_HEIGHT, Math.max(0.45, h));

    const delay = buildDelay(lot.cx, lot.cz);
    const seed = rng();
    boxes.push(lot.cx, 0, lot.cz, w, h, d, delay, seed);

    let top = h;
    let tw = w;
    let td = d;
    // Setback tiers give the skyline its stepped silhouette.
    if (h > 3 && rng() < 0.55) {
      const inset = rand(0.15, 0.32) * Math.min(w, d);
      tw = w - inset * 2;
      td = d - inset * 2;
      const th = h * rand(0.15, 0.45);
      boxes.push(lot.cx, top, lot.cz, tw, th, td, delay + 0.3, seed);
      top += th;
      if (top > 7 && rng() < 0.45) {
        const cw = tw * 0.5;
        const ch = rand(0.4, 1.2);
        boxes.push(lot.cx, top, lot.cz, cw, ch, cw, delay + 0.5, seed);
        top += ch;
        tw = td = 0;
      }
    }
    // Antennas on the tallest towers.
    if (top > 13 && rng() < 0.6) {
      boxes.push(lot.cx, top, lot.cz, 0.08, rand(1, 2.6), 0.08, delay + 0.6, seed);
    }

    // Rooftop clutter — plant rooms, water tanks, vents.
    if (tw > 0.7 && td > 0.7 && rng() < (low ? 0.35 : 0.7)) {
      const n = 1 + (rng() < 0.45 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const sw = rand(0.18, Math.min(0.55, tw * 0.4));
        const sd = rand(0.18, Math.min(0.55, td * 0.4));
        const x = lot.cx + rand(-(tw - sw) / 2, (tw - sw) / 2);
        const z = lot.cz + rand(-(td - sd) / 2, (td - sd) / 2);
        boxes.push(x, top, z, sw, rand(0.12, 0.45), sd, detailDelay(), rng());
      }
    }
  };

  const subdivide = (r: Rect, depth: number, cap: number, minLot: number) => {
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    const small = w < minLot && d < minLot;
    if (small || depth > 6 || (depth > 1 && rng() < 0.12 && w < 3.2 && d < 3.2)) {
      addBuilding(r, cap);
      return;
    }
    const alongX = w > d ? true : w < d ? false : rng() < 0.5;
    const t = rand(0.36, 0.64);
    if (alongX) {
      const xm = r.x0 + w * t;
      subdivide(mkRect(r.x0, r.z0, xm, r.z1), depth + 1, cap, minLot);
      subdivide(mkRect(xm, r.z0, r.x1, r.z1), depth + 1, cap, minLot);
    } else {
      const zm = r.z0 + d * t;
      subdivide(mkRect(r.x0, r.z0, r.x1, zm), depth + 1, cap, minLot);
      subdivide(mkRect(r.x0, zm, r.x1, r.z1), depth + 1, cap, minLot);
    }
  };

  /** A detached house with a ridge, settled into the terrain. */
  const addHouse = (x: number, z: number, w: number, d: number) => {
    if (inRiver(x, z, Math.max(w, d) / 2 + 0.5)) return false;
    const c = [
      terrainHeight(x - w / 2, z - d / 2),
      terrainHeight(x + w / 2, z - d / 2),
      terrainHeight(x - w / 2, z + d / 2),
      terrainHeight(x + w / 2, z + d / 2),
    ];
    const y0 = Math.min(...c);
    const y1 = Math.max(...c);
    if (y1 - y0 > 0.8) return false;
    const h = rand(0.45, 0.85) + (y1 - y0);
    const delay = buildDelay(x, z, y1);
    const seed = rng();
    boxes.push(x, y0, z, w, h, d, delay, seed);
    if (rng() < 0.8) {
      const ridgeX = w >= d;
      boxes.push(x, y0 + h, z, ridgeX ? w * 0.92 : w * 0.45, rand(0.16, 0.26), ridgeX ? d * 0.45 : d * 0.92, delay + 0.15, seed);
    }
    return true;
  };

  /** Low-density block: houses facing the streets, back gardens in the middle. */
  const houseBlock = (b: Rect) => {
    const n = 4;
    const s = BLOCK / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const cx = b.x0 + s * (i + 0.5);
        const cz = b.z0 + s * (j + 0.5);
        const edge = i === 0 || j === 0 || i === n - 1 || j === n - 1;
        if (!edge || rng() < 0.12) {
          if (rng() < 0.7) addTree(cx + rand(-0.3, 0.3), cz + rand(-0.3, 0.3), rand(0.7, 1));
          continue;
        }
        const ox = i === 0 ? -0.15 : i === n - 1 ? 0.15 : 0;
        const oz = j === 0 ? -0.15 : j === n - 1 ? 0.15 : 0;
        addHouse(cx + ox, cz + oz, rand(0.75, 1.1), rand(0.7, 1.0));
      }
    }
  };

  const parkBlock = (b: Rect) => {
    const delay = groundDelay(b.cx, b.cz) + 0.3;
    lines.seg(b.x0, 0, b.z0, b.x1, 0, b.z1, delay, 0.6);
    lines.seg(b.x0, 0, b.z1, b.x1, 0, b.z0, delay + 0.1, 0.6);
    const n = low ? 14 : 24;
    for (let i = 0; i < n; i++) {
      const x = rand(b.x0 + 0.4, b.x1 - 0.4);
      const z = rand(b.z0 + 0.4, b.z1 - 0.4);
      // keep paths clear
      const u = (x - b.x0) / BLOCK;
      const v = (z - b.z0) / BLOCK;
      if (Math.abs(u - v) < 0.09 || Math.abs(u + v - 1) < 0.09) continue;
      addTree(x, z);
    }
  };

  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const kind = kinds[c][r];
      if (kind === "open") continue;
      const b = blockRect(c, r);
      lines.rect(inset(b, -0.25), groundDelay(b.cx, b.cz));
      occ.take(b.x0 - 1, b.z0 - 1, b.x1 + 1, b.z1 + 1);
      if (kind === "dense") {
        subdivide(inset(b, 0.15), 0, MAX_GENERIC_HEIGHT, skylineHeight(b.cx, b.cz) > 9 ? 2.6 : 2.1);
      } else if (kind === "mid") {
        subdivide(inset(b, 0.15), 0, 2.2 + 5 * urbanity(b.cx, b.cz), 2.1);
      } else if (kind === "houses") {
        houseBlock(b);
      } else if (kind === "green") {
        parkBlock(b);
      }
    }
  }
  for (const [c, r] of PARK_BLOCKS) parkBlock(blockRect(c, r));

  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    addTree(COMMONS.cx + sx * 2.5, COMMONS.cz + sz * 2.5);
    addTree(COMMONS.cx + sx * 2.5, COMMONS.cz + sz * 1.4, 0.8);
    addTree(MELON_HOUSE.cx + sx * 2.65, MELON_HOUSE.cz + sz * 2.65, 0.8);
  }

  // Zebra crossings at busy intersections
  for (let c = 1; c < COLS; c += 2) {
    for (let r = 1; r < ROWS; r += 2) {
      const around = [isBuilt(c - 1, r - 1), isBuilt(c, r - 1), isBuilt(c - 1, r), isBuilt(c, r)];
      if (around.filter(Boolean).length < 3) continue;
      const x = CITY_X0 + c * PITCH - STREET / 2;
      const z = CITY_Z0 + r * PITCH - STREET / 2;
      const delay = groundDelay(x, z) + 0.4;
      for (let k = -2; k <= 2; k++) {
        const s = k * 0.22;
        lines.cseg(x + s, z - STREET / 2 - 0.05, x + s, z - STREET / 2 - 0.5, delay, 0.2);
      }
    }
  }

  // ── Waterfront: boulevard, sea wall, shoreline ───────────────────────────
  const harborX = CITY_X0 + 2.6 * PITCH;
  const harborW = 12;
  const inHarbor = (x: number) => Math.abs(x - harborX) < harborW + 0.5;
  {
    const xa = BOARD.x0 + 0.6;
    const xb = BOARD.x1 - 0.6;
    lines.line(xa, COAST_Z - 0.75, xb, COAST_Z - 0.75, groundDelay);
    lines.line(xa, COAST_Z + 0.75, xb, COAST_Z + 0.75, groundDelay);
    lines.dashed(xa, COAST_Z, xb, COAST_Z, groundDelay);
    occ.take(BOARD.x0, COAST_Z - 1.1, BOARD.x1, BOARD.z1);
    // Sea wall (double line) running the full width of the board
    lines.line(BOARD.x0, SEAWALL_Z, BOARD.x1, SEAWALL_Z, groundDelay, 8);
    lines.line(BOARD.x0, SEAWALL_Z + 0.3, BOARD.x1, SEAWALL_Z + 0.3, groundDelay, 8);
    // Waterline, plus a broken surf line just offshore
    for (let x = BOARD.x0; x < BOARD.x1; x += 1.2) {
      if (inHarbor(x)) continue;
      const x2 = Math.min(BOARD.x1, x + 1.2);
      const d = groundDelay(x, shoreZ(x)) + 0.2;
      lines.cseg(x, shoreZ(x), x2, shoreZ(x2), d, 0.3);
      if (Math.sin(x * 1.7) + Math.sin(x * 0.37) > -0.4) {
        lines.cseg(x, shoreZ(x) + 0.9, x + 0.8, shoreZ(x + 0.8) + 0.9, d + 0.2, 0.3);
      }
    }
  }

  // ── River: embankments & bridges ─────────────────────────────────────
  {
    // Bank lines through the lowlands (the range has contour lines instead)
    const lowland = RIVER.filter((p) => p.z > MOUNTAINS.z1 - 1);
    for (const side of [-1, 1]) {
      for (let i = 0; i < lowland.length - 1; i++) {
        const a = lowland[i];
        const b = lowland[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l;
        const nz = dx / l;
        const oa = (a.halfW + 0.12) * side;
        const ob = (b.halfW + 0.12) * side;
        if (Math.min(shoreZ(a.x), shoreZ(b.x)) < Math.max(a.z, b.z)) continue;
        lines.seg(
          a.x + nx * oa, 0, a.z + nz * oa,
          b.x + nx * ob, 0, b.z + nz * ob,
          groundDelay(a.x, a.z) + 0.15, 0.25,
        );
      }
    }
    const crossings = [COAST_Z, SEAWALL_Z + 0.15];
    for (let r = 1; r < ROWS; r++) {
      if ([5, 6].some((c) => isBuilt(c, r - 1) || isBuilt(c, r))) {
        crossings.push(CITY_Z0 + r * PITCH - STREET / 2);
      }
    }
    for (const z of crossings) {
      const c = riverCrossing(z);
      if (!c) continue;
      const len = c.halfW * 2 + 1.6;
      const wide = z === SEAWALL_Z + 0.15 ? 1.1 : STREET + 0.5;
      const delay = INTRO.build + distNorm(c.x, z) * INTRO.buildSpread;
      boxes.push(c.x, -0.08, z, len, 0.14, wide, delay, 0);
      for (const sz of [-1, 1]) {
        boxes.push(c.x, 0.06, z + sz * (wide / 2 - 0.05), len, 0.16, 0.08, delay + 0.2, 0);
      }
    }
  }

  // ── Organic roads beyond the grid ────────────────────────────────────────
  // Streets follow the hillside contours, wind up the valley and peter out
  // into country lanes. All roads are laid first so houses can avoid them.
  const ROAD_HW = 0.42;
  const ribbon: number[] = [];
  const houseRuns: { pts: Pt[]; density: (x: number, z: number) => number }[] = [];

  const road = (pts: Pt[]) => {
    const s = resample(pts, 0.5);
    if (s.length < 2) return;
    // Short wet stretches become plank bridges level with the higher bank;
    // long ones (a road brushing along the river) are simply dropped.
    const deck: (number | null)[] = s.map((p) => terrainHeight(p.x, p.z) + 0.07);
    for (let i = 0; i < s.length; ) {
      if (!inRiver(s[i].x, s[i].z, 0.1)) {
        i++;
        continue;
      }
      let j = i;
      while (j < s.length && inRiver(s[j].x, s[j].z, 0.1)) j++;
      const ok = i > 0 && j < s.length && j - i < 16;
      const y = ok ? Math.max(deck[i - 1]!, deck[j]!) + 0.1 : null;
      for (let k = ok ? i - 1 : i; k < (ok ? j + 1 : j); k++) deck[k] = y;
      i = j;
    }
    const edge = (p: Sample, side: number): Pt => [
      p.x - p.tz * ROAD_HW * side,
      p.z + p.tx * ROAD_HW * side,
    ];
    for (let i = 0; i < s.length; i++) {
      const ya = deck[i];
      if (ya === null) continue;
      const bridged = ya > terrainHeight(s[i].x, s[i].z) + 0.12;
      const delay = landDelay(s[i].x, s[i].z) + 0.1;
      if (bridged) {
        const [lx, lz] = edge(s[i], -1);
        const [rx, rz] = edge(s[i], 1);
        lines.seg(lx, ya, lz, rx, ya, rz, delay + 0.2, 0.2);
      }
      const yb = deck[i + 1];
      if (i === s.length - 1 || yb === null || yb === undefined) continue;
      const [l0x, l0z] = edge(s[i], -1);
      const [r0x, r0z] = edge(s[i], 1);
      const [l1x, l1z] = edge(s[i + 1], -1);
      const [r1x, r1z] = edge(s[i + 1], 1);
      const y0 = ya - 0.03;
      const y1 = yb - 0.03;
      ribbon.push(l0x, y0, l0z, r0x, y0, r0z, l1x, y1, l1z, r0x, y0, r0z, r1x, y1, r1z, l1x, y1, l1z);
      for (const side of [-1, 1]) {
        const [ax, az] = edge(s[i], side);
        const [bx, bz] = edge(s[i + 1], side);
        lines.seg(ax, ya, az, bx, yb, bz, delay, 0.25);
      }
    }
    for (const p of s) occ.take(p.x - ROAD_HW, p.z - ROAD_HW, p.x + ROAD_HW, p.z + ROAD_HW);
  };

  const contourAt = (level: number, x: number) => {
    for (let z = MOUNTAINS.z1 + 1; z > MOUNTAINS.z1 - 20; z -= 0.2) {
      if (terrainHeight(x, z) >= level) return z;
    }
    return null;
  };

  // Terraced streets along the foothill contours
  const HILL_LEVELS: { level: number; x0: number; x1: number }[] = [
    { level: 0.35, x0: BOARD.x0 + 3, x1: BOARD.x1 - 3 },
    { level: 1.2, x0: BOARD.x0 + 8, x1: BOARD.x1 - 8 },
    { level: 2.3, x0: -42, x1: 46 },
  ];
  HILL_LEVELS.forEach(({ level, x0, x1 }, li) => {
    let cur: Pt[] = [];
    const flush = () => {
      if (cur.length > 5) {
        const pts = smoothPts(cur);
        road(pts);
        houseRuns.push({
          pts,
          density: (x, z) => {
            const u = urbanity(x, CITY_Z0 + 2);
            const cluster = smoothstep(0.2, 0.45, noise2(x * 0.09 + li * 5.1, z * 0.09 + 3.3));
            return Math.min(0.95, (0.3 + 1.6 * u) * (1 - li * 0.2)) * cluster;
          },
        });
      }
      cur = [];
    };
    for (let x = x0; x <= x1; x += 0.8) {
      const z = contourAt(level, x);
      if (z === null || (cur.length && Math.abs(z - cur[cur.length - 1][1]) > 1.6)) {
        flush();
        if (z === null) continue;
      }
      cur.push([x, z]);
    }
    flush();
  });

  // Winding streets from the grid up the slopes
  {
    let k = 0;
    for (let c = 1; c < COLS; c++) {
      const rows = Array.from({ length: ROWS }, (_, r) => r).filter((r) => isBuilt(c - 1, r) || isBuilt(c, r));
      if (!rows.length) continue;
      const x = CITY_X0 + c * PITCH - STREET / 2;
      if (inRiver(x, CITY_Z0, 3)) continue;
      if (k++ % 3 !== 1) continue;
      const sgn = k % 2 ? 1 : -1;
      const z0 = CITY_Z0 + rows[0] * PITCH - 0.4;
      const zA = contourAt(0.35, x + 1.6 * sgn);
      const zB = contourAt(1.2, x - 0.8 * sgn);
      const zC = contourAt(2.3, x + 0.6 * sgn);
      if (zA === null || zB === null) continue;
      const ctrl: Pt[] = [
        [x, z0],
        [x, Math.min(z0 - 2, CITY_Z0 - 1.8)],
        [x + 1.6 * sgn, zA],
        [x - 0.8 * sgn, zB],
      ];
      if (zC !== null && zC < zB - 1.2) ctrl.push([x + 0.6 * sgn, zC]);
      const pts = catmull(ctrl, 10);
      road(pts);
      houseRuns.push({ pts, density: () => 0.5 });
    }
  }

  // Valley road climbing beside the river to a mountain village
  {
    const pts: Pt[] = [];
    RIVER.forEach((p, i) => {
      if (p.z < MOUNTAINS.z0 + 9 || p.z > CITY_Z0 - 0.8) return;
      const a = RIVER[Math.max(0, i - 1)];
      const b = RIVER[Math.min(RIVER.length - 1, i + 1)];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const off = p.halfW + 1.6;
      pts.push([p.x + ((b.z - a.z) / l) * off, p.z - ((b.x - a.x) / l) * off]);
    });
    if (pts.length > 4) {
      const smooth = smoothPts(pts, 6);
      smooth.push([smooth[smooth.length - 1][0], CITY_Z0 - 0.3]);
      road(smooth);
      const villageZ = MOUNTAINS.z1 - 11;
      houseRuns.push({
        pts: smooth,
        density: (_x, z) => 0.1 + 0.75 * Math.exp(-(((z - villageZ) / 4.5) ** 2)),
      });
    }
  }

  // Country lanes continuing the cross streets out to the farms
  for (const r of [1, 3, 4]) {
    const cols = Array.from({ length: COLS }, (_, c) => c).filter((c) => isBuilt(c, r - 1) || isBuilt(c, r));
    if (!cols.length) continue;
    const z = CITY_Z0 + r * PITCH - STREET / 2;
    for (const dir of [-1, 1]) {
      const start = dir < 0 ? blockRect(cols[0], r).x0 - 0.2 : blockRect(cols[cols.length - 1], r).x1 + 0.2;
      const end = dir < 0 ? BOARD.x0 + 0.4 : BOARD.x1 - 0.4;
      const len = Math.abs(end - start);
      if (len < 6) continue;
      const phase = rand(0, Math.PI * 2);
      const pts: Pt[] = [];
      for (let s = 0; s <= len; s += 1.5) {
        const wz = z + Math.sin(s * 0.16 + phase) * 2.2 * smoothstep(0, 9, s);
        pts.push([start + dir * s, Math.min(COAST_Z - 2.5, Math.max(MOUNTAINS.z1 + 1, wz))]);
      }
      road(pts);
      houseRuns.push({ pts, density: (x, zz) => 0.05 + 0.6 * urbanity(x, zz) });
    }
  }

  // Cul-de-sacs and crescents where the grid gives way to suburbs
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (kinds[c][r] !== "open") continue;
      const b = blockRect(c, r);
      if (urbanity(b.cx, b.cz) < 0.04) continue;
      const dirs = NEIGHBOURS.filter(([dc, dr]) => isBuilt(c + dc, r + dr));
      if (!dirs.length) continue;
      const [dc, dr] = dirs[Math.floor(rng() * dirs.length)];
      const reach = BLOCK / 2 + STREET / 2;
      const sx = b.cx + dc * reach;
      const sz = b.cz + dr * reach;
      if (rng() < 0.55) {
        // Lollipop: a stem off the street ending in a turning circle
        const R = 1.15;
        const cx = b.cx - dc * 0.5;
        const cz = b.cz - dr * 0.5;
        occ.take(cx - 0.6, cz - 0.6, cx + 0.6, cz + 0.6);
        addTree(cx, cz, 0.9);
        road([
          [sx, sz],
          [cx + dc * R, cz + dr * R],
        ]);
        const loop: Pt[] = [];
        for (let i = 0; i <= 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          loop.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]);
        }
        road(loop);
        houseRuns.push({ pts: loop, density: () => 0.95 });
        houseRuns.push({ pts: [[sx, sz], [cx, cz]], density: () => 0.8 });
      } else {
        // Crescent: leaves the street and loops back to it
        const tx = dr;
        const tz = dc;
        const pts = catmull(
          [
            [sx - tx * 2, sz - tz * 2],
            [b.cx - tx * 1.6 + dc * 0.8, b.cz - tz * 1.6 + dr * 0.8],
            [b.cx - dc * 1.6, b.cz - dr * 1.6],
            [b.cx + tx * 1.6 + dc * 0.8, b.cz + tz * 1.6 + dr * 0.8],
            [sx + tx * 2, sz + tz * 2],
          ],
          8,
        );
        road(pts);
        houseRuns.push({ pts, density: () => 0.85 });
      }
    }
  }

  // Houses along all of the organic roads
  for (const { pts, density } of houseRuns) {
    for (const p of resample(pts, 1.45)) {
      for (const side of [-1, 1]) {
        if (rng() > density(p.x, p.z)) continue;
        const w = rand(0.75, 1.1);
        const d = rand(0.7, 0.95);
        const off = ROAD_HW + 0.35 + Math.max(w, d) / 2;
        const x = p.x - p.tz * off * side;
        const z = p.z + p.tx * off * side;
        const m = 0.12;
        if (z > COAST_Z - 1.3 || terrainHeight(x, z) > 5) continue;
        if (!occ.free(x - w / 2 - m, z - d / 2 - m, x + w / 2 + m, z + d / 2 + m)) continue;
        if (!addHouse(x, z, w, d)) continue;
        occ.take(x - w / 2 - m, z - d / 2 - m, x + w / 2 + m, z + d / 2 + m);
        if (rng() < 0.45) {
          const gx = x - p.tz * 1.05 * side;
          const gz = z + p.tx * 1.05 * side;
          if (occ.free(gx - 0.3, gz - 0.3, gx + 0.3, gz + 0.3)) {
            occ.take(gx - 0.3, gz - 0.3, gx + 0.3, gz + 0.3);
            addTree(gx, gz, 0.7, terrainHeight(gx, gz));
          }
        }
      }
    }
  }

  // ── Harbour: cruise terminal, breakwater & lighthouse ───────────────────
  const piers: { x0: number; x1: number; z1: number }[] = [];
  let apronZ = 0;
  for (let x = harborX - harborW; x <= harborX + harborW; x += 0.5) apronZ = Math.max(apronZ, shoreZ(x));
  apronZ += 2.2;
  const ship = { x: harborX + 1.5, z: apronZ + 1.6, length: 19, beam: 2.5 };
  const breakZ = ship.z + ship.beam / 2 + 1.7;
  const lightX = harborX + 6;
  {
    const z0 = SEAWALL_Z + 0.3;
    const delay = buildDelay(harborX, apronZ);
    boxes.push(harborX, 0, (z0 + apronZ) / 2, harborW * 2, 0.3, apronZ - z0, delay, rng());
    // Terminal hall with a canopy and a small control tower
    const tz = z0 + 1.8;
    boxes.push(harborX - 4, 0.3, tz, 8, 1.5, 2.4, delay + 0.3, rng());
    boxes.push(harborX - 4, 1.8, tz, 8.6, 0.14, 3, delay + 0.5, 0);
    boxes.push(harborX - 8.9, 0.3, tz, 1.1, 3.2, 1.1, delay + 0.4, rng());
    boxes.push(harborX - 8.9, 3.5, tz, 1.5, 0.5, 1.5, delay + 0.6, rng());
    // Car park with a few parked cars
    for (let x = harborX + 1.5; x < harborX + harborW - 0.5; x += 0.6) {
      lines.seg(x, 0.31, z0 + 0.6, x, 0.31, z0 + 1.7, delay + 0.6, 0.2);
      if (rng() < 0.45) boxes.push(x + 0.3, 0.3, z0 + 1.15, 0.28, 0.22, 0.55, detailDelay(), rng());
    }
    // Bollards and gangways along the quay
    for (let x = harborX - harborW + 0.8; x < harborX + harborW; x += 1.6) {
      boxes.push(x, 0.3, apronZ - 0.18, 0.14, 0.14, 0.14, detailDelay(), 0);
    }
    for (const gx of [ship.x - 4, ship.x + 2.5]) {
      const gz0 = apronZ - 0.6;
      const gz1 = ship.z - ship.beam / 2 + 0.1;
      boxes.push(gx, 0.3, gz0, 0.4, 0.75, 0.4, detailDelay(), 0);
      boxes.push(gx, 1.05, (gz0 + gz1) / 2, 0.32, 0.2, gz1 - gz0, detailDelay() + 0.2, 0);
    }
    // Breakwater sheltering the berth, with a lighthouse at its tip
    const bx0 = harborX - harborW + 0.6;
    const chain: Pt[] = [];
    for (let z = apronZ + 0.6; z < breakZ; z += 1.1) chain.push([bx0, z]);
    for (let x = bx0; x < lightX - 0.6; x += 1.1) chain.push([x, breakZ]);
    for (const [x, z] of chain) {
      boxes.push(x + rand(-0.1, 0.1), 0, z, rand(0.9, 1.2), rand(0.28, 0.42), rand(0.9, 1.2), detailDelay(), rng());
    }
    const ld = INTRO.details + 0.4;
    boxes.push(lightX, 0, breakZ, 1.4, 0.45, 1.4, ld, 0);
    boxes.push(lightX, 0.45, breakZ, 0.6, 2.6, 0.6, ld + 0.1, 0);
    boxes.push(lightX, 3.05, breakZ, 0.95, 0.1, 0.95, ld + 0.2, 0);
    boxes.push(lightX, 3.15, breakZ, 0.45, 0.42, 0.45, ld + 0.25, 0);
    boxes.push(lightX, 3.57, breakZ, 0.6, 0.12, 0.6, ld + 0.3, 0);
    piers.push({ x0: bx0 - 1, x1: lightX + 1.2, z1: breakZ + 1 });
  }

  // ── Coast: piers, promenade trees, beach umbrellas ───────────────────────
  {
    const pierXs = [CITY_X0 + 9.4 * PITCH, CITY_X0 + 11.8 * PITCH, CITY_X1 + 9];
    for (const px of pierXs) {
      const z0 = shoreZ(px) - 1;
      const len = rand(6, 9);
      boxes.push(px, 0, z0 + len / 2, 1.6, 0.28, len, detailDelay(), rng());
      boxes.push(px, 0.28, z0 + len - 0.8, 1.1, 0.5, 1.0, detailDelay(), rng());
      piers.push({ x0: px - 1.2, x1: px + 1.2, z1: z0 + len + 0.5 });
    }
    // Promenade trees & benches along the sea wall
    for (let x = BOARD.x0 + 1; x < BOARD.x1 - 1; x += 2.4) {
      addTree(x + rand(-0.3, 0.3), SEAWALL_Z - 0.75, 0.7);
      if (rng() < 0.25 && !inRiver(x + 1.2, SEAWALL_Z - 0.6)) {
        boxes.push(x + 1.2, 0, SEAWALL_Z - 0.55, 0.6, 0.15, 0.2, detailDelay(), rng());
      }
    }
    // Beach umbrellas
    for (let i = 0; i < (low ? 10 : 22); i++) {
      const x = rand(BOARD.x0 + 3, BOARD.x1 - 3);
      const z = rand(SEAWALL_Z + 1, shoreZ(x) - 1);
      if (z > shoreZ(x) - 1 || inRiver(x, z, 1) || inHarbor(x) || piers.some((p) => x > p.x0 && x < p.x1)) continue;
      boxes.push(x, 0, z, 0.08, 0.5, 0.08, detailDelay(), rng());
      trees.push(x, 0.55, z, 0.42, 0.12, 0.42, detailDelay(), rng());
    }
  }

  // ── Landscape: forests, copses and irregular farm fields ────────────────
  {
    // Riverside willows
    for (const p of RIVER) {
      if (p.z < MOUNTAINS.z1 - 4 || p.z > CITY_Z0 - 0.5 || rng() < 0.4) continue;
      const side = rng() < 0.5 ? -1 : 1;
      const x = p.x + side * (p.halfW + rand(0.8, 1.6));
      if (!occ.free(x - 0.3, p.z - 0.3, x + 0.3, p.z + 0.3)) continue;
      occ.take(x - 0.3, p.z - 0.3, x + 0.3, p.z + 0.3);
      addTree(x, p.z, 0.9, terrainHeight(p.x, p.z));
    }

    // Fields on a jittered grid wherever the countryside is flat and free;
    // where a road or house is in the way, try four smaller paddocks instead.
    const field = (x: number, z: number, size: number) => {
      const m = 0.4;
      if (!occ.free(x - m, z - m, x + size + m, z + size + m)) return false;
      const jit = size * 0.1;
      const j = () => rand(-jit, jit);
      const q: Pt[] = [
        [x + j(), z + j()],
        [x + size + j(), z + j()],
        [x + size + j(), z + size + j()],
        [x + j(), z + size + j()],
      ];
      if (Math.max(...q.map(([qx, qz]) => terrainHeight(qx, qz))) > 0.12) return false;
      if (q.some(([qx, qz]) => inRiver(qx, qz, 0.8))) return false;
      occ.take(x - m, z - m, x + size + m, z + size + m);
      const at = (u: number, v: number): Pt => {
        const ax = q[0][0] + (q[1][0] - q[0][0]) * u;
        const az = q[0][1] + (q[1][1] - q[0][1]) * u;
        const bx = q[3][0] + (q[2][0] - q[3][0]) * u;
        const bz = q[3][1] + (q[2][1] - q[3][1]) * u;
        return [ax + (bx - ax) * v, az + (bz - az) * v];
      };
      const kind = rng();
      const delay = groundDelay(x, z) + 0.2;
      if (kind < 0.2) {
        const k = size > 3 ? 3 : 2;
        for (let a = 0; a < k; a++) {
          for (let b = 0; b < k; b++) {
            const [tx, tz] = at((a + 0.5) / k, (b + 0.5) / k);
            addTree(tx, tz, 0.7);
          }
        }
        return true;
      }
      for (let k = 0; k < 4; k++) {
        const [ax, az] = q[k];
        const [bx, bz] = q[(k + 1) % 4];
        lines.seg(ax, 0, az, bx, 0, bz, delay + k * 0.06, 0.3);
      }
      if (kind < 0.85) {
        const alongU = kind < 0.52;
        const step = 0.45 / size;
        for (let t = step; t < 1 - step / 2; t += step) {
          const [ax, az] = alongU ? at(0, t) : at(t, 0);
          const [bx, bz] = alongU ? at(1, t) : at(t, 1);
          lines.seg(ax, 0, az, bx, 0, bz, delay + 0.3, 0.3);
        }
      }
      if (size > 3 && rng() < 0.3) {
        const [hx, hz] = at(rand(0.2, 0.8), rand(0.2, 0.8));
        addHouse(hx, hz, 0.9, 0.65);
      }
      return true;
    };
    const cell = 4.6;
    for (let x = BOARD.x0 + 1; x + cell < BOARD.x1 - 1; x += cell + 0.7) {
      for (let z = MOUNTAINS.z1 - 1; z + cell < COAST_Z - 1.2; z += cell + 0.7) {
        if (urbanity(x + cell / 2, z + cell / 2) > 0.12) continue;
        if (field(x, z, cell)) continue;
        const half = cell / 2 - 0.2;
        for (const [dx, dz] of [[0, 0], [half + 0.4, 0], [0, half + 0.4], [half + 0.4, half + 0.4]]) {
          field(x + dx, z + dz, half);
        }
      }
    }

    // Forest on the foothills and copses in the countryside
    const n = low ? 900 : 1800;
    for (let i = 0; i < n; i++) {
      const x = rand(BOARD.x0 + 1, BOARD.x1 - 1);
      const z = rand(MOUNTAINS.z0 + 1, COAST_Z - 2);
      const h = terrainHeight(x, z);
      if (h > 7.5) continue;
      if (z > MOUNTAINS.z1 + 0.5) {
        if (urbanity(x, z) > 0.06 || noise2(x * 0.16 + 1.7, z * 0.16 + 8.2) < 0.66) continue;
      } else {
        const dense = noise2(x * 0.13 + 5, z * 0.13);
        if (dense < 0.42 + h * 0.035) continue;
        const slope = Math.abs(terrainHeight(x + 0.6, z) - h) + Math.abs(terrainHeight(x, z + 0.6) - h);
        if (slope > 1.4) continue;
      }
      if (!occ.free(x - 0.3, z - 0.3, x + 0.3, z + 0.3)) continue;
      occ.take(x - 0.3, z - 0.3, x + 0.3, z + 0.3);
      addTree(x, z, rand(0.6, 0.9), Math.max(h, 0.001));
    }
  }

  // ── Traffic ──────────────────────────────────────────────────────────────
  {
    /** Longest run of consecutive indices for which `ok` holds. */
    const longestRun = (n: number, ok: (i: number) => boolean) => {
      let best: [number, number] | null = null;
      let start = -1;
      for (let i = 0; i <= n; i++) {
        if (i < n && ok(i)) {
          if (start < 0) start = i;
        } else if (start >= 0) {
          if (!best || i - 1 - start > best[1] - best[0]) best = [start, i - 1];
          start = -1;
        }
      }
      return best;
    };
    const streets: { x: number; z: number; dx: number; dz: number; len: number }[] = [];
    for (let c = 1; c < COLS; c++) {
      const x = CITY_X0 + c * PITCH - STREET / 2;
      const run = longestRun(ROWS, (r) => isBuilt(c - 1, r) && isBuilt(c, r));
      if (!run) continue;
      const z0 = blockRect(c, run[0]).z0 - 0.6;
      const z1 = blockRect(c, run[1]).z1 + 0.6;
      let wet = false;
      for (let z = z0; z <= z1; z += 0.5) wet ||= inRiver(x, z, 0.2);
      if (wet) continue;
      streets.push({ x, z: z0, dx: 0, dz: 1, len: z1 - z0 });
    }
    for (let r = 1; r < ROWS; r++) {
      const run = longestRun(COLS, (c) => isBuilt(c, r - 1) && isBuilt(c, r));
      if (!run) continue;
      const x0 = blockRect(run[0], r).x0 - 0.6;
      const x1 = blockRect(run[1], r).x1 + 0.6;
      streets.push({ x: x0, z: CITY_Z0 + r * PITCH - STREET / 2, dx: 1, dz: 0, len: x1 - x0 });
    }
    // The waterfront boulevard is the busiest road, so it gets a double share.
    const coast = { x: BOARD.x0 + 1, z: COAST_Z, dx: 1, dz: 0, len: BOARD.x1 - BOARD.x0 - 2 };
    streets.push(coast, coast);

    const move: number[] = [];
    const n = low ? 34 : 70;
    for (let i = 0; i < n; i++) {
      const s = streets[Math.floor(rng() * streets.length)];
      const dir = rng() < 0.5 ? 1 : -1;
      const lane = dir * 0.36;
      const sx = s.x + (s.dz ? lane : 0) + (dir < 0 ? s.dx * s.len : 0);
      const sz = s.z + (s.dx ? -lane : 0) + (dir < 0 ? s.dz * s.len : 0);
      const along = 0.55;
      const across = 0.28;
      cars.push(
        sx,
        0.02,
        sz,
        s.dx ? along : across,
        0.24,
        s.dz ? along : across,
        detailDelay(),
        rng(),
      );
      move.push(s.dx * dir, s.dz * dir, s.len, rand(1.6, 3.4));
    }
    cars.move = move;
  }

  // ── Ocean ──────────────────────────────────────────────────────────────
  const tickPos: number[] = [];
  const tickSeed: number[] = [];
  {
    const n = low ? 700 : 1500;
    for (let i = 0; i < n; i++) {
      const x = rand(BOARD.x0 + 1, BOARD.x1 - 1.5);
      const z = rand(shoreZ(x) + 1.6, OCEAN_Z1 - 0.8);
      if (piers.some((p) => x > p.x0 && x < p.x1 && z < p.z1)) continue;
      const len = rand(0.18, 0.7);
      const s = rng();
      tickPos.push(x, 0.03, z, x + len, 0.03, z);
      tickSeed.push(s, s);
    }
  }

  const boats: Boat[] = Array.from({ length: 5 }, () => ({
    x0: BOARD.x0 + 4,
    x1: BOARD.x1 - 4,
    z: rand(breakZ + 3.5, OCEAN_Z1 - 4),
    speed: rand(0.6, 1.3) * (rng() < 0.5 ? 1 : -1),
    phase: rng(),
    scale: rand(0.8, 1.3),
  }));

  const carSet = cars.build();
  return {
    boxes: boxes.build(),
    trees: trees.build(),
    forest: forest.build(),
    cars: { ...carSet, move: new Float32Array(cars.move) },
    ground: lines.build(),
    roads: new Float32Array(ribbon),
    ticks: { position: new Float32Array(tickPos), seed: new Float32Array(tickSeed) },
    boats,
    ship,
  };
}

function mkRect(x0: number, z0: number, x1: number, z1: number): Rect {
  return { x0, z0, x1, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
}

function inset(r: Rect, m: number): Rect {
  return mkRect(r.x0 + m, r.z0 + m, r.x1 - m, r.z1 - m);
}
