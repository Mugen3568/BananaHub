export type Policy = "always" | "smart" | "fast";
export type Category = "communication" | "media" | "editor" | "other";
export interface App {
  id: string;
  name: string;
  url: string;
  match: { host: string; pathPrefix?: string; exactHost: boolean };
  policy: Policy;
  smartMinutes?: number;
  fastMinutes?: number;
  category: Category;
  multiInstance: boolean;
  launchMode: "tab" | "minimal";
  unreadDetect: boolean;
  workspaceIds: string[];
}
export interface Workspace {
  id: string;
  name: string;
  icon: string;
  accent: string;
  appIds: string[];
  sleepOthersOnSwitch: boolean;
}
export interface Config {
  version: 1;
  apps: App[];
  workspaces: Workspace[];
  settings: {
    theme: "dark" | "light" | "auto";
    performanceMode: boolean;
    autoGroup: boolean;
    currentWorkspaceId: string;
    lastExport?: number;
  };
}
export interface TabInfo {
  id: number;
  windowId: number;
  url?: string;
  title?: string;
  favicon?: string;
  active?: boolean;
  audible?: boolean;
  discarded?: boolean;
  pinned?: boolean;
  autoDiscardable?: boolean;
}
export interface Activity {
  at: number;
  label: string;
}
export type Presence = "awake" | "asleep" | "closed" | "unknown";
export interface Transition {
  appId: string;
  state: Presence;
  at: number;
}
export interface Runtime {
  presence: Record<string, { state: Presence; since: number }>;
  transitions: Transition[];
  awakeUntil: Record<number, number>;
  activeTabs: Record<number, boolean>;
  lastURLs: Record<number, string>;
  lastActive: Record<number, number>;
  lastAudible: Record<number, number>;
  visited: Record<number, boolean>;
  activity: Activity[];
  unread: Record<string, { count: number; stale: boolean }>;
  usage: Record<string, { count: number; last: number }>;
  sleeps: number;
  duplicates: number;
}
export interface Snapshot {
  notice?: string;
  config: Config;
  tabs: TabInfo[];
  runtime: Runtime;
  capabilities: { tabGroups: boolean; minimalWindow: boolean };
}
export type Message =
  | { type: "snapshot" }
  | { type: "launch"; id: string }
  | { type: "focus"; id: number }
  | { type: "save"; config: Config }
  | { type: "sleep"; id: string }
  | { type: "sleepNow" | "keepAwake"; tabId: number; appId: string }
  | { type: "sleepInactive" }
  | { type: "switch"; id: string }
  | { type: "dashboard" }
  | { type: "options" };
