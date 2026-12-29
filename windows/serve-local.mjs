import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const HOST = '127.0.0.1';
const PORT = 4173;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

if (!fs.existsSync(DIST_DIR)) {
  console.error('Missing dist/ folder. Run "npm run build" first.');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const rawUrl = (req.url || '/').split('?')[0];
  let safePath;
  try {
    safePath = path.normalize(decodeURIComponent(rawUrl)).replace(/^(\.\.(\/|\\|$))+/, '');
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500);
      res.end('Internal Server Error');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' || safePath === '/sw.js' ? 'no-cache' : 'public, max-age=31536000, immutable',
    });
    res.end(content);
  });
});

function openWindowsAppWindow(url) {
  if (process.platform !== 'win32') return;
  // Launch Edge or Chrome in standalone borderless app window mode (zero browser tabs/bar)
  const edgeCmd = `start "" msedge --app="${url}" --window-size=1440,900`;
  const chromeCmd = `start "" chrome --app="${url}" --window-size=1440,900`;
  exec(edgeCmd, (err) => {
    if (err) {
      exec(chromeCmd, (err2) => {
        if (err2) {
          exec(`start "" "${url}"`);
        }
      });
    }
  });
}

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    const url = `http://${HOST}:${PORT}`;
    console.log(`Already running at ${url}`);
    openWindowsAppWindow(url);
    process.exit(0);
  }
  console.error(err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}`;
  console.log(`Local server running at ${url}`);
  console.log('Close this window to stop the local server.');
  openWindowsAppWindow(url);
});
