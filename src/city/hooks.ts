import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import { OVERVIEW, resolvePath, type CityFocus } from "./navigation";
import { useCityStore } from "./store";

/** Current city focus derived from the URL. */
export function useCityFocus(): CityFocus {
  const { pathname } = useLocation();
  return useMemo(() => resolvePath(pathname) ?? OVERVIEW, [pathname]);
}

/** Navigate to a place in the city (all routes go through here). */
export function useGo() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (route: string) => {
    const s = useCityStore.getState();
    s.markInteracted();
    s.setMenuOpen(false);
    if (route !== pathname) navigate(route);
  };
}
