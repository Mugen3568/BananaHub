# Architecture

## Principles

- Core is pure TypeScript. Anything browser-shaped goes through a port.
- Service worker (SW) is stateless between wakes. Durable data in
  `storage.local`; volatile runtime data in `storage.session`.
- No page injection. No host permissions. Palette lives in the toolbar popup.
- Uncertain => preserve the tab.

## Layout

```
packages/core/            pure TS + Vitest
  src/types.ts            data model
  src/ports.ts            TabsPort, StoragePort, AlarmsPort, WindowsPort
  src/match.ts            URL -> app matching
  src/search.ts           fuzzy search + ranking
  src/policy.ts           sleep eligibility (pure)
  src/unread.ts           title -> unread count
  src/workspaces.ts       switch logic
  src/config.ts           validate / migrate / export / import-merge
apps/extension/           WXT + Preact
  src/adapters/{chromium,firefox}/   port implementations
  src/entrypoints/background.ts      event wiring only, delegates to core
  src/entrypoints/popup/             palette + quick peek
  src/entrypoints/dashboard/         full-tab dashboard
  src/entrypoints/options/
apps/web/                 Vite + Preact PWA: landing, demo, config editor
                          (IndexedDB StoragePort impl; syncs via JSON file)
```

## Ports (core defines, adapters implement)

```ts
interface TabsPort {
  query(): Promise<TabInfo[]>; // id, windowId, url, title, active, audible, discarded
  focus(tabId: number): Promise<void>; // activate tab + focus its window
  create(url: string): Promise<TabInfo>;
  discard(tabId: number): Promise<boolean>;
  onChanged(cb: (e: TabEvent) => void): void; // activated | updated | removed
}
interface StoragePort {
  get<T>(key: string, area: "durable" | "session" | "sync"): Promise<T | undefined>;
  set<T>(key: string, v: T, area: "durable" | "session" | "sync"): Promise<void>;
}
interface AlarmsPort {
  setAt(name: string, whenMs: number): Promise<void>;
  clear(name: string): Promise<void>;
}
interface WindowsPort {
  openMinimal(url: string): Promise<void>;
}
```

Capability flags (`tabGroups`, `sidePanel`, `minimalWindow`) come from the adapter;
UI hides features the browser lacks.

## Data model (config schema, `version` bumps need a migration)

```ts
type Policy = "always" | "smart" | "fast";
interface App {
  id: string;
  name: string;
  url: string;
  icon?: string;
  match: { host: string; pathPrefix?: string; exactHost: boolean }; // music.youtube.com != youtube.com
  policy: Policy;
  smartMinutes?: number; // defaults: smart 20, fast 5
  category: "communication" | "media" | "editor" | "other"; // drives defaults
  multiInstance: boolean;
  launchMode: "tab" | "minimal";
  unreadDetect: boolean;
  muted?: boolean;
  workspaceIds: string[];
}
interface Workspace {
  id: string;
  name: string;
  icon: string;
  accent: string;
  appIds: string[];
  sleepOthersOnSwitch: boolean;
}
interface Config {
  version: number;
  apps: App[];
  workspaces: Workspace[];
  settings: {
    theme: string;
    performanceMode: boolean;
    autoGroup: boolean;
    currentWorkspaceId: string;
  };
}
// storage.session: lastActive{tabId->ms}, unread{appId->{count,at}}, activity ring buffer (<=200)
// storage.local: config, usage{appId->launchCount,lastLaunched}
```

## Flows

1. **Launch/focus**: UI sends `launch(appId)` -> SW: query tabs -> match via
   `match.ts` -> pick most recent by `lastActive` -> `focus`. None found ->
   `create` (or minimal window). Never navigate an existing tab.
2. **Activity**: on tab activated/updated -> write `lastActive` (debounced) ->
   recompute next due time -> one alarm.
3. **Sleep sweep (no polling)**: next due = min over managed tabs of
   `lastActive + threshold`. One alarm at that time. On fire: for each managed
   tab run `eligibility()`; discard ok ones; log reason for skips; reschedule.
4. **Unread**: on title change for a managed tab -> `parseUnread(title)` ->
   store; action badge = sum. On discard keep last count, flag `stale`.
5. **Workspace switch**: set current; if `sleepOthersOnSwitch`, run
   eligibility on tabs of apps not in the new workspace. Never close tabs.
6. **Palette**: popup loads config + `tabs.query` -> `search()` ranks
   exact > prefix > frequency > recency -> action message to SW.
7. **Import**: parse -> validate -> migrate -> preview diff -> merge|replace.
   Export strips anything not in schema; URL query strings stripped by default.

## Sleep eligibility (policy.ts, pure, first failing rule wins)

```ts
eligibility(tab, app, now, settings): { ok: true } | { ok: false; reason: string }
```

Order: tab.active -> audible (or audible within last 2 min) -> already
discarded -> policy "always" -> category communication/editor (unless user
overrode) -> user-protected -> missing/unknown data -> idle < threshold.
Every `ok:false` carries a reason string shown in Activity.

## Message API (typed discriminated union, popup/dashboard <-> SW)

`launch{appId}`, `sleep{appId|tabId}`, `sleepInactive`, `switchWorkspace{id}`,
`getSnapshot`, `configChanged`. SW validates every message; UI never touches
`browser.*` directly.

## Permissions (minimum)

`tabs` (read url/title), `storage`, `alarms`. Optional: `tabGroups`.
Shortcut via manifest `commands._execute_action` (user-rebindable in browser).
No `<all_urls>`, no `scripting`, no `webRequest`.

## Browser differences (verify in docs before relying)

Chromium: tabs.discard, tabGroups, sidePanel (optional). Firefox: tabs.discard
exists; tab groups and sidebar differ -> adapter flags. Opera/Vivaldi: treat
as Chromium minus side panel until verified. Safari: out of scope.

## Testing

- Core: Vitest with fake ports (match, search, policy, unread, config).
- Extension: one Playwright smoke test loading the unpacked build.
- Manual checklist in docs/MANUAL_TESTS.md (launch, sleep, import, popup).
