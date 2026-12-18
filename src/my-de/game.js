// Luật chơi American Billionaire: lượt đi, mua đất, tiền thuê, tù, thẻ, xây nhà, phá sản, bot và kỹ năng nhân vật.
import * as THREE from 'three';
import { TILES, GROUPS } from './board.js';
import { sfx, unlockAudio } from './audio.js';
import { onNet, sendTo, sendRaw } from './net.js';

// ---------- Nhân vật ----------
export const CHARS = [
  { key: 'trump', name: 'Donald Trump', role: 'Ông trùm bất động sản', color: '#ff3b4f', token: 'tower',
    skill: { id: 'deal', name: 'Bậc Thầy Thương Vụ', desc: 'Mua mọi lô đất rẻ hơn 10%.', kind: 'passive' } },
  { key: 'obama', name: 'Barack Obama', role: 'Tổng thống truyền cảm hứng', color: '#3d7bff', token: 'mic',
    skill: { id: 'reroll', name: 'Yes We Can', desc: 'Sau khi đổ, được đổ lại xúc xắc 1 lần.', kind: 'active', cd: 4 } },
  { key: 'musk', name: 'Elon Musk', role: 'Tỷ phú tên lửa', color: '#a46bff', token: 'rocket',
    skill: { id: 'starship', name: 'Phóng Starship', desc: 'Thay vì đổ xúc xắc, bay thẳng tới 1 ô bất kỳ (không nhận $200 khi bay qua Xuất Phát).', kind: 'once' } },
  { key: 'mj', name: 'Michael Jackson', role: 'Ông hoàng nhạc Pop', color: '#ffb020', token: 'fedora',
    skill: { id: 'moonwalk', name: 'Moonwalk', desc: 'Sau khi đổ, được chọn đi lùi theo số xúc xắc.', kind: 'active', cd: 3 } },
  { key: 'ramsay', name: 'Gordon Ramsay', role: 'Siêu đầu bếp nóng tính', color: '#ff7a1a', token: 'pan',
    skill: { id: 'hell', name: 'Bếp Địa Ngục', desc: 'Chọn 1 đối thủ: lần tới họ vào đất của bạn phải trả tiền thuê gấp đôi.', kind: 'active', cd: 5 } },
  { key: 'zuck', name: 'Mark Zuckerberg', role: 'Ông chủ mạng xã hội', color: '#36d6ff', token: 'like',
    skill: { id: 'data', name: 'Thu Thập Dữ Liệu', desc: 'Khi bốc Cơ Hội hoặc Khí Vận: xem 2 lá, chọn giữ 1 lá.', kind: 'passive' } },
  { key: 'rock', name: 'Dwayne Johnson', role: 'Ngôi sao cơ bắp', color: '#22d38a', token: 'dumbbell',
    skill: { id: 'muscle', name: 'Cơ Bắp Thép', desc: 'Vào tù: phá cửa ra ngay lượt sau, không cần đổ, không mất phí.', kind: 'passive' } },
  { key: 'johnny', name: 'Johnny Dang', role: 'Vua kim hoàn "Diamond Boy"', color: '#ff4fb4', token: 'diamond',
    skill: { id: 'gold', name: 'Răng Vàng Kim Cương', desc: 'Bán nhà hoặc cầm cố đất cho ngân hàng được trọn 100% giá (người khác chỉ 50%).', kind: 'passive' } },
];

// ---------- Bảng giá ----------
const RENT = {
  1: [2, 10, 30, 90, 160, 250], 3: [4, 20, 60, 180, 320, 450],
  6: [6, 30, 90, 270, 400, 550], 8: [6, 30, 90, 270, 400, 550], 9: [8, 40, 100, 300, 450, 600],
  11: [10, 50, 150, 450, 625, 750], 13: [10, 50, 150, 450, 625, 750], 14: [12, 60, 180, 500, 700, 900],
  16: [14, 70, 200, 550, 750, 950], 18: [14, 70, 200, 550, 750, 950], 19: [16, 80, 220, 600, 800, 1000],
  21: [18, 90, 250, 700, 875, 1050], 23: [18, 90, 250, 700, 875, 1050], 24: [20, 100, 300, 750, 925, 1100],
  26: [22, 110, 330, 800, 975, 1150], 27: [22, 110, 330, 800, 975, 1150], 29: [24, 120, 360, 850, 1025, 1200],
  31: [26, 130, 390, 900, 1100, 1275], 32: [26, 130, 390, 900, 1100, 1275], 34: [28, 150, 450, 1000, 1200, 1400],
  37: [35, 175, 500, 1100, 1300, 1500], 39: [50, 200, 600, 1400, 1700, 2000],
};
const HOUSE_COST = { brown: 50, sky: 50, pink: 100, orange: 100, red: 150, yellow: 150, green: 200, blue: 200 };
const GROUP_TILES = {};
TILES.forEach((t, i) => t.type === 'prop' && (GROUP_TILES[t.group] ||= []).push(i));
const BUYABLE = new Set(['prop', 'rail', 'power', 'water']);
const JAIL = 10;
const START_MONEY = 1500;

// ?auto: tất cả là bot, chạy nhanh (để thử luật)
const AUTO = new URLSearchParams(location.search).has('auto');

// Mặt sau thẻ: cờ Mỹ treo dọc (sọc dọc, ô sao ở góc trên-trái)
const FLAG = (() => {
  const W = 130, H = 190, sw = W / 13, uw = sw * 7, uh = H * 0.4;
  let g = '';
  for (let k = 0; k < 13; k++) g += `<rect x="${k * sw}" y="0" width="${sw + 0.2}" height="${H}" fill="${k % 2 ? '#ffffff' : '#c8102e'}"/>`;
  g += `<rect x="0" y="0" width="${uw}" height="${uh}" fill="#0a3161"/>`;
  for (let c = 0; c < 9; c++) {
    const n = c % 2 ? 5 : 6;
    for (let r = 0; r < n; r++) {
      const x = (uw / 9) * (c + 0.5);
      const y = (uh / 6) * (r + (c % 2 ? 1 : 0.5));
      g += `<use href="#st" x="${x.toFixed(2)}" y="${y.toFixed(2)}"/>`;
    }
  }
  return `<svg class="flag" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><path id="st" fill="#fff" d="M0,-2.6 0.76,-0.82 2.47,-0.8 1.1,0.33 1.53,2.1 0,1.05 -1.53,2.1 -1.1,0.33 -2.47,-0.8 -0.76,-0.82Z"/>
    <linearGradient id="wv" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".25" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#000" stop-opacity=".16"/><stop offset=".75" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs>${g}<rect width="${W}" height="${H}" fill="url(#wv)"/></svg>`;
})();
const sleep = (ms) => new Promise((r) => setTimeout(r, AUTO ? ms * 0.05 : ms));
const $ = (id) => document.getElementById(id);
const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- Mặt xúc xắc 2D ----------
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const dieFace = (v) =>
  `<div class="die2d${v === 1 ? ' one' : ''}">${Array.from({ length: 9 }, (_, k) => `<i${PIPS[v].includes(k + 1) ? ' class="on"' : ''}></i>`).join('')}</div>`;

