import type { ComponentType } from "react";
import { GitHubIcon } from "../../../components/icons/GitHubIcon";
import { MailIcon } from "../../../components/icons/MailIcon";
import { TelegramIcon } from "../../../components/icons/TelegramIcon";
import { XIcon } from "../../../components/icons/XIcon";
import { socials, type SocialKind } from "../../../data/links";

const ICONS: Record<SocialKind, ComponentType> = {
  mail: MailIcon,
  github: GitHubIcon,
  telegram: TelegramIcon,
  x: XIcon,
};

/** Signal Tower: the transmitter's terminal, listing open frequencies. */
export function ContactPanel() {
  return (
    <div className="stack">
      <section className="terminal" aria-label="Contact channels">
        <p className="term-line term-dim">signal-tower:~$ ./transmit --list</p>
        <p className="term-line">
          <span className="term-ok">●</span> uplink established · {socials.length} channels open
        </p>
        <ul className="channels">
          {socials.map((s, i) => {
            const Icon = ICONS[s.kind];
            const external = s.kind !== "mail";
            return (
              <li key={s.kind}>
                <a
                  className="channel"
                  href={s.href}
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                >
                  <span className="channel-freq">CH-{String(i + 1).padStart(2, "0")}</span>
                  <span className="channel-icon">
                    <Icon />
                  </span>
                  <span className="channel-label">{s.label}</span>
                  <span className="channel-handle">{s.handle}</span>
                  <span className="channel-go" aria-hidden="true">
                    ↗
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
        <p className="term-line term-dim">
          signal-tower:~$ <span className="term-cursor" aria-hidden="true" />
        </p>
      </section>
      <p className="note">
        Want to chat? Send a transmission —
      </p>
    </div>
  );
}
