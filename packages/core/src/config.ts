import { tabLabel } from "./branding";
import type { App, Config, Workspace, Category } from "./types";
export function safeURL(raw: string): URL {
  const u = new URL(raw);
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password)
    throw Error("Use an HTTP(S) URL without credentials");
  return u;
}
export function cleanURL(raw: string): string {
  const u = safeURL(raw);
  u.search = "";
  u.hash = "";
  return u.href;
}
export function newApp(raw: string, name?: string, category: Category = "other"): App {
  const u = safeURL(raw);
  return {
    id: crypto.randomUUID(),
    name: name?.trim() || u.hostname,
    url: cleanURL(raw),
    match: { host: u.hostname, exactHost: true },
    category,
    policy: category === "media" ? "smart" : "always",
    multiInstance: false,
    launchMode: "tab",
    unreadDetect: category === "communication",
    workspaceIds: [],
  };
}
const seeds = [
  ["youtube", "YouTube", "https://www.youtube.com", "media"],
  ["spotify", "Spotify", "https://open.spotify.com", "media"],
  ["discord", "Discord", "https://discord.com/app", "communication"],
  ["whatsapp", "WhatsApp", "https://web.whatsapp.com", "communication"],
  ["github", "GitHub", "https://github.com", "editor"],
] as const;
export function defaults(): Config {
  const apps = seeds.map(([id, name, url, category]) => ({
    ...newApp(url, name, category),
    id,
    workspaceIds: ["home"],
  }));
  return {
    version: 1,
    apps,
    workspaces: [
      {
        id: "home",
        name: "Home",
        icon: "H",
        accent: "#F2C62F",
        appIds: apps.map((a) => a.id),
        sleepOthersOnSwitch: false,
      },
    ],
    settings: {
      theme: "light",
      performanceMode: false,
      autoGroup: false,
      currentWorkspaceId: "home",
    },
  };
}
const obj = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw Error("Invalid object");
  return v as Record<string, unknown>;
};
const str = (v: unknown): string => {
  if (typeof v !== "string" || !v.trim() || v.length > 2048) throw Error("Invalid string");
  return v;
};
const id = (v: unknown): string => {
  const key = str(v);
  if (Object.prototype.hasOwnProperty.call(Object.prototype, key)) throw Error("Reserved ID");
  return key;
};
const bool = (v: unknown): boolean => {
  if (typeof v !== "boolean") throw Error("Invalid boolean");
  return v;
};
const arr = (v: unknown): unknown[] => {
  if (!Array.isArray(v) || v.length > 1000) throw Error("Invalid array");
  return v;
};
const choice = <T extends string>(v: unknown, values: readonly T[]): T => {
  if (!values.includes(v as T)) throw Error("Invalid option");
  return v as T;
};
export function validateConfig(value: unknown): Config {
  const c = obj(value);
  if (c.version !== 1) throw Error("Unsupported configuration version");
  const apps: App[] = arr(c.apps).map((v) => {
    const a = obj(v),
      m = obj(a.match),
      url = cleanURL(str(a.url)),
      host = str(m.host).toLowerCase();
    if (host !== new URL(url).hostname) throw Error("Match host must equal URL host");
    const minutes = a.smartMinutes;
    if (
      minutes !== undefined &&
      (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes < 1 || minutes > 1440)
    )
      throw Error("Timer must be 1–1440 minutes");
    const fast = a.fastMinutes;
    if (
      fast !== undefined &&
      (typeof fast !== "number" || !Number.isFinite(fast) || fast < 1 || fast > 1440)
    )
      throw Error("Timer must be 1–1440 minutes");
    const path = m.pathPrefix === undefined ? undefined : str(m.pathPrefix);
    if (path && !path.startsWith("/")) throw Error("Path must start with /");
    return {
      id: id(a.id),
      name: str(a.name).includes("@")
        ? tabLabel(url)
        : str(a.name) === "YT muic"
          ? "YT Music"
          : str(a.name),
      url,
      match: { host, exactHost: bool(m.exactHost), ...(path ? { pathPrefix: path } : {}) },
      policy: choice(a.policy, ["always", "smart", "fast"]),
      category: choice(a.category, ["communication", "media", "editor", "other"]),
      ...(minutes !== undefined ? { smartMinutes: minutes } : {}),
      ...(fast !== undefined ? { fastMinutes: fast } : {}),
      multiInstance: bool(a.multiInstance),
      launchMode: choice(a.launchMode, ["tab", "minimal"]),
      unreadDetect: bool(a.unreadDetect),
      workspaceIds: arr(a.workspaceIds).map(str),
    };
  });
  const ids = new Set(apps.map((a) => a.id));
  if (ids.size !== apps.length) throw Error("Duplicate app IDs");
  const workspaces: Workspace[] = arr(c.workspaces).map((v) => {
    const w = obj(v),
      accent = str(w.accent);
    if (!/^#[0-9a-f]{6}$/i.test(accent)) throw Error("Invalid accent");
    return {
      id: id(w.id),
      name: str(w.name),
      icon: str(w.icon),
      accent,
      appIds: [...new Set(arr(w.appIds).map(str))].filter((id) => ids.has(id)),
      sleepOthersOnSwitch: bool(w.sleepOthersOnSwitch),
    };
  });
  const ws = new Set(workspaces.map((w) => w.id));
  if (!ws.size || ws.size !== workspaces.length) throw Error("Invalid workspace IDs");
  const s = obj(c.settings),
    current = str(s.currentWorkspaceId);
  if (!ws.has(current)) throw Error("Unknown workspace");
  for (const a of apps)
    a.workspaceIds = workspaces.filter((w) => w.appIds.includes(a.id)).map((w) => w.id);
  return {
    version: 1,
    apps,
    workspaces,
    settings: {
      theme: choice(s.theme, ["dark", "light", "auto"]),
      performanceMode: bool(s.performanceMode),
      autoGroup: bool(s.autoGroup),
      currentWorkspaceId: current,
      ...(typeof s.lastExport === "number" && Number.isFinite(s.lastExport) && s.lastExport >= 0
        ? { lastExport: s.lastExport }
        : {}),
    },
  };
}
export const exportConfig = (c: Config) => JSON.stringify(validateConfig(c), null, 2);
export function mergeConfig(a: Config, b: Config): Config {
  const apps = new Map(a.apps.map((x) => [x.id, x]));
  for (const x of b.apps) if (!apps.has(x.id)) apps.set(x.id, x);
  const workspaces = new Map(a.workspaces.map((x) => [x.id, x]));
  for (const x of b.workspaces) {
    const previous = workspaces.get(x.id);
    workspaces.set(
      x.id,
      previous ? { ...previous, appIds: [...new Set([...previous.appIds, ...x.appIds])] } : x,
    );
  }
  return validateConfig({ ...a, apps: [...apps.values()], workspaces: [...workspaces.values()] });
}
