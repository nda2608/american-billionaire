// Sảnh chờ: đặt tên trong game, tạo phòng / vào phòng bằng link, sẵn sàng, chủ phòng bấm bắt đầu.
import { net, connect, onNet, sendRaw } from './net.js';
import { sfx, unlockAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Trả về { mode: 'solo', name } hoặc { mode: 'net', room, you }
export function runLobby() {
  return new Promise((resolve) => {
    const el = $('lobby');
    el.classList.add('show');
    const params = new URLSearchParams(location.search);
    let invite = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    let msg = '';
    let off = null;

    const getName = () => (el.querySelector('#lb-name')?.value || '').trim().slice(0, 14);
    const needName = () => {
      const n = getName();
      if (!n) {
        msg = '⚠️ Hãy đặt tên trong game trước để mọi người nhận ra bạn.';
        home();
        el.querySelector('#lb-name').focus();
        return null;
      }
      localStorage.setItem('ab_name', n);
      return n;
    };
    const finish = (v) => {
      off?.();
      el.classList.remove('show');
      el.innerHTML = '';
      resolve(v);
    };

    function home() {
      const saved = getName() || localStorage.getItem('ab_name') || '';
      el.innerHTML = `<div class="lb-card">
        <div class="lb-logo"><span class="w">AMERICAN</span> <span class="r">BILLIONAIRE</span></div>
        <label class="lb-lab" for="lb-name">TÊN CỦA BẠN TRONG GAME</label>
        <input id="lb-name" maxlength="14" placeholder="Ví dụ: Minh Béo" value="${esc(saved)}" autocomplete="off">
        ${msg ? `<div class="lb-msg">${msg}</div>` : ''}
        ${
          invite
            ? `<div class="lb-invite">Bạn được mời vào phòng <b>${invite}</b></div>
               <button class="lb-btn pri" data-a="join-invite">VÀO PHÒNG ${invite} ▶</button>
               <button class="lb-btn ghost" data-a="clear-invite">Tạo phòng khác / chơi với bot</button>`
            : `<button class="lb-btn pri" data-a="create">🏠 TẠO PHÒNG MỚI</button>
               <div class="lb-join"><input id="lb-code" maxlength="8" placeholder="MÃ PHÒNG"><button class="lb-btn" data-a="join">VÀO PHÒNG</button></div>
               <div class="lb-or">hoặc</div>
               <button class="lb-btn ghost" data-a="solo">🤖 CHƠI VỚI BOT</button>`
        }
      </div>`;
      msg = '';
      const nameIn = el.querySelector('#lb-name');
      nameIn.addEventListener('keydown', (e) => e.key === 'Enter' && el.querySelector('.lb-btn.pri')?.click());
      el.querySelector('#lb-code')?.addEventListener('input', (e) => (e.target.value = e.target.value.toUpperCase()));
      el.querySelector('#lb-code')?.addEventListener('keydown', (e) => e.key === 'Enter' && el.querySelector('[data-a=join]').click());
      el.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => onAction(b.dataset.a)));
    }

    async function onAction(a) {
      unlockAudio();
      sfx.click();
      if (a === 'clear-invite') {
        history.replaceState(null, '', location.pathname);
        location.reload();
        return;
      }
      const name = needName();
      if (!name) return;
      if (a === 'solo') return finish({ mode: 'solo', name });
      try {
        await connect();
      } catch (e) {
        msg = '⚠️ ' + e.message;
        return home();
      }
      if (a === 'create') sendRaw({ t: 'create', name });
      if (a === 'join' || a === 'join-invite') {
        const code = a === 'join' ? el.querySelector('#lb-code').value.trim() : invite;
        if (!code) {
          msg = '⚠️ Nhập mã phòng (5 ký tự) mà bạn bè gửi cho bạn.';
          return home();
        }
        sendRaw({ t: 'join', code, name });
      }
    }

    function roomView(r) {
      const isHost = r.host === net.you;
      const me = r.members.find((m) => m.id === net.you);
      const link = `${location.origin}${location.pathname}?room=${r.code}`;
      const total = r.members.length + r.cfg.bots;
      const allReady = r.members.every((m) => m.ready);
      const canStart = total >= 2 && allReady;
      el.innerHTML = `<div class="lb-card wide">
        <div class="lb-room">PHÒNG <b>${r.code}</b></div>
        <div class="lb-link"><input readonly value="${esc(link)}"><button class="lb-btn" data-a="copy">📋 SAO CHÉP LINK</button></div>
        <div class="lb-hint">Gửi link này cho bạn bè. Ai vào link sẽ đặt tên rồi vào thẳng phòng này.</div>
        <div class="lb-list">
          ${r.members
            .map(
              (m) => `<div class="lb-p ${m.ready ? 'ok' : ''}"><span class="lb-av">${esc(m.name).slice(0, 1).toUpperCase()}</span>
              <span class="lb-n">${esc(m.name)}${m.id === net.you ? ' <i>(bạn)</i>' : ''}</span>
              ${m.id === r.host ? '<span class="lb-tag host">👑 CHỦ PHÒNG</span>' : m.ready ? '<span class="lb-tag ok">✔ SẴN SÀNG</span>' : '<span class="lb-tag">⏳ CHƯA SẴN SÀNG</span>'}</div>`,
            )
            .join('')}
          ${Array.from({ length: r.cfg.bots }, (_, k) => `<div class="lb-p ok bot"><span class="lb-av">🤖</span><span class="lb-n">Bot ${k + 1}</span><span class="lb-tag">BOT</span></div>`).join('')}
          ${Array.from({ length: Math.max(0, 8 - total) }, () => `<div class="lb-p empty"><span class="lb-av">+</span><span class="lb-n">Chỗ trống</span></div>`).join('')}
        </div>
        <div class="lb-cfg">
          <div>SỐ VÒNG ${[20, 30, 50].map((k) => `<button class="lb-chip ${r.cfg.rounds === k ? 'on' : ''}" data-r="${k}" ${isHost ? '' : 'disabled'}>${k}</button>`).join('')}</div>
          <div>BOT <button class="lb-chip" data-b="-1" ${isHost && r.cfg.bots > 0 ? '' : 'disabled'}>−</button><b>${r.cfg.bots}</b><button class="lb-chip" data-b="1" ${isHost && total < 8 ? '' : 'disabled'}>+</button></div>
        </div>
        ${msg ? `<div class="lb-msg">${msg}</div>` : ''}
        ${
          isHost
            ? `<button class="lb-btn pri big" data-a="start" ${canStart ? '' : 'disabled'}>▶ BẮT ĐẦU</button>
               <div class="lb-hint">${total < 2 ? 'Cần ít nhất 2 người chơi — chờ bạn bè vào hoặc thêm bot.' : allReady ? 'Mọi người đã sẵn sàng!' : 'Chờ mọi người bấm SẴN SÀNG…'}</div>`
            : `<button class="lb-btn ${me?.ready ? '' : 'pri'} big" data-a="ready">${me?.ready ? '✔ ĐÃ SẴN SÀNG (bấm để huỷ)' : 'SẴN SÀNG'}</button>
               <div class="lb-hint">Chủ phòng sẽ bấm bắt đầu khi mọi người sẵn sàng.</div>`
        }
        <button class="lb-btn ghost" data-a="leave">Rời phòng</button>
      </div>`;
      msg = '';
      el.querySelectorAll('[data-a]').forEach((b) =>
        b.addEventListener('click', async () => {
          unlockAudio();
          sfx.click();
          const a = b.dataset.a;
          if (a === 'copy') {
            try {
              await navigator.clipboard.writeText(link);
              b.textContent = '✔ ĐÃ CHÉP';
            } catch {
              el.querySelector('.lb-link input').select();
            }
          }
          if (a === 'ready') sendRaw({ t: 'ready', v: !me?.ready });
          if (a === 'start') sendRaw({ t: 'start' });
          if (a === 'leave') {
            sendRaw({ t: 'leave' });
            history.replaceState(null, '', location.pathname);
            location.reload();
          }
        }),
      );
      el.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => sendRaw({ t: 'cfg', rounds: +b.dataset.r })));
      el.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => sendRaw({ t: 'cfg', bots: r.cfg.bots + +b.dataset.b })));
    }

    off = onNet((m) => {
      if (m.t === 'joined') history.replaceState(null, '', `${location.pathname}?room=${m.code}`);
      if (m.t === 'room') {
        if (m.started) return finish({ mode: 'net', room: m, you: net.you });
        roomView(m);
      }
      if (m.t === 'error') {
        msg = '⚠️ ' + m.msg;
        if (net.room) roomView(net.room);
        else home();
      }
      if (m.t === 'closed') {
        msg = '⚠️ ' + m.reason;
        history.replaceState(null, '', location.pathname);
        invite = '';
        home();
      }
      if (m.t === 'disconnected') {
        msg = '⚠️ Mất kết nối tới máy chủ phòng chơi.';
        home();
      }
    });
    home();
  });
}
