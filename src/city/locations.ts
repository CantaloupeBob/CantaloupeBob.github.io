import { stuffItems, workItems } from "../content";
import {
  COMMONS,
  MELON_HOUSE,
  SIGNAL_TOWER,
  STUFF_CENTER,
  STUFF_LOTS,
  WORK_TOWER,
  type LocationId,
  type Vec3,
} from "./layout";

export type { LocationId } from "./layout";

// ─── Location registry ────────────────────────────────────────────────────────
// The city's navigation system: every marker, menu entry, camera move and
// content panel is driven from these records.

export type IconName =
  | "melon"
  | "briefcase"
  | "wrench"
  | "branch"
  | "antenna"
  | "floor"
  | "lot";

export interface CameraFocus {
  /** World point the camera centres on. */
  focus: Vec3;
  /** World units that should fit inside the visible (non-panel) area. */
  span: number;
  /** Small azimuth offset (radians) so each arrival feels distinct. */
  azOffset: number;
  /** Elevation (radians) for the close-up view. */
  elevation: number;
}

export interface CityLocation extends CameraFocus {
  id: LocationId;
  section: string;
  place: string;
  code: string;
  blurb: string;
  color: string;
  tint: string;
  icon: IconName;
  route: string;
  anchor: Vec3;
  /** Radius kept in full contrast when this location is focused. */
  clearRadius: number;
}

export interface SubLocation extends CameraFocus {
  key: string;
  slug: string;
  parent: LocationId;
  label: string;
  route: string;
  anchor: Vec3;
}

const DEG = Math.PI / 180;

export const LOCATIONS: CityLocation[] = [
  {
    id: "about",
    section: "About",
    place: "Melon House",
    code: "A-01",
    blurb: "Who lives here",
    color: "#ef4f78",
    tint: "#ffd0dc",
    icon: "melon",
    route: "/about",
    focus: [MELON_HOUSE.cx, 2.4, MELON_HOUSE.cz],
    anchor: [MELON_HOUSE.cx, MELON_HOUSE.top + 0.7, MELON_HOUSE.cz],
    span: 15,
    azOffset: 8 * DEG,
    elevation: 30 * DEG,
    clearRadius: 6,
  },
  {
    id: "work",
    section: "Work",
    place: "Exchange Tower",
    code: "B-02",
    blurb: "Floors of past roles",
    color: "#2f5fd0",
    tint: "#cbd8fb",
    icon: "briefcase",
    route: "/work",
    focus: [WORK_TOWER.cx, WORK_TOWER.top * 0.55, WORK_TOWER.cz],
    anchor: [WORK_TOWER.cx, WORK_TOWER.top + WORK_TOWER.crownH + WORK_TOWER.spireH + 0.4, WORK_TOWER.cz],
    span: 26,
    azOffset: -7 * DEG,
    elevation: 24 * DEG,
    clearRadius: 6,
  },
  {
    id: "stuff",
    section: "Stuff",
    place: "Workshop Row",
    code: "C-03",
    blurb: "Things made out of boredom",
    color: "#d99511",
    tint: "#f7e1a6",
    icon: "wrench",
    route: "/stuff",
    focus: [STUFF_CENTER.cx, 2.6, STUFF_CENTER.cz],
    anchor: [STUFF_CENTER.cx + 2.4, 9.2, STUFF_CENTER.cz - 2.4],
    span: 17,
    azOffset: 10 * DEG,
    elevation: 31 * DEG,
    clearRadius: 7,
  },
  {
    id: "open-source",
    section: "Open Source",
    place: "The Commons",
    code: "D-04",
    blurb: "Public works & contributions",
    color: "#11957f",
    tint: "#bfe8df",
    icon: "branch",
    route: "/open-source",
    focus: [COMMONS.cx, 1.4, COMMONS.cz],
    anchor: [COMMONS.cx, COMMONS.top + 1, COMMONS.cz],
    span: 13,
    azOffset: -9 * DEG,
    elevation: 33 * DEG,
    clearRadius: 6,
  },
  {
    id: "contact",
    section: "Contact",
    place: "Signal Tower",
    code: "E-05",
    blurb: "Send a transmission",
    color: "#f0602e",
    tint: "#ffd2bf",
    icon: "antenna",
    route: "/contact",
    focus: [SIGNAL_TOWER.cx, SIGNAL_TOWER.height * 0.42, SIGNAL_TOWER.cz],
    anchor: [SIGNAL_TOWER.cx, SIGNAL_TOWER.height + 1, SIGNAL_TOWER.cz],
    span: 21,
    azOffset: 9 * DEG,
    elevation: 22 * DEG,
    clearRadius: 6,
  },
];

export const LOCATION_BY_ID = Object.fromEntries(
  LOCATIONS.map((l) => [l.id, l]),
) as Record<LocationId, CityLocation>;

export const SUB_LOCATIONS: SubLocation[] = [
  ...WORK_TOWER.tiers.map((t): SubLocation => {
    const item = workItems.find((w) => w.slug === t.slug)!;
    return {
      key: `work/${t.slug}`,
      slug: t.slug,
      parent: "work",
      label: item.title,
      route: `/work/${t.slug}`,
      anchor: t.anchor,
      focus: [WORK_TOWER.cx, t.y0 + t.h / 2, WORK_TOWER.cz],
      span: 12,
      azOffset: -12 * DEG,
      elevation: 20 * DEG,
    };
  }),
  ...STUFF_LOTS.map((lot): SubLocation => {
    const item = stuffItems.find((s) => s.slug === lot.slug)!;
    return {
      key: `stuff/${lot.slug}`,
      slug: lot.slug,
      parent: "stuff",
      label: item.title,
      route: `/stuff/${lot.slug}`,
      anchor: lot.anchor,
      focus: [lot.cx, lot.top * 0.45, lot.cz],
      span: 9.5,
      azOffset: (lot.index % 2 ? 14 : 4) * DEG,
      elevation: 27 * DEG,
    };
  }),
];

export function subLocationsOf(id: LocationId) {
  return SUB_LOCATIONS.filter((s) => s.parent === id);
}
