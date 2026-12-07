import { site } from "../../../content/site";
import { stuffComponents, stuffItems } from "../../../content";
import { useCityFocus, useGo } from "../../hooks";

const lotNo = (i: number) => `Lot ${String(i + 1).padStart(2, "0")}`;

/**
 * Workshop Row: each project is a lot on the block. The index reads like a
 * land registry; picking a lot opens its full write-up.
 */
export function StuffPanel() {
  const focus = useCityFocus();
  const go = useGo();
  const idx = stuffItems.findIndex((s) => s.slug === focus.sub?.slug);

  if (idx < 0) {
    return (
      <div className="stack">
        <p className="note">{site.stuffNote}</p>
        <section>
          <h3 className="label">Lot registry</h3>
          <ul className="lots">
            {stuffItems.map((s, i) => (
              <li key={s.slug}>
                <button type="button" className="lot row-btn" onClick={() => go(`/stuff/${s.slug}`)}>
                  <span className="lot-no">{lotNo(i)}</span>
                  <span className="lot-text">
                    <span className="lot-title">{s.title}</span>
                    <span className="lot-desc">{s.description}</span>
                  </span>
                  <span className="lot-date">{s.date}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  const item = stuffItems[idx];
  const Article = stuffComponents[item.slug];
  const prev = stuffItems[(idx - 1 + stuffItems.length) % stuffItems.length];
  const next = stuffItems[(idx + 1) % stuffItems.length];

  return (
    <div className="stack">
      <button type="button" className="crumb" onClick={() => go("/stuff")}>
        ← All lots
      </button>
      <section className="deed">
        <div className="deed-row">
          <span className="deed-lot">{lotNo(idx)}</span>
          <span>{item.date}</span>
        </div>
        <h2 className="deed-title">{item.title}</h2>
        <p className="deed-desc">{item.description}</p>
        {item.externalLink && (
          <a className="visit" href={item.externalLink} target="_blank" rel="noopener noreferrer">
            Visit site ↗
          </a>
        )}
      </section>

      {Article && (
        <article className="article">
          <Article />
        </article>
      )}

      <nav className="pager" aria-label="Other lots">
        <button type="button" className="row-btn" onClick={() => go(`/stuff/${prev.slug}`)}>
          <span className="pager-dir">← Prev lot</span>
          <span className="pager-title">{prev.title}</span>
        </button>
        <button type="button" className="row-btn pager-next" onClick={() => go(`/stuff/${next.slug}`)}>
          <span className="pager-dir">Next lot →</span>
          <span className="pager-title">{next.title}</span>
        </button>
      </nav>
    </div>
  );
}
