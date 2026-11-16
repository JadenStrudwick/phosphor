import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ROOT, appsDir, listApps } from './registry.js';

const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json' };

function safe(root, rel) {
  const p = path.resolve(root, rel);
  if (!p.startsWith(root + path.sep)) throw new Error('forbidden');
  return p;
}

function send(res, file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': (MIME[path.extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}

/**
 * Serve the browser host: http://host:port/#appname. Apps hot-reload on save.
 * Returns { url, port, close }.
 */
export async function startServer({ port = 4173, host = '127.0.0.1' } = {}) {
  const clients = new Set();
  const server = http.createServer(async (req, res) => {
    try {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === '/' || p === '/index.html') return send(res, path.join(ROOT, 'src/web/index.html'));
      if (p === '/api/apps') {
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        return res.end(JSON.stringify(await listApps()));
      }
      if (p === '/events') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
        res.write('retry: 1000\n\n');
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }
      if (p.startsWith('/src/')) return send(res, safe(path.join(ROOT, 'src'), p.slice(5)));
      if (p.startsWith('/apps/')) return send(res, safe(appsDir(), p.slice(6)));
      if (p === '/site' || p === '/site/') return send(res, path.join(ROOT, 'site/index.html'));
      if (p.startsWith('/site/')) return send(res, safe(path.join(ROOT, 'site'), p.slice(6)));
      res.writeHead(404).end('not found');
    } catch (e) {
      res.writeHead(e.message === 'forbidden' ? 403 : 500).end(String(e.message));
    }
  });

  let watcher = null;
  try {
    fs.mkdirSync(appsDir(), { recursive: true });
    watcher = fs.watch(appsDir(), (_ev, file) => {
      if (!file || !String(file).endsWith('.js')) return;
      for (const c of clients) c.write(`data: ${JSON.stringify({ file: String(file) })}\n\n`);
    });
  } catch { /* hot reload unavailable */ }

  for (let tries = 0; ; tries++) {
    try {
      await new Promise((ok, fail) => { server.once('error', fail); server.listen(port, host, () => { server.off('error', fail); ok(); }); });
      break;
    } catch (e) {
      if (e.code !== 'EADDRINUSE' || tries > 20) throw e;
      port++;
    }
  }
  return {
    port, url: `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`,
    close: () => { watcher?.close(); for (const c of clients) c.end(); server.close(); },
  };
}
