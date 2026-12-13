# BananaHub release checks

Treat the native test and the browser checks below as separate release gates. Record browser version, OS, build commit, and pass, fail or blocked for each. A browser launch error is blocked. A rendered HTML fixture cannot count as a native pass.

## Native Chromium

Run from the repository root with Node, pnpm and Python 3.10+.

```sh
pnpm install --frozen-lockfile
pnpm build
python -m pip install playwright
python -m playwright install chromium
python tests/smoke.py
python tests/smoke.py --minutes 6
```

Playwright needs full Chromium with unpacked extension support. Leave BANANAHUB_CHROMIUM unset for the bundled full browser or set it to an absolute Chromium executable path. A headless shell is insufficient. The test launches a new temporary profile, never your existing profile. A quiet tone plays during the test. Keep device volume low.

The test uses a local HTTP server, two path-scoped apps, real browser storage and real elapsed time. It exports through Settings, clears only the test profile's extension storage, imports with Replace, and compares the full saved config after reload. It launches the same app twice and checks the original tab is active and unique. It waits for the extension's sleep alarm, checks the quiet tab's discarded flag and Activity entry, and verifies that the background audio tab remains audible and undiscarded. The longer run gives the worker time to idle. Elapsed time alone does not prove it stopped. Check that separately below.

## Chrome or Edge desktop

Use a disposable profile first. Load only the built extension folder or extracted Chromium ZIP containing manifest.json. In Edge use edge:// URLs in place of chrome:// URLs.

- [ ] Open chrome://extensions, enable Developer mode, Load unpacked, choose apps/extension/.output/chrome-mv3, pin BananaHub and check for errors. Click the toolbar icon and verify the actual popup opens.
- [ ] Press Alt+Shift+Space on a normal webpage. If another shortcut consumes it, rebind the action at chrome://extensions/shortcuts and retest. Record both outcomes.
- [ ] Start with no YouTube tabs. Launch YouTube, switch away and launch again. Check the same tab gets focus and only one remains, including across windows.
- [ ] Set YouTube to Smart, 1 minute. Visit a silent, paused page, leave it unpinned and switch to another tab in the same window. After the deadline check chrome://discards before focusing YouTube. Confirm it is discarded and Activity contains the sleep event.
- [ ] Repeat with a playing video and a visible audio indicator. Keep it audible beyond the deadline. Verify the tab remains awake.
- [ ] Enable unread detection on registered Gmail and WhatsApp apps. Compare counts to the sites while awake. Check the popup, search and Home for leaked account strings. Check 99+ for larger counts. Record unsupported title formats without copying personal data.
- [ ] Set a 6-minute Smart timer, revisit the silent tab and switch away. Close all extension pages and worker inspectors. Check the worker becomes inactive at chrome://extensions without opening its inspector. After about five minutes idle, wait through the scheduled deadline. Check chrome://discards first, then Settings and Activity. Record whether the worker actually stopped and the sleep event appeared.
- [ ] In the disposable profile, export JSON with distinctive apps, policies, theme and bunches. Keep a copy. Clear only BananaHub's extension storage, reload, and confirm defaults. Import the file, inspect the preview, choose Replace, and compare after reopening. Reject malformed JSON without losing config.
- [ ] In Peel and Ink, scroll a long dashboard to the bottom. The desktop sidebar stays anchored. Check the popup plus button, selected-row inset and inactive Home navigation on Bunches.
- [ ] Repeat non-destructive checks in your usual profile with other extensions enabled. Back up existing settings first. Never clear that profile's storage for this test.

Firefox requires its own manual pass with the Firefox MV3 build. The companion demo has a separate browser test in tests/web_ui.py.
