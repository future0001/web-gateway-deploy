# web-gateway-deploy

Express/Node front proxy for xray (VLESS + WebSocket) on Enzonic Deploy, server mode.

- `server.js` — plain-Node HTTP server (no npm deps at runtime): serves `/`
  and `/healthz`, proxies WebSocket upgrades on `/ws` to xray on
  127.0.0.1:10000, and spawns `./xray run -c /tmp/xray-config.json`.
- `xray-setup.js` — downloads Xray-core v26.11.9 (linux-64) from GitHub
  releases and extracts the `xray` binary. Used by the build step and as a
  fallback at server start.
- `build.js` — build step: fetch the xray binary now.
- `config.json.template` — xray config; `__UUID__` is replaced from the
  `UUID` env var at start. xray listens only on 127.0.0.1:10000.

Env vars: `UUID` (required), `PORT` (provided by the platform, default 3000).
