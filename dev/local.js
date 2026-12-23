// Runs the whole app on your own PC: npm start, then open http://localhost:3000
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../lib/app.js';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  try {
    if (pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString();
      const r = await handle({ method: req.method, action: pathname.slice(5), headers: req.headers, body: raw ? JSON.parse(raw) : undefined });
      res.writeHead(r.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(r.cookie && { 'Set-Cookie': r.cookie }) });
      return res.end(JSON.stringify(r.json));
    }
    const file = path.join(ROOT, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!file.startsWith(ROOT)) throw new Error('outside');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch (e) {
    if (pathname.startsWith('/api/')) console.error(e);
    res.writeHead(pathname.startsWith('/api/') ? 500 : 404, { 'Content-Type': 'application/json' });
    res.end('{"error":"Error"}');
  }
}).listen(process.env.PORT || 3000, '127.0.0.1', function () { console.log(`http://localhost:${this.address().port}`); });