// mode.kind: 'solo' (chơi với bot trên 1 máy) · 'host' (chủ phòng: chạy luật, phát sự kiện) · 'client' (khách: chỉ hiển thị)
export function createGame(ctx) {
  const { board, dice, scene, createFigure, createHouse, createHotel, createFlag, onActive } = ctx;
  const mode = { kind: 'solo', myCid: null, hostId: null };
  const S = { players: [], own: TILES.map(() => ({ owner: -1, houses: 0, mortgaged: false })), turn: 0, lastSum: 7, curses: [], over: false, round: 1, maxRounds: 30, turnCount: 0 };

  // =====================================================================
  // PHẦN HIỂN THỊ (chạy trên mọi máy, chỉ dùng dữ liệu nhận được)
  // =====================================================================
  const VS = { pawns: {}, snap: null, phase: -1, tiles: TILES.map(() => '') };
  const houseObjs = TILES.map(() => []);
  const ownerMarks = [];
  const hotelGlow = [];
  const charOf = (key) => CHARS.find((c) => c.key === key);
  const isMine = (pl) => (mode.kind === 'solo' ? pl.ctrl === 'me' : pl.cid === mode.myCid);
  const myPlayer = () => VS.snap && VS.snap.players.find(isMine);

  function tween(obj, to, ms, arc = 0) {
    if (AUTO) return Promise.resolve(obj.position.copy(to));
    const from = obj.position.clone();
    const t0 = performance.now();
    const anim = new Promise((res) => {
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        obj.position.lerpVectors(from, to, e);
        obj.position.y += Math.sin(Math.PI * k) * arc;
        if (k < 1) requestAnimationFrame(step);
        else res();
      };
      requestAnimationFrame(step);
    });
    // tab bị ẩn thì requestAnimationFrame dừng: vẫn đi tiếp bằng hẹn giờ
    return Promise.race([anim, new Promise((r) => setTimeout(r, ms + 120))]).then(() => obj.position.copy(to));
  }
  let diceTimer = 0;
  function showDice(vals, note = '') {
    const el = $('dice-show');
    const sum = vals.reduce((a, b) => a + b, 0);
    el.innerHTML = `${vals.map(dieFace).join('')}<div class="dsum">${vals.length > 1 ? '=' : ''}<b>${sum}</b></div>${note ? `<em>${note}</em>` : ''}`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(diceTimer);
    diceTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  const logEl = $('log-list');
  let toastT = 0;

  const V = {
    setup(seats) {
      $('reveal').classList.remove('show');
      $('exit-btn').hidden = false;
      for (const s of seats) {
        const ch = charOf(s.key);
        const pawn = createFigure(ch.key, ch.color, ch.token);
        scene.add(pawn);
        VS.pawns[s.id] = pawn;
      }
      V.layout(seats.map(() => [0, false]), false);
    },
    snap(d) {
      VS.snap = d;
      renderPlayers(d);
      renderTiles(d);
      renderButtons();
    },
    async dice(vals, note) {
      sfx.dice();
      if (!AUTO) await Promise.race([vals.length > 1 ? dice.roll(vals[0], vals[1]) : dice.roll(vals[0]), new Promise((r) => setTimeout(r, 1600))]);
      sfx.result();
      showDice(vals, note);
    },
    hop(pid, pos, ms) {
      sfx.step();
      return tween(VS.pawns[pid], board.slotPos(pos, 0, 1), ms, 0.35);
    },
    fly(pid, pos) {
      return tween(VS.pawns[pid], board.slotPos(pos, 0, 1), 900, 3);
    },
    layout(list, animate = true) {
      const groups = {};
      list.forEach(([pos, out], id) => {
        VS.pawns[id].visible = !out;
        if (!out) (groups[pos] ||= []).push(id);
      });
      for (const [pos, ids] of Object.entries(groups))
        ids.forEach((id, k) => {
          const to = board.slotPos(+pos, k, ids.length);
          if (animate) tween(VS.pawns[id], to, 180);
          else VS.pawns[id].position.copy(to);
        });
    },
    log(html, hi = false) {
      const li = document.createElement('li');
      li.innerHTML = html;
      if (hi) li.className = 'hi';
      logEl.prepend(li);
      while (logEl.children.length > 40) logEl.lastChild.remove();
    },
    toast(html) {
      const el = $('toast');
      el.innerHTML = html;
      el.classList.add('show');
      sfx.warn();
      V.log(html, true);
      clearTimeout(toastT);
      toastT = setTimeout(() => el.classList.remove('show'), 3800);
    },
    sfx(name) {
      sfx[name]?.();
    },
    active(pid) {
      const pl = VS.snap?.players[pid];
      onActive(VS.pawns[pid], pl ? pl.color : '#fff');
      if (pl && isMine(pl)) {
        sfx.whistle();
        // đang ở tab khác: nháy tiêu đề tab để biết tới lượt
        if (document.hidden) {
          const old = document.title;
          let on = false;
          const it = setInterval(() => (document.title = (on = !on) ? '🔔 TỚI LƯỢT BẠN!' : old), 900);
          addEventListener('visibilitychange', () => (clearInterval(it), (document.title = old)), { once: true });
        }
      }
    },
    phase(pid) {
      VS.phase = pid;
      renderButtons();
    },
    victory(d) {
      sfx.win();
      VS.phase = -1;
      renderButtons();
      const w = d.rank.find((r) => r.id === d.winner);
      const me = myPlayer();
      ask(
        '🏆 CHIẾN THẮNG',
        `<div class="win"><img src="/nhan-vat/${w.key}.webp" alt=""><h3>${me && me.id === w.id ? 'BẠN' : w.name.toUpperCase()} LÀ TỶ PHÚ!</h3><div class="why">${d.reason}</div>
        <ol class="rank">${d.rank.map((q) => `<li style="--c:${q.color}"><img src="/nhan-vat/${q.key}.webp" alt="">${q.name}<small>&nbsp;· ${charOf(q.key).name}</small><b>${q.out ? 'phá sản' : money(q.assets)}</b></li>`).join('')}</ol></div>`,
        [{ label: mode.kind === 'solo' ? 'CHƠI VÁN MỚI' : 'VỀ SẢNH', value: 1, primary: true }],
      ).then(() => ctx.onQuit());
    },
  };

  function renderPlayers(d) {
    const cur = d.players[d.turn];
    $('player-count').textContent = `${d.players.filter((p) => !p.out).length}/${d.players.length}`;
    $('player-list').innerHTML = d.players
      .map((p) => {
        const ch = charOf(p.key);
        const sk = ch.skill;
        const st = sk.kind === 'passive' ? '' : sk.kind === 'once' ? (p.used ? '<i class="cd">đã dùng</i>' : '<i class="rd">⚡</i>') : p.cd > 0 ? `<i class="cd">⏳${p.cd}</i>` : '<i class="rd">⚡</i>';
        const who = p.ctrl === 'bot' ? '<span class="bot">BOT</span>' : isMine(p) ? '<span class="me">BẠN</span>' : '';
        return `<div class="pc ${p === cur ? 'active' : ''} ${p.out ? 'out' : ''}" style="--c:${p.color}">
          <div class="av"><img src="/nhan-vat/${p.key}.webp" alt=""></div>
          <div class="pi"><div class="pn">${p.name} ${who}${p.inJail ? ' <span class="tag">TÙ</span>' : ''}${p.out ? ' <span class="tag">PHÁ SẢN</span>' : ''}</div>
          ${p.ctrl !== 'bot' ? `<div class="pch">${ch.name}</div>` : ''}
          <div class="pm">${money(p.money)}<span>· ${p.props} ô</span>${st}</div>
          <div class="pa">Tài sản ${money(p.assets)}${p.mono ? ` · 🎨${p.mono}` : ''}${p.hot ? ` · 🏨${p.hot}` : ''}</div></div></div>`;
      })
      .join('');
    $('round').innerHTML = `VÒNG <b>${Math.min(d.round, d.maxRounds)}</b> / ${d.maxRounds}`;
    const tEl = $('turn');
    if (!cur) tEl.innerHTML = '';
    else {
      const mine = isMine(cur);
      const sig = `${d.turn}|${mine}`;
      tEl.classList.toggle('mine', mine);
      tEl.style.setProperty('--c', cur.color);
      if (tEl.dataset.sig !== sig) {
        tEl.dataset.sig = sig;
        tEl.innerHTML = `<div class="tav"><img src="/nhan-vat/${cur.key}.webp" alt=""></div>
          <div class="ttx"><small>${mine ? 'ĐẾN LƯỢT' : 'ĐANG CHƠI'}</small><b>${mine ? 'BẠN!' : cur.name}</b>
          <em>${mine ? 'Bấm Đổ xúc xắc để đi' : charOf(cur.key).name}</em></div>`;
        tEl.classList.remove('pop');
        void tEl.offsetWidth;
        tEl.classList.add('pop');
      }
    }
  }
  function renderButtons() {
    const me = myPlayer();
    const pre = !!me && VS.phase === me.id && !me.out;
    $('roll').disabled = !pre;
    $('manage').disabled = !pre;
    const sb = $('skill');
    if (!me) return void (sb.innerHTML = '');
    const sk = charOf(me.key).skill;
    const preRoll = ['starship', 'hell'].includes(sk.id);
    const rdy = sk.kind === 'once' ? !me.used : sk.kind === 'active' && me.cd === 0;
    sb.innerHTML = `⚡ ${sk.name}<small>${sk.kind === 'passive' ? 'bị động' : sk.kind === 'once' ? (me.used ? 'đã dùng' : '1 lần/ván') : me.cd ? `còn ${me.cd} lượt` : preRoll ? 'bấm để dùng' : 'tự hỏi sau khi đổ'}</small>`;
    sb.title = sk.desc;
    sb.disabled = !(preRoll && rdy && pre && !me.inJail);
  }
  function renderTiles(d) {
    const hotelsBy = {};
    d.own.forEach((o) => o.houses === 5 && (hotelsBy[o.owner] = (hotelsBy[o.owner] || 0) + 1));
    d.own.forEach((o, i) => {
      const color = o.owner >= 0 ? d.players[o.owner].color : '';
      const sig = `${o.owner}|${o.houses}|${o.mortgaged}`;
      if (sig !== VS.tiles[i]) {
        VS.tiles[i] = sig;
        houseObjs[i].forEach((x) => scene.remove(x));
        houseObjs[i] = [];
        if (o.houses === 5) {
          const h = createHotel();
          h.position.copy(board.housePos(i, -1));
          scene.add(h);
          houseObjs[i].push(h);
        } else
          for (let k = 0; k < o.houses; k++) {
            const h = createHouse();
            h.position.copy(board.housePos(i, k + (4 - o.houses) / 2));
            scene.add(h);
            houseObjs[i].push(h);
          }
        if (!ownerMarks[i]) {
          const m = createFlag();
          const c = board.tileMeshes[i].position;
          const inner = board.housePos(i, -1);
          // cắm ở mép ngoài của ô, không che nhà và quân cờ
          if (TILES[i].type === 'prop') m.position.set(c.x + (c.x - inner.x) * 1.15, 0.16, c.z + (c.z - inner.z) * 1.15);
          else m.position.set(inner.x, 0.16, inner.z);
          scene.add(m);
          ownerMarks[i] = m;
        }
        const mk = ownerMarks[i];
        mk.visible = o.owner >= 0;
        if (o.owner >= 0) mk.userData.setColor(o.mortgaged ? '#6b6f80' : color);
      }
      // từ 3 khách sạn: vòng sáng cảnh báo dưới chân các khách sạn
      const glow = o.houses === 5 && hotelsBy[o.owner] >= 3;
      if (glow && !hotelGlow[i]) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 40), new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: 3 }));
        r.rotation.x = -Math.PI / 2;
        r.position.copy(board.housePos(i, -1)).setY(0.2);
        scene.add(r);
        hotelGlow[i] = r;
      } else if (!glow && hotelGlow[i]) {
        scene.remove(hotelGlow[i]);
        hotelGlow[i] = null;
      }
    });
  }

  // Hộp thoại trên máy này
  function ask(title, html, buttons, cls = '') {
    return new Promise((resolve) => {
      const m = $('modal');
      m.className = 'show ' + cls;
      m.querySelector('.mbox').innerHTML = `<h2>${title}</h2><div class="mbody">${html}</div><div class="mbtns">${buttons
        .map((b, k) => `<button data-k="${k}" class="${b.primary ? 'pri' : ''}" ${b.disabled ? 'disabled' : ''}>${b.label}</button>`)
        .join('')}</div>`;
      m.querySelectorAll('.mbtns button, [data-pick]').forEach((el) =>
        el.addEventListener('click', () => {
          sfx.click();
          m.className = '';
          resolve(el.dataset.pick !== undefined ? el.dataset.pick : buttons[+el.dataset.k].value);
        }),
      );
    });
  }

  // Nút của người chơi trên máy này -> gửi cho máy chủ phòng
  function act(a) {
    unlockAudio();
    const me = myPlayer();
    if (!me || VS.phase !== me.id) return;
    if (mode.kind === 'client') sendTo(mode.hostId, { k: 'act', a });
    else handleAct(me.id, a);
  }
  $('roll').addEventListener('click', () => act('roll'));
  $('manage').addEventListener('click', () => act('manage'));
  $('skill').addEventListener('click', () => act('skill'));

  // =====================================================================
  // PHẦN LUẬT CHƠI (chỉ chạy trên máy solo / chủ phòng)
  // =====================================================================
  // Gọi một hiệu ứng hiển thị: chạy trên máy này và gửi cho mọi người trong phòng
  function em(n, ...a) {
    if (mode.kind === 'host') sendTo('all', { k: 'v', n, a });
    return V[n](...a);
  }
  const CHANCE = [
    { t: 'Tiến tới Xuất Phát, nhận $200.', v: 200, fx: (p) => moveTo(p, 0) },
    { t: 'Bay tới Nhà Trắng.', v: 30, fx: (p) => moveTo(p, 39) },
    { t: 'Đi tới Cầu Cổng Vàng. Qua Xuất Phát được nhận $200.', v: 40, fx: (p) => moveTo(p, 19) },
    { t: 'Đi tới Space Needle. Qua Xuất Phát được nhận $200.', v: 40, fx: (p) => moveTo(p, 21) },
    { t: 'Lên tàu tại Ga Union Los Angeles.', v: 20, fx: (p) => moveTo(p, 5) },
    { t: 'Đi tới nhà ga gần nhất.', v: 10, fx: (p) => moveTo(p, [5, 15, 25, 35].find((r) => r > p.pos) ?? 5) },
    { t: 'Ngân hàng trả cổ tức cho bạn $50.', v: 50, fx: (p) => gain(p, 50) },
    { t: 'Thẻ RA TÙ MIỄN PHÍ — giữ lại dùng sau.', v: 60, fx: (p) => (p.jailCards++, log(`${nm(p)} giữ thẻ ra tù miễn phí.`)) },
    { t: 'Lùi lại 3 ô.', v: -10, fx: (p) => moveSteps(p, -3) },
    { t: 'Bị FBI bắt! Vào thẳng Alcatraz.', v: -150, fx: (p) => goJail(p) },
    { t: 'Sửa chữa nhà cửa: $25 mỗi nhà, $100 mỗi khách sạn.', v: -60, fx: (p) => payBank(p, repairs(p, 25, 100), 'sửa nhà') },
    { t: 'Phạt quá tốc độ trên Route 66: $15.', v: -15, fx: (p) => payBank(p, 15, 'phạt') },
    { t: 'Được bầu làm Chủ tịch Hội đồng — trả mỗi người chơi $50.', v: -100, fx: (p) => payEach(p, 50) },
    { t: 'Khoản vay xây dựng đáo hạn, nhận $150.', v: 150, fx: (p) => gain(p, 150) },
  ];
  const CHEST = [
    { t: 'Tiến tới Xuất Phát, nhận $200.', v: 200, fx: (p) => moveTo(p, 0) },
    { t: 'Ngân hàng tính nhầm có lợi cho bạn: nhận $200.', v: 200, fx: (p) => gain(p, 200) },
    { t: 'Viện phí: trả $50.', v: -50, fx: (p) => payBank(p, 50, 'viện phí') },
    { t: 'Bán cổ phiếu được $50.', v: 50, fx: (p) => gain(p, 50) },
    { t: 'Thẻ RA TÙ MIỄN PHÍ — giữ lại dùng sau.', v: 60, fx: (p) => (p.jailCards++, log(`${nm(p)} giữ thẻ ra tù miễn phí.`)) },
    { t: 'Trốn thuế bị phát hiện! Vào thẳng Alcatraz.', v: -150, fx: (p) => goJail(p) },
    { t: 'Sinh nhật bạn: mỗi người chơi tặng bạn $10.', v: 30, fx: (p) => collectEach(p, 10) },
    { t: 'Hoàn thuế thu nhập: nhận $20.', v: 20, fx: (p) => gain(p, 20) },
    { t: 'Bảo hiểm nhân thọ đáo hạn: nhận $100.', v: 100, fx: (p) => gain(p, 100) },
    { t: 'Phí bệnh viện: trả $100.', v: -100, fx: (p) => payBank(p, 100, 'viện phí') },
    { t: 'Học phí đại học: trả $50.', v: -50, fx: (p) => payBank(p, 50, 'học phí') },
    { t: 'Phí tư vấn: nhận $25.', v: 25, fx: (p) => gain(p, 25) },
    { t: 'Sửa đường: $40 mỗi nhà, $115 mỗi khách sạn.', v: -80, fx: (p) => payBank(p, repairs(p, 40, 115), 'sửa đường') },
    { t: 'Đoạt giải nhì cuộc thi sắc đẹp: nhận $10.', v: 10, fx: (p) => gain(p, 10) },
    { t: 'Được thừa kế $100.', v: 100, fx: (p) => gain(p, 100) },
  ];
  const decks = { chance: shuffle([...CHANCE]), chest: shuffle([...CHEST]) };
  const draw = (type) => {
    const d = decks[type];
    const c = d.shift();
    d.push(c);
    return c;
  };

  const alive = () => S.players.filter((p) => !p.out);
  const person = (p) => p.ctrl !== 'bot';
  const nm = (p) => `<b style="color:${p.ch.color}">${p.name}</b>`;
  const ownsGroup = (pi, g) => GROUP_TILES[g].every((i) => S.own[i].owner === pi);
  const priceFor = (p, i) => Math.round(TILES[i].price * (p.ch.skill.id === 'deal' ? 0.9 : 1));
  const sellRate = (p) => (p.ch.skill.id === 'gold' ? 1 : 0.5);
  const propsOf = (pi) => S.own.map((o, i) => (o.owner === pi ? i : -1)).filter((i) => i >= 0);
  const assetsOf = (p) =>
    p.money +
    propsOf(p.id).reduce((sum, i) => {
      const o = S.own[i];
      return sum + (o.mortgaged ? TILES[i].price / 2 : TILES[i].price) + (TILES[i].type === 'prop' ? o.houses * HOUSE_COST[TILES[i].group] : 0);
    }, 0);
  const monopolies = (p) => Object.keys(GROUP_TILES).filter((g) => ownsGroup(p.id, g)).length;
  const hotels = (p) => propsOf(p.id).filter((i) => S.own[i].houses === 5).length;

  function rentOf(i, sum = S.lastSum) {
    const t = TILES[i];
    const o = S.own[i];
    if (o.owner < 0 || o.mortgaged) return 0;
    if (t.type === 'prop') return o.houses > 0 ? RENT[i][o.houses] : RENT[i][0] * (ownsGroup(o.owner, t.group) ? 2 : 1);
    const count = (types) => S.own.filter((x, k) => x.owner === o.owner && types.includes(TILES[k].type)).length;
    if (t.type === 'rail') return 25 * 2 ** (count(['rail']) - 1);
    return sum * (count(['power', 'water']) >= 2 ? 10 : 4);
  }

  const log = (html, hi = false) => em('log', html, hi);
  const toast = (html) => em('toast', html);
  const fx = (name) => em('sfx', name);
  function snapshot() {
    return {
      players: S.players.map((p) => ({
        id: p.id, name: p.name, key: p.ch.key, color: p.ch.color, ctrl: p.ctrl, cid: p.cid,
        money: p.money, pos: p.pos, inJail: p.inJail, out: p.out, cd: p.cd, used: p.used, jailCards: p.jailCards,
        assets: assetsOf(p), mono: monopolies(p), hot: hotels(p), props: propsOf(p.id).length,
      })),
      own: S.own, turn: S.turn, round: S.round, maxRounds: S.maxRounds,
    };
  }
  const sync = () => em('snap', snapshot());
  const layout = () => em('layout', S.players.map((p) => [p.pos, p.out]));

  // Hỏi một người chơi: trên máy này, hoặc gửi tới máy của họ
  let askSeq = 0;
  const pending = new Map();
  function askP(p, title, html, buttons, cls = '') {
    if (p.ctrl === 'me') return ask(title, html, buttons, cls);
    const def = buttons.find((b) => !b.disabled)?.value ?? '0';
    if (p.ctrl !== 'remote') return Promise.resolve(def);
    return new Promise((res) => {
      const id = ++askSeq;
      pending.set(id, { res, p, def });
      sendTo(p.cid, { k: 'ask', id, title, html, buttons, cls });
    });
  }

  const tileCard = (i, extra = '') => {
    const t = TILES[i];
    const col = t.type === 'prop' ? GROUPS[t.group] : '#8a93b8';
    const rent = t.type === 'prop' ? `Tiền thuê: ${money(RENT[i][0])} · cả nhóm: ${money(RENT[i][0] * 2)} · 1 nhà: ${money(RENT[i][1])} · khách sạn: ${money(RENT[i][5])}` : t.type === 'rail' ? 'Tiền thuê: $25 / $50 / $100 / $200 theo số ga sở hữu' : t.type === 'power' || t.type === 'water' ? 'Tiền thuê: 4× số xúc xắc (10× nếu có cả 2 công ty)' : '';
    return `<div class="tcard" style="--g:${col}"><div class="tband"></div><div class="tname">${t.name}</div><div class="tsub">${t.sub || ''}</div><div class="trent">${rent}</div>${extra}</div>`;
  };

  async function roll2(p) {
    const a = 1 + Math.floor(Math.random() * 6);
    const b = 1 + Math.floor(Math.random() * 6);
    await em('dice', [a, b], a === b ? 'ĐỔ ĐÔI!' : '');
    S.lastSum = a + b;
    log(`${nm(p)} đổ ${a} + ${b} = <b>${a + b}</b>${a === b ? ' — đổ đôi!' : ''}`);
    await sleep(person(p) ? 900 : 650);
    return [a, b];
  }
  async function roll1(p) {
    const a = 1 + Math.floor(Math.random() * 6);
    await em('dice', [a], a === 6 ? 'THOÁT TÙ!' : 'CẦN 6 ĐỂ THOÁT');
    log(`${nm(p)} đổ 1 hột ở Alcatraz: <b>${a}</b>${a === 6 ? ' — thoát tù!' : ''}`);
    await sleep(1000);
    return a;
  }

  async function moveSteps(p, steps, salary = true) {
    const dir = Math.sign(steps);
    for (let k = 0; k < Math.abs(steps); k++) {
      p.pos = (p.pos + dir + 40) % 40;
      if (dir > 0 && p.pos === 0 && salary) {
        p.money += 200;
        fx('coin');
        log(`${nm(p)} đi qua Xuất Phát, nhận <b>$200</b>.`);
        sync();
      }
      await em('hop', p.id, p.pos, person(p) ? 150 : 120);
    }
    layout();
    await land(p, true);
  }
  async function moveTo(p, target, salary = true) {
    const steps = (target - p.pos + 40) % 40;
    if (steps === 0) return land(p, true);
    return moveSteps(p, steps, salary);
  }
  async function fly(p, target) {
    p.pos = target;
    await em('fly', p.id, target);
    layout();
  }

  function gain(p, v) {
    p.money += v;
    fx('coin');
    log(`${nm(p)} nhận <b>${money(v)}</b>.`);
    sync();
  }
  const repairs = (p, h, hotel) => propsOf(p.id).reduce((s, i) => s + (S.own[i].houses === 5 ? hotel : S.own[i].houses * h), 0);
  async function payBank(p, v, why) {
    if (v <= 0) return;
    p.money -= v;
    log(`${nm(p)} trả <b>${money(v)}</b> ${why}.`);
    sync();
    await settle(p, null);
  }
  async function payTo(p, q, v, why = '') {
    if (v > 0) fx('pay');
    p.money -= v;
    q.money += v;
    log(`${nm(p)} trả <b>${money(v)}</b> ${why} cho ${nm(q)}.`, v >= 300);
    sync();
    await settle(p, q);
  }
  async function payEach(p, v) {
    for (const q of alive()) if (q !== p) await payTo(p, q, v);
  }
  async function collectEach(p, v) {
    for (const q of alive()) if (q !== p && !p.out) await payTo(q, p, v, 'tặng sinh nhật');
  }

  async function settle(p, creditor) {
    if (p.money >= 0 || p.out) return;
    while (p.money < 0) {
      const withHouse = propsOf(p.id).filter((i) => S.own[i].houses > 0).sort((a, b) => S.own[b].houses - S.own[a].houses);
      if (withHouse.length) {
        sellHouse(p, withHouse[0], true);
        continue;
      }
      const free = propsOf(p.id).filter((i) => !S.own[i].mortgaged).sort((a, b) => TILES[a].price - TILES[b].price);
      if (free.length) {
        mortgage(p, free[0], true);
        continue;
      }
      break;
    }
    if (p.money >= 0) return sync();
    p.out = true;
    fx('bust');
    log(`💥 ${nm(p)} PHÁ SẢN!${creditor ? ` Tài sản về tay ${nm(creditor)}.` : ''}`, true);
    for (const i of propsOf(p.id)) {
      S.own[i].houses = 0;
      if (creditor) S.own[i].owner = creditor.id;
      else Object.assign(S.own[i], { owner: -1, mortgaged: false });
    }
    if (creditor) creditor.money += p.money;
    p.money = 0;
    layout();
    sync();
  }

  const groupHouses = (g) => GROUP_TILES[g].map((i) => S.own[i].houses);
  function canBuild(p, i) {
    const t = TILES[i];
    const o = S.own[i];
    if (t.type !== 'prop' || o.owner !== p.id || o.houses >= 5 || !ownsGroup(p.id, t.group)) return false;
    if (GROUP_TILES[t.group].some((k) => S.own[k].mortgaged)) return false;
    return o.houses <= Math.min(...groupHouses(t.group)) && p.money >= HOUSE_COST[t.group];
  }
  const canSell = (p, i) => TILES[i].type === 'prop' && S.own[i].owner === p.id && S.own[i].houses > 0 && S.own[i].houses >= Math.max(...groupHouses(TILES[i].group));
  const canMortgage = (p, i) => S.own[i].owner === p.id && !S.own[i].mortgaged && (TILES[i].type !== 'prop' || groupHouses(TILES[i].group).every((h) => h === 0));
  function build(p, i) {
    const c = HOUSE_COST[TILES[i].group];
    p.money -= c;
    S.own[i].houses++;
    log(`${nm(p)} xây ${S.own[i].houses === 5 ? 'KHÁCH SẠN' : 'nhà'} ở ${TILES[i].name} (−${money(c)}).`);
    fx('build');
    sync();
  }
  function sellHouse(p, i, auto = false) {
    const v = Math.round(HOUSE_COST[TILES[i].group] * sellRate(p));
    S.own[i].houses--;
    p.money += v;
    log(`${nm(p)} ${auto ? 'phải ' : ''}bán 1 nhà ở ${TILES[i].name} được ${money(v)}${p.ch.skill.id === 'gold' ? ' 💎' : ''}.`);
  }
  function mortgage(p, i, auto = false) {
    const v = Math.round(TILES[i].price * sellRate(p));
    S.own[i].mortgaged = true;
    p.money += v;
    log(`${nm(p)} ${auto ? 'phải ' : ''}cầm cố ${TILES[i].name} lấy ${money(v)}${p.ch.skill.id === 'gold' ? ' 💎' : ''}.`);
  }
  const unmortgageCost = (i) => Math.round(TILES[i].price * 0.55);
  function unmortgage(p, i) {
    const v = unmortgageCost(i);
    p.money -= v;
    S.own[i].mortgaged = false;
    log(`${nm(p)} chuộc lại ${TILES[i].name} (−${money(v)}).`);
  }

  async function land(p) {
    const i = p.pos;
    const t = TILES[i];
    if (BUYABLE.has(t.type)) {
      const o = S.own[i];
      if (o.owner < 0) return offerBuy(p, i);
      if (o.owner === p.id || o.mortgaged || S.players[o.owner].out) return;
      let r = rentOf(i);
      const owner = S.players[o.owner];
      const ci = S.curses.findIndex((c) => c.by === owner.id && c.target === p.id);
      if (ci >= 0) {
        r *= 2;
        S.curses.splice(ci, 1);
        log(`🔥 Bếp Địa Ngục! ${nm(p)} phải trả gấp đôi.`, true);
      }
      return payTo(p, owner, r, `tiền thuê ${t.name}`);
    }
    if (t.type === 'tax') return payBank(p, t.price, t.name.toLowerCase());
    if (t.type === 'gojail') return goJail(p);
    if (t.type === 'chance' || t.type === 'chest') return drawCard(p, t.type);
  }

  async function offerBuy(p, i) {
    const price = priceFor(p, i);
    const t = TILES[i];
    if (person(p)) {
      const deal = price < t.price ? `<div class="deal">Bậc Thầy Thương Vụ: giảm còn <b>${money(price)}</b> (giá gốc ${money(t.price)})</div>` : '';
      const ok = await askP(p, 'MUA ĐẤT?', tileCard(i, deal) + `<p class="mny">Bạn có ${money(p.money)}</p>`, [
        { label: `MUA ${money(price)}`, value: true, primary: true, disabled: p.money < price },
        { label: 'BỎ QUA', value: false },
      ]);
      if (!ok || p.money < price) return log(`${nm(p)} bỏ qua ${t.name}.`);
    } else {
      const reserve = 120 + (S.turnCount > 30 ? 100 : 0);
      if (p.money - price < reserve) return log(`${nm(p)} không mua ${t.name}.`);
      await sleep(300);
    }
    p.money -= price;
    S.own[i].owner = p.id;
    fx('buy');
    log(`${nm(p)} mua <b>${t.name}</b> giá ${money(price)}${price < t.price ? ' (Bậc Thầy Thương Vụ −10%)' : ''}.`);
    sync();
  }

  async function drawCard(p, type) {
    fx('card');
    const label = type === 'chance' ? 'CƠ HỘI' : 'KHÍ VẬN';
    let card;
    if (p.ch.skill.id === 'data') {
      const two = [draw(type), draw(type)];
      if (person(p)) {
        const k = await askP(p, `${label} · THU THẬP DỮ LIỆU`, `<p>Bạn được xem 2 lá, chọn giữ 1:</p><div class="cards2">${two.map((c, k) => `<button class="card2" data-pick="${k}">${c.t}</button>`).join('')}</div>`, []);
        card = two[+k] || two[0];
      } else card = two[0].v >= two[1].v ? two[0] : two[1];
      log(`👍 ${nm(p)} xem 2 lá ${label}, giữ: “${card.t}”`);
    } else {
      card = draw(type);
      log(`${nm(p)} bốc ${label}: “${card.t}”`);
    }
    if (person(p) && p.ch.skill.id !== 'data') await askP(p, label, `<div class="ccard ${type}">${card.t}</div>`, [{ label: 'OK', value: 1, primary: true }]);
    else if (!person(p)) await sleep(600);
    await card.fx(p);
  }

  async function goJail(p) {
    p.inJail = true;
    p.jailTries = 0;
    fx('jail');
    log(`🚔 ${nm(p)} bị đưa vào Alcatraz!`, true);
    await fly(p, JAIL);
    sync();
  }

  const ready = (p) => (p.ch.skill.kind === 'once' ? !p.used : p.ch.skill.kind === 'active' && p.cd === 0);
  function use(p) {
    fx('skill');
    if (p.ch.skill.kind === 'once') p.used = true;
    else p.cd = p.ch.skill.cd + 1; // +1 vì cuối lượt này sẽ trừ 1
    sync();
  }
  function landCost(p, i) {
    const t = TILES[i];
    const o = S.own[i];
    if (BUYABLE.has(t.type)) {
      if (o.owner < 0) return p.money - priceFor(p, i) > 150 ? -40 : 0;
      if (o.owner === p.id || o.mortgaged) return 0;
      return rentOf(i) * (S.curses.some((c) => c.by === o.owner && c.target === p.id) ? 2 : 1);
    }
    if (t.type === 'tax') return t.price;
    if (t.type === 'gojail') return 150;
    return 0;
  }
  async function starship(p) {
    let target;
    if (person(p)) {
      const html = `<div class="tgrid">${TILES.map((t, i) => `<button data-pick="${i}" style="--g:${t.type === 'prop' ? GROUPS[t.group] : '#59607e'}" ${i === p.pos ? 'disabled' : ''}>${t.name}<small>${S.own[i].owner >= 0 ? '● ' + S.players[S.own[i].owner].name : t.price ? money(t.price) : ''}</small></button>`).join('')}</div>`;
      const v = await askP(p, '🚀 PHÓNG STARSHIP — chọn ô đến', html, [{ label: 'HUỶ', value: null }], 'wide');
      if (v === null || v === undefined) return false;
      target = +v;
    } else target = p._target;
    use(p);
    log(`🚀 ${nm(p)} phóng Starship tới <b>${TILES[target].name}</b>!`, true);
    await fly(p, target);
    await land(p);
    return true;
  }
  async function hellKitchen(p) {
    const opp = alive().filter((q) => q !== p);
    let target;
    if (person(p)) {
      const v = await askP(p, '🔥 BẾP ĐỊA NGỤC — chọn đối thủ', `<div class="opps">${opp.map((q) => `<button data-pick="${q.id}" style="--c:${q.ch.color}"><img src="/nhan-vat/${q.ch.key}.webp" alt="">${q.name}<small>${money(q.money)}</small></button>`).join('')}</div>`, [{ label: 'HUỶ', value: null }]);
      if (v === null || v === undefined) return;
      target = +v;
    } else target = opp.sort((a, b) => b.money - a.money)[0].id;
    use(p);
    S.curses.push({ by: p.id, target });
    log(`🔥 ${nm(p)} dùng Bếp Địa Ngục lên ${nm(S.players[target])}: lần tới vào đất của ${p.name} phải trả gấp đôi!`, true);
  }

  function botPlan(p) {
    p._target = null;
    if (p.ch.skill.id === 'starship' && ready(p) && S.turnCount >= 2) {
      const cand = TILES.map((_, i) => i).filter((i) => BUYABLE.has(TILES[i].type) && S.own[i].owner < 0 && p.money - priceFor(p, i) > 200);
      const best = cand.sort((a, b) => {
        const sa = TILES[a].group && GROUP_TILES[TILES[a].group].some((k) => S.own[k].owner === p.id) ? 1000 : 0;
        const sb = TILES[b].group && GROUP_TILES[TILES[b].group].some((k) => S.own[k].owner === p.id) ? 1000 : 0;
        return sb + TILES[b].price - (sa + TILES[a].price);
      })[0];
      if (best !== undefined && (Math.random() < 0.35 || TILES[best].price >= 280)) p._target = best;
    }
  }
  async function botBuild(p) {
    let did = true;
    while (did) {
      did = false;
      for (const i of propsOf(p.id)) {
        if (S.own[i].mortgaged && p.money > unmortgageCost(i) + 400) {
          unmortgage(p, i);
          sync();
          did = true;
        }
        if (canBuild(p, i) && p.money - HOUSE_COST[TILES[i].group] > 250) {
          build(p, i);
          did = true;
          await sleep(150);
        }
      }
    }
  }

  async function manage(p) {
    for (;;) {
      const mine = propsOf(p.id);
      if (!mine.length) return askP(p, 'QUẢN LÝ ĐẤT', '<p>Bạn chưa sở hữu ô đất nào.</p>', [{ label: 'ĐÓNG', value: 0, primary: true }]);
      const rows = mine
        .map((i) => {
          const t = TILES[i];
          const o = S.own[i];
          const col = t.type === 'prop' ? GROUPS[t.group] : '#59607e';
          const lvl = o.houses === 5 ? '🏨' : '🏠'.repeat(o.houses);
          const b = [];
          if (canBuild(p, i)) b.push(`<button data-pick="b${i}">+ Xây ${money(HOUSE_COST[t.group])}</button>`);
          if (canSell(p, i)) b.push(`<button data-pick="s${i}">− Bán +${money(HOUSE_COST[t.group] * sellRate(p))}</button>`);
          if (canMortgage(p, i)) b.push(`<button data-pick="m${i}">Cầm cố +${money(t.price * sellRate(p))}</button>`);
          if (o.mortgaged) b.push(`<button data-pick="u${i}" ${p.money < unmortgageCost(i) ? 'disabled' : ''}>Chuộc −${money(unmortgageCost(i))}</button>`);
          return `<div class="mrow ${o.mortgaged ? 'mort' : ''}" style="--g:${col}"><span class="mn">${t.name}${o.mortgaged ? ' <i>(cầm cố)</i>' : ''} ${lvl}</span><span class="mb">${b.join('')}</span></div>`;
        })
        .join('');
      const v = await askP(p, `QUẢN LÝ ĐẤT · ${money(p.money)}`, `<div class="mlist">${rows}</div><p class="hint">Xây nhà khi sở hữu đủ cả nhóm màu, xây đều từng ô.</p>`, [{ label: 'XONG', value: null, primary: true }], 'wide');
      if (v === null || v === undefined || p.out) return;
      const i = +v.slice(1);
      // kiểm tra lại trên máy chủ phòng trước khi làm
      const ok = { b: canBuild, s: canSell, m: canMortgage, u: (pp, k) => S.own[k].owner === pp.id && S.own[k].mortgaged && pp.money >= unmortgageCost(k) }[v[0]];
      if (!ok || !ok(p, i)) continue;
      ({ b: () => build(p, i), s: () => sellHouse(p, i), m: () => mortgage(p, i), u: () => unmortgage(p, i) })[v[0]]();
      sync();
    }
  }

  // ---------- Pha trước khi đổ (người chơi bấm Đổ / Đất / Kỹ năng) ----------
  const pre = { pid: -1, resolve: null, busy: false };
  function waitPre(p) {
    pre.pid = p.id;
    em('phase', p.id);
    return new Promise((res) => (pre.resolve = res)).finally(() => {
      pre.pid = -1;
      pre.resolve = null;
      em('phase', -1);
    });
  }
  async function handleAct(pid, a) {
    const p = S.players[pid];
    if (!p || pre.pid !== pid || !pre.resolve || pre.busy) return;
    if (a === 'roll') return pre.resolve('roll');
    pre.busy = true;
    try {
      if (a === 'manage') await manage(p);
      if (a === 'skill' && ready(p) && !p.inJail) {
        if (p.ch.skill.id === 'starship') {
          if (await starship(p)) pre.resolve?.('starship');
        } else if (p.ch.skill.id === 'hell') await hellKitchen(p);
      }
    } finally {
      pre.busy = false;
    }
  }

  async function jailTurn(p) {
    if (p.ch.skill.id === 'muscle') {
      p.inJail = false;
      log(`💪 Cơ Bắp Thép! ${nm(p)} phá cửa Alcatraz bước ra.`, true);
      sync();
      return true;
    }
    let choice;
    if (person(p)) {
      choice = await askP(p, 'ALCATRAZ', `<p>Bạn đang ở tù (lần thử ${p.jailTries + 1}/3). Chọn cách ra:</p>`, [
        { label: '🎲 ĐỔ 1 HỘT (cần 6)', value: 'roll', primary: true },
        { label: 'TRẢ $50', value: 'pay', disabled: p.money < 50 },
        { label: `DÙNG THẺ (${p.jailCards})`, value: 'card', disabled: !p.jailCards },
      ]);
    } else choice = p.jailCards ? 'card' : p.money > 600 ? 'pay' : 'roll';
    if (choice === 'card' && p.jailCards) {
      p.jailCards--;
      p.inJail = false;
      log(`${nm(p)} dùng thẻ ra tù miễn phí.`);
      return true;
    }
    if (choice === 'pay') {
      p.inJail = false;
      await payBank(p, 50, 'tiền bảo lãnh');
      return !p.out;
    }
    const v = await roll1(p);
    if (v === 6) {
      p.inJail = false;
      return true;
    }
    p.jailTries++;
    if (p.jailTries >= 3) {
      p.inJail = false;
      log(`${nm(p)} hết 3 lần thử, phải trả $50 để ra tù.`);
      await payBank(p, 50, 'tiền bảo lãnh');
      return !p.out;
    }
    return false;
  }

  async function takeTurn(p) {
    sync();
    em('active', p.id);
    if (!person(p)) await sleep(450);
    if (person(p)) {
      if (p.inJail && !(await jailTurn(p))) return;
      const a = await waitPre(p);
      if (a === 'starship' || p.out) return;
    } else {
      botPlan(p);
      if (p.ch.skill.id === 'hell' && ready(p) && propsOf(p.id).length >= 2) await hellKitchen(p);
      if (p.inJail && !(await jailTurn(p))) return;
      if (p._target != null) return void (await starship(p));
    }
    let doubles = 0;
    for (;;) {
      let [a, b] = await roll2(p);
      if (p.ch.skill.id === 'reroll' && ready(p)) {
        const dest = (p.pos + a + b) % 40;
        const want = person(p)
          ? await askP(p, 'YES WE CAN', `<p>Bạn đổ được <b>${a + b}</b>, sẽ tới <b>${TILES[dest].name}</b>.</p><p>Dùng kỹ năng để đổ lại?</p>`, [
              { label: 'ĐI LUÔN', value: false, primary: true },
              { label: '🎤 ĐỔ LẠI', value: true },
            ])
          : landCost(p, dest) >= Math.max(120, p.money * 0.2);
        if (want) {
          use(p);
          log(`🎤 Yes We Can! ${nm(p)} đổ lại.`, true);
          [a, b] = await roll2(p);
        }
      }
      if (a === b) doubles++;
      if (doubles === 3) {
        log(`${nm(p)} đổ đôi 3 lần liền — vào tù!`, true);
        await goJail(p);
        return;
      }
      let steps = a + b;
      if (p.ch.skill.id === 'moonwalk' && ready(p)) {
        const fwd = (p.pos + steps) % 40;
        const back = (p.pos - steps + 40) % 40;
        const want = person(p)
          ? await askP(p, 'MOONWALK', `<p>Đi tới: <b>${TILES[fwd].name}</b><br>Đi lùi: <b>${TILES[back].name}</b></p>`, [
              { label: 'ĐI TỚI ▶', value: false, primary: true },
              { label: '◀ MOONWALK', value: true },
            ])
          : landCost(p, back) + 30 < landCost(p, fwd);
        if (want) {
          use(p);
          steps = -steps;
          log(`🕺 Moonwalk! ${nm(p)} lướt lùi ${-steps} ô.`, true);
        }
      }
      await moveSteps(p, steps);
      if (p.out || p.inJail || S.over) return;
      if (a !== b) return;
      log(`${nm(p)} được đổ thêm lượt.`);
    }
  }

  async function loop() {
    while (!S.over) {
      const p = S.players[S.turn];
      if (!p.out) {
        await takeTurn(p);
        if (!p.out) {
          if (!person(p)) await botBuild(p);
          if (p.ch.skill.kind === 'active' && p.cd > 0) p.cd--;
        }
        S.turnCount++;
      }
      let w = checkWin();
      if (w) return victory(...w);
      const prev = S.turn;
      do S.turn = (S.turn + 1) % S.players.length;
      while (S.players[S.turn].out);
      if (S.turn <= prev) {
        S.round++;
        if (S.round <= S.maxRounds) log(`— Vòng ${S.round} / ${S.maxRounds} —`);
        if (S.round === S.maxRounds) toast(`⏳ VÒNG CUỐI! Hết vòng này, ai giàu nhất sẽ thắng.`);
        w = checkWin();
        if (w) return victory(...w);
      }
      sync();
      await sleep(250);
    }
  }

  function checkWin() {
    for (const p of alive()) {
      const m = monopolies(p);
      const h = hotels(p);
      if (m >= 3) return [p, 'Độc quyền 3 nhóm màu'];
      if (h >= 4) return [p, 'Xây đủ 4 khách sạn'];
      if (m === 2 && !p.warnM) {
        p.warnM = true;
        toast(`⚠️ ${p.name} đã có 2 nhóm màu — thêm 1 nhóm nữa là THẮNG!`);
      }
      if (h === 3 && !p.warnH) {
        p.warnH = true;
        toast(`⚠️ ${p.name} đã có 3 khách sạn — thêm 1 nữa là THẮNG!`);
      }
    }
    const left = alive();
    if (left.length <= 1) return [left[0], 'Người duy nhất không phá sản'];
    if (S.round > S.maxRounds) {
      S.round = S.maxRounds;
      return [[...left].sort((a, b) => assetsOf(b) - assetsOf(a))[0], `Hết ${S.maxRounds} vòng — tổng tài sản lớn nhất`];
    }
    return null;
  }

  function victory(p, reason) {
    S.over = true;
    sync();
    log(`🏆 ${nm(p)} THẮNG CUỘC! (${reason})`, true);
    const rank = [...S.players]
      .sort((a, b) => (b.out ? -1 : assetsOf(b)) - (a.out ? -1 : assetsOf(a)))
      .map((q) => ({ id: q.id, name: q.name, key: q.ch.key, color: q.ch.color, out: q.out, assets: assetsOf(q) }));
    em('victory', { winner: p.id, reason, rank });
  }

  // Một người rời phòng giữa ván: bot chơi thay
  function playerGone(cid) {
    const p = S.players.find((q) => q.cid === cid && q.ctrl === 'remote');
    if (!p) return;
    p.ctrl = 'bot';
    log(`📴 ${nm(p)} đã rời phòng — bot chơi thay.`, true);
    for (const [id, a] of pending) if (a.p === p) (pending.delete(id), a.res(a.def));
    if (pre.pid === p.id && pre.resolve) pre.resolve('roll');
    sync();
  }

  // ---------- Bắt đầu ván ----------
  function begin(seats, rounds) {
    S.maxRounds = rounds;
    S.players = seats.map((s) => ({
      id: s.id, name: s.name, ch: charOf(s.key), ctrl: s.ctrl, cid: s.cid ?? null,
      money: START_MONEY, pos: 0, inJail: false, jailTries: 0, jailCards: 0, out: false, cd: 0, used: false,
    }));
    em('setup', seats);
    const people = seats.filter((s) => s.ctrl !== 'bot').length;
    log(`Ván mới: ${seats.length} người chơi (${people} người thật), ${rounds} vòng, mỗi người ${money(START_MONEY)}.`, true);
    sync();
    loop();
  }

  // Chơi với bot trên máy này
  function startSolo(myChar, n, rounds, name) {
    mode.kind = 'solo';
    const others = shuffle(CHARS.filter((c) => c !== myChar)).slice(0, n - 1);
    const seats = [myChar, ...others].map((ch, id) => ({
      id, key: ch.key, ctrl: id === 0 && !AUTO ? 'me' : 'bot', name: id === 0 && !AUTO ? name || 'Bạn' : ch.name,
    }));
    begin(seats, rounds);
  }

  // Ô chat trong phòng (chỉ khi chơi online)
  function setupChat(room, you) {
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const tabs = document.querySelectorAll('[data-lt]');
    const chat = $('chat');
    const list = $('chat-list');
    const badge = $('chat-badge');
    let unread = 0;
    let tab = 'log';
    const chatTab = document.querySelector('[data-lt=chat]');
    const peek = document.createElement('div');
    peek.id = 'chat-peek';
    $('log').append(peek);
    let peekT = 0;
    peek.addEventListener('click', () => show('chat'));
    const show = (t) => {
      tab = t;
      tabs.forEach((b) => b.classList.toggle('on', b.dataset.lt === t));
      $('log-list').hidden = t !== 'log';
      chat.hidden = t !== 'chat';
      if (t === 'chat') {
        unread = 0;
        badge.hidden = true;
        chatTab.classList.remove('ping');
        peek.classList.remove('show');
        list.scrollTop = list.scrollHeight;
        $('chat-input').focus();
      }
    };
    tabs.forEach((b) => {
      b.hidden = false;
      b.addEventListener('click', () => (sfx.click(), show(b.dataset.lt)));
    });
    const nameOf = (cid) => room.members.find((m) => m.id === cid)?.name || 'Ai đó';
    const colorOf = (cid) => VS.snap?.players.find((p) => p.cid === cid)?.color || '#9fb0ff';
    function add(cid, text) {
      const li = document.createElement('li');
      const mine = cid === you;
      li.className = mine ? 'me' : '';
      li.innerHTML = `<b style="color:${colorOf(cid)}">${mine ? 'Bạn' : esc(nameOf(cid))}</b><span>${esc(text)}</span>`;
      list.append(li);
      while (list.children.length > 120) list.firstChild.remove();
      list.scrollTop = list.scrollHeight;
      if (!mine && tab !== 'chat') {
        unread++;
        badge.textContent = unread > 9 ? '9+' : unread;
        badge.hidden = false;
        sfx.chat();
        // thẻ CHAT nhấp nháy + bong bóng xem trước tin nhắn, bấm để mở
        chatTab.classList.add('ping');
        peek.innerHTML = `<b style="color:${colorOf(cid)}">💬 ${esc(nameOf(cid))}</b><span>${esc(text)}</span><i>Bấm để xem chat</i>`;
        peek.classList.remove('show');
        void peek.offsetWidth;
        peek.classList.add('show');
        clearTimeout(peekT);
        peekT = setTimeout(() => peek.classList.remove('show'), 5000);
      }
    }
    let last = 0;
    $('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('chat-input');
      const text = inp.value.trim().slice(0, 200);
      if (!text || performance.now() - last < 400) return;
      last = performance.now();
      inp.value = '';
      sendTo('all', { k: 'chat', text });
      add(you, text);
    });
    // phím tắt: Enter để mở chat khi chưa gõ gì
    addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && tab !== 'chat' && document.activeElement === document.body) show('chat');
    });
    return add;
  }

  // Chơi online: máy chủ phòng chia nhân vật, mọi người lật thẻ, rồi vào ván
  function startNet(room, you) {
    const addChat = setupChat(room, you);
    const isHost = room.host === you;
    mode.kind = isHost ? 'host' : 'client';
    document.body.classList.add('net');
    mode.myCid = you;
    mode.hostId = room.host;
    let revealed = new Set();
    let seats = null;
    let started = false;
    const tryBegin = () => {
      if (started || !seats) return;
      const waiting = seats.filter((s) => s.ctrl === 'remote' && !revealed.has(s.cid));
      if (waiting.length) return;
      started = true;
      seats.forEach((s) => s.cid === you && (s.ctrl = 'me'));
      begin(seats.map((s) => ({ ...s })), room.cfg.rounds);
    };
    onNet((m) => {
      if (m.t === 'closed' || m.t === 'disconnected') {
        if (!isHost || m.t === 'disconnected') ctx.onNetLost(m.t === 'closed' ? m.reason : 'Mất kết nối tới máy chủ phòng chơi.');
        return;
      }
      if (m.t === 'gone' && isHost) {
        if (!started && seats) {
          // người chưa lật thẻ thì cho bot thay
          const s = seats.find((x) => x.cid === m.id);
          if (s) Object.assign(s, { ctrl: 'bot', name: charOf(s.key).name, cid: null });
          tryBegin();
        } else playerGone(m.id);
        return;
      }
      if (m.t !== 'msg') return;
      const d = m.data;
      if (d.k === 'chat') return void (typeof d.text === 'string' && addChat(m.from, d.text.slice(0, 200)));
      if (isHost) {
        if (d.k === 'revealed') (revealed.add(m.from), tryBegin());
        else if (d.k === 'ans') {
          const a = pending.get(d.id);
          if (a && a.p.cid === m.from) (pending.delete(d.id), a.res(d.v));
        } else if (d.k === 'act') {
          const p = S.players.find((q) => q.cid === m.from && q.ctrl === 'remote');
          if (p) handleAct(p.id, d.a);
        }
        return;
      }
      if (m.from !== mode.hostId) return;
      if (d.k === 'reveal') {
        const mine = d.seats.find((s) => s.cid === you);
        showReveal({ ch: charOf(mine.key) }).then(() => sendTo(mode.hostId, { k: 'revealed' }));
      } else if (d.k === 'v' && V[d.n]) V[d.n](...d.a);
      else if (d.k === 'ask') ask(d.title, d.html, d.buttons, d.cls).then((v) => sendTo(mode.hostId, { k: 'ans', id: d.id, v }));
    });
    if (isHost) {
      const chars = shuffle([...CHARS]);
      const people = room.members;
      seats = [
        ...people.map((mb, k) => ({ id: k, key: chars[k].key, name: mb.name, ctrl: 'remote', cid: mb.id })),
        ...Array.from({ length: room.cfg.bots }, (_, j) => {
          const ch = chars[people.length + j];
          return { id: people.length + j, key: ch.key, name: ch.name, ctrl: 'bot', cid: null };
        }),
      ];
      sendTo('all', { k: 'reveal', seats });
      showReveal({ ch: charOf(seats[0].key) }).then(() => (revealed.add(you), tryBegin()));
      // ai lật thẻ quá lâu (60 giây) thì vẫn vào ván
      setTimeout(() => {
        seats.forEach((s) => revealed.add(s.cid));
        tryBegin();
      }, 60000);
    }
  }

  return {
    startSolo,
    startNet,
    showDice,
    get pawns() {
      return Object.values(VS.pawns);
    },
    get flags() {
      return ownerMarks.filter((m) => m && m.visible);
    },
    get mode() {
      return mode.kind;
    },
    state: S,
  };
}

