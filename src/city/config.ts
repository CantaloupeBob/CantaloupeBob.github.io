// ─── World dimensions ─────────────────────────────────────────────────────────
// The city is a grid of square blocks separated by streets. X is the long axis
// (runs lower-left → upper-right on screen), Z is the short axis.

export const BLOCK = 6;
export const STREET = 1.6;
export const COLS = 14;
export const ROWS = 6;
export const PITCH = BLOCK + STREET;

export const CITY_W = COLS * BLOCK + (COLS - 1) * STREET;
export const CITY_D = ROWS * BLOCK + (ROWS - 1) * STREET;
export const CITY_X0 = -CITY_W / 2;
export const CITY_X1 = CITY_W / 2;
export const CITY_Z0 = -CITY_D / 2;
export const CITY_Z1 = CITY_D / 2;

// ─── Landscape ───────────────────────────────────────────────────────────────
// Mountains rise behind the city (-Z, upper-left on screen), the ocean opens
// in front of it (+Z, lower-right). A river runs from the range to the sea.

/** Foothills start here; the range climbs towards MOUNTAINS.z0. */
export const MOUNTAINS = {
  z1: CITY_Z0 - 4.5,
  z0: CITY_Z0 - 36,
};

/** Sea wall along the front of the city; the beach and ocean lie beyond it. */
export const SEAWALL_Z = CITY_Z1 + 3.4;
export const OCEAN_Z1 = CITY_Z1 + 32;

/** The model's base board — everything sits on this slab. */
export const BOARD = {
  x0: CITY_X0 - 16,
  x1: CITY_X1 + 16,
  z0: MOUNTAINS.z0,
  z1: OCEAN_Z1,
  thickness: 0.8,
};

export const DOWNTOWN = {
  x: CITY_X0 + 8.6 * PITCH,
  z: CITY_Z0 + 2.4 * PITCH,
};

export const MAX_GENERIC_HEIGHT = 22;

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cx: number;
  cz: number;
}

export function blockRect(col: number, row: number): Rect {
  const x0 = CITY_X0 + col * PITCH;
  const z0 = CITY_Z0 + row * PITCH;
  return {
    x0,
    z0,
    x1: x0 + BLOCK,
    z1: z0 + BLOCK,
    cx: x0 + BLOCK / 2,
    cz: z0 + BLOCK / 2,
  };
}

// ─── Intro choreography (seconds from page load) ──────────────────────────────

export const INTRO = {
  board: 0.25,
  ground: 0.55,
  groundSpread: 1.0,
  build: 1.35,
  buildSpread: 1.7,
  rise: 0.9,
  landmarks: 2.1,
  details: 3.1,
  detailSpread: 0.8,
  markers: 3.9,
  markerStagger: 0.09,
  labels: 4.5,
  end: 5.1,
};

// ─── Camera ───────────────────────────────────────────────────────────────────

const DEG = Math.PI / 180;

export const CAMERA = {
  azimuth: -55 * DEG,
  elevation: 37 * DEG,
  introAzimuth: -28 * DEG,
  introElevation: 62 * DEG,
  distance: 400,
  minZoomFactor: 0.75,
  maxZoomFactor: 9,
};

// ─── Palettes ────────────────────────────────────────────────────────────────
// Kept in sync with the CSS tokens in styles/global.css.

export interface Palette {
  bg: string;
  board: string;
  paper: string;
  ink: string;
  lineAlpha: number;
  water: string;
  land: string;
  sand: string;
}

// "Riso print": navy ink on oat paper, sea-glass water, sage hills.
export const PALETTES: Record<"light" | "dark", Palette> = {
  light: {
    bg: "#ece8dc",
    board: "#e4dfcf",
    paper: "#f8f6ee",
    ink: "#1f2a4a",
    lineAlpha: 0.84,
    water: "#a9d4cf",
    land: "#c4cfae",
    sand: "#ecdcb4",
  },
  dark: {
    bg: "#10151f",
    board: "#151b27",
    paper: "#1c2433",
    ink: "#d6dfef",
    lineAlpha: 0.6,
    water: "#1b3a45",
    land: "#223227",
    sand: "#2f2c27",
  },
};
