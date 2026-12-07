import type { CSSProperties } from "react";
import { Vector3 } from "three";
import { useCityFocus, useGo } from "../hooks";
import { LOCATIONS, LOCATION_BY_ID, SUB_LOCATIONS } from "../locations";
import { stageAtLeast, useCityStore } from "../store";
import { CityIcon } from "./icons";
import { markerRegistry } from "./markerRegistry";
import type { Vec3 } from "../layout";
import "./Markers.css";

const register = (key: string, anchor: Vec3) => (el: HTMLDivElement | null) => {
  if (!el) return;
  markerRegistry.set(key, { el, pos: new Vector3(...anchor) });
  return () => {
    markerRegistry.delete(key);
  };
};

export function Markers() {
  const webgl = useCityStore((s) => s.webgl);
  const focus = useCityFocus();
  const stage = useCityStore((s) => s.stage);
  const hovered = useCityStore((s) => s.hovered);
  const setHovered = useCityStore((s) => s.setHovered);
  const go = useGo();

  const hoverProps = (key: string) => ({
    onPointerEnter: () => setHovered(key),
    onPointerLeave: () => {
      if (useCityStore.getState().hovered === key) setHovered(null);
    },
    onFocus: () => setHovered(key),
    onBlur: () => setHovered(null),
  });

  if (!webgl) return null;

  const cls = [
    "markers",
    stageAtLeast(stage, "markers") && "show-pins",
    stageAtLeast(stage, "labels") && "show-labels",
    focus.location && "has-focus",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls} aria-label="City locations">
      {LOCATIONS.map((loc, i) => {
        const active = focus.location?.id === loc.id;
        const state = [
          "marker",
          "marker--primary",
          active && "is-active",
          active && focus.sub && "is-parent",
          hovered === loc.id && "is-hovered",
          focus.location && !active && "is-dimmed",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={loc.id}
            ref={register(loc.id, loc.anchor)}
            className={state}
            style={{ "--accent": loc.color, "--i": i } as CSSProperties}
          >
            <button
              type="button"
              className="marker-btn"
              aria-label={`${loc.section} — ${loc.place}`}
              aria-current={active ? "location" : undefined}
              onClick={() => go(loc.route)}
              {...hoverProps(loc.id)}
            >
              <span className="marker-float">
                <span className="marker-pin">
                  <CityIcon name={loc.icon} />
                </span>
                <span className="marker-label">
                  <span className="marker-name">{loc.section}</span>
                  <span className="marker-place">{loc.place}</span>
                </span>
              </span>
            </button>
          </div>
        );
      })}

      {SUB_LOCATIONS.map((sub, i) => {
        const parent = LOCATION_BY_ID[sub.parent];
        const active = focus.sub?.key === sub.key;
        const inParent = focus.location?.id === sub.parent;
        const state = [
          "marker",
          "marker--sub",
          active && "is-active",
          inParent && "in-parent",
          inParent && focus.sub && !active && "is-sibling",
          (hovered === sub.key || hovered === sub.parent) && "is-hovered",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={sub.key}
            ref={register(sub.key, sub.anchor)}
            className={state}
            style={{ "--accent": parent.color, "--i": LOCATIONS.length + i } as CSSProperties}
          >
            <button
              type="button"
              className="marker-btn"
              aria-label={`${parent.section}: ${sub.label}`}
              aria-current={active ? "location" : undefined}
              onClick={() => go(sub.route)}
              {...hoverProps(sub.key)}
            >
              <span className="marker-float">
                <span className="marker-pin">
                  <CityIcon name={sub.parent === "work" ? "floor" : "lot"} size={12} />
                </span>
                <span className="marker-label">
                  <span className="marker-name">{sub.label}</span>
                </span>
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
