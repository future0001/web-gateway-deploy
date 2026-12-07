// Build step: fetch the xray binary now so the runtime start is fast.
// server.js also calls ensureXray() on start, so a missing build step is not fatal.
const { ensureXray } = require('./xray-setup');

ensureXray()
  .then(() => console.log('[build] xray ready'))
  .catch((e) => {
    console.error('[build] failed:', e.message);
    process.exit(1);
  });
