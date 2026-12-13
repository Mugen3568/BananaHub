# PROJECT_STATUS

## RESUME HERE

- [ ] Native verification blocked before MV3 startup. Chromium and Chrome for Testing could not create their profile socket in this workspace (EPERM). Run tests/smoke.py and docs/MANUAL_TESTS.md before sharing, pushing or starting features.

- [x] Home actions and viewport, tile logos, small icons, popup selection and scrollbar, plus Bunch templates. Verified in Peel and Ink with simulated APIs. Native pass pending before any push.

- [x] Home now view. Peel and Ink screenshots and simulated hold, worker restart, and expiry checks passed. Apps retains the management lanes. Small fixes and native testing remain separate. Do not push before the native pass.

Decision: Pin Prettier as a development-only dependency to make source formatting reproducible and check it before builds.

- [x] Small glyph, popup alignment, Bunches and Prettier batch. Verified four screenshots before and after formatting, 17 core tests and both MV3 builds. Native browser pass remains separate.

- [x] V2 screenshot batch through countdown. Verified 10 Chromium views with simulated browser APIs, 16 core tests, background integration, UI suite, typecheck and Chromium/Firefox MV3 builds. Peel remains default.
      Implementation candidate for the full roadmap is packaged. Static verification, mock integration and Chromium-rendered UI tests pass; unpacked-extension browser APIs remain unverified. Next: run the live smoke/manual checklist and measured benchmark, then prepare signed/published releases if the owner authorizes.

## Paste this into Claude Code to continue (any time, any model)

> Read CLAUDE.md and PROJECT_STATUS.md. Do only the first unchecked task,
> following the work loop. Report in 5 lines or fewer.

## Task queue (strict order; every task leaves main green)

Done = `pnpm typecheck && pnpm test && pnpm build` pass + the stated check.

- [ ] 1 Scaffold: pnpm workspace, packages/core, apps/extension (WXT+Preact+TS strict), Vitest, git. Check: build loads unpacked in Chrome.
- [x] 2 core: types, ports, config validate/migrate/export (tests).
- [x] 3 core: URL matcher incl. subdomain + path rules (tests: youtube vs music.youtube).
- [x] 4 Storage adapter + seeded catalog (5 apps) + add-by-URL (http/https only).
- [ ] 5 IMPLEMENTED; mock integration passed, live browser check pending. Background: launch/focus engine + typed message API. Check: focuses existing tab, opens new only if none.
- [x] 6 core: fuzzy search + ranking (tests).
- [x] 7 Popup palette (plain styling, keyboard nav) + \_execute_action shortcut. **Usable extension checkpoint.**
- [x] 8 core: sleep eligibility + activity tracking (tests for every protection rule).
- [x] 9 Sleep scheduler: single next-due alarm, discard, activity log.
- [x] 10 core: unread parser (tests) + action badge + stale-count handling.
- [x] 11 Design tokens, glass materials, performance mode (apply to popup).
- [x] 12 Dashboard: tiles, state dots, context menu, drag reorder, add/edit app dialog.
- [x] 13 Workspaces: CRUD, templates, switch, optional sleep-others.
- [x] 14 Options: per-app policy, timers, appearance, shortcut help.
- [x] 15 Import/export with preview + merge/replace.
- [x] 16 Optional tab grouping (feature-detected, off by default).
- [x] 17 Activity panel: real counters only (sleeps, duplicates prevented, last sleep).
- [x] 18 Minimal-window launch mode (feature-detected).
- [ ] 19 BUILT MV3; live Firefox check pending. Firefox build + adapter; list capability gaps in API_NOTES.md.
- [ ] 20 Smoke test written; execution blocked. Playwright smoke test + docs/MANUAL_TESTS.md; fix findings.
- [x] 21 apps/web: landing + demo + config editor (IndexedDB StoragePort, JSON sync with extension).
- [x] 22 README, SECURITY.md (each permission justified), PRIVACY.md, LICENSE, CONTRIBUTING.
- [ ] 23 Method documented; no browser measurements. Measured benchmark notes (real numbers only, method documented).
- [ ] 24 Local unsigned packages generated; signing and publication pending. Packaging: zips for Edge Add-ons, Firefox AMO (unlisted signing ok), GitHub Release.
- [ ] 25 MANUAL (owner): Chrome Web Store submission after paying the one-time fee; confirm country support first.

## Decisions

