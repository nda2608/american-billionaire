// Máy chủ phòng chơi American Billionaire (WebSocket).
// Chỉ quản lý phòng (tạo / vào / sẵn sàng / bắt đầu) và chuyển tin giữa các máy.
// Luật chơi chạy trên máy chủ phòng (host), máy chủ này chỉ chuyển tiếp.
import { WebSocketServer } from 'ws';

const rooms = new Map(); // code -> room
let nextId = 1;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX = 8;

function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
}
const clean = (s, n) => String(s ?? '').replace(/[<>&"'`]/g, '').trim().slice(0, n);
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));

function roomInfo(r) {
  return {
    t: 'room',
    code: r.code,
    host: r.host,
    started: r.started,
    cfg: r.cfg,
    members: [...r.members.values()].map((m) => ({ id: m.id, name: m.name, ready: m.ready })),
  };
}
const broadcast = (r, o, except) => r.members.forEach((m) => m.id !== except && send(m.ws, o));
const pushRoom = (r) => broadcast(r, roomInfo(r));

function leave(ws) {
  const r = ws.room;
  if (!r) return;
  r.members.delete(ws.id);
  ws.room = null;
  if (r.host === ws.id) {
    broadcast(r, { t: 'closed', reason: 'Chủ phòng đã rời phòng.' });
    r.members.forEach((m) => (m.ws.room = null));
    rooms.delete(r.code);
    return;
  }
  if (!r.members.size) return void rooms.delete(r.code);
  if (r.started) broadcast(r, { t: 'gone', id: ws.id });
  pushRoom(r);
}

function uniqueName(r, name) {
  const taken = new Set([...r.members.values()].map((m) => m.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let k = 2; ; k++) if (!taken.has(`${name} ${k}`.toLowerCase())) return `${name} ${k}`;
}

function onMessage(ws, raw) {
  let m;
  try {
    m = JSON.parse(raw);
  } catch {
    return;
  }
  const r = ws.room;
  switch (m.t) {
    case 'create': {
      leave(ws);
      const name = clean(m.name, 14) || 'Người chơi';
      const room = { code: newCode(), host: ws.id, started: false, cfg: { rounds: 30, bots: 0 }, members: new Map() };
      room.members.set(ws.id, { id: ws.id, name, ready: true, ws });
      rooms.set(room.code, room);
      ws.room = room;
      send(ws, { t: 'joined', code: room.code, you: ws.id, name });
      pushRoom(room);
      break;
    }
    case 'join': {
      const room = rooms.get(clean(m.code, 8).toUpperCase());
      if (!room) return send(ws, { t: 'error', msg: 'Không tìm thấy phòng này. Kiểm tra lại mã phòng.' });
      if (room.started) return send(ws, { t: 'error', msg: 'Phòng này đã bắt đầu chơi rồi.' });
      if (room.members.size + room.cfg.bots >= MAX) return send(ws, { t: 'error', msg: 'Phòng đã đủ 8 người.' });
      leave(ws);
      const name = uniqueName(room, clean(m.name, 14) || 'Người chơi');
      room.members.set(ws.id, { id: ws.id, name, ready: false, ws });
      ws.room = room;
      send(ws, { t: 'joined', code: room.code, you: ws.id, name });
      pushRoom(room);
      break;
    }
    case 'ready':
      if (!r || r.started) return;
      r.members.get(ws.id).ready = !!m.v;
      pushRoom(r);
      break;
    case 'cfg':
      if (!r || r.host !== ws.id || r.started) return;
      if ([20, 30, 50].includes(m.rounds)) r.cfg.rounds = m.rounds;
      if (Number.isInteger(m.bots)) r.cfg.bots = Math.max(0, Math.min(MAX - r.members.size, m.bots));
      pushRoom(r);
      break;
    case 'start': {
      if (!r || r.host !== ws.id || r.started) return;
      const all = [...r.members.values()];
      if (all.length + r.cfg.bots < 2) return send(ws, { t: 'error', msg: 'Cần ít nhất 2 người chơi (có thể thêm bot).' });
      if (all.some((x) => !x.ready)) return send(ws, { t: 'error', msg: 'Còn người chưa sẵn sàng.' });
      r.started = true;
      pushRoom(r);
      break;
    }
    case 'to': {
      // chuyển tin trong ván: to = id một người, hoặc 'all'
      if (!r) return;
      const out = { t: 'msg', from: ws.id, data: m.data };
      if (m.to === 'all') broadcast(r, out, ws.id);
      else {
        const dst = r.members.get(m.to);
        if (dst) send(dst.ws, out);
      }
      break;
    }
    case 'leave':
      leave(ws);
      send(ws, { t: 'left' });
      break;
  }
}

// Gắn máy chủ phòng vào một http server có sẵn, ở đường dẫn /ws
export function attachRooms(httpServer) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  httpServer.on('upgrade', (req, socket, head) => {
    if (!req.url.startsWith('/ws')) return; // để Vite tự xử lý HMR
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });
  wss.on('connection', (ws) => {
    ws.id = 'p' + nextId++;
    ws.isAlive = true;
    ws.on('pong', () => (ws.isAlive = true));
    ws.on('message', (raw) => onMessage(ws, raw));
    ws.on('close', () => leave(ws));
    send(ws, { t: 'hello', you: ws.id });
  });
  // dọn kết nối chết
  const timer = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!ws.isAlive) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, 20000);
  wss.on('close', () => clearInterval(timer));
  return wss;
}
