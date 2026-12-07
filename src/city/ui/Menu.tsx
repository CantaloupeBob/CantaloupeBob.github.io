import { useEffect, useRef, type CSSProperties } from "react";
import ThemeToggle from "../../components/ThemeToggle";
import { useCityFocus, useGo } from "../hooks";
import { LOCATIONS, subLocationsOf } from "../locations";
import { useCityStore } from "../store";
import { CityIcon } from "./icons";

export function Menu() {
  const open = useCityStore((s) => s.menuOpen);
  const setOpen = useCityStore((s) => s.setMenuOpen);
  const focus = useCityFocus();
  const go = useGo();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>("button")?.focus();
  }, [open]);

  return (
    <nav className="menu" aria-label="Site">
      <button
        type="button"
        className={`menu-btn hud-pill ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-controls="city-menu"
        aria-label={open ? "Close map key" : "Open map key"}
        onClick={() => setOpen(!open)}
      >
        <Compass />
        <span className="menu-btn-text">{open ? "Close" : "Explore"}</span>
      </button>

      {open && <div className="menu-scrim" onClick={() => setOpen(false)} />}

      <div
        id="city-menu"
        ref={panel}
        className={`menu-panel hud-card ${open ? "is-open" : ""}`}
        inert={!open}
      >
        <div className="menu-head">
          <span className="menu-head-title">Map key</span>
          <span className="menu-head-sub">Pick a place to travel there</span>
        </div>
        <ul className="menu-list">
          <li>
            <button
              type="button"
              className={`menu-item ${!focus.location ? "is-current" : ""}`}
              onClick={() => go("/")}
            >
              <span className="menu-pin menu-pin--home" aria-hidden="true">
                <Compass size={13} />
              </span>
              <span className="menu-text">
                <span className="menu-name">City overview</span>
                <span className="menu-blurb">The whole model</span>
              </span>
            </button>
          </li>
          {LOCATIONS.map((loc) => {
            const subs = subLocationsOf(loc.id);
            const current = focus.location?.id === loc.id;
            return (
              <li key={loc.id} style={{ "--accent": loc.color } as CSSProperties}>
                <button
                  type="button"
                  className={`menu-item ${current ? "is-current" : ""}`}
                  onClick={() => go(loc.route)}
                >
                  <span className="menu-pin">
                    <CityIcon name={loc.icon} size={13} />
                  </span>
                  <span className="menu-text">
                    <span className="menu-name">
                      {loc.section}
                      <span className="menu-place">{loc.place}</span>
                    </span>
                    <span className="menu-blurb">{loc.blurb}</span>
                  </span>
                  <span className="menu-code">{loc.code}</span>
                </button>
                {subs.length > 0 && (
                  <ul className="menu-subs">
                    {subs.map((s) => (
                      <li key={s.key}>
                        <button
                          type="button"
                          className={`menu-sub ${focus.sub?.key === s.key ? "is-current" : ""}`}
                          onClick={() => go(s.route)}
                        >
                          {s.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        <div className="menu-foot">
          <span className="menu-scale" aria-hidden="true">
            <span className="menu-scale-bar" />
            <span>0 — 50 m</span>
          </span>
          <span className="menu-theme">
            Theme
            <ThemeToggle />
          </span>
        </div>
      </div>
    </nav>
  );
}

function Compass({ size = 18 }: { size?: number }) {
  return (
    <svg
      className="compass"
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      <circle cx="9" cy="9" r="7.6" />
      <path d="M9 3.2 11 9H7z" fill="currentColor" stroke="none" />
      <path d="M9 14.8 7 9h4z" strokeLinejoin="round" />
    </svg>
  );
}
