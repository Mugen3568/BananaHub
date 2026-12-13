# AETHER (working title; keep brand name in ONE constant)

Cross-browser extension: launch/focus web apps, per-app sleep policies,
workspaces, keyboard palette. Runs inside the user's own browser.
Read on demand: docs/ARCHITECTURE.md, docs/DESIGN.md. State: PROJECT_STATUS.md.

## Work loop (credit-safe: any cut-off leaves a clean resume point)

1. Read PROJECT_STATUS.md. Take ONLY the first unchecked task.
2. Write "IN PROGRESS: <task>" under RESUME HERE before touching code.
3. Implement. Run `pnpm typecheck && pnpm test && pnpm build`.
4. Tick the task, update RESUME HERE + Known issues, `git commit -m "task N: ..."`.
5. Stop and report in <=5 lines. Do not start the next task unasked.
   Never leave main broken. If a task is too big, split it in the status file.

## Stack

pnpm workspace. WXT + Preact + TypeScript strict + native CSS (MV3).
Vitest (core), Playwright (one smoke test). Lucide per-icon imports.
No Electron, backend, telemetry, remote code, polling or UI kits.
New dependency => state the reason in PROJECT_STATUS.md Decisions first.

## Hard rules

- packages/core is pure TS: no `browser.*`, no DOM. Browser access only via
  ports (see ARCHITECTURE.md). Adapters live in apps/extension.
- Service worker is ephemeral: no module-level state; use storage.session /
  storage.local; wake only on events and alarms.
- No content scripts, no host permissions by default. Each permission is
  documented in SECURITY.md.
- Never discard: active, audible, Always-On, communication, editor tabs, or any
  tab whose eligibility is uncertain. When unsure, preserve.
- State comes from real tab data. Never fabricate stats, RAM or benchmarks.
- Never close/navigate user tabs without explicit user action.
  "Remove from hub" never closes tabs.
- URLs: http/https only. Icons: bundled or browser favicon API only.
- Config: versioned JSON, validated on import, no cookies/tokens/history.
- Glass only on parent surfaces; solid-color performance mode; honor
  prefers-reduced-motion. No infinite animations.

## Efficiency

Read only files you need. No repeated summaries. Prefer core unit tests with
fake ports over browser runs. Verify browser API behavior in official docs and
log findings in docs/API_NOTES.md. Never claim a feature works unverified.
Never push or publish without asking.
