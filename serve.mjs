// Shows the built site at http://localhost:4000
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const type = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', mp3: 'audio/mpeg', xml: 'application/xml', txt: 'text/plain' };
http.createServer((q, r) => {
  let f = path.join(dir, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  if (!f.startsWith(dir)) f = dir;
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  const ok = fs.existsSync(f); if (!ok) f = path.join(dir, '404.html');
  r.writeHead(ok ? 200 : 404, { 'content-type': type[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(4000, () => console.log('Open http://localhost:4000'));
