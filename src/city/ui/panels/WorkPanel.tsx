import { site } from "../../../content/site";
import { workComponents, workItems } from "../../../content";
import { useCityFocus, useGo } from "../../hooks";

/**
 * Exchange Tower: the building drawn as an elevation — one floor per role,
 * top floor = most recent. Selecting a floor opens its write-up.
 */
export function WorkPanel() {
  const focus = useCityFocus();
  const go = useGo();
  const slug = focus.sub?.slug;
  const n = workItems.length;

  return (
    <div className="stack">
      <p className="note">{site.workNote}</p>

      <section>
        <h3 className="label">Directory of floors</h3>
        <div className="elevation">
          <div className="elev-crown" aria-hidden="true" />
          {workItems.map((w, i) => {
            const open = slug === w.slug;
            const Article = workComponents[w.slug];
            return (
              <div key={w.slug} className={`floor ${open ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="floor-btn row-btn"
                  aria-expanded={open}
                  onClick={() => go(open ? "/work" : `/work/${w.slug}`)}
                >
                  <span className="floor-num">L{String(n - i).padStart(2, "0")}</span>
                  <span className="floor-text">
                    <span className="floor-title">{w.title}</span>
                    <span className="floor-desc">{w.description}</span>
                  </span>
                  <span className="floor-windows" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, k) => (
                      <span key={k} />
                    ))}
                  </span>
                </button>
                {open && Article && (
                  <article className="article floor-article">
                    {w.date && <p className="meta">{w.date}</p>}
                    <Article />
                  </article>
                )}
              </div>
            );
          })}
          <div className="elev-lobby" aria-hidden="true">
            <span>Lobby</span>
          </div>
        </div>
      </section>
    </div>
  );
}
