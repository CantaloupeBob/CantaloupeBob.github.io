export const email = "cantaloupebob@proton.me";

export type SocialKind = "mail" | "github" | "telegram" | "x";

export interface Social {
  kind: SocialKind;
  label: string;
  handle: string;
  href: string;
}

export const socials: Social[] = [
  {
    kind: "x",
    label: "X",
    handle: "@cantaloupe_bob",
    href: "https://x.com/cantaloupe_bob",
  },
  {
    kind: "github",
    label: "GitHub",
    handle: "@cantaloupebob",
    href: "https://github.com/cantaloupebob",
  },
  {
    kind: "telegram",
    label: "Telegram",
    handle: "@cantaloupe_bob",
    href: "https://t.me/cantaloupe_bob",
  },
  { kind: "mail", label: "Email", handle: email, href: `mailto:${email}` },
];
