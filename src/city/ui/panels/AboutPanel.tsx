import type { CSSProperties } from "react";
import { site } from "../../../content/site";
import { useGo } from "../../hooks";
import { LOCATIONS } from "../../locations";
import { CityIcon } from "../icons";

/** Melon House: an engraved plaque plus a directory of the rest of town. */
export function AboutPanel() {
  const go = useGo();
  return (
    <div className="stack">
      <section className="plaque">
        <span className="plaque-rivet" aria-hidden="true" />
        <span className="plaque-rivet" aria-hidden="true" />
        <span className="plaque-rivet" aria-hidden="true" />
        <span className="plaque-rivet" aria-hidden="true" />
        <p className="plaque-kicker">Residence of</p>
        <h2 className="plaque-name">{site.name}</h2>
        <p className="plaque-tagline">“{site.tagline}”</p>
      </section>

      <p className="lede">{site.intro}</p>

      <section>
        <h3 className="label">Town directory</h3>
        <ul className="directory">
          {LOCATIONS.filter((l) => l.id !== "about").map((l) => (
            <li key={l.id} style={{ "--accent": l.color } as CSSProperties}>
              <button type="button" className="row-btn" onClick={() => go(l.route)}>
                <span className="dir-pin">
                  <CityIcon name={l.icon} size={12} />
                </span>
                <span className="dir-text">
                  <span className="dir-name">{l.section}</span>
                  <span className="dir-blurb">{l.blurb}</span>
                </span>
                <span className="dir-code">{l.code} →</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