- Extension is the product; web app is landing/demo/config editor.
- No content scripts or host permissions by default.
- Palette lives in the toolbar popup (no page injection).
- Free distribution first: GitHub Releases, Edge, Firefox. Chrome later.

## Verification

- Root typecheck, 11 Vitest tests, Chromium MV3 build, Firefox MV3 build, and companion web build passed.
- Compiled background integration with mocked browser APIs passed: seeded registry, concurrent duplicate prevention, sleep protection, invalid import preservation.
- Manifest assertions passed: MV3, minimum permissions, no host permissions or content scripts.
- Local release archives in releases/; Chrome/Edge share Chromium package.
- User explicitly requested full project and no routine approval pauses; this supersedes the single-task stop rule for this build.
- Some roadmap details are initial implementations: app icons use local initials, grouping is basic, workspace templates and richer migration paths remain future polish; no claim of live cross-browser behavior.

## Known issues

- Manifest glyph checked at native pixel sizes in a browser preview. Actual toolbar rendering remains unverified.
- Chrome smoke check blocked: the environment Chromium wrapper has no executable, and Playwright browser download returns HTTP 403. Both builds exist. Chromium headless-shell rendered the UI, but lacks extension support; unpacked browser APIs remain unverified. No browser runtime benchmark or signed/published package.

- Scaffold authorized directly by owner; implementation in small batches without approval pauses.
- Dependencies: WXT and Preact for extension entrypoints; TypeScript for strict checking; Vitest for core tests; all required by the approved stack.

## Independent debugging pass

- Fixed overlapping app sleep policies, same-host navigation inactivity reset, stale unread badges, workspace merge memberships, reserved prototype IDs and callback-based message responses.
- Fixed mobile web grid overflow at 375px.
- Verification: 10 core tests, expanded compiled background integration, Chromium and Firefox MV3 builds, web build, and two real Chromium-rendered UI suites passed. Extension UI suite uses simulated browser APIs; the web demo uses actual DOM and IndexedDB. No page errors. Actual unpacked install, Firefox runtime behavior, and measured tab memory savings still need a full browser.

## Banana Glass and icon revision

- User provided pixel banana artwork; generated toolbar and PWA icon sizes and integrated branding. Bundled 17 website logo assets with license, Chromium local favicon cache, safe raster data fallbacks and initials; no remote favicon lookup.
- Warm gold glass redesign across dashboard, popup and companion website; responsive navigation, state filters, live browser-event refresh, actual summary counts, keyboard dialog focus, quick registration of open tabs and direct popup add.
- Chromium favicon permission documented; Firefox retains minimum original permissions.
- Typecheck, 11 core tests, compiled background integration, Chromium and Firefox MV3 builds, web build, browser-rendered web and simulated-extension UI tests passed. Native unpacked extension and cached favicon API remain unverified in a full browser.

## Ripeness redesign (ordered)

- [x] (a) Tokens, fonts, Peel/Ink/Auto themes
- [x] (b) Popup timer ring, grouped rows and 1–9 keys
- [x] (c) Settings inline policy control, toggles, swatches, backup drop
- [x] (d) Lanes view
- [x] (e) Activity day strip

### Ripeness verification

- Screenshot review in order: (a) Peel base, (b) popup, (c) settings, (d) lanes with simulated mixed states, (e) day strip with simulated observation history. These fixtures exist only in test code.
- New user-supplied cat/glass-banana artwork is retained in docs/assets/store-icon.webp; generated installation and PWA icon sizes use it. The compact UI uses the monoline glyph.
- New configs default to Peel and media apps use Smart Sleep; communication/editor categories remain protected and ordinary existing choices are preserved. Fast timer is configurable separately. The day strip is session-local, showing only observed state intervals.
- No runtime dependencies added. Bricolage Grotesque and Geist Mono Latin OFL fonts total 32,320 bytes, with license files.
- Full TypeScript, 14 core tests, browser-rendered web and simulated extension UI tests, and both MV3 builds passed; full browser native extension actions remain unverified.

## Public release preparation

- Hardened secret ignore rules and added best-effort historical Git/blob/archive scan. No matching credential signatures found in previous history.
- Companion web build now uses relative asset paths for GitHub Pages project hosting.
- Added public GitHub Pages CI/deploy workflow using platform-provided scoped permissions, no user-supplied token or .env.
- Marketplace packages remain unsigned development builds; live native browser validation and store review remain outstanding.
