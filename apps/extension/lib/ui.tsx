import { useEffect, useLayoutEffect, useState, useRef } from "preact/hooks";
import {
  PRODUCT_NAME,
  displayCount,
  tabLabel,
  parseUnread,
  appStatus,
  appTabs,
  appState,
  daySegments,
  chooseTab,
  search,
  matches,
  newApp,
  exportConfig,
  validateConfig,
  mergeConfig,
  type App,
  type Config,
  type Snapshot,
  type Message,
} from "@bananahub/core";
import { send, subscribeChanges } from "./client";
import { SiteIcon, Brand, Glyph, RingIcon } from "./icons";
import { Toggle, PolicyControl } from "./controls";
import "./theme.css";
import { Home } from "./home";
type Mode = "popup" | "dashboard" | "options";
function tabStatus(t: Snapshot["tabs"][number]) {
  const count = parseUnread(t.title ?? "", t.url);
  return (
    (count ? displayCount(count) + " unread" + (t.discarded ? " (last known)" : "") + " · " : "") +
    (t.discarded ? "asleep" : t.active ? "active" : "open tab")
  );
}
const templates = [
  {
    name: "Work",
    hosts: [
      "github.com",
      "mail.google.com",
      "gmail.com",
      "slack.com",
      "teams.microsoft.com",
      "figma.com",
      "notion.so",
      "drive.google.com",
      "whatsapp.com",
      "outlook.office.com",
    ],
  },
  {
    name: "Gaming",
    hosts: [
      "discord.com",
      "discord.gg",
      "twitch.tv",
      "steampowered.com",
      "steamcommunity.com",
      "spotify.com",
      "epicgames.com",
    ],
  },
  {
    name: "Study",
    hosts: [
      "youtube.com",
      "youtu.be",
      "notion.so",
      "drive.google.com",
      "docs.google.com",
      "classroom.google.com",
      "khanacademy.org",
      "coursera.org",
      "wikipedia.org",
    ],
  },
];
const sections = ["Home", "Apps", "Bunches", "Activity", "Settings"] as const;
type Section = (typeof sections)[number];

