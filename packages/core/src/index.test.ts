import { describe, it, expect } from "vitest";
import {
  defaults,
  validateConfig,
  newApp,
  matches,
  eligibility,
  emptyRuntime,
  search,
  parseUnread,
  exportConfig,
  mergeConfig,
  chooseTab,
} from "./index";
describe("core", () => {
  it("rejects unsafe URLs", () => {
    for (const u of ["javascript:alert(1)", "file:///tmp", "https://a:b@example.com"])
      expect(() => newApp(u)).toThrow();
  });
  it("roundtrips config and strips query", () => {
    const c = defaults();
    c.apps.push(newApp("https://example.com/?token=secret"));
    expect(exportConfig(c)).not.toContain("secret");
    expect(validateConfig(JSON.parse(exportConfig(c))).apps.length).toBe(6);
  });
  it("rejects bad schema", () => expect(() => validateConfig({ version: 2 })).toThrow());
  it("matches exact host and path boundary", () => {
    const a = newApp("https://youtube.com");
    expect(matches(a, "https://music.youtube.com")).toBe(false);
    a.match.pathPrefix = "/watch";
    expect(matches(a, "https://youtube.com/watcher")).toBe(false);
    expect(matches(a, "https://youtube.com/watch/123")).toBe(true);
  });
  it("chooses recent tab", () => {
    const a = newApp("https://example.com"),
      r = emptyRuntime();
    r.lastActive[2] = 10;
    expect(
      chooseTab(
        a,
        [
          { id: 1, windowId: 1, url: a.url },
          { id: 2, windowId: 2, url: a.url },
        ],
        r,
      )?.id,
    ).toBe(2);
  });
  it("protects uncertain, active, audible, pinned, communication, editor and always-on tabs", () => {
    const a = newApp("https://example.com"),
      r = emptyRuntime(),
      t = {
        id: 1,
        windowId: 1,
        active: false,
        audible: false,
        pinned: false,
        autoDiscardable: true,
        discarded: false,
      };
    r.visited[1] = true;
    r.lastActive[1] = 0;
    const now = 2000000;
    a.policy = "smart";
    expect(eligibility(t, a, r, now).ok).toBe(true);
    for (const patch of [
      { active: true },
      { audible: true },
      { pinned: true },
      { discarded: true },
      { active: undefined },
    ])
      expect(eligibility({ ...t, ...patch }, a, r, now).ok).toBe(false);
    for (const category of ["communication", "editor"] as const)
      expect(eligibility(t, { ...a, category }, r, now).ok).toBe(false);
    expect(eligibility(t, { ...a, policy: "always" }, r, now).ok).toBe(false);
    expect(eligibility(t, a, emptyRuntime(), now).ok).toBe(false);
  });
  it("search and unread", () => {
    expect(search(["GitHub", "Git", "Spotify"], "git", (x) => x)[0]).toBe("Git");
    expect(parseUnread("(12) Discord")).toBe(12);
    expect(parseUnread("Version 123")).toBe(0);
  });
  it("merge preserves existing app", () =>
    expect(mergeConfig(defaults(), defaults()).apps.length).toBe(5));
  it("merges memberships of overlapping workspace IDs without replacing existing names", () => {
    const a = defaults(),
      b = defaults();
    b.workspaces[0]!.name = "Incoming";
    const app = newApp("https://example.com");
    b.apps.push(app);
    b.workspaces[0]!.appIds.push(app.id);
    const merged = mergeConfig(a, b);
    expect(merged.workspaces[0]!.name).toBe("Home");
    expect(merged.workspaces[0]!.appIds).toContain(app.id);
    expect(merged.apps.find((x) => x.id === app.id)?.workspaceIds).toEqual(["home"]);
  });
  it("rejects reserved prototype IDs", () => {
    for (const id of ["constructor", "__proto__", "toString"]) {
      const c = defaults();
      c.apps[0]!.id = id;
      expect(() => validateConfig(c)).toThrow("Reserved ID");
    }
  });
});

import { brandIcon } from "./branding";
it("maps official site hosts to bundled icons without spoof matches", () => {
  expect(brandIcon("https://www.youtube.com/watch")).toBe("youtube");
  expect(brandIcon("https://mail.google.com")).toBe("gmail");
  expect(brandIcon("https://youtube.com.evil.test")).toBeUndefined();
  expect(brandIcon("https://notyoutube.com")).toBeUndefined();
});

