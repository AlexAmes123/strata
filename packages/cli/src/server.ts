import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { StrataDataset } from '@strata/core';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function findWebDist(): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, '../../web/dist'),
    path.resolve(here, '../web/dist'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) {
      return candidate;
    }
  }
  return null;
}

function openBrowser(url: string): void {
  const platform = process.platform;
  const cmd = platform === 'darwin' ? 'open' : platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true });
    child.unref();
  } catch {
    // Ignore failure to launch browser in headless environments
  }
}

export function startStrataServer(
  dataset: StrataDataset,
  options: { port: number; open: boolean },
): Promise<http.Server> {
  const webDist = findWebDist();
  const payload = JSON.stringify(dataset);

  const server = http.createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0];

    if (urlPath === '/strata-data.json') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(payload);
      return;
    }

    if (!webDist) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        `<!doctype html><html><body style="font-family:system-ui;background:#0b0e12;color:#ece7dd;padding:2rem">
          <h1>Strata Web UI not built yet</h1>
          <p>Run <code>npm run build --workspace=@strata/web</code> first. Survey JSON is available at <a style="color:#d97736" href="/strata-data.json">/strata-data.json</a>.</p>
        </body></html>`,
      );
      return;
    }

    const resolvedDist = path.resolve(webDist);
    const safeRel = path.normalize(urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
    let filePath = path.resolve(resolvedDist, safeRel === '/' ? 'index.html' : safeRel.replace(/^[/\\]+/, ''));
    const withinDist = filePath === resolvedDist || filePath.startsWith(resolvedDist + path.sep);
    let isValidFile = false;
    if (withinDist && fs.existsSync(filePath)) {
      try {
        isValidFile = !fs.statSync(filePath).isDirectory();
      } catch {
        isValidFile = false;
      }
    }
    if (!isValidFile) {
      filePath = path.join(resolvedDist, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(options.port, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${options.port}`;
      console.log(`Strata viewer running at ${url}`);
      console.log('Press Ctrl+C to stop.');
      if (options.open) {
        openBrowser(url);
      }
      resolve(server);
    });
  });
}
