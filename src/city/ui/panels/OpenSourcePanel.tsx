import { openSourceItems, site } from "../../../content/site";

/** The Commons: contributions shown as public-works permits on a notice board. */
export function OpenSourcePanel() {
  return (
    <div className="stack">
      <p className="note">{site.openSourceNote}</p>
      <section>
        <h3 className="label">Notice board · public works</h3>
        <ul className="permits">
          {openSourceItems.map((item, i) => (
            <li key={item.href} className="permit">
              <span className="permit-pin" aria-hidden="true" />
              <div className="permit-row">
                <span>Permit no. {String(i + 1).padStart(3, "0")}</span>
              </div>
              <h2 className="permit-title">{item.title}</h2>
              <p className="permit-desc">{item.description}</p>
              <a className="visit" href={item.href} target="_blank" rel="noopener noreferrer">
                View contribution ↗
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