import { observePresence, daySegments, appStatus, threshold } from "./index";
it("defaults to Peel and safe category-aware policies", () => {
  const c = defaults();
  expect(c.settings.theme).toBe("light");
  expect(c.apps.find((a) => a.id === "youtube")?.policy).toBe("smart");
  expect(c.apps.find((a) => a.id === "discord")?.policy).toBe("always");
  c.settings.theme = "auto";
  expect(validateConfig(c).settings.theme).toBe("auto");
  expect(threshold({ ...c.apps[0]!, policy: "fast", fastMinutes: 7 })).toBe(420000);
});
it("records only observed state transitions and leaves earlier time unknown", () => {
  const c = defaults(),
    r = emptyRuntime(),
    a = c.apps[0]!,
    tabs = [
      {
        id: 1,
        windowId: 1,
        url: a.url,
        active: false,
        audible: false,
        pinned: false,
        autoDiscardable: true,
        discarded: false,
      },
    ];
  observePresence([a], tabs, r, 1000);
  observePresence([a], tabs, r, 1800);
  expect(r.transitions.length).toBe(1);
  tabs[0]!.discarded = true;
  observePresence([a], tabs, r, 2000);
  expect(daySegments(r.transitions, a.id, 0, 3000)).toEqual([
    { from: 1000, to: 2000, state: "awake" },
    { from: 2000, to: 3000, state: "asleep" },
  ]);
  expect(
    appStatus(
      a,
      { config: c, runtime: r, tabs, capabilities: { tabGroups: false, minimalWindow: false } },
      62000,
    ).text,
  ).toBe("asleep 1m");
});
it("does not show a countdown for unknown or protected tabs", () => {
  const c = defaults(),
    a = c.apps[0]!,
    r = emptyRuntime(),
    t = {
      id: 1,
      windowId: 1,
      url: a.url,
      active: false,
      audible: false,
      pinned: false,
      autoDiscardable: true,
      discarded: false,
    };
  const s = {
    config: c,
    runtime: r,
    tabs: [t],
    capabilities: { tabGroups: false, minimalWindow: false },
  };
  expect(appStatus(a, s, 600000).fraction).toBe(0);
  r.lastActive[1] = 0;
  r.visited[1] = true;
  expect(appStatus(a, s, 600000).fraction).toBe(0.5);
  t.pinned = true;
  expect(appStatus(a, s, 600000).fraction).toBe(0);
});
it("uses a Gmail inbox count without exposing the tab title", () => {
  const url = "https://mail.google.com/mail/u/0/";
  expect(parseUnread("Inbox (1,234) - test@example.invalid - Gmail", url)).toBe(1234);
  expect(parseUnread("Inbox (12) - other", "https://example.org")).toBe(0);
  const c = defaults();
  c.apps[0]!.name = "Inbox (1) - test@example.invalid";
  expect(validateConfig(c).apps[0]!.name).toBe("YouTube");
});
it("counts down using the longest matching policy, with protection and audio cooldown", () => {
  const c = defaults(),
    a = c.apps[0]!,
    r = emptyRuntime(),
    t = {
      id: 1,
      windowId: 1,
      url: a.url,
      active: false,
      audible: false,
      pinned: false,
      autoDiscardable: true,
      discarded: false,
    };
  const s = {
    config: c,
    runtime: r,
    tabs: [t],
    capabilities: { tabGroups: false, minimalWindow: false },
  };
  r.visited[1] = true;
  r.lastActive[1] = 0;
  expect(appStatus(a, s, 360000).countdown).toBe("sleeps in 14m");
  expect(appStatus(a, s, 420000).countdown).toBe("sleeps in 13m");
  r.lastAudible[1] = 1190000;
  expect(appStatus(a, s, 1200000).countdown).toBe("sleeps in 2m");
  c.apps.push({ ...a, id: "also", smartMinutes: 30 });
  expect(appStatus(a, s, 1200000).countdown).toBe("sleeps in 10m");
  c.apps.at(-1)!.policy = "always";
  expect(appStatus(a, s, 1200000).countdown).toBeUndefined();
});

it("caps display counts without changing unread data or showing unknown idle", () => {
  const config = defaults(),
    runtime = emptyRuntime(),
    app = config.apps.find((a) => a.id === "whatsapp")!;
  const tabs = [{ id: 91, windowId: 1, url: app.url, discarded: false, active: false }];
  const snap = { config, runtime, tabs, capabilities: { tabGroups: false, minimalWindow: false } };
  for (const [count, label] of [
    [99, "99"],
    [100, "99+"],
    [99999, "99+"],
  ] as const) {
    runtime.unread[app.id] = { count, stale: false };
    expect(appStatus(app, snap, 0).text).toBe(label + " unread · protected");
    expect(runtime.unread[app.id]?.count).toBe(count);
  }
});
