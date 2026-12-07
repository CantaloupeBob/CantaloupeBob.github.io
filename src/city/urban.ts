import { BOARD, CITY_Z0, CITY_Z1, DOWNTOWN, MOUNTAINS } from "./config";
import { noise2 } from "./geo";

// ─── Urban form ──────────────────────────────────────────────────────────────
// How "city" a spot is, from 0 (countryside) to 1 (downtown core). It drives
// which blocks get towers, mid-rise, houses or nothing, so the city tapers off
// into suburbs, foothill streets and farmland instead of ending at a hard edge.

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The older low-rise town on the west bank, around the river mouth. */
export const OLD_TOWN = { x: -24, z: 6 };

export function urbanity(x: number, z: number) {
  const core = Math.exp(-(((x - DOWNTOWN.x) / 24) ** 2 + ((z - DOWNTOWN.z) / 17) ** 2));
  const old = 0.6 * Math.exp(-(((x - OLD_TOWN.x) / 17) ** 2 + ((z - OLD_TOWN.z) / 13) ** 2));
  const shore =
    0.42 *
    Math.exp(-(((z - (CITY_Z1 - 2)) / 9) ** 2)) *
    smooth(BOARD.x0 + 8, -20, x) *
    smooth(BOARD.x1 - 8, 30, x);
  let u = Math.max(core, old, shore);
  // The city thins out as the ground rises towards the range.
  u *= 0.25 + 0.75 * smooth(MOUNTAINS.z1 - 6, CITY_Z0 + 12, z);
  u += (noise2(x * 0.11 + 7.3, z * 0.11 - 2.1) - 0.5) * 0.22;
  return Math.min(1, Math.max(0, u));
}

/** Generic building height around downtown: a peaked skyline. */
export function skylineHeight(x: number, z: number) {
  const dd = Math.hypot(x - DOWNTOWN.x, (z - DOWNTOWN.z) * 1.25);
  return 0.9 + 16 * Math.exp(-((dd / 12) ** 2)) + 6 * Math.exp(-((dd / 26) ** 2));
}
