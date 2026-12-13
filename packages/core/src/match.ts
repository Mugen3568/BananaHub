import type { App, TabInfo, Runtime } from "./types";
export function matches(app: App, url?: string): boolean {
  try {
    const u = new URL(url || "");
    if (!["http:", "https:"].includes(u.protocol)) return false;
    const h = app.match.host;
    return (
      (u.hostname === h || (!app.match.exactHost && u.hostname.endsWith("." + h))) &&
      (!app.match.pathPrefix ||
        u.pathname === app.match.pathPrefix ||
        u.pathname.startsWith(app.match.pathPrefix.replace(/\/$/, "") + "/"))
    );
  } catch {
    return false;
  }
}
export function chooseTab(app: App, tabs: TabInfo[], runtime: Runtime): TabInfo | undefined {
  return tabs
    .filter((t) => matches(app, t.url))
    .sort(
      (a, b) =>
        Number(!!b.active) - Number(!!a.active) ||
        (runtime.lastActive[b.id] ?? 0) - (runtime.lastActive[a.id] ?? 0),
    )[0];
}
