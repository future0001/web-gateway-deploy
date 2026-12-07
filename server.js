const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { ensureXray } = require('./xray-setup');

// Plain Node only (no npm deps at runtime): the platform may or may not run
// `npm install`, so nothing here may require a third-party module.
// package.json still lists express so the Deploy builder detects a Node app.
const PORT = parseInt(process.env.PORT || '3000', 10);
const XRAY_PORT = 10000;
const UUID = process.env.UUID;
if (!UUID) {
  console.error('UUID env var is required');
  process.exit(1);
}

const CONFIG_PATH = '/tmp/xray-config.json';

function writeConfig() {
  const tpl = fs.readFileSync(path.join(__dirname, 'config.json.template'), 'utf8');
  fs.writeFileSync(CONFIG_PATH, tpl.replace(/__UUID__/g, UUID));
  console.log('[server] wrote xray config');
}

async function main() {
  await ensureXray();
  writeConfig();
  const xray = spawn(path.join(__dirname, 'xray'), ['run', '-c', CONFIG_PATH], {
    stdio: 'inherit',
  });
  xray.on('exit', (code) => console.log('[server] xray exited with code', code));

  const server = http.createServer((req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
      return;
    }
    if (req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<h1>web-gateway</h1><p>ok</p>');
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found');
  });

  // Proxy WebSocket upgrades on /ws to the xray inbound on 127.0.0.1:10000.
  server.on('upgrade', (req, socket, head) => {
    if (!req.url || !req.url.startsWith('/ws')) {
      socket.destroy();
      return;
    }
    const upstream = net.connect(XRAY_PORT, '127.0.0.1', () => {
      const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
      for (const [k, v] of Object.entries(req.headers)) lines.push(`${k}: ${v}`);
      upstream.write(lines.join('\r\n') + '\r\n\r\n');
      if (head && head.length) upstream.write(head);
      socket.pipe(upstream);
      upstream.pipe(socket);
    });
    upstream.on('error', () => {
      try { socket.destroy(); } catch (_) {}
    });
    socket.on('error', () => {
      try { upstream.destroy(); } catch (_) {}
    });
  });

  server.listen(PORT, () => {
    console.log(`[server] listening on ${PORT}, proxying /ws to xray :${XRAY_PORT}`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
