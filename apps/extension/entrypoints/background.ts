import { defineBackground } from "wxt/utils/define-background";
import { browser } from "wxt/browser";
import {
  displayCount,
  defaults,
  validateConfig,
  emptyRuntime,
  observePresence,
  matches,
  chooseTab,
  eligibility,
  sleepDeadline,
  parseUnread,
  safeURL,
  type Config,
  type Runtime,
  type Message,
  type App,
  type TabInfo,
} from "@bananahub/core";
import { tabs, storage, alarms, windows, capabilities } from "../lib/adapter";
export default defineBackground(() => {
  // This queue only serializes concurrent event handlers; all durable facts live in storage.
  let queue = Promise.resolve();
  const run = <T>(fn: () => Promise<T>) => {
    const p = queue.then(fn, fn);
    queue = p.then(
      () => {},
      () => {},
    );
    return p;
  };
  const load = async () => {
    let config = await storage.get<Config>("config", "durable");
    if (!config) {
      config = defaults();
      await storage.set("config", config, "durable");
    } else config = validateConfig(config);
    const runtime = { ...emptyRuntime(), ...(await storage.get<Runtime>("runtime", "session")) };
    runtime.usage = (await storage.get<Runtime["usage"]>("usage", "durable")) ?? runtime.usage;
    return { config, runtime };
  };
  const log = (r: Runtime, label: string) => {
    r.activity.unshift({ at: Date.now(), label });
    r.activity = r.activity.slice(0, 200);
  };
  const persist = (r: Runtime) => storage.set("runtime", r, "session");
  const reconcile = async (c: Config, r: Runtime) => {
    const list = await tabs.query(),
      ids = new Set(list.map((t) => t.id));
    for (const [key, until] of Object.entries(r.awakeUntil)) {
      if (!ids.has(Number(key)) || until <= Date.now()) delete r.awakeUntil[Number(key)];
    }
    for (const key of new Set([
      ...Object.keys(r.activeTabs),
      ...Object.keys(r.lastActive),
      ...Object.keys(r.lastAudible),
      ...Object.keys(r.visited),
      ...Object.keys(r.lastURLs),
    ]))
      if (!ids.has(Number(key))) {
        delete r.lastActive[Number(key)];
        delete r.lastAudible[Number(key)];
        delete r.visited[Number(key)];
        delete r.activeTabs[Number(key)];
        delete r.lastURLs[Number(key)];
      }
    for (const t of list) {
      if (t.discarded || r.lastURLs[t.id] !== t.url) delete r.awakeUntil[t.id];
      if (r.lastURLs[t.id] !== t.url) {
        delete r.visited[t.id];
        delete r.lastActive[t.id];
        delete r.activeTabs[t.id];
        if (t.url) r.lastURLs[t.id] = t.url;
        else delete r.lastURLs[t.id];
      }
      if (r.activeTabs[t.id] === true && t.active === false) r.lastActive[t.id] = Date.now();
      r.activeTabs[t.id] = t.active === true;
      if (t.active === true) {
        r.visited[t.id] = true;
        r.lastActive[t.id] = Date.now();
      }
      if (t.audible === true) r.lastAudible[t.id] = Date.now();
    }
    for (const id of Object.keys(r.unread))
      if (!c.apps.some((a) => a.id === id)) delete r.unread[id];
    for (const a of c.apps) {
      if (!a.unreadDetect) {
        delete r.unread[a.id];
        continue;
      }
      const ts = list.filter((t) => matches(a, t.url));
      if (!ts.length) {
        delete r.unread[a.id];
        continue;
      }
      const awake = ts.filter((t) => t.discarded === false && t.title !== undefined);
      if (awake.length)
        r.unread[a.id] = {
          count: Math.max(...awake.map((t) => parseUnread(t.title ?? "", t.url))),
          stale: false,
        };
      else if (r.unread[a.id]) r.unread[a.id]!.stale = true;
    }
    observePresence(c.apps, list, r, Date.now());
    const totalUnread = Object.values(r.unread).reduce((n, v) => n + v.count, 0);
    await browser.action.setBadgeText({ text: totalUnread ? displayCount(totalUnread) : "" });
    return list;
  };
  const schedule = async (c: Config, r: Runtime, list: TabInfo[]) => {
    await alarms.clear("sleep");
    let next = Infinity,
      now = Date.now();
    for (const t of list) {
      const apps = c.apps.filter((x) => matches(x, t.url));
      const deadline = sleepDeadline(t, apps, r);
      if (deadline) next = Math.min(next, Math.max(now + 1000, deadline.at));
    }
    if (Number.isFinite(next)) await alarms.setAt("sleep", next);
  };
  const sweep = async (c: Config, r: Runtime, filter: (a: App) => boolean, requireAll = false) => {
    const reasons: string[] = [];
    let done = 0;
    for (const t of await tabs.query()) {
      const apps = c.apps.filter((x) => matches(x, t.url));
      if (!apps.length || !(requireAll ? apps.every(filter) : apps.some(filter))) continue;
      const a = apps[0]!;
      const fresh = (await tabs.query()).find((x) => x.id === t.id);
      if (!fresh || !fresh.url || fresh.url !== t.url || fresh.url !== r.lastURLs[t.id]) {
        reasons.push("Tab changed or disappeared");
        continue;
      }
      const rejected = apps.map((app) => eligibility(fresh, app, r, Date.now())).find((e) => !e.ok);
      if (rejected && !rejected.ok) {
        log(r, a.name + ": " + rejected.reason);
        reasons.push(rejected.reason);
        continue;
      }
      try {
        if (await tabs.discard(t.id)) {
          r.sleeps++;
          done++;
          log(r, "Slept " + a.name);
        } else reasons.push("Browser did not discard the tab");
      } catch {
        log(r, "Browser refused to sleep " + a.name);
        reasons.push("Browser refused to sleep tab");
      }
    }
    return { done, reasons };
  };
  const finish = async (c: Config, r: Runtime) => {
    const list = await reconcile(c, r);
    await persist(r);
    await storage.set("usage", r.usage, "durable");
    await schedule(c, r, list);
    return { config: c, runtime: r, tabs: list, capabilities };
  };
  const event = () =>
    void run(async () => {
      const { config, runtime } = await load();
      await finish(config, runtime);
    }).catch(console.error);
  browser.runtime.onInstalled.addListener(event);
  browser.runtime.onStartup.addListener(event);
  browser.tabs.onActivated.addListener(event);
  browser.tabs.onUpdated.addListener((id, change) => {
    if (change.url)
      void run(async () => {
        const { config, runtime } = await load();
        delete runtime.visited[id];
        delete runtime.lastActive[id];
        await finish(config, runtime);
      }).catch(console.error);
    else event();
  });
  browser.tabs.onRemoved.addListener(event);
  browser.alarms.onAlarm.addListener((a) => {
    if (a.name === "sleep")
      void run(async () => {
        const { config, runtime } = await load();
        await reconcile(config, runtime);
        await sweep(config, runtime, () => true);
        await finish(config, runtime);
      }).catch(console.error);
  });
  browser.runtime.onMessage.addListener((raw: unknown, sender, sendResponse) => {
    if (sender.id !== browser.runtime.id || !raw || typeof raw !== "object") return;
    void run(async () => {
      const m = raw as Message;
      let notice: string | undefined;
      let { config, runtime } = await load();
      const list = await tabs.query();
      switch (m.type) {
        case "snapshot":
          break;
        case "save":
          config = validateConfig(m.config);
          await storage.set("config", config, "durable");
          break;
        case "launch": {
          const a = config.apps.find((x) => x.id === m.id);
          if (!a) throw Error("Unknown app");
          safeURL(a.url);
          const existing = chooseTab(a, list, runtime);
          if (existing && !a.multiInstance) {
            await tabs.focus(existing.id);
            runtime.duplicates++;
            log(runtime, "Focused " + a.name);
          } else if (a.launchMode === "minimal" && capabilities.minimalWindow)
            await windows.openMinimal(a.url);
          else {
            const t = await tabs.create(a.url);
            if (config.settings.autoGroup && capabilities.tabGroups && t.id >= 0) {
              try {
                await browser.tabs.group({ tabIds: [t.id] });
              } catch {
                log(runtime, "Grouping unavailable");
              }
            }
            log(runtime, "Opened " + a.name);
          }
          const u = runtime.usage[a.id] ?? { count: 0, last: 0 };
          runtime.usage[a.id] = { count: u.count + 1, last: Date.now() };
          break;
        }
        case "focus":
          if (!Number.isInteger(m.id) || !list.some((t) => t.id === m.id))
            throw Error("Tab no longer exists");
          await tabs.focus(m.id);
          break;
        case "sleepNow":
        case "keepAwake": {
          const before = runtime.lastURLs[m.tabId];
          const current = await reconcile(config, runtime);
          const target = current.find((t) => t.id === m.tabId);
          if (!target?.url || target.url !== before) throw Error("Tab changed or closed.");
          const apps = config.apps.filter((a) => matches(a, target.url));
          const app = apps.find((a) => a.id === m.appId);
          if (!app) throw Error("App no longer matches this tab.");
          const now = Date.now();
          if (m.type === "keepAwake") {
            if (!sleepDeadline(target, apps, runtime))
              throw Error("This tab is no longer scheduled.");
            runtime.awakeUntil[target.id] = now + 3600000;
            notice = "Keeping " + app.name + " awake for one hour.";
            log(runtime, "Kept " + app.name + " awake for 1h");
          } else {
            // Only the idle threshold can be waived by an explicit Home action.
            const fresh = (await tabs.query()).find((t) => t.id === target.id);
            if (!fresh || fresh.url !== target.url) throw Error("Tab changed or closed.");
            const rejected = apps
              .map((a) => eligibility(fresh, a, runtime, Date.now(), true))
              .find((e) => !e.ok);
            if (rejected && !rejected.ok) notice = "Could not sleep: " + rejected.reason;
            else if (await tabs.discard(target.id)) {
              runtime.sleeps++;
              log(runtime, "Slept " + app.name);
            } else notice = "Browser did not discard the tab.";
          }
          break;
        }
        case "sleep": {
          if (!config.apps.some((a) => a.id === m.id)) throw Error("Unknown app");
          await reconcile(config, runtime);
          const result = await sweep(config, runtime, (a) => a.id === m.id);
          notice = result.reasons.length
            ? (result.done ? result.done + " tab(s) slept; " : "Could not sleep: ") +
              [...new Set(result.reasons)].join("; ")
            : result.done
              ? result.done + " tab(s) slept"
              : "No open matching tabs";
          break;
        }
        case "sleepInactive": {
          await reconcile(config, runtime);
          const result = await sweep(config, runtime, () => true);
          notice = result.done ? result.done + " tab(s) slept" : "No eligible tabs to sleep";
          break;
        }
        case "switch": {
          const w = config.workspaces.find((x) => x.id === m.id);
          if (!w) throw Error("Unknown workspace");
          config.settings.currentWorkspaceId = w.id;
          await storage.set("config", config, "durable");
          if (w.sleepOthersOnSwitch) {
            await reconcile(config, runtime);
            await sweep(config, runtime, (a) => !w.appIds.includes(a.id), true);
          }
          break;
        }
        case "dashboard":
          await browser.tabs.create({ url: browser.runtime.getURL("/dashboard.html") });
          break;
        case "options":
          await browser.runtime.openOptionsPage();
          break;
        default:
          throw Error("Unknown message");
      }
      return { ...(await finish(config, runtime)), ...(notice ? { notice } : {}) };
    })
      .catch((e) => ({ error: e instanceof Error ? e.message : "Request failed" }))
      .then(sendResponse);
    return true;
  });
});
