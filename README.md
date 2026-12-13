# BananaHub

Local-first web app hub for Chromium and Firefox with a companion configuration demo. No account, backend or page injection.

## Quick start

Install Node.js and pnpm 11.25.0. Run `pnpm install`, then `pnpm typecheck && pnpm test && pnpm build`. Load `apps/extension/.output/chrome-mv3` at chrome://extensions using Developer mode and Load unpacked. Firefox: `pnpm --filter @bananahub/extension exec wxt build --browser firefox --mv3`; load its manifest through about:debugging. Unsigned developer builds are not store releases.

## Use

Open the popup (Alt+Shift+Space); search registered apps and open tabs using arrows and Enter. Dashboard manages apps, workspaces and real session activity. Edit any app to opt in to sleep, set its timer, or select minimal-window launch. Protected/uncertain tabs are preserved. Remove registration does not close tabs. Settings offers appearance, import preview and JSON export.

## Companion

`pnpm --filter @bananahub/web dev` opens the local demo; build output in apps/web/dist is static hosting-ready. Its IndexedDB configuration is separate; exchange JSON with extension. Export before clearing local site data.

## Verification and limitations

See PROJECT_STATUS.md and docs/MANUAL_TESTS.md for actual test status. No measured RAM claims. Browser-specific behavior requires live testing; publishing, signing and fees are owner-controlled. See SECURITY.md and PRIVACY.md.

## Prepared packages

See releases/ for Chromium (Chrome/Edge), Firefox MV3 and static web ZIPs. Extract the browser ZIP first, then load its folder as an unpacked temporary extension. These are unsigned development builds.
Run `python tests/smoke.py` after building with full Playwright Chromium installed. See [native and manual checks](docs/MANUAL_TESTS.md) for setup and the longer idle test.

## Banana Glass

The dashboard provides live tab-state refresh via browser events, real summary counts, state filters, collapsible navigation, and registration of unregistered open tabs from the search palette. The popup supports adding an app directly. Brand artwork is user-supplied; supported site marks are locally bundled, with browser-cached favicons on Chromium and initials when unavailable.

## Ripeness interface

Peel (default), Ink and system Auto themes; grouped quick-launch with known idle countdown and 1–9 shortcuts; Bunches; policy steppers and protected-category lock; drag-to-wake/sleep lanes; session-local day timeline. A blocked sleep operation shows the reason and never closes user tabs. Drop to Not open is intentionally refused, since that would require closing tabs. Existing stored settings remain selected. Detailed artwork is retained in docs/assets/store-icon.webp, while UI uses a simple monoline glyph.

## Public distribution

The companion website can be hosted as a static GitHub Pages project site using the included workflow. No external API key, environment file, backend or paid service is required. Development ZIPs are provided in releases/; extract the Chromium ZIP for unpacked installation. Firefox ZIP must be signed by Mozilla before normal installation; it can be loaded temporarily for developer testing. Browser marketplace review and signing are not represented as complete.

Before publishing, run `python3 tests/secret_audit.py`. This checks known credential patterns in tracked files, reachable historical blobs, and nested ZIP archives without printing credential values. It is a best-effort scanner, not a guarantee. Do not commit real environment files or credentials. Public visibility does not grant an open-source redistribution license; see LICENSE.

## Formatting

Run `pnpm format` to format supported source, configuration and documentation files. Run `pnpm format:check` to check them without writing. The root build runs this check first. Generated builds, bundled public assets and the lockfile are excluded.
