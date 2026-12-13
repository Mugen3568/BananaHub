import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const events = () => ({
  handlers: [],
  addListener(fn) {
    this.handlers.push(fn);
  },
});
const area = () => {
  const m = new Map();
  return {
    get: async (key) => ({ [key]: m.get(key) }),
    set: async (obj) => {
      for (const [k, v] of Object.entries(obj)) m.set(k, structuredClone(v));
    },
  };
};
const list = [];
let creates = 0,
  focuses = 0,
  discards = 0,
  badge = "";
const api = {
  runtime: {
    id: "test",
    onInstalled: events(),
    onStartup: events(),
    onMessage: events(),
    getURL: (p) => "chrome-extension://test" + p,
    openOptionsPage: async () => {},
  },
  storage: { local: area(), session: area(), sync: area() },
  tabs: {
    onActivated: events(),
    onUpdated: events(),
    onRemoved: events(),
    query: async () => structuredClone(list),
    create: async ({ url }) => {
      creates++;
      const t = {
        id: creates,
        windowId: 1,
        url,
        title: "Test",
        active: true,
        audible: false,
        discarded: false,
        pinned: false,
        autoDiscardable: true,
      };
      list.push(t);
      return t;
    },
    update: async (id) => {
      focuses++;
      return list.find((t) => t.id === id);
    },
    discard: async (id) => {
      discards++;
      list.find((t) => t.id === id).discarded = true;
    },
    get: async (id) => list.find((t) => t.id === id),
  },
  windows: { update: async () => {}, create: async () => {} },
  action: {
    setBadgeText: async ({ text }) => {
      badge = text;
    },
  },
  alarms: { onAlarm: events(), create: async () => {}, clear: async () => true },
};
vm.runInNewContext(
  readFileSync(
    new URL("../apps/extension/.output/chrome-mv3/background.js", import.meta.url),
    "utf8",
  ),
  { chrome: api, URL, crypto, console, setTimeout, clearTimeout },
);
const send = (m) =>
  new Promise((resolve) => {
    assert.equal(api.runtime.onMessage.handlers[0](m, { id: "test" }, resolve), true);
  });
let snapshot = await send({ type: "snapshot" });
assert.equal(snapshot.config.apps.length, 5);
await Promise.all([
  send({ type: "launch", id: "youtube" }),
  send({ type: "launch", id: "youtube" }),
]);
assert.equal(creates, 1);
assert.equal(focuses, 1);
snapshot = await send({ type: "snapshot" });
assert.equal(snapshot.runtime.duplicates, 1);
await send({ type: "sleepInactive" });
assert.equal(discards, 0);
assert.ok((await send({ type: "save", config: { version: 99 } })).error);
assert.equal((await send({ type: "snapshot" })).config.apps.length, 5);
// Register two apps for the same site: a fast-sleep app must never override Always On.
snapshot = await send({ type: "snapshot" });
const config = snapshot.config;
const youtube = config.apps.find((a) => a.id === "youtube");
youtube.policy = "fast";
youtube.unreadDetect = true;
const protectedApp = {
  ...youtube,
  id: "protected",
  name: "Always protected",
  policy: "always",
  unreadDetect: false,
};
config.apps.push(protectedApp);
await send({ type: "save", config });
const tab = list[0];
tab.active = false;
tab.title = "(12) YouTube";
await send({ type: "snapshot" });
let stored = (await api.storage.session.get("runtime")).runtime;
stored.lastActive[tab.id] = Date.now() - 3600000;
await api.storage.session.set({ runtime: stored });
await send({ type: "sleepInactive" });
assert.equal(discards, 0);
assert.equal(badge, "12");
// Removing the unread-enabled registration must clear that count even if a matching tab remains.
const after = (await send({ type: "snapshot" })).config;
after.apps = after.apps.filter((a) => a.id !== "youtube");
await send({ type: "save", config: after });
assert.equal(badge, "");
// Reconfigure remaining tab as eligible, then navigate between matching same-host pages.
const eligible = (await send({ type: "snapshot" })).config;
eligible.apps.find((a) => a.id === "protected").policy = "fast";
await send({ type: "save", config: eligible });
stored = (await api.storage.session.get("runtime")).runtime;
stored.lastActive[tab.id] = Date.now() - 3600000;
await api.storage.session.set({ runtime: stored });
tab.url = "https://www.youtube.com/watch?v=changed";
await send({ type: "sleepInactive" });
assert.equal(discards, 0);
// Visit and leave the new page; once idle, unprotected tab can be discarded.
tab.active = true;
await send({ type: "snapshot" });
tab.active = false;
await send({ type: "snapshot" });
stored = (await api.storage.session.get("runtime")).runtime;
stored.lastActive[tab.id] = Date.now() - 3600000;
await api.storage.session.set({ runtime: stored });
await send({ type: "sleepInactive" });
assert.equal(discards, 1);
console.log(
  "Additional regressions passed: overlapping policies, stale badges, same-host navigation, eligible discard.",
);
console.log(
  "Background integration: registry, concurrent duplicate avoidance, sleep protection, invalid import preservation passed (mock browser API).",
);

// Recreate the worker with only browser storage retained, then advance its clock.
let clock = Date.now(),
  scheduled;
class TestDate extends Date {
  static now() {
    return clock;
  }
}
api.alarms.create = async (name, { when }) => {
  if (name === "sleep") scheduled = when;
};
function restartWorker() {
  for (const source of [api.runtime, api.tabs, api.alarms])
    for (const event of Object.values(source)) if (event?.handlers) event.handlers.length = 0;
  vm.runInNewContext(
    readFileSync(
      new URL("../apps/extension/.output/chrome-mv3/background.js", import.meta.url),
      "utf8",
    ),
    { chrome: api, URL, crypto, console, Date: TestDate, setTimeout, clearTimeout },
  );
}
restartWorker();
const media = await api.tabs.create({ url: "https://open.spotify.com/" });
await send({ type: "snapshot" });
media.active = false;
await send({ type: "snapshot" });
const target = { tabId: media.id, appId: "spotify" };
const held = await send({ type: "keepAwake", ...target });
assert.equal(held.runtime.awakeUntil[media.id], clock + 3600000);
assert.equal(scheduled, clock + 3600000);
restartWorker();
clock += 3599000;
await send({ type: "sleepInactive" });
assert.equal(media.discarded, false);
assert.match((await send({ type: "sleepNow", ...target })).notice, /Kept awake/);
clock += 1000;
api.alarms.onAlarm.handlers[0]({ name: "sleep" });
const expired = await send({ type: "snapshot" });
assert.equal(media.discarded, true);
assert.equal(expired.runtime.awakeUntil[media.id], undefined);
media.discarded = false;
media.active = true;
await send({ type: "snapshot" });
media.active = false;
await send({ type: "snapshot" });
media.pinned = true;
await send({ type: "sleepNow", ...target });
assert.equal(media.discarded, false);
media.pinned = false;
await send({ type: "sleepNow", ...target });
assert.equal(media.discarded, true);
console.log(
  "Home: hold, simulated worker restart, alarm expiry, pinned guard and immediate sleep passed.",
);
