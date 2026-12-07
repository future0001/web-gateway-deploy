// Downloads Xray-core v26.11.9 (linux-64) and extracts the `xray` binary next to this file.
// Tries: curl -L, then Node https (follows redirects), then extracts with
// `unzip -o` or `python3 -m zipfile -e`. Idempotent: skips if ./xray already exists.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const https = require('https');

const VERSION = 'v26.11.9';
const URL = `https://github.com/XTLS/Xray-core/releases/download/${VERSION}/Xray-linux-64.zip`;
const DIR = __dirname;
const BIN = path.join(DIR, 'xray');
const ZIP = path.join(DIR, 'xray.zip');

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 180000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(`${cmd} ${args.join(' ')} failed: ${stderr || err.message}`));
      else resolve(stdout);
    });
  });
}

function downloadWithNode(url, dest, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error('too many redirects'));
    https.get(url, { headers: { 'User-Agent': 'node' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(downloadWithNode(res.headers.location, dest, redirects + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
      file.on('error', reject);
    }).on('error', reject);
  });
}

async function download() {
  if (fs.existsSync(ZIP) && fs.statSync(ZIP).size > 30000000) {
    console.log('[xray-setup] zip already present, skipping download');
    return;
  }
  try {
    await run('curl', ['-fL', '-o', ZIP, URL]);
    console.log('[xray-setup] downloaded via curl');
  } catch (e) {
    console.log('[xray-setup] curl failed, trying Node https:', e.message);
    await downloadWithNode(URL, ZIP);
    console.log('[xray-setup] downloaded via https');
  }
}

async function extract() {
  try {
    await run('unzip', ['-o', ZIP, 'xray', '-d', DIR]);
    console.log('[xray-setup] extracted via unzip');
  } catch (e) {
    console.log('[xray-setup] unzip failed, trying python3 zipfile:', e.message);
    await run('python3', ['-m', 'zipfile', '-e', ZIP, DIR]);
    console.log('[xray-setup] extracted via python3');
  }
}

async function ensureXray() {
  if (fs.existsSync(BIN)) {
    fs.chmodSync(BIN, 0o755);
    console.log('[xray-setup] xray binary already present');
    return BIN;
  }
  await download();
  await extract();
  if (!fs.existsSync(BIN)) throw new Error('xray binary still missing after extract');
  fs.chmodSync(BIN, 0o755);
  console.log('[xray-setup] xray ready');
  return BIN;
}

module.exports = { ensureXray };
