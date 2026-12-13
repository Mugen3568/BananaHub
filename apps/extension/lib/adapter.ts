import { browser, type Browser } from "wxt/browser";
import type { TabsPort, StoragePort, TabInfo, AlarmsPort, WindowsPort } from "@bananahub/core";
type NativeTab = Browser.tabs.Tab;
export const tabInfo = (t: NativeTab): TabInfo => ({
  id: t.id ?? -1,
  windowId: t.windowId ?? -1,
  url: t.url,
  title: t.title,
  favicon:
    t.favIconUrl &&
    /^data:image\/(?:png|jpeg|gif|webp|x-icon|vnd.microsoft.icon);base64,[a-z0-9+/=]+$/i.test(
      t.favIconUrl,
    ) &&
    t.favIconUrl.length < 131072
      ? t.favIconUrl
      : undefined,
  active: t.active,
  audible: t.audible,
  discarded: t.discarded,
  pinned: t.pinned,
  autoDiscardable: t.autoDiscardable,
});
export const tabs: TabsPort = {
  query: async () => (await browser.tabs.query({})).filter((t) => t.id !== undefined).map(tabInfo),
  focus: async (id) => {
    const t = await browser.tabs.update(id, { active: true });
    if (t?.windowId !== undefined) await browser.windows.update(t.windowId, { focused: true });
  },
  create: async (url) => tabInfo(await browser.tabs.create({ url })),
  discard: async (id) => {
    await browser.tabs.discard(id);
    return (await browser.tabs.get(id)).discarded === true;
  },
};
export const storage: StoragePort = {
  get: async <T>(key: string, area: "durable" | "session" | "sync") => {
    const s =
      area === "durable"
        ? browser.storage.local
        : area === "sync"
          ? browser.storage.sync
          : browser.storage.session;
    if (!s) return undefined;
    return (await s.get(key))[key] as T | undefined;
  },
  set: async (key, value, area) => {
    const s =
      area === "durable"
        ? browser.storage.local
        : area === "sync"
          ? browser.storage.sync
          : browser.storage.session;
    if (s) await s.set({ [key]: value });
  },
};
export const alarms: AlarmsPort = {
  setAt: async (name, when) => {
    await browser.alarms.create(name, { when });
  },
  clear: async (name) => {
    await browser.alarms.clear(name);
  },
};
export const windows: WindowsPort = {
  openMinimal: async (url) => {
    await browser.windows.create({ url, type: "popup", focused: true });
  },
};
export const capabilities = {
  tabGroups: typeof browser.tabs.group === "function",
  minimalWindow: typeof browser.windows.create === "function",
};
