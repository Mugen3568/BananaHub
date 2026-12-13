import {
  appTabs,
  displayCount,
  matches,
  parseUnread,
  sleepDeadline,
  type Message,
  type Snapshot,
} from "@bananahub/core";
import { RingIcon, SiteIcon, Glyph } from "./icons";
import "./home.css";

interface Props {
  snap: Snapshot;
  now: number;
  act: (message: Message) => Promise<boolean>;
  busy: boolean;
}

export function Home({ snap, now, act, busy }: Props) {
  const { config, runtime, tabs } = snap;
  const bunch = config.workspaces.find((w) => w.id === config.settings.currentWorkspaceId);
  const launchers = config.apps.filter((a) => bunch?.appIds.includes(a.id));
  const soon = tabs
    .flatMap((tab) => {
      const apps = config.apps.filter((a) => matches(a, tab.url));
      const deadline = sleepDeadline(tab, apps, runtime);
      const app = apps[0];
      if (!deadline || !app || (runtime.awakeUntil[tab.id] ?? 0) > now) return [];
      return [{ tab, app, remaining: deadline.at - now, duration: deadline.duration }];
    })
    .sort((a, b) => a.remaining - b.remaining);
  const unread = config.apps.flatMap((app) => {
    const record = runtime.unread[app.id];
    if (!app.unreadDetect || !record?.count) return [];
    const candidates = appTabs(app, tabs);
    const target =
      candidates.find(
        (t) => t.discarded === false && parseUnread(t.title ?? "", t.url) === record.count,
      ) ?? candidates[0];
    return target ? [{ app, record, target }] : [];
  });
  const events = runtime.activity.slice(0, 3);
  return (
    <div class="home-now">
      <section aria-labelledby="soon">
        <h2 id="soon">Sleeping soon</h2>
        {!soon.length && <p>No tabs scheduled to sleep.</p>}
        {soon.map(({ tab, app, remaining, duration }) => {
          const target = { tabId: tab.id, appId: app.id };
          const siblings = soon.filter((row) => row.app.id === app.id);
          const name =
            app.name +
            (siblings.length > 1
              ? " · Tab " + (siblings.findIndex((row) => row.tab.id === tab.id) + 1)
              : "");
          return (
            <div key={tab.id} class="soon-row">
              <button class="soon-tab" onClick={() => act({ type: "focus", id: tab.id })}>
                <RingIcon
                  label={app.name}
                  url={app.url}
                  provided={tab.favicon}
                  state="awake"
                  fraction={Math.max(0, Math.min(1, remaining / duration))}
                />
                <span>
                  <strong>{name}</strong>
                  <small>
                    {remaining <= 0
                      ? "sleep due"
                      : "sleeps in " + Math.ceil(remaining / 60000) + "m"}
                  </small>
                </span>
              </button>
              <div class="soon-actions" role="group" aria-label={name}>
                <button
                  title="Sleep now"
                  disabled={busy}
                  onClick={() => act({ type: "sleepNow", ...target })}
                >
                  <Glyph name="Sleep" />
                  Sleep now
                </button>
                <button
                  title="Keep awake 1h"
                  aria-label="Keep awake 1h"
                  disabled={busy}
                  onClick={() => act({ type: "keepAwake", ...target })}
                >
                  <Glyph name="Pin" />
                </button>
              </div>
            </div>
          );
        })}
      </section>
      <section aria-labelledby="unread">
        <h2 id="unread">Unread</h2>
        {!unread.length ? (
          <p>No unread counts to show.</p>
        ) : (
          <div class="unread-strip">
            {unread.map(({ app, record, target }) => (
              <button key={app.id} onClick={() => act({ type: "focus", id: target.id })}>
                <SiteIcon label={app.name} url={app.url} provided={target.favicon} />
                <strong>{app.name}</strong>
                <span>
                  {displayCount(record.count)}
                  {record.stale ? " last known" : ""}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
      <section aria-labelledby="quick">
        <h2 id="quick">Quick launch</h2>
        {!launchers.length ? (
          <p>No apps in this bunch.</p>
        ) : (
          <div class="launch-strip">
            {launchers.map((app) => (
              <button
                key={app.id}
                title={app.name}
                onClick={() => act({ type: "launch", id: app.id })}
              >
                <SiteIcon
                  label={app.name}
                  url={app.url}
                  provided={tabs.find((t) => matches(app, t.url))?.favicon}
                  large
                />
                <span>{app.name}</span>
              </button>
            ))}
          </div>
        )}
      </section>
      <section aria-labelledby="recent">
        <h2 id="recent">Recent activity</h2>
        {!events.length ? (
          <p>No activity yet.</p>
        ) : (
          events.map((e) => (
            <div class="home-event">
              <span>{e.label}</span>
              <time dateTime={new Date(e.at).toISOString()}>
                {new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </time>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
