# Manual verification
1. Open chrome://extensions, enable Developer mode, load apps/extension/.output/chrome-mv3. Confirm the popup opens and contains five seeded apps.
2. Launch YouTube twice across windows; the second launch should focus the existing tab. Register a disposable test page, opt in to Smart Sleep, activate then leave it idle; check active, audible and pinned tabs remain preserved. Inspect dashboard, keyboard palette and workspace switching.
3. Export settings, import with preview, merge or replace, and reject a malformed JSON. Repeat on Firefox using about:debugging and its unpacked manifest. Test demo on a local web server; it must never claim to control tabs.

## Automated UI checks
Run the production builds first. With Python Playwright and a working Chromium installed, run:
- `python tests/web_ui.py` — real Chromium renders the companion demo; add, persistence, policy, export, import, removal and mobile layout.
- `python tests/extension_ui.py` — real Chromium renders the actual compiled popup/dashboard and runs the compiled background with simulated browser APIs. Tests app registration, repeated launch, workspace membership/switch, settings, import/export and keyboard launch.
- `python tests/smoke.py` — actual unpacked extension (requires full Chromium, not a headless-shell-only build).
An alternate Chromium executable can be selected for the first two checks using the BANANAHUB_CHROMIUM environment variable. These simulated API checks do not replace the unpacked browser smoke test.

Ripeness review: `python tests/ripeness_review.py popup /tmp/popup.png`, and replace popup with dashboard, Settings, lanes, or Activity. Activity and lanes reviews use simulated state fixtures, not production data. `tests/extension_ui.py` covers numeric shortcuts, custom controls, Bunch membership, backup timestamp, safe drag refusal and eligible discard.
