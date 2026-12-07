import { stuffItems, workItems } from "../content";
import { blockRect, type Rect } from "./config";

// ─── Landmark placement ───────────────────────────────────────────────────────
// Single source of truth for where each content section lives in the city.
// The generator leaves these blocks free, the scene draws landmarks here, and
// the location registry derives camera focus + marker anchors from them.

export type LocationId = "about" | "work" | "stuff" | "open-source" | "contact";
export type Vec3 = [number, number, number];

export const LANDMARK_BLOCKS: Record<LocationId, [number, number]> = {
  about: [4, 4],
  work: [7, 2],
  stuff: [10, 4],
  "open-source": [1, 2],
  contact: [13, 0],
};

export const PARK_BLOCKS: [number, number][] = [
  [12, 0],
  [12, 1],
  [13, 1],
];

const rect = (id: LocationId): Rect => blockRect(...LANDMARK_BLOCKS[id]);

// ─── Melon House (About) ──────────────────────────────────────────────────────

export const MELON_HOUSE = (() => {
  const b = rect("about");
  const baseH = 2.2;
  const drumH = 1.3;
  const domeR = 2.1;
  return {
    cx: b.cx,
    cz: b.cz,
    baseSize: 5,
    baseH,
    drumR: 1.9,
    drumH,
    domeR,
    top: baseH + drumH + domeR,
  };
})();

// ─── Exchange Tower (Work) ────────────────────────────────────────────────────
// One setback tier per role. The first entry in `workItems` sits at the top.

export const WORK_TOWER = (() => {
  const b = rect("work");
  const lobbyH = 2.4;
  const tierH = 4.2;
  const n = workItems.length;
  const tiers = workItems.map((item, i) => {
    const level = n - 1 - i;
    const size = Math.max(1.8, 4.4 - level * 0.75);
    const y0 = lobbyH + level * tierH;
    return {
      slug: item.slug,
      level,
      size,
      y0,
      h: tierH,
      anchor: [b.cx - size / 2, y0 + tierH * 0.55, b.cz + size / 2] as Vec3,
    };
  });
  const top = lobbyH + n * tierH;
  return {
    cx: b.cx,
    cz: b.cz,
    lobbySize: 5.4,
    lobbyH,
    tiers,
    top,
    crownSize: Math.max(1.2, 4.4 - n * 0.75 - 0.6),
    crownH: 0.9,
    spireH: 4,
  };
})();

// ─── Workshop Row (Stuff) ─────────────────────────────────────────────────────
// Each project gets its own lot (four per block). Shapes cycle so new entries
// automatically get a building.

export const STUFF_SHAPES = ["twin", "billboard", "crane", "basket"] as const;
export type StuffShape = (typeof STUFF_SHAPES)[number];

const SHAPE_TOP: Record<StuffShape, number> = {
  twin: 6.2,
  billboard: 5.4,
  crane: 7.6,
  basket: 3.4,
};

export const STUFF_LOTS = (() => {
  const [c0, r0] = LANDMARK_BLOCKS.stuff;
  return stuffItems.map((item, i) => {
    const b = blockRect(c0 + Math.floor(i / 4), r0);
    const k = i % 4;
    const cx = b.x0 + 1.5 + (k % 2) * 3;
    const cz = b.z0 + 1.5 + Math.floor(k / 2) * 3;
    const shape = STUFF_SHAPES[i % STUFF_SHAPES.length];
    const top = SHAPE_TOP[shape];
    return {
      slug: item.slug,
      index: i,
      shape,
      cx,
      cz,
      top,
      anchor: [cx, top + 0.5, cz] as Vec3,
    };
  });
})();

export const STUFF_BLOCKS: [number, number][] = Array.from(
  { length: Math.max(1, Math.ceil(stuffItems.length / 4)) },
  (_, i) => [LANDMARK_BLOCKS.stuff[0] + i, LANDMARK_BLOCKS.stuff[1]],
);

export const STUFF_CENTER = (() => {
  const first = blockRect(...STUFF_BLOCKS[0]);
  const last = blockRect(...STUFF_BLOCKS[STUFF_BLOCKS.length - 1]);
  return { cx: (first.x0 + last.x1) / 2, cz: first.cz };
})();

// ─── The Commons (Open Source) ────────────────────────────────────────────────

export const COMMONS = (() => {
  const b = rect("open-source");
  return { cx: b.cx, cz: b.cz, roofY: 2.4, top: 3.4 };
})();

// ─── Signal Tower (Contact) ───────────────────────────────────────────────────

export const SIGNAL_TOWER = (() => {
  const b = rect("contact");
  return { cx: b.cx, cz: b.cz, height: 15, baseW: 2.2, topW: 0.35 };
})();

/** Centres used to keep generic buildings low around landmarks. */
export const LANDMARK_CENTERS: { x: number; z: number }[] = [
  { x: MELON_HOUSE.cx, z: MELON_HOUSE.cz },
  { x: WORK_TOWER.cx, z: WORK_TOWER.cz },
  { x: STUFF_CENTER.cx, z: STUFF_CENTER.cz },
  { x: COMMONS.cx, z: COMMONS.cz },
  { x: SIGNAL_TOWER.cx, z: SIGNAL_TOWER.cz },
];

export function isReservedBlock(col: number, row: number): boolean {
  const key = (c: number, r: number) => c === col && r === row;
  return (
    Object.entries(LANDMARK_BLOCKS).some(
      ([id, [c, r]]) => id !== "stuff" && key(c, r),
    ) ||
    STUFF_BLOCKS.some(([c, r]) => key(c, r)) ||
    PARK_BLOCKS.some(([c, r]) => key(c, r))
  );
}
