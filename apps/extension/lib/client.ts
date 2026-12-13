import { browser } from "wxt/browser";
import type { Message, Snapshot } from "@bananahub/core";
export async function send(message: Message): Promise<Snapshot> {
  const result = await browser.runtime.sendMessage(message);
  if (!result || result.error) throw Error(result?.error ?? "Extension unavailable");
  return result as Snapshot;
}

// Chrome's extension-local favicon cache; never contact a third-party icon service.
export function cachedFavicon(page: string): string | undefined {
  try {
    const u = new URL(page);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) return;
    const icon = new URL("/_favicon/", browser.runtime.getURL("/popup.html"));
    if (icon.protocol !== "chrome-extension:") return;
    u.search = "";
    u.hash = "";
    icon.searchParams.set("pageUrl", u.href);
    icon.searchParams.set("size", "64");
    return icon.href;
  } catch {
    return undefined;
  }
}
export function subscribeChanges(refresh: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(refresh, 180);
  };
  const events = [
    browser.tabs?.onActivated,
    browser.tabs?.onUpdated,
    browser.tabs?.onRemoved,
    browser.tabs?.onCreated,
  ];
  for (const event of events) event?.addListener(schedule);
  const configChanged = (changes: Record<string, unknown>, area: string) => {
    if (area === "local" && "config" in changes) schedule();
  };
  browser.storage?.onChanged?.addListener(configChanged);
  return () => {
    clearTimeout(timer);
    for (const event of events) event?.removeListener?.(schedule);
    browser.storage?.onChanged?.removeListener(configChanged);
  };
}
