// Máy chủ bản hoàn chỉnh: phục vụ thư mục dist (sau `npm run build`) + phòng chơi WebSocket /ws
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { attachRooms } from './rooms.js';

const ROOT = resolve(import.meta.dirname, '..', 'dist');
const PORT = +process.env.PORT || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
};

const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/' || path === '/index.html') path = '/my-de.html'; // trang chính là game
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  let st;
  try {
    st = statSync(file);
  } catch {
    return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Không tìm thấy');
  }
  if (st.isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, {
    'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
    'content-length': st.size,
    'cache-control': path.startsWith('/assets/') || path.startsWith('/models/') ? 'public, max-age=604800, immutable' : 'no-cache',
  });
  createReadStream(file).pipe(res);
});
attachRooms(server);
server.listen(PORT, () => console.log(`American Billionaire chạy ở cổng ${PORT}`));
