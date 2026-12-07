import type { ReactNode, ComponentType } from "react";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface StuffMeta {
  slug: string;
  title: string;
  description: ReactNode;
  date: string;
  year?: string;
  externalLink?: string;
  /** Short keywords shown on the project's lot in the city. */
}

export interface WorkMeta {
  slug: string;
  title: string;
  description: ReactNode;
  date?: string;
}

// Add an entry when you create a new file under src/content/work/.
// slug must match the filename exactly (without .tsx).

export const stuffItems: StuffMeta[] = [
  {
    slug: "pairs-bot",
    title: "Pairs Trading Bot (am I rich yet?)",
    description: "Algo bot to pair trade on perp dexs",
    date: "June 16th, 2026",
    externalLink: "",
  },
  {
    slug: "makero",
    title: "Makero",
    description: "Perpetual trading with prediction market based signals",
    date: "May 9th, 2026",
    externalLink: "https://makero.xyz/",
  },
  {
    slug: "strUSD-leverage",
    title: "Tori Finance strUSD Leverage",
    externalLink: "https://strusd-leverage-ui.netlify.app/",
    description: <>One-Click leverage on strUSD using flashloans</>,
    date: "September 1st, 2026",
  },
  {
    slug: "allo-exposure",
    title: "Allo Exposure",
    externalLink: "http://alloexposure.xyz/",
    description: <>One shot into a basket of Kinetiq ecosystem tokens</>,
    date: "May 31st, 2026",
  },
];

export const workItems: WorkMeta[] = [
  {
    slug: "protocol-a",
    title: "Protocol A",
    description: "Onchain intent based prime brokerage",
  },
  {
    slug: "protocol-b",
    title: "Protocol B",
    description: "Fixed term non-liquidatable lending",
  },
];

// ─── Component maps ───────────────────────────────────────────────────────────
// Eagerly bundled — all article components load with the app.
// For a portfolio this is the right tradeoff: instant navigation, no flicker.

const rawStuff = import.meta.glob<{ default: ComponentType }>(
  "./stuff/**/*.tsx",
  { eager: true },
);

const rawWork = import.meta.glob<{ default: ComponentType }>(
  "./work/**/*.tsx",
  { eager: true },
);

// Works for both flat files (./stuff/project-two.tsx → 'project-two')
// and subdirectory files (./stuff/makero/makero.tsx → 'makero').
const toSlug = (path: string): string =>
  path.split("/").pop()!.replace(".tsx", "");

export const stuffComponents: Record<string, ComponentType> =
  Object.fromEntries(
    Object.entries(rawStuff).map(([path, mod]) => [toSlug(path), mod.default]),
  );

export const workComponents: Record<string, ComponentType> = Object.fromEntries(
  Object.entries(rawWork).map(([path, mod]) => [toSlug(path), mod.default]),
);
