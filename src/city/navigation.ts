import {
  LOCATIONS,
  SUB_LOCATIONS,
  type CityLocation,
  type SubLocation,
} from "./locations";

export interface CityFocus {
  location: CityLocation | null;
  sub: SubLocation | null;
}

export const OVERVIEW: CityFocus = { location: null, sub: null };

/**
 * Maps a URL path to a place in the city. Returns `null` when the path does
 * not exist so the router can redirect to the nearest valid place.
 */
export function resolvePath(pathname: string): CityFocus | null {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts.length === 0) return OVERVIEW;

  const location = LOCATIONS.find((l) => l.route === `/${parts[0]}`);
  if (!location || parts.length > 2) return null;
  if (parts.length === 1) return { location, sub: null };

  const sub = SUB_LOCATIONS.find(
    (s) => s.parent === location.id && s.slug === parts[1],
  );
  return sub ? { location, sub } : null;
}

/** Stable key used to match camera arrivals with the focus that requested them. */
export function focusKey(f: CityFocus): string {
  return f.sub?.key ?? f.location?.id ?? "overview";
}
