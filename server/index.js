// Minimal expo-updates server (protocol 1, no code signing, Android only), no dependencies.
// It serves the exports in dist/U1, dist/U2, dist/U3. Which one is live is stored in
// server/state.json and changed with `node server/publish.js <U1|U2|U3>`.
// Spec: https://docs.expo.dev/technical-specs/expo-updates-1/
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const RUNTIME_VERSION = '1.0.0';
const DIST = path.join(__dirname, '..', 'dist');
const STATE_FILE = path.join(__dirname, 'state.json');

const MIME = {
  hbc: 'application/javascript',
  js: 'application/javascript',
  png: 'image/png',
  jpg: 'image/jpeg',
  ttf: 'font/ttf',
  json: 'application/json',
};

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return { active: null, publishedAt: {} };
  }
}

const sha256Base64Url = (buf) => crypto.createHash('sha256').update(buf).digest('base64url');
const md5Hex = (buf) => crypto.createHash('md5').update(buf).digest('hex');

function uuidFrom(buf) {
  const h = crypto.createHash('sha256').update(buf).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function asset(base, update, relPath, ext, isLaunchAsset) {
  const buf = fs.readFileSync(path.join(base, relPath));
  return {
    hash: sha256Base64Url(buf),
    key: md5Hex(buf),
    contentType: isLaunchAsset ? 'application/javascript' : MIME[ext] || 'application/octet-stream',
    ...(isLaunchAsset ? {} : { fileExtension: `.${ext}` }),
    url: `http://localhost:${PORT}/assets?update=${update}&path=${encodeURIComponent(relPath)}`,
  };
}

function buildManifest(update, createdAt) {
  const base = path.join(DIST, update);
  const metadataBuf = fs.readFileSync(path.join(base, 'metadata.json'));
  const android = JSON.parse(metadataBuf).fileMetadata.android;
  return {
    id: uuidFrom(Buffer.concat([metadataBuf, Buffer.from(createdAt)])),
    createdAt,
    runtimeVersion: RUNTIME_VERSION,
    launchAsset: asset(base, update, android.bundle, 'hbc', true),
    assets: android.assets.map((a) => asset(base, update, a.path, a.ext, false)),
    metadata: {},
    extra: {},
  };
}

function multipart(res, name, body) {
  const boundary = `repro-${crypto.randomBytes(8).toString('hex')}`;
  res.writeHead(200, {
    'expo-protocol-version': '1',
    'expo-sfv-version': '0',
    'cache-control': 'private, max-age=0',
    'content-type': `multipart/mixed; boundary=${boundary}`,
  });
  res.end(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${name}"\r\n` +
      'Content-Type: application/json; charset=utf-8\r\n\r\n' +
      `${JSON.stringify(body)}\r\n` +
      `--${boundary}--\r\n`
  );
}

function log(...args) {
  console.log(new Date().toISOString(), ...args);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/api/manifest') {
    const platform = req.headers['expo-platform'];
    const runtime = req.headers['expo-runtime-version'];
    if (platform !== 'android' || runtime !== RUNTIME_VERSION) {
      log(`manifest 400 platform=${platform} runtime=${runtime}`);
      res.writeHead(400).end('Only android, runtime 1.0.0');
      return;
    }
    const { active, publishedAt } = readState();
    const current = req.headers['expo-current-update-id'];
    if (!active) {
      log(`manifest: nothing published (client current=${current})`);
      multipart(res, 'directive', { type: 'noUpdateAvailable' });
      return;
    }
    const manifest = buildManifest(active, publishedAt[active]);
    log(`manifest: serving ${active} id=${manifest.id} (client current=${current})`);
    multipart(res, 'manifest', manifest);
    return;
  }

  if (url.pathname === '/assets') {
    const update = url.searchParams.get('update');
    const rel = url.searchParams.get('path') || '';
    const base = path.join(DIST, update || '');
    const file = path.resolve(base, rel);
    if (!/^U[123]$/.test(update || '') || !file.startsWith(base + path.sep) || !fs.existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    const ext = path.extname(file).slice(1);
    log(`asset: ${update} ${rel}`);
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
    return;
  }

  res.writeHead(404).end();
});

server.listen(PORT, () => {
  log(`updates server on http://localhost:${PORT}, active update: ${readState().active ?? 'none'}`);
});
