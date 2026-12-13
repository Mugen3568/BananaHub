import type { App, Policy } from "@bananahub/core";
export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      class="toggle-row"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span class={"toggle " + (checked ? "on" : "")} aria-hidden="true">
        <i />
      </span>
    </button>
  );
}
export function PolicyControl({
  app,
  change,
  live,
}: {
  app: App;
  live?: string;
  change: (patch: Partial<App>) => void;
}) {
  const locked = ["communication", "editor"].includes(app.category),
    policy = locked ? "always" : app.policy;
  return (
    <div class="policy-control">
      <div class="segmented" role="group" aria-label={"Sleep policy for " + app.name}>
        {(["always", "smart", "fast"] as Policy[]).map((p) => (
          <button
            type="button"
            aria-pressed={p === policy}
            disabled={locked && p !== "always"}
            onClick={() => change({ policy: p })}
          >
            {p === "always" ? "Always" : p === "smart" ? "Smart" : "Fast"}
          </button>
        ))}
      </div>
      {policy !== "always" && (
        <div class="stepper">
          <button
            type="button"
            aria-label={"Decrease " + app.name + " idle minutes"}
            onClick={() =>
              change(
                policy === "smart"
                  ? { smartMinutes: Math.max(1, (app.smartMinutes ?? 20) - 1) }
                  : { fastMinutes: Math.max(1, (app.fastMinutes ?? 5) - 1) },
              )
            }
          >
            −
          </button>
          <span>{policy === "smart" ? (app.smartMinutes ?? 20) : (app.fastMinutes ?? 5)}m</span>
          <button
            type="button"
            aria-label={"Increase " + app.name + " idle minutes"}
            onClick={() =>
              change(
                policy === "smart"
                  ? { smartMinutes: Math.min(1440, (app.smartMinutes ?? 20) + 1) }
                  : { fastMinutes: Math.min(1440, (app.fastMinutes ?? 5) + 1) },
              )
            }
          >
            +
          </button>
        </div>
      )}
      <small>
        {locked
          ? "Protected category"
          : policy === "always"
            ? "Never sleeps"
            : (live ??
              "Sleeps after " +
                (policy === "smart" ? (app.smartMinutes ?? 20) : (app.fastMinutes ?? 5)) +
                "m idle, if eligible")}
      </small>
    </div>
  );
}
