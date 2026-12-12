# AETHER — Project rules

Standing instructions for coding agents. AETHER is a working title. Keep the product name in one shared constant.

## Project context

Build a local-first browser extension that lets people find, launch and switch between web apps using their existing sessions and extensions. The companion website provides a demo and configuration editor. No account, subscription, telemetry, remote code or backend.

### Architecture

- Use a pnpm workspace, strict TypeScript, Preact, Signals, native CSS, individual Lucide imports, Vitest and Playwright. Check repository scripts before running commands.
- `packages/core` owns the registry, URL matching, search, sleep policies and storage interface. Keep browser APIs out of core and UI components.
- `packages/ui` owns shared controls and design tokens. Use glass effects on parent surfaces over our own gradients. Support solid backgrounds, keyboard navigation, visible focus and reduced motion. Avoid continuous animation.
- `apps/extension` uses WXT and MV3 with capability-based Chromium, Firefox and fallback adapters. The toolbar popup hosts the palette and quick peek. Use a configurable action shortcut. Open the dashboard in a dedicated extension tab. Keep options separate and sidebar support optional. No new-tab override or default page injection.
- `apps/web` uses Vite, Preact and IndexedDB via idb. Reserve vite-plugin-pwa for this site. Cache versioned static assets on the device. Host static files on Cloudflare Pages. Keep the demo clearly labelled and never imply it controls browser tabs.

### Build order

1. **Slice 0** — Seed YouTube, Spotify, Discord, WhatsApp and GitHub. Implement URL registration, switch-or-launch, keyboard search over apps and open tabs, and opt-in Smart Sleep. Verify the unpacked build before visual polish.
2. Build the glass dashboard, workspaces and per-app policies. Preserve shared apps on workspace changes.
3. Add onboarding, configuration import/export and Firefox compatibility tests.
4. Prepare the website, GitHub tester builds, Edge listing and signed Firefox release. Defer paid Chrome registration until stable. Never push, publish, deploy or incur fees without explicit approval.

### Behaviour and data safeguards

- Match exact hostnames by default. Keep YouTube Music separate. Focus the most recently used matching tab across windows, including sleeping tabs. Prevent duplicate launches. Never redirect or close user tabs without explicit action. Removing an app only removes its registration.
- Derive Active, Asleep and Closed from actual browser data. Dim stale unread counts and label them as last known. Never invent performance numbers.
- Persist configuration in browser.storage.local and session-specific inactivity data in storage.session where supported. Reconcile tabs and alarms on startup and worker wake. Never reuse tab IDs across browser sessions or depend on worker globals. Use events and alarms without polling.
- Smart Sleep defaults to 20 minutes for opted-in eligible apps. Recheck immediately before discard. Skip active, audible, already discarded, unmanaged, protected, Always On, communication and editor tabs. Skip uncertain cases. Silence alone cannot establish safety.
- Website and extension storage are separate. Exchange versioned JSON with validation and an import preview. Exclude credentials, tokens, sensitive URL parameters, cookies and browsing history. Remind users to export before clearing site data.
- Accept HTTP(S) app URLs only. Reject embedded credentials. Use licensed bundled icons, browser-provided favicons or local initials. Avoid third-party favicon lookups. Document minimum permissions in SECURITY.md.
- Consult docs/SPEC.md and docs/DESIGN.md as needed. Verify API assumptions against official documentation and record findings in docs/API_NOTES.md.

## 1. Classify the task and obtain approval

A **trivial change** affects one file and changes only non-critical copy, a typo, or an isolated visual detail. It must not change logic, navigation, layout structure, interactions, data, configuration, dependencies, or security. **Changes to permissions, URL matching, tab handling, storage, shortcuts or publishing are never trivial**, even when they affect one line or file. Trivial changes need no formal plan or approval; make the smallest edit and provide a brief verification note.

All other changes are **non-trivial**. Before editing, explain in plain language: (a) the goal and expected user-facing result; (b) your approach, risks, and regression checks; and (c) every file you plan to create, modify, move, or delete, with a reason. Wait for the owner's explicit **"go"**. If the scope or file list materially changes, pause for approval again.

## 2. Protect the purpose and control scope

- Do not make the product slower, less reliable, less accessible, less secure, or harder to understand to satisfy a secondary request. Flag conflicts before proceeding.
- Preserve existing content, links, responsive behaviour, SEO metadata, accessibility, and user journeys unless the approved task changes them.
- Inspect the working tree and relevant files first. Never overwrite or discard unrelated owner work; avoid unrelated refactors and reformatting.
- List all planned file changes before editing. If more than **five files** are needed, stop and propose smaller tasks. The owner may explicitly override this limit; record the override and full file list before proceeding.
- Avoid duplicate components, competing sources of truth, and features outside the approved scope.

## 3. Fix root causes — no band-aids

**Never use a workaround, hack, or band-aid instead of fixing the root cause.** Reproduce the issue where possible, trace the affected flow, and use project evidence to find the cause. Fix it at the correct layer; do not merely hide symptoms with hardcoded exceptions, arbitrary delays, suppressed errors, or disabled checks.

