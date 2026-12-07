import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useCityFocus, useGo } from "../hooks";
import { focusKey } from "../navigation";
import { useCityStore } from "../store";
import type { LocationId } from "../layout";
import { CityIcon } from "./icons";
import { AboutPanel } from "./panels/AboutPanel";
import { WorkPanel } from "./panels/WorkPanel";
import { StuffPanel } from "./panels/StuffPanel";
import { OpenSourcePanel } from "./panels/OpenSourcePanel";
import { ContactPanel } from "./panels/ContactPanel";
import "../../styles/article.css";
import "./Panel.css";

const CONTENT: Record<LocationId, () => ReactNode> = {
  about: AboutPanel,
  work: WorkPanel,
  stuff: StuffPanel,
  "open-source": OpenSourcePanel,
  contact: ContactPanel,
};

/**
 * Contextual sheet that unfolds once the camera reaches a location. On wide
 * screens it docks on the right (the camera offsets the focus to its left);
 * on narrow screens it becomes a bottom sheet.
 */
export function Panel() {
  const focus = useCityFocus();
  const arrivedKey = useCityStore((s) => s.arrivedKey);
  const go = useGo();
  const body = useRef<HTMLDivElement>(null);
  const loc = focus.location;
  const open = !!loc && arrivedKey === focusKey(focus);

  // New sub-location → start reading from the top.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [focus.sub?.key, loc?.id]);

  if (!loc) return null;
  const Content = CONTENT[loc.id];

  return (
    <aside
      className={`panel ${open ? "is-open" : ""}`}
      style={{ "--accent": loc.color, "--tint": loc.tint } as CSSProperties}
      aria-label={`${loc.section} — ${loc.place}`}
      aria-hidden={!open}
      inert={!open}
    >
      <header className="panel-head">
        <span className="panel-pin" aria-hidden="true">
          <CityIcon name={loc.icon} size={15} />
        </span>
        <div className="panel-titles">
          <span className="panel-code">
            {loc.code} · {loc.place}
          </span>
          <h1 className="panel-title">{loc.section}</h1>
        </div>
        <button
          type="button"
          className="panel-close"
          aria-label="Back to city overview"
          onClick={() => go("/")}
        >
          ✕
        </button>
      </header>
      <div className="panel-body" ref={body}>
        <Content key={loc.id} />
      </div>
      <footer className="panel-foot" aria-hidden="true">
        <span>Scale 1:500</span>
        <span>Sheet {loc.code}</span>
        <span>N ↗</span>
      </footer>
    </aside>
  );
}