const download = (c: Config) => {
  const url = URL.createObjectURL(new Blob([exportConfig(c)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "bananahub-config.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
export function Hub({ mode }: { mode: Mode }) {
  const [snap, setSnap] = useState<Snapshot>();
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [section, setSection] = useState<Section>(mode === "options" ? "Settings" : "Home");
  const [edit, setEdit] = useState<App | null>(null);
  const [imported, setImported] = useState<Config | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<string>();
  const [collapsed, setCollapsed] = useState(false);
  const [bunchMenu, setBunchMenu] = useState(false);
  const [now, setNow] = useState(Date.now());
  const fileInput = useRef<HTMLInputElement>(null);
  const [dropActive, setDropActive] = useState(false);
  const [laneHover, setLaneHover] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(0);
  const sequence = useRef(0);
  const act = async (m: Message) => {
    const id = ++sequence.current;
    pending.current++;
    setBusy(true);
    setError("");
    try {
      const response = await send(m);
      if (id === sequence.current) {
        setSnap(response);
        setNow(Date.now());
        if (response.notice) setNotice(response.notice);
        else if (m.type !== "snapshot") setNotice("");
      }
      return true;
    } catch (e) {
      if (id === sequence.current) setError(String(e));
      return false;
    } finally {
      pending.current--;
      if (!pending.current) setBusy(false);
    }
  };
  useEffect(() => {
    void act({ type: "snapshot" });
    const refresh = () => {
      if (!pending.current) void act({ type: "snapshot" });
    };
    const unsubscribe = subscribeChanges(refresh);
    window.addEventListener("focus", refresh);
    return () => {
      unsubscribe();
      window.removeEventListener("focus", refresh);
    };
  }, []);
  useLayoutEffect(() => {
    if (!edit) return;
    const before = document.activeElement as HTMLElement | null;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setEdit(null);
      }
      if (e.key === "Tab") {
        const fields = [
          ...document.querySelectorAll<HTMLElement>(
            ".dialog button:not([disabled]),.dialog input:not([disabled]),.dialog select:not([disabled])",
          ),
        ];
        const first = fields[0],
          last = fields.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    document.querySelector<HTMLElement>(".dialog input")?.focus();
    return () => {
      document.removeEventListener("keydown", handler);
      before?.focus();
    };
  }, [!!edit]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const config = snap?.config;
  const save = async (c: Config) => act({ type: "save", config: c });
  const add = () => {
    setError("");
    setEdit({ ...newApp("https://example.com", "New app"), url: "", name: "" });
  };
  if (!snap || !config)
    return (
      <main class="loading">
        <h1>{PRODUCT_NAME}</h1>
        <p role="status">{error || "Loading your hub…"}</p>
        <button onClick={() => act({ type: "snapshot" })}>Retry</button>
      </main>
    );
  const workspace = config.workspaces.find((w) => w.id === config.settings.currentWorkspaceId);
  const createBunch = (name: string, apps: App[] = []) =>
    save({
      ...config,
      workspaces: [
        ...config.workspaces,
        {
          id: crypto.randomUUID(),
          name,
          icon: name[0] ?? "B",
          accent: "#F2C62F",
          appIds: apps.map((a) => a.id),
          sleepOthersOnSwitch: false,
        },
      ],
    });
  const hasBunch = (name: string) =>
    config.workspaces.some((w) => w.name.trim().toLowerCase() === name.toLowerCase());
  const starters =
    config.workspaces.length === 1 ||
    config.workspaces.every((w) => w.id === "home" || templates.some((t) => t.name === w.name))
      ? templates.filter((t) => !hasBunch(t.name))
      : [];
  const entries = [
    ...config.apps.map((a) => ({
      key: a.id,
      label: a.name,
      detail: a.url,
      kind: "App",
      favicon: snap.tabs.find((t) => matches(a, t.url))?.favicon,
      status: appStatus(a, snap, now),
      action: { type: "launch", id: a.id } as Message,
    })),
    ...snap.tabs
      .filter(
        (t) =>
          /^https?:\/\//.test(t.url ?? "") &&
          (query || !config.apps.some((a) => matches(a, t.url))),
      )
      .map((t) => ({
        key: "tab" + t.id,
        label: tabLabel(t.url ?? ""),
        detail: t.url ?? "",
        kind: "Tab",
        favicon: t.favicon,
        status: {
          state: t.discarded === true ? "asleep" : t.discarded === false ? "awake" : "unknown",
          text: tabStatus(t),
          fraction: 0,
        },
        action: { type: "focus", id: t.id } as Message,
      })),
  ];
  const rank = (state: string) => (state === "awake" ? 0 : state === "asleep" ? 1 : 2);
  const results = search(
    entries,
    query,
    (e) =>
      query && e.label.toLowerCase().includes(query.toLowerCase())
        ? e.label
        : e.label + " " + e.detail,
    (e) => (e.kind === "App" ? 10 : 0),
  )
    .sort((a, b) => rank(a.status.state) - rank(b.status.state))
    .slice(0, 20);
  const awakeCount = config.apps.filter((a) => appState(appTabs(a, snap.tabs)) === "awake").length,
    asleepCount = config.apps.filter((a) => appState(appTabs(a, snap.tabs)) === "asleep").length;
  const bunchAwake = (ids: string[]) =>
    config.apps.filter((a) => ids.includes(a.id) && appState(appTabs(a, snap.tabs)) === "awake")
      .length;
  const updateApp = async (a: App) => {
    try {
      const u = newApp(a.url, a.name, a.category);
      const value = { ...a, url: u.url, match: { ...a.match, host: u.match.host } };
      const exists = config.apps.some((x) => x.id === a.id);
      const c = {
        ...config,
        apps: exists
          ? config.apps.map((x) => (x.id === a.id ? value : x))
          : [...config.apps, value],
        workspaces: config.workspaces.map((w) =>
          !exists && w.id === workspace?.id ? { ...w, appIds: [...w.appIds, a.id] } : w,
        ),
      };
      if (await save(c)) setEdit(null);
    } catch (e) {
      setError(String(e));
    }
  };
  const importFile = async (f?: File) => {
    if (!f) return;
    try {
      if (f.size > 2000000) throw Error("File too large");
      setImported(validateConfig(JSON.parse(await f.text())));
      setError("");
    } catch (e) {
      setImported(null);
      setError(String(e));
    }
  };
  const exportBackup = async () => {
    const next = { ...config, settings: { ...config.settings, lastExport: Date.now() } };
    if (await save(next)) download(next);
  };
  const patchApp = (a: App, patch: Partial<App>) =>
    save({ ...config, apps: config.apps.map((x) => (x.id === a.id ? { ...x, ...patch } : x)) });
  const remove = async (a: App) => {
    await save({
      ...config,
      apps: config.apps.filter((x) => x.id !== a.id),
      workspaces: config.workspaces.map((w) => ({
        ...w,
        appIds: w.appIds.filter((id) => id !== a.id),
      })),
    });
    setEdit(null);
  };
  const open = (a: App) => act({ type: "launch", id: a.id });
  const appList = (
    section === "Apps" ? config.apps : config.apps.filter((a) => workspace?.appIds.includes(a.id))
  ).filter(
    (a) => !query || [a.name, a.url].some((x) => x.toLowerCase().includes(query.toLowerCase())),
  );
  const managed = snap.tabs.filter((t) => config.apps.some((a) => matches(a, t.url)));
  const addTab = (url: string, title: string) => {
    try {
      setEdit(newApp(url, title));
    } catch (e) {
      setError(String(e));
    }
  };
  const palette = (
    <>
      <label class="search">
        <Glyph name="Search" />
        <input
          aria-label="Jump to an app or tab"
          autoFocus={mode === "popup"}
          placeholder="Jump to an app or tab"
          value={query}
          onInput={(e) => {
            setQuery(e.currentTarget.value);
            setSelected(0);
          }}
          onKeyDown={(e) => {
            if (
              mode === "popup" &&
              !query &&
              /^[1-9]$/.test(e.key) &&
              !e.ctrlKey &&
              !e.metaKey &&
              !e.altKey
            ) {
              const r = results[Number(e.key) - 1];
              if (r) {
                e.preventDefault();
                void act(r.action);
                return;
              }
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setSelected((i) => Math.max(0, Math.min(results.length - 1, i + 1)));
              requestAnimationFrame(() =>
                document.querySelector(".result.selected")?.scrollIntoView({ block: "nearest" }),
              );
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setSelected((i) => Math.max(0, i - 1));
              requestAnimationFrame(() =>
                document.querySelector(".result.selected")?.scrollIntoView({ block: "nearest" }),
              );
            }
            if (e.key === "Escape") {
              setQuery("");
              setSelected(0);
            }
            if (e.key === "Enter" && results[selected]) {
              e.preventDefault();
              void act(results[selected]!.action);
            }
          }}
        />
        <kbd>↵</kbd>
      </label>
      <div class="results" aria-label="Search results">
        {results.map((r, i) => (
          <div key={r.key}>
            {(i === 0 || rank(results[i - 1]!.status.state) !== rank(r.status.state)) && (
              <div class="group-label">
                {rank(r.status.state) === 0
                  ? "Open now"
                  : rank(r.status.state) === 1
                    ? "Sleeping"
                    : "All apps"}
              </div>
            )}
            <div class="resultrow">
              <button
                class={"result " + (i === selected ? "selected" : "")}
                onClick={() => act(r.action)}
              >
                <RingIcon
                  label={r.label}
                  url={r.detail}
                  provided={r.favicon}
                  state={r.status.state}
                  fraction={r.status.fraction}
                />
                <span class="resulttext">
                  <strong>{r.label}</strong>
                  <small title={r.status.text}>{r.status.text}</small>
                </span>
                {i < 9 && mode === "popup" && <kbd>{i + 1}</kbd>}
              </button>
              {r.kind === "Tab" && !config.apps.some((a) => matches(a, r.detail)) && (
                <button
                  class="iconbutton registertab"
                  title="Register this tab"
                  aria-label={"Register " + r.label}
                  onClick={() => addTab(r.detail, r.label)}
                >
                  <Glyph name="Plus" />
                </button>
              )}
            </div>
          </div>
        ))}
        {!results.length && <p>No matching apps or tabs.</p>}
      </div>
    </>
  );
  const bunchPicker = (
    <div class="bunch-picker">
      <button class="bunch-pill" aria-expanded={bunchMenu} onClick={() => setBunchMenu(!bunchMenu)}>
        {workspace?.name ?? "Home"} · {bunchAwake(workspace?.appIds ?? [])} awake{" "}
        <span aria-hidden="true">⌄</span>
      </button>
      {bunchMenu && (
        <div class="bunch-menu">
          {config.workspaces.map((w) => (
            <button
              onClick={() => {
                setBunchMenu(false);
                void act({ type: "switch", id: w.id });
              }}
            >
              {w.name} · {bunchAwake(w.appIds)} awake
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div
      class={
        "shell " +
        mode +
        " " +
        (config.settings.performanceMode ? "solid" : "") +
        " " +
        config.settings.theme +
        (collapsed ? " collapsed" : "")
      }
    >
      {mode !== "popup" && (
        <aside>
          <div class="brand">
            <Brand />
            <span>{PRODUCT_NAME}</span>
          </div>
          <div class="railheading">
            <p class="eyebrow">WORKSPACE</p>
            <button
              class="iconbutton collapse"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed(!collapsed)}
            >
              <Glyph name="Collapse" />
            </button>
          </div>
          {sections.map((s) => (
            <button
              aria-label={s}
              aria-current={s === section ? "page" : undefined}
              title={s}
              class={"nav " + (s === section ? "current" : "")}
              onClick={() => {
                setSection(s);
                setQuery("");
              }}
            >
              <Glyph name={s} />
              <span>{s}</span>
            </button>
          ))}
          <div class="asidebottom">
            <span class="statusdot" /> <span>Local only · No account</span>
          </div>
        </aside>
      )}
      <main class="content">
        <header>
          <div class="heading">
            {mode === "popup" && (
              <span aria-label={PRODUCT_NAME} title={PRODUCT_NAME}>
                <Brand />
              </span>
            )}
            {mode === "popup" ? (
              bunchPicker
            ) : (
              <h1>{section === "Home" ? (workspace?.name ?? "Home") : section}</h1>
            )}
          </div>
          <div class="actions">
            {mode === "popup" ? (
              <button
                class="iconbutton"
                aria-label="Dashboard"
                title="Dashboard"
                onClick={() => act({ type: "dashboard" })}
              >
                <Glyph name="Apps" />
              </button>
            ) : (
              <>
                {bunchPicker}
                {(section === "Home" || section === "Apps") && (
                  <button class="primary" onClick={add}>
                    + Add app
                  </button>
                )}
              </>
            )}
          </div>
        </header>
        {error && (
          <p class="error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <div class="notice" role="status">
            {notice}
            <button class="iconbutton" aria-label="Dismiss message" onClick={() => setNotice("")}>
              <Glyph name="Close" />
            </button>
          </div>
        )}
        {busy && (
          <span class="sr" role="status">
            Updating
          </span>
        )}
        {mode === "popup" ? (
          <>
            {palette}
            <footer>
              <span>
                {config.apps.length} apps · {awakeCount} awake · {asleepCount} asleep
              </span>
              <div class="actions">
                <button onClick={add} aria-label="Add app">
                  <Glyph name="Plus" />
                </button>
                <button
                  aria-label="Settings"
                  title="Settings"
                  onClick={() => act({ type: "options" })}
                >
                  <Glyph name="Settings" />
                </button>
              </div>
            </footer>
          </>
        ) : (
          <>
            {section === "Home" && <Home snap={snap} now={now} act={act} busy={busy} />}
            {section === "Apps" && (
              <>
                <div class="intro">
                  <div>
                    <h2>All apps</h2>
                    <p>Drag between lanes to wake or sleep an app. Protected tabs stay awake.</p>
                  </div>
                  <button onClick={() => act({ type: "sleepInactive" })}>
                    <Glyph name="Sleep" /> Sleep eligible tabs
                  </button>
                </div>
                <div class="searchline">
                  <input
                    aria-label="Filter apps"
                    placeholder="Filter apps…"
                    value={query}
                    onInput={(e) => setQuery(e.currentTarget.value)}
                  />
                  <span>{appList.length} apps</span>
                </div>
                <div class="lanes">
                  {(["awake", "asleep", "closed"] as const).map((lane) => {
                    const items = appList.filter((a) =>
                      lane === "awake"
                        ? ["awake", "unknown"].includes(appStatus(a, snap, now).state)
                        : appStatus(a, snap, now).state === lane,
                    );
                    const move = async (id: string) => {
                      const a = config.apps.find((a) => a.id === id);
                      if (!a) return;
                      const current = appStatus(a, snap, now).state;
                      if (current === lane) return;
                      if (lane === "closed") {
                        setNotice(
                          "Not open is a recorded state. BananaHub never closes your tabs.",
                        );
                        return;
                      }
                      if (lane === "asleep") {
                        if (current === "closed") {
                          setNotice("Open the app before sleeping it.");
                          return;
                        }
                        await act({ type: "sleep", id: a.id });
                      } else {
                        const tab = chooseTab(a, snap.tabs, snap.runtime);
                        await act(
                          tab ? { type: "focus", id: tab.id } : { type: "launch", id: a.id },
                        );
                      }
                    };
                    return (
                      <section
                        class={"lane " + lane + (laneHover === lane ? " lane-hover" : "")}
                        aria-label={
                          lane === "awake" ? "Awake" : lane === "asleep" ? "Asleep" : "Not open"
                        }
                        onDragOver={(e) => {
                          e.preventDefault();
                          setLaneHover(lane);
                        }}
                        onDragLeave={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget as Node)) setLaneHover("");
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setLaneHover("");
                          const id = e.dataTransfer?.getData("text/plain") || drag;
                          setDrag(undefined);
                          if (id) void move(id);
                        }}
                      >
                        <div class="lane-heading">
                          <span class="lane-dot" />
                          <h3>
                            {lane === "awake" ? "Awake" : lane === "asleep" ? "Asleep" : "Not open"}
                          </h3>
                          <span class="lane-count">{items.length}</span>
                        </div>
                        <div class="lane-items">
                          {items.map((a) => {
                            const status = appStatus(a, snap, now);
                            return (
                              <article
                                class="tile lane-tile"
                                draggable
                                onDragStart={(e) => {
                                  setDrag(a.id);
                                  e.dataTransfer?.setData("text/plain", a.id);
                                }}
                                onDragEnd={() => {
                                  setDrag(undefined);
                                  setLaneHover("");
                                }}
                                key={a.id}
                              >
                                <button class="launch" onClick={() => open(a)}>
                                  <RingIcon
                                    label={a.name}
                                    url={a.url}
                                    provided={snap.tabs.find((t) => matches(a, t.url))?.favicon}
                                    state={status.state}
                                    fraction={status.fraction}
                                    large
                                  />
                                  <span>
                                    <strong>{a.name}</strong>
                                    <small title={status.text}>{status.text}</small>
                                  </span>
                                </button>
                                <div class="tilefoot">
                                  {lane === "awake" && (
                                    <button
                                      class="iconbutton"
                                      aria-label={"Sleep " + a.name + " if eligible"}
                                      title="Sleep if eligible"
                                      onClick={() => act({ type: "sleep", id: a.id })}
                                    >
                                      <Glyph name="Sleep" />
                                    </button>
                                  )}
                                  {lane !== "awake" && (
                                    <button
                                      class="iconbutton"
                                      aria-label={"Wake " + a.name}
                                      title="Wake app"
                                      onClick={() => {
                                        const tab = chooseTab(a, snap.tabs, snap.runtime);
                                        void act(
                                          tab
                                            ? { type: "focus", id: tab.id }
                                            : { type: "launch", id: a.id },
                                        );
                                      }}
                                    >
                                      <Glyph name="Arrow" />
                                    </button>
                                  )}
                                  <button
                                    aria-label={"Edit " + a.name}
                                    onClick={() => setEdit({ ...a })}
                                  >
                                    •••
                                  </button>
                                </div>
                              </article>
                            );
                          })}
                          {!items.length && (
                            <p class="lane-empty">
                              {lane === "asleep"
                                ? "Nothing sleeping."
                                : lane === "awake"
                                  ? "No awake apps."
                                  : "All apps are open."}
                            </p>
                          )}
                          {lane === "closed" && (
                            <button class="addtile lane-add" onClick={add}>
                              <Glyph name="Plus" /> Add app
                            </button>
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
                <section class="quick-panel">
                  <h2>Quick launch</h2>
                  {palette}
                </section>
              </>
            )}
            {section === "Bunches" && (
              <>
                <p>Group apps by your workflow. Shared apps stay available.</p>
                <button
                  class="primary"
                  disabled={busy}
                  onClick={() => void createBunch("New bunch")}
                >
                  + New bunch
                </button>
                {config.workspaces.map((w) => (
                  <section key={w.id} class="panel bunch-panel">
                    <div class="bunch-title">
                      <span class="fan" aria-hidden="true">
                        {config.apps
                          .filter((a) => w.appIds.includes(a.id))
                          .slice(0, 3)
                          .map((a) => (
                            <SiteIcon key={a.id} label={a.name} url={a.url} />
                          ))}
                        {!w.appIds.length && <Glyph name="Bunches" />}
                      </span>
                      <input
                        aria-label="Bunch name"
                        value={w.name}
                        onChange={(e) =>
                          void save({
                            ...config,
                            workspaces: config.workspaces.map((x) =>
                              x.id === w.id ? { ...x, name: e.currentTarget.value } : x,
                            ),
                          })
                        }
                      />
                      <small>
                        {w.appIds.length} of {config.apps.length}
                      </small>
                    </div>
                    <div class="members" role="group" aria-label={w.name + " apps"}>
                      {config.apps.map((a) => {
                        const included = w.appIds.includes(a.id);
                        return (
                          <button
                            key={a.id}
                            class="member"
                            disabled={busy}
                            aria-pressed={included}
                            onClick={() =>
                              void save({
                                ...config,
                                workspaces: config.workspaces.map((x) =>
                                  x.id === w.id
                                    ? {
                                        ...x,
                                        appIds: !included
                                          ? [...x.appIds, a.id]
                                          : x.appIds.filter((id) => id !== a.id),
                                      }
                                    : x,
                                ),
                              })
                            }
                          >
                            <SiteIcon label={a.name} url={a.url} />
                            <span>{a.name}</span>
                            <span aria-hidden="true">{included ? "✓" : "+"}</span>
                          </button>
                        );
                      })}
                    </div>
                    <Toggle
                      label="Sleep other eligible apps when switching bunches"
                      checked={w.sleepOthersOnSwitch}
                      onChange={(v) =>
                        void save({
                          ...config,
                          workspaces: config.workspaces.map((x) =>
                            x.id === w.id ? { ...x, sleepOthersOnSwitch: v } : x,
                          ),
                        })
                      }
                    />
                    <div class="actions">
                      {workspace?.id === w.id ? (
                        <span class="current-bunch" aria-current="true">
                          Current
                        </span>
                      ) : (
                        <button onClick={() => act({ type: "switch", id: w.id })}>Switch</button>
                      )}
                      {config.workspaces.length > 1 && (
                        <button
                          onClick={() =>
                            void save({
                              ...config,
                              workspaces: config.workspaces.filter((x) => x.id !== w.id),
                              settings: {
                                ...config.settings,
                                currentWorkspaceId:
                                  config.settings.currentWorkspaceId === w.id
                                    ? config.workspaces.find((x) => x.id !== w.id)!.id
                                    : config.settings.currentWorkspaceId,
                              },
                            })
                          }
                        >
                          Remove bunch
                        </button>
                      )}
                    </div>
                  </section>
                ))}
                {starters.length > 0 && (
                  <section class="starters" aria-label="Bunch templates">
                    <h2>Start from a template</h2>
                    <div>
                      {starters.map(({ name, hosts }) => {
                        const apps = config.apps.filter((a) =>
                          hosts.some(
                            (host) => a.match.host === host || a.match.host.endsWith("." + host),
                          ),
                        );
                        return (
                          <button
                            key={name}
                            disabled={busy}
                            aria-label={"Create " + name + " bunch"}
                            onClick={() => void createBunch(name, apps)}
                          >
                            <span>
                              <strong>{name}</strong>
                              <small>{apps.map((a) => a.name).join(" · ") || "Start empty"}</small>
                            </span>
                            <Glyph name="Plus" />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            )}
            {section === "Activity" &&
              (() => {
                const start = new Date(now);
                start.setHours(0, 0, 0, 0);
                const end = new Date(start);
                end.setDate(end.getDate() + 1);
                const total = end.getTime() - start.getTime(),
                  position = (ms: number) => ((ms - start.getTime()) / total) * 100,
                  clock = (ms: number) =>
                    new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                return (
                  <div class="activity-page">
                    <section class="setting-section">
                      <div class="day-heading">
                        <div>
                          <h2>Today</h2>
                          <p>
                            Observed app states ·{" "}
                            {start.toLocaleDateString([], {
                              weekday: "long",
                              month: "short",
                              day: "numeric",
                            })}
                          </p>
                        </div>
                        <div class="legend">
                          <span>
                            <i class="awake" />
                            Awake
                          </span>
                          <span>
                            <i class="asleep" />
                            Asleep
                          </span>
                          <span>
                            <i class="closed" />
                            Not open
                          </span>
                        </div>
                      </div>
                      <div class="day-axis">
                        <span>12 am</span>
                        <span>6 am</span>
                        <span>12 pm</span>
                        <span>6 pm</span>
                        <span>12 am</span>
                      </div>
                      {config.apps.map((a) => {
                        const segments = daySegments(
                            snap.runtime.transitions,
                            a.id,
                            start.getTime(),
                            now,
                          ),
                          status = appStatus(a, snap, now);
                        return (
                          <div class="day-row">
                            <div class="day-app">
                              <SiteIcon label={a.name} url={a.url} />
                              <span>
                                <strong>{a.name}</strong>
                                <small title={status.text}>{status.text}</small>
                              </span>
                            </div>
                            <div
                              class="day-track"
                              role="img"
                              aria-label={
                                a.name +
                                ": " +
                                (segments.length
                                  ? segments
                                      .map(
                                        (z) => z.state + " " + clock(z.from) + " to " + clock(z.to),
                                      )
                                      .join(", ")
                                  : "No observations")
                              }
                            >
                              <i class="day-grid" style={{ left: "25%" }} />
                              <i class="day-grid" style={{ left: "50%" }} />
                              <i class="day-grid" style={{ left: "75%" }} />
                              {segments.map((z) => (
                                <span
                                  class={"day-segment " + z.state}
                                  style={{
                                    left: position(z.from) + "%",
                                    width: position(z.to) - position(z.from) + "%",
                                  }}
                                  title={z.state + " · " + clock(z.from) + "–" + clock(z.to)}
                                />
                              ))}
                              <i
                                class="now-line"
                                style={{ left: position(now) + "%" }}
                                title="Now"
                              />
                            </div>
                          </div>
                        );
                      })}
                      <p class="timeline-note">
                        Blank spans are unobserved or future time. History is local to the current
                        browser session; no activity is inferred.
                      </p>
                    </section>
                    <section class="setting-section">
                      <h2>Recent activity</h2>
                      {snap.runtime.activity.length ? (
                        snap.runtime.activity.map((a, i) => (
                          <div class="activity" key={i}>
                            <span>{a.label}</span>
                            <small>{new Date(a.at).toLocaleTimeString()}</small>
                          </div>
                        ))
                      ) : (
                        <p>No activity yet.</p>
                      )}
                    </section>
                  </div>
                );
              })()}
            {section === "Settings" && (
              <div class="settings-page">
                <section class="setting-section">
                  <h2>Appearance</h2>
                  <p>Choose the surface that suits your workflow.</p>
                  <div class="swatches" role="group" aria-label="Theme">
                    {(
                      [
                        ["light", "Peel", "#FBF6E6", "#1C1A12"],
                        ["dark", "Ink", "#12110C", "#F6F1DC"],
                        ["auto", "Auto", "#FBF6E6", "#12110C"],
                      ] as const
                    ).map(([value, label, bg, fg]) => (
                      <button
                        type="button"
                        class={"swatch " + (config.settings.theme === value ? "chosen" : "")}
                        aria-pressed={config.settings.theme === value}
                        onClick={() =>
                          void save({ ...config, settings: { ...config.settings, theme: value } })
                        }
                      >
                        <span class="swatch-sample" style={{ background: bg, color: fg }}>
                          <i style={{ background: fg }} />
                          <b style={{ background: fg }} />
                        </span>
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                  <Toggle
                    label="Performance mode"
                    checked={config.settings.performanceMode}
                    onChange={(v) =>
                      void save({ ...config, settings: { ...config.settings, performanceMode: v } })
                    }
                  />
                  {snap.capabilities.tabGroups && (
                    <Toggle
                      label="Group new app tabs"
                      checked={config.settings.autoGroup}
                      onChange={(v) =>
                        void save({ ...config, settings: { ...config.settings, autoGroup: v } })
                      }
                    />
                  )}
                </section>
                <section class="setting-section">
                  <h2>Sleep policies</h2>
                  <p>Protected, active, pinned and audible tabs are never discarded.</p>
                  {config.apps.map((a) => {
                    const status = appStatus(a, snap, now);
                    return (
                      <div class="policy-row" key={a.id}>
                        <RingIcon
                          label={a.name}
                          url={a.url}
                          state={status.state}
                          fraction={status.fraction}
                        />
                        <div class="policy-name">
                          <strong>{a.name}</strong>
                          <small>{a.category}</small>
                        </div>
                        <PolicyControl
                          app={a}
                          live={
                            status.countdown ?? (status.state === "awake" ? status.text : undefined)
                          }
                          change={(patch) => void patchApp(a, patch)}
                        />
                        <button
                          class="iconbutton"
                          aria-label={"Edit " + a.name}
                          title="Edit app"
                          onClick={() => setEdit(a)}
                        >
                          •••
                        </button>
                      </div>
                    );
                  })}
                </section>
                <section class="setting-section">
                  <h2>Keyboard</h2>
                  <div class="setting-line">
                    <span>Open palette</span>
                    <kbd>Alt + Shift + Space</kbd>
                  </div>
                  <div class="setting-line">
                    <span>Launch visible result</span>
                    <kbd>1–9 / Enter</kbd>
                  </div>
                  <p>Customize the palette shortcut in your browser's extension settings.</p>
                </section>
                <section class="setting-section">
                  <h2>Backup</h2>
                  <p>Keep a local copy before clearing browser data.</p>
                  <div
                    class={"backup-zone " + (dropActive ? "dragover" : "")}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropActive(true);
                    }}
                    onDragLeave={() => setDropActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDropActive(false);
                      void importFile(e.dataTransfer?.files[0]);
                    }}
                  >
                    <input
                      ref={fileInput}
                      class="sr"
                      type="file"
                      aria-label="Import JSON"
                      accept=".json,application/json"
                      onChange={(e) => void importFile(e.currentTarget.files?.[0])}
                    />
                    <button class="backup-drop" onClick={() => fileInput.current?.click()}>
                      <Glyph name="Arrow" />
                      <strong>Drop a BananaHub backup</strong>
                      <small>or choose a JSON file</small>
                    </button>
                  </div>
                  <div class="setting-line">
                    <small>
                      Last export:{" "}
                      {config.settings.lastExport
                        ? new Date(config.settings.lastExport).toLocaleString()
                        : "never"}
                    </small>
                    <button class="primary" onClick={() => void exportBackup()}>
                      Export JSON
                    </button>
                  </div>
                  {imported && (
                    <div class="import-preview">
                      <strong>
                        Preview: {imported.apps.length} apps, {imported.workspaces.length} bunches.
                      </strong>
                      <div class="actions">
                        <button
                          onClick={async () => {
                            if (await save(mergeConfig(config, imported))) setImported(null);
                          }}
                        >
                          Merge
                        </button>
                        <button
                          onClick={async () => {
                            if (await save(imported)) setImported(null);
                          }}
                        >
                          Replace
                        </button>
                        <button onClick={() => setImported(null)}>Cancel</button>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>
      {edit && (
        <div class="overlay" onClick={() => setEdit(null)}>
          <form
            class="dialog"
            role="dialog"
            aria-modal="true"
            aria-label="App settings"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              void updateApp(edit);
            }}
          >
            <div class="dialogheading">
              <SiteIcon label={edit.name || "App"} url={edit.url} large />
              <h2>App settings</h2>
              <button
                type="button"
                class="iconbutton"
                aria-label="Close dialog"
                onClick={() => setEdit(null)}
              >
                <Glyph name="Close" />
              </button>
            </div>
            {error && (
              <p class="error" role="alert">
                {error}
              </p>
            )}
            <label>
              Name
              <input
                required
                value={edit.name}
                onInput={(e) => setEdit({ ...edit, name: e.currentTarget.value })}
              />
            </label>
            <label>
              URL
              <input
                required
                type="url"
                value={edit.url}
                onInput={(e) => setEdit({ ...edit, url: e.currentTarget.value })}
              />
            </label>
            <div class="field-label">
              Category
              <div class="segmented category" role="group" aria-label="Category">
                {(["other", "media", "communication", "editor"] as App["category"][]).map((c) => (
                  <button
                    type="button"
                    aria-pressed={edit.category === c}
                    onClick={() =>
                      setEdit({
                        ...edit,
                        category: c,
                        policy:
                          c === "communication" || c === "editor"
                            ? "always"
                            : !config.apps.some((x) => x.id === edit.id) && c === "media"
                              ? "smart"
                              : edit.policy,
                      })
                    }
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div class="field-label">
              Sleep policy
              <PolicyControl app={edit} change={(patch) => setEdit({ ...edit, ...patch })} />
            </div>
            <Toggle
              label="Allow multiple instances"
              checked={edit.multiInstance}
              onChange={(v) => setEdit({ ...edit, multiInstance: v })}
            />
            <Toggle
              label="Detect unread title counts"
              checked={edit.unreadDetect}
              onChange={(v) => setEdit({ ...edit, unreadDetect: v })}
            />
            {snap.capabilities.minimalWindow && (
              <Toggle
                label="Minimal window"
                checked={edit.launchMode === "minimal"}
                onChange={(v) => setEdit({ ...edit, launchMode: v ? "minimal" : "tab" })}
              />
            )}
            <div class="actions">
              <button type="button" onClick={() => setEdit(null)}>
                Cancel
              </button>
              {config.apps.some((a) => a.id === edit.id) && (
                <button type="button" class="danger" onClick={() => remove(edit)}>
                  Remove from hub
                </button>
              )}
              <button class="primary" type="submit">
                Save app
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