// ---------- Màn lật thẻ nhân vật ----------
// solo: có chọn số người & số vòng. Online: chỉ lật thẻ rồi chờ mọi người.
export function showReveal({ ch, solo = false }) {
  return new Promise((resolve) => {
    const ov = $('reveal');
    let n = 4;
    let rounds = 30;
    const sk = ch.skill;
    const kindTxt = sk.kind === 'passive' ? 'Bị động' : sk.kind === 'once' ? '1 lần mỗi ván' : `Chủ động · chờ ${sk.cd} lượt`;
    ov.innerHTML = `
      <div class="rv-title">LẬT THẺ NHÂN VẬT</div>
      <div class="rv-sub">Nhân vật của bạn được chọn ngẫu nhiên</div>
      <div class="flip"><div class="flip-in">
        <div class="face back">${FLAG}<div class="bk-hint">BẤM ĐỂ LẬT</div></div>
        <div class="face front" style="--c:${ch.color}">
          <div class="fimg"><img src="/nhan-vat/${ch.key}.webp" alt=""></div>
          <div class="finfo"><div class="fname">${ch.name}</div><div class="frole">${ch.role}</div>
          <div class="fskill"><b>⚡ ${sk.name}</b><p>${sk.desc}</p><span class="tag2 ${sk.kind}">${kindTxt}</span></div></div>
        </div>
      </div></div>
      <div class="rv-ctrl">
        ${
          solo
            ? `<div class="rv-n">SỐ NGƯỜI CHƠI <span>${[2, 3, 4, 5, 6, 7, 8].map((k) => `<button data-n="${k}" class="${k === n ? 'on' : ''}">${k}</button>`).join('')}</span></div>
        <div class="rv-n">SỐ VÒNG <span>${[20, 30, 50].map((k) => `<button data-r="${k}" class="wide ${k === rounds ? 'on' : ''}">${k}</button>`).join('')}</span></div>`
            : ''
        }
        <button class="rv-go" disabled>VÀO VÁN ▶</button>
        <div class="rv-wait" hidden>Đang chờ mọi người lật thẻ…</div>
      </div>`;
    ov.classList.add('show');
    const flip = ov.querySelector('.flip');
    const go = ov.querySelector('.rv-go');
    flip.addEventListener('click', () => {
      if (flip.classList.contains('spin')) return;
      unlockAudio();
      sfx.flip();
      flip.classList.add('spin');
      setTimeout(() => {
        flip.classList.add('done');
        go.disabled = false;
      }, 1500);
    });
    ov.querySelectorAll('[data-n]').forEach((b) =>
      b.addEventListener('click', () => {
        n = +b.dataset.n;
        ov.querySelectorAll('[data-n]').forEach((x) => x.classList.toggle('on', x === b));
      }),
    );
    ov.querySelectorAll('[data-r]').forEach((b) =>
      b.addEventListener('click', () => {
        rounds = +b.dataset.r;
        ov.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('on', x === b));
      }),
    );
    go.addEventListener('click', () => {
      if (solo) {
        ov.classList.remove('show');
        setTimeout(() => (ov.innerHTML = ''), 500);
      } else {
        go.hidden = true;
        ov.querySelector('.rv-wait').hidden = false;
      }
      resolve({ char: ch, n, rounds });
    });
  });
}

