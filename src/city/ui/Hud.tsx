import { useEffect } from "react";
import { site } from "../../content/site";
import { useCityFocus, useGo } from "../hooks";
import type { CityFocus } from "../navigation";
import { stageAtLeast, useCityStore } from "../store";

const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

function whereLabel(focus: CityFocus) {
  if (!focus.location) return "City overview";
  const base = `${focus.location.section} — ${focus.location.place}`;
  return focus.sub ? `${base} / ${focus.sub.label}` : base;
}

export function Hud({ onSkip }: { onSkip: () => void }) {
  const focus = useCityFocus();
  const stage = useCityStore((s) => s.stage);
  const interacted = useCityStore((s) => s.interacted);
  const go = useGo();
  const ready = stage === "ready";

  // Esc steps back out: sub-location → location → overview.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const s = useCityStore.getState();
      if (s.menuOpen) return s.setMenuOpen(false);
      if (focus.sub) go(focus.location!.route);
      else if (focus.location) go("/");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, go]);

  return (
    <>
      {focus.location && (
        <button type="button" className="hud-back hud-pill" onClick={() => go("/")}>
          <span aria-hidden="true">←</span> City overview
        </button>
      )}

      <div className={`hud-status hud-card ${stageAtLeast(stage, "labels") ? "is-in" : ""}`}>
        <span className="hud-title">{site.name}</span>
        <span className="hud-where" aria-live="polite">
          {focus.location && (
            <span
              className="hud-dot"
              style={{ background: focus.location.color }}
              aria-hidden="true"
            />
          )}
          {focus.location ? `${focus.location.code} · ` : ""}
          {whereLabel(focus)}
        </span>
      </div>

      {!ready && (
        <button type="button" className="hud-skip hud-pill" onClick={onSkip}>
          Skip intro ↠
        </button>
      )}

      {ready && !interacted && !focus.location && (
        <div className="hud-hint hud-pill" role="note">
          <span>{touch ? "Tap" : "Select"} a marker to visit</span>
          <span className="hud-hint-sep">·</span>
          <span>drag to pan</span>
          <span className="hud-hint-sep">·</span>
          <span>{touch ? "pinch" : "scroll"} to zoom</span>
        </div>
      )}
    </>
  );
}
