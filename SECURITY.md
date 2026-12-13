# Security

Permissions: tabs reads open-tab URL/title/state for matching and focus; storage holds configuration and session activity; alarms schedules the next eligible sleep check. No host access, content scripts, remote code, history permission, or telemetry. HTTP(S) URLs only; embedded credentials rejected. Imports are validated and previewed before application. Query and fragment data are excluded from portable configuration. Sleep is opt-in and conservative; never closes tabs. Report vulnerabilities privately to the project owner.

Chromium also requests `favicon` to read its extension-local cached favicon resource for custom sites. No remote favicon API requests are made; Firefox uses bundled symbols or safe browser-provided raster data URLs, with initials as fallback.
