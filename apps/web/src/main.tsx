import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { openDB } from "idb";
import {
  PRODUCT_NAME,
  brandIcon,
  defaults,
  newApp,
  validateConfig,
  exportConfig,
  mergeConfig,
  type Config,
  type StoragePort,
} from "@bananahub/core";
import "./style.css";
const db = () =>
  openDB("bananahub-demo", 1, {
    upgrade(d) {
      d.createObjectStore("config");
    },
  });
const storage: StoragePort = {
  get: async <T,>(key: string) => (await (await db()).get("config", key)) as T | undefined,
  set: async (key, value) => {
    await (await db()).put("config", value, key);
  },
};
function App() {
  const [c, setC] = useState<Config>(defaults);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Config>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    storage
      .get<Config>("config", "durable")
      .then((v) => {
        if (v) setC(validateConfig(v));
        setReady(true);
      })
      .catch((e) => {
        setError(String(e));
        setReady(true);
      });
  }, []);
  const save = async (v: Config) => {
    try {
      const valid = validateConfig(v);
      await storage.set("config", valid, "durable");
      setC(valid);
      setError("");
    } catch (e) {
      setError(String(e));
    }
  };
  return (
    <>
      <nav>
        <strong>
          <img class="brand-logo" src="./icons/peel.svg" alt="" />
          {PRODUCT_NAME}
        </strong>
        <a href="#demo">Try the demo</a>
      </nav>
      <main>
        <section class="hero">
          <span class="pill">LOCAL FIRST · NO ACCOUNT</span>
          <h1>
            All your web apps.
            <br />
            <em>One organized hub.</em>
          </h1>
          <p>
            Launch, switch and organize the tools you already use. Your browser sessions stay yours.
          </p>
          <a class="primary" href="#demo">
            Explore the demo ↓
          </a>
        </section>
        <section class="featuregrid">
          {[
            [
              "01",
              "Find your apps",
              "A keyboard-friendly palette for the tools you use every day.",
            ],
            [
              "02",
              "Keep tabs under control",
              "The extension can sleep eligible inactive tabs without closing them.",
            ],
            [
              "03",
              "Stay in control",
              "Workspaces and portable JSON configuration. No cloud account.",
            ],
          ].map(([n, t, d]) => (
            <article>
              <small>{n}</small>
              <h2>{t}</h2>
              <p>{d}</p>
            </article>
          ))}
        </section>
        <section id="demo">
          <div class="heading">
            <div>
              <span class="pill">INTERACTIVE DEMO</span>
              <h2>Your app collection</h2>
            </div>
            <span>{c.apps.length} apps</span>
          </div>
          <p>
            This website edits local configuration only. It cannot inspect, focus or sleep browser
            tabs. Import your JSON in the extension to apply it.
          </p>
          {error && <p role="alert">{error}</p>}
          <div class="apps">
            {c.apps.map((a) => (
              <article>
                <span class="icon">
                  {brandIcon(a.url) ? (
                    <img src={"./brands/" + brandIcon(a.url) + ".svg"} alt="" />
                  ) : (
                    a.name.slice(0, 2).toUpperCase()
                  )}
                </span>
                <h3>{a.name}</h3>
                <p>{a.match.host}</p>
                <label>
                  Policy{" "}
                  <select
                    value={a.policy}
                    onChange={(e) =>
                      void save({
                        ...c,
                        apps: c.apps.map((x) =>
                          x.id === a.id
                            ? { ...x, policy: e.currentTarget.value as typeof a.policy }
                            : x,
                        ),
                      })
                    }
                  >
                    <option value="always">Always On</option>
                    <option value="smart">Smart Sleep</option>
                    <option value="fast">Fast Sleep</option>
                  </select>
                </label>
                <button
                  onClick={() => void save({ ...c, apps: c.apps.filter((x) => x.id !== a.id) })}
                >
                  Remove registration
                </button>
              </article>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              try {
                const a = newApp(url, name);
                void save({
                  ...c,
                  apps: [...c.apps, a],
                  workspaces: c.workspaces.map((w) =>
                    w.id === c.settings.currentWorkspaceId
                      ? { ...w, appIds: [...w.appIds, a.id] }
                      : w,
                  ),
                });
                setUrl("");
                setName("");
              } catch (e) {
                setError(String(e));
              }
            }}
          >
            <input
              aria-label="App name"
              placeholder="App name (optional)"
              value={name}
              onInput={(e) => setName(e.currentTarget.value)}
            />
            <input
              aria-label="App URL"
              type="url"
              required
              placeholder="https://example.com"
              value={url}
              onInput={(e) => setUrl(e.currentTarget.value)}
            />
            <button class="primary" disabled={!ready}>
              Add app
            </button>
          </form>
          <div class="transfer">
            <button
              onClick={() => {
                const u = URL.createObjectURL(
                  new Blob([exportConfig(c)], { type: "application/json" }),
                );
                const a = document.createElement("a");
                a.href = u;
                a.download = "bananahub-config.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(u), 1000);
              }}
            >
              Export JSON
            </button>
            <label>
              Import JSON{" "}
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  try {
                    const f = e.currentTarget.files?.[0];
                    if (f) {
                      if (f.size > 2000000) throw Error("File too large");
                      setPreview(validateConfig(JSON.parse(await f.text())));
                    }
                  } catch (e) {
                    setError(String(e));
                  }
                }}
              />
            </label>
            {preview && (
              <div>
                <p>
                  Preview: {preview.apps.length} apps, {preview.workspaces.length} workspaces.
                </p>
                <button
                  onClick={() => {
                    void save(mergeConfig(c, preview));
                    setPreview(undefined);
                  }}
                >
                  Merge
                </button>
                <button
                  onClick={() => {
                    void save(preview);
                    setPreview(undefined);
                  }}
                >
                  Replace
                </button>
                <button onClick={() => setPreview(undefined)}>Cancel</button>
              </div>
            )}
          </div>
          <p>Export before clearing site data.</p>
        </section>
      </main>
      <footer>{PRODUCT_NAME} · Local by design.</footer>
    </>
  );
}
render(<App />, document.getElementById("app")!);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  void navigator.serviceWorker.register("./sw.js");
