import type { ReactNode } from "react";
import type { IconName } from "../locations";

const PATHS: Record<IconName, ReactNode> = {
  melon: (
    <>
      <circle cx="8" cy="9" r="5.3" />
      <path d="M3.6 6.6c2.6 1.6 6.2 1.6 8.8 0M2.9 10c2.9 1.7 7.3 1.7 10.2 0M8 3.7v10.6M8 3.7l1.6-1.9" />
    </>
  ),
  briefcase: (
    <>
      <rect x="2" y="5" width="12" height="8.5" rx="1" />
      <path d="M6 5V3.2h4V5M2 8.8h12M7.2 8.8v1.4h1.6V8.8" />
    </>
  ),
  wrench: (
    <path d="M10.6 2.3a3.1 3.1 0 0 0-2.9 4.2L2.6 11.6l1.8 1.8 5.1-5.1a3.1 3.1 0 0 0 4.2-2.9l-1.9 1.9-1.8-.3-.3-1.8 1.9-1.9z" />
  ),
  branch: (
    <>
      <circle cx="5" cy="3.6" r="1.5" />
      <circle cx="5" cy="12.4" r="1.5" />
      <circle cx="11" cy="5.6" r="1.5" />
      <path d="M5 5.1v5.8M11 7.1c0 2.6-6 1.6-6 3.8" />
    </>
  ),
  antenna: (
    <>
      <circle cx="8" cy="6" r="0.9" />
      <path d="M8 7v7.2M5.4 14.2 8 7l2.6 7.2M5 3.2a4.2 4.2 0 0 0 0 5.6M11 3.2a4.2 4.2 0 0 1 0 5.6" />
    </>
  ),
  floor: <path d="M3 2.5h10v11H3zM3 6.2h10M3 9.8h10M6.3 2.5v11M9.7 2.5v11" />,
  lot: <path d="M8 2l5.5 3v6L8 14l-5.5-3V5zM8 8l5.5-3M8 8v6M8 8 2.5 5" />,
};

export function CityIcon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
