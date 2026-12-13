# Browser API notes

- Chrome Tabs API: https://developer.chrome.com/docs/extensions/reference/api/tabs — active is per-window; focus requires windows.update in addition to tabs.update. Audible may be absent; treat unknown as protected. Discarded tabs remain visible and reload on activation.
- MDN tabs.discard: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/tabs/discard — Firefox resolves without returning a Tab. Adapter queries the tab again to verify discard.
- MDN storage.session: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/storage/session — data clears on browser shutdown; no persistent tab IDs.
- Grouping is capability-detected and opt-in; runtime permissions and browser-specific behavior still need live smoke checks.
- Firefox consent manifest: https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/ — Gecko ID and no-data-collection declaration included in Firefox MV3 build.
- Chromium cached favicons: https://developer.chrome.com/docs/extensions/how-to/ui/favicons — local extension resource uses `favicon` permission. No host permissions or web-accessible resources required for extension pages. Firefox does not receive that permission.
