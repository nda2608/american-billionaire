// Kết nối tới máy chủ phòng chơi (WebSocket /ws)
const listeners = new Set();
let ws = null;
let opening = null;
export const net = { you: null, room: null, name: '' };

export function onNet(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function connect() {
  if (ws && ws.readyState === 1) return Promise.resolve();
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error('Không kết nối được máy chủ phòng chơi.'));
    ws.onclose = () => {
      opening = null;
      ws = null;
      listeners.forEach((fn) => fn({ t: 'disconnected' }));
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'hello' || m.t === 'joined') net.you = m.you;
      if (m.t === 'joined') net.name = m.name;
      if (m.t === 'room') net.room = m;
      if (m.t === 'closed' || m.t === 'left') net.room = null;
      listeners.forEach((fn) => fn(m));
    };
  }).finally(() => (opening = null));
  return opening;
}

export const sendRaw = (o) => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
// gửi dữ liệu ván chơi tới 1 người (id) hoặc 'all'
export const sendTo = (to, data) => sendRaw({ t: 'to', to, data });
