import { useState, useEffect } from "preact/hooks";
import { brandIcon } from "@bananahub/core";
import { cachedFavicon } from "./client";
export function SiteIcon({
  label,
  url,
  provided,
  large = false,
}: {
  label: string;
  url?: string;
  provided?: string;
  large?: boolean;
}) {
  const name = brandIcon(url),
    fallback = provided ?? (url ? cachedFavicon(url) : undefined),
    src = name ? "/brands/" + name + ".svg" : fallback;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <span class={large ? "appicon" : "icon"} aria-hidden="true">
      {src && !failed ? (
        <img src={src} alt="" onError={() => setFailed(true)} draggable={false} />
      ) : (
        label.slice(0, 2).toUpperCase()
      )}
    </span>
  );
}
export function Brand() {
  return <img class="banana-logo" src="/icons/banana-128.png" alt="" draggable={false} />;
}
const paths: Record<string, string[]> = {
  Home: ["M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z", "M9 21v-7h6v7"],
  Apps: ["M3 3h7v7H3z", "M14 3h7v7h-7z", "M3 14h7v7H3z", "M14 14h7v7h-7z"],
  Bunches: ["M3 7h18v13H3z", "M8 7V4h8v3", "M3 12h18"],
  Activity: ["M3 12h4l3-7 4 14 3-7h4"],
  Settings: [
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2",
  ],
  Search: ["M21 21l-5-5", "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z"],
  Plus: ["M12 5v14M5 12h14"],
  Pin: ["M14 3l7 7-2 2-2-1-5 5v3l-7-7h3l5-5-1-2z", "M8.5 15.5 3 21"],
  Sleep: ["M20.9 13.4A9 9 0 0 1 10.6 3.1 9 9 0 1 0 20.9 13.4z"],
  Arrow: ["M7 17L17 7M7 7h10v10"],
  Collapse: ["M15 5l-7 7 7 7"],
  Close: ["M6 6l12 12M18 6L6 18"],
};
export function Glyph({ name }: { name: string }) {
  return (
    <svg
      class="glyph"
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      {(paths[name] ?? paths.Apps ?? []).map((d) => (
        <path d={d} />
      ))}
    </svg>
  );
}
export function RingIcon({
  label,
  url,
  provided,
  state,
  fraction = 0,
  large = false,
}: {
  label: string;
  url?: string;
  provided?: string;
  state: string;
  fraction?: number;
  large?: boolean;
}) {
  return (
    <span class={"ring-icon " + state + (large ? " large" : "")}>
      <SiteIcon label={label} url={url} provided={provided} large={large} />
      <svg class="timer-ring" aria-hidden="true" viewBox="0 0 48 48">
        <circle class="ring-base" cx="24" cy="24" r="22" />
        {state === "awake" && fraction > 0 && (
          <circle
            class="ring-fill"
            style={{
              stroke: "color-mix(in srgb, var(--banana) " + fraction * 100 + "%, var(--asleep))",
            }}
            cx="24"
            cy="24"
            r="22"
            pathLength="100"
            stroke-dasharray={fraction * 100 + " 100"}
            transform="rotate(-90 24 24)"
          />
        )}
      </svg>
    </span>
  );
}