Separate confirmed facts from hypotheses. If the cause is unclear, state what is known, what is uncertain, and what evidence is needed. Do not present a hypothesis as confirmed.

**Emergency exception:** For a production outage, propose the smallest temporary mitigation with its risks, scope, and removal plan. Implement it only with explicit owner approval. Label it as a mitigation—not a root-cause fix—and identify the required follow-up.

## 4. Prevent regressions with risk-based tests

Before changing code, establish current behaviour, inspect dependencies and likely blast radius, and identify affected user journeys. Check the existing test setup and define the expected result and regression checks. Preserve behaviour outside the approved scope.

Scale verification to risk:

- **Low risk:** copy, isolated styling, or a small component. Check the changed area and relevant desktop/mobile view, link, or interaction.
- **Medium risk:** navigation, responsive layout, shared styles/components, forms, or integrations. Run targeted tests and check all affected pages, breakpoints, links, and dependent components.
- **High risk:** routing, shared state, data handling, security, or build/deployment configuration. Run targeted tests plus the broader existing suite and supported build/type/lint checks; recheck critical user journeys.

Do not run every check after every tiny edit. Run the full suite when shared or critical code is affected, or targeted results indicate broader risk. Do not add a test framework without approval. Add/update appropriate tests; never delete or weaken a failing test to make a change pass.

For extension changes, test matching across windows and subdomains, repeated launches, keyboard controls, worker restart, protected tabs and stale references as relevant. Verify imports reject invalid files without data loss. Check each target browser separately. Report checks as passed, failed or unverified and explain omissions.

## 5. Protect code, data, and secrets

- Before non-trivial work, inspect version-control status and use a branch or checkpoint where available. Do not commit or overwrite unrelated work. If version control is unavailable, explain that and preserve a safe copy before risky edits.
- Never delete, overwrite, migrate, reset, or bulk-change production data, user content, environment settings, DNS, hosting, or deployment resources without explaining the impact and receiving explicit approval.
- Keep API keys, passwords, tokens, and private data out of source code, browser-visible configuration, committed files, screenshots, and logs. Use the repository's existing secret-management method. If a secret is exposed, stop and report it; recommend rotation.
- Never weaken validation, access controls, security headers, privacy protections, error handling, or recovery safeguards to make a feature appear to work.

## 6. Keep the stack locked

Use the repository's existing languages, frameworks, libraries, APIs, hosting, and services. Do not add, upgrade, replace, or remove dependencies or external services without owner approval. Explain why the existing stack is insufficient and the maintenance, compatibility, security, performance, and cost implications before requesting an exception. Do not silently change runtime versions, configuration, deployment settings, or infrastructure.

## 7. Stop after three failed attempts

After **three consecutive failed attempts to fix the same issue**, stop editing and report:

- **Revert:** What should be reverted and the risks. Never revert unrelated owner work without approval.
- **Evidence:** What was reproduced, what checks showed, which hypotheses were disproved, and what remains unknown.
- **Next approach:** A materially different root-cause investigation or fix, its likely file impact, and how it will be verified.

Wait for the owner's direction. Rewording the same patch or adding another workaround is not a new approach.

## 8. Use tokens and resources efficiently

Read only relevant files; avoid broad scans, repeated searches, duplicate tool calls, unnecessary rebuilds, and verbose reports. Prefer the simplest maintainable solution, reuse existing capabilities, and avoid needless dependencies, abstractions, duplicate code, oversized assets, or unrequested features. Minimize page and infrastructure costs by watching asset size, CPU, memory, network requests, storage, API limits, and hosting usage; prevent duplicate requests, leaks, unbounded work, excessive re-renders, and unnecessary polling. Measure material performance changes and never claim unverified improvements; efficiency must not compromise diagnosis, security, accessibility, correctness, or risk-appropriate testing.

## 9. Document and report

Update PROJECT_STATUS.md after each slice. After each **feature or non-trivial change**, update the relevant README sections so someone returning in three months can understand what changed, why, how to use it, and how to run/test it. Include relevant configuration and limitations, never secrets. A typo or copy-only change needs no README update unless it changes documented information.

For trivial work, give a brief note stating what changed and one quick verification.

For non-trivial work, provide a concise report:

1. **Result/files:** What changed and every file created, modified, moved, or deleted.
2. **Cause/rationale:** Confirmed root cause, or state that it was a new feature/not applicable; label uncertainties.
3. **Verification:** Checks actually run and pass/fail/not-run status; identify anything unverified.
4. **Owner test/docs:** Give exactly three simple browser steps—where to go, what to do, and what should happen—and state what README section changed or why none was needed.

Write for a non-coder. Do not require source-code inspection, developer tools, terminal commands, or log interpretation. If the change is not deployed somewhere the owner can access, say so and provide the closest practical check.

---

**Default:** For trivial tasks, make a minimal safe edit and verify it. For non-trivial tasks, inspect, explain, list files, obtain approval, fix the root cause, test according to risk, document, and report honestly.
