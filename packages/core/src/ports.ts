import type { TabInfo } from "./types";
export interface TabsPort {
  query(): Promise<TabInfo[]>;
  focus(id: number): Promise<void>;
  create(url: string): Promise<TabInfo>;
  discard(id: number): Promise<boolean>;
}
export interface StoragePort {
  get<T>(key: string, area: "durable" | "session" | "sync"): Promise<T | undefined>;
  set<T>(key: string, value: T, area: "durable" | "session" | "sync"): Promise<void>;
}
export interface AlarmsPort {
  setAt(name: string, whenMs: number): Promise<void>;
  clear(name: string): Promise<void>;
}
export interface WindowsPort {
  openMinimal(url: string): Promise<void>;
}