// Chơi với bot: nhân vật ngẫu nhiên
export function revealIntro() {
  const pick = CHARS[Math.floor(Math.random() * CHARS.length)];
  if (AUTO) return Promise.resolve({ char: pick, n: 8, rounds: 50 });
  return showReveal({ ch: pick, solo: true });
}

// ---------- Bảng luật chơi ----------
export function setupRules() {
  const box = $('rules');
  const kindTxt = (sk) => (sk.kind === 'passive' ? 'Bị động · luôn có hiệu lực' : sk.kind === 'once' ? 'Dùng 1 lần mỗi ván' : `Chủ động · dùng xong chờ ${sk.cd} lượt`);
  box.querySelector('[data-rp="luat"]').innerHTML = `
    <section><h4>🎯 Mục tiêu</h4><p>Mua đất, xây nhà, thu tiền thuê để trở thành <b>American Billionaire</b>. Mỗi người bắt đầu với <b>$1,500</b>, chơi 2–8 người.</p></section>
    <section><h4>🏆 4 cách thắng — đạt 1 điều kiện là ván kết thúc</h4><ul>
      <li><b>Độc quyền 3 nhóm màu:</b> sở hữu trọn 3 nhóm màu bất kỳ.</li>
      <li><b>4 khách sạn:</b> xây đủ 4 khách sạn. Khi có 3 khách sạn, vòng sáng cảnh báo hiện dưới chân chúng.</li>
      <li><b>Hết số vòng</b> (20 / 30 / 50, chọn lúc vào ván): ai có <b>tổng tài sản</b> lớn nhất thắng. Tổng tài sản = tiền mặt + giá đất (đất cầm cố tính nửa giá) + giá nhà.</li>
      <li><b>Người sống sót:</b> tất cả đối thủ đều phá sản.</li>
    </ul><p>Một vòng tính khi tất cả người chơi đã đi xong lượt.</p></section>
    <section><h4>🎲 Lượt đi</h4><ul>
      <li>Đổ 2 xúc xắc, đi theo tổng điểm.</li>
      <li><b>Đổ đôi</b> (2 mặt giống nhau) được đổ thêm lượt. Đổ đôi <b>3 lần liền</b> thì vào tù.</li>
      <li>Đi qua hoặc dừng ở <b>Xuất Phát</b>: nhận $200.</li>
    </ul></section>
    <section><h4>🏠 Đất, nhà ga, công ty</h4><ul>
      <li>Dừng ở ô chưa có chủ: được quyền mua theo giá ghi trên ô.</li>
      <li>Dừng ở ô của người khác: trả tiền thuê cho chủ.</li>
      <li>Sở hữu <b>đủ cả nhóm màu</b>: tiền thuê đất trống tăng gấp đôi và được xây nhà.</li>
      <li>Nhà ga: $25 / $50 / $100 / $200 tùy số ga bạn có.</li>
      <li>Công ty (Đập Hoover, Hồ Tahoe): 4× số xúc xắc, có cả 2 công ty thì 10×.</li>
    </ul></section>
    <section><h4>🏗️ Xây nhà &amp; khách sạn</h4><ul>
      <li>Bấm nút <b>🏠 ĐẤT</b> trước khi đổ xúc xắc để xây, bán nhà hoặc cầm cố.</li>
      <li>Phải xây <b>đều</b> các ô trong nhóm. Tối đa 4 nhà, rồi nâng lên <b>khách sạn</b>.</li>
      <li>Bán nhà, cầm cố đất: ngân hàng trả 50% giá. Chuộc lại đất: trả 55% giá.</li>
      <li>Đất đang cầm cố không thu được tiền thuê.</li>
    </ul></section>
    <section><h4>🃏 Cơ Hội &amp; Khí Vận</h4><p>Dừng ở ô này thì bốc 1 thẻ: có thể được tiền, mất tiền, bay tới ô khác, vào tù hoặc nhận thẻ <b>Ra Tù Miễn Phí</b>.</p></section>
    <section><h4>🚔 Nhà tù Alcatraz</h4><ul>
      <li>Vào tù khi dừng ở ô <b>Vào Tù</b>, bốc phải thẻ vào tù, hoặc đổ đôi 3 lần.</li>
      <li>Muốn ra: <b>đổ 1 hột ra 6</b>, hoặc trả $50, hoặc dùng thẻ Ra Tù Miễn Phí.</li>
      <li>Đổ trượt 3 lượt thì bắt buộc trả $50 để ra.</li>
      <li>Dừng ở Alcatraz bình thường chỉ là đi thăm tù.</li>
    </ul></section>
    <section><h4>💸 Thuế &amp; phá sản</h4><ul>
      <li>Thuế Thu Nhập $200, Thuế Xa Xỉ $100. Bãi Đỗ Xe: nghỉ miễn phí.</li>
      <li>Thiếu tiền: tự động bán nhà rồi cầm cố đất. Vẫn không đủ thì <b>phá sản</b>, tài sản về tay chủ nợ.</li>
    </ul></section>
    <section><h4>⚡ Kỹ năng</h4><p>Mỗi nhân vật có 1 kỹ năng riêng. Kỹ năng <b>bị động</b> tự có hiệu lực. Kỹ năng <b>chủ động</b> dùng bằng nút kỹ năng tím, hoặc game sẽ hỏi bạn đúng lúc. Xem chi tiết ở thẻ <b>Nhân vật &amp; kỹ năng</b>.</p></section>`;
  box.querySelector('[data-rp="nv"]').innerHTML = `<div class="rchars">${CHARS.map(
    (c) => `<div class="rch" style="--c:${c.color}"><img src="/nhan-vat/${c.key}.webp" alt=""><div><div class="rn">${c.name}</div><div class="rr">${c.role}</div>
      <div class="rs">⚡ ${c.skill.name}</div><p>${c.skill.desc}</p><span class="tag2 ${c.skill.kind}">${kindTxt(c.skill)}</span></div></div>`,
  ).join('')}</div>`;
  const open = (v) => box.classList.toggle('show', v);
  $('rules-btn').addEventListener('click', () => open(true));
  box.querySelector('.rclose').addEventListener('click', () => open(false));
  box.addEventListener('click', (e) => e.target === box && open(false));
  addEventListener('keydown', (e) => e.key === 'Escape' && open(false));
  box.querySelectorAll('[data-rt]').forEach((b) =>
    b.addEventListener('click', () => {
      box.querySelectorAll('[data-rt]').forEach((x) => x.classList.toggle('on', x === b));
      box.querySelectorAll('[data-rp]').forEach((p) => (p.hidden = p.dataset.rp !== b.dataset.rt));
    }),
  );
}

// ---------- Nút thoát ván ----------
export function setupExit(getMode) {
  const dlg = $('exit-dlg');
  $('exit-btn').addEventListener('click', () => {
    sfx.click();
    const m = getMode();
    dlg.querySelector('.mbody p').textContent =
      m === 'host' ? 'Bạn là chủ phòng: thoát sẽ kết thúc ván của mọi người.' : m === 'client' ? 'Bạn sẽ rời phòng, bot sẽ chơi thay bạn.' : 'Ván đang chơi sẽ bị huỷ.';
    dlg.classList.add('show');
  });
  dlg.addEventListener('click', (e) => {
    const x = e.target.dataset.x;
    if (e.target === dlg || x === 'stay') dlg.classList.remove('show');
    if (x === 'quit') {
      sendRaw({ t: 'leave' });
      location.href = location.pathname;
    }
  });
}
