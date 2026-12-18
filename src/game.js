import * as THREE from 'three';
import { TILES, GROUP_COLORS, ICONS, RENT_MULT, baseRent, upgradeCost } from './board.js';
import { createToken, hop, glide } from './tokens.js';

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const d6 = () => 1 + Math.floor(Math.random() * 6);
const PASS_START = 200;

const GIFTS = [
  { text: 'Bà Tiên Kẹo tặng 100 xu!', money: 100 },
  { text: 'Thắng cuộc thi làm bánh: +150 xu.', money: 150 },
  { text: 'Đi chữa răng sâu: -50 xu.', money: -50 },
  { text: 'Làm rơi cây kem to: -80 xu.', money: -80 },
  { text: 'Gió cầu vồng thổi về ô Xuất Phát!', goto: 0 },
  { text: 'Kẹo nhảy tưng tưng: tiến thêm 3 bước.', steps: 3 },
  { text: 'Sinh nhật! Mỗi người tặng 30 xu.', birthday: 30 },
];

const tileColor = (t) => (t.type === 'prop' ? GROUP_COLORS[t.group] : t.type === 'station' ? '#5b7cfa' : '#ff7eb6');
const tileIcon = (t) => (t.type === 'prop' ? '🏠' : ICONS[t.type]);

export function startGame({ scene, camera, renderer, board, dice }) {
  const players = [
    { name: 'Bạn', emoji: '🧁', color: '#ff5c93', bot: false },
    { name: 'Bot Gấu', emoji: '🐻', color: '#3fb6ff', bot: true },
    { name: 'Bot Mèo', emoji: '🐱', color: '#ffb627', bot: true },
  ].map((p, id) => ({ ...p, id, money: 1500, pos: 0, skip: false, out: false }));
  const owners = TILES.map(() => null);
  const levels = TILES.map(() => 0);
  let cur = 0;
  let busy = false;
  let over = false;

  players.forEach((p) => {
    p.token = createToken(p.color);
    p.token.position.copy(board.slotPos(0, p.id, players.length));
    p.shown = p.money; // số tiền đang hiển thị (chạy dần tới p.money)
    scene.add(p.token);
  });

  // Đánh dấu người đang tới lượt: vòng sáng dưới chân + mũi tên nhún trên đầu
  const markerMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 40), markerMat);
  ring.rotation.x = -Math.PI / 2;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 4), markerMat);
  arrow.rotation.x = Math.PI;
  [ring, arrow].forEach((m) => scene.add(m));

  // ---------- Giao diện ----------
  function renderPlayers() {
    $('#players').innerHTML = players
      .map((p) => {
        const cls = [p.id === cur && !p.out ? 'active' : '', p.out ? 'out' : ''].join(' ');
        const props = owners.filter((o) => o === p.id).length;
        return `<div class="pcard panel ${cls}" style="--c:${p.color}">
          <div class="avatar">${p.emoji}</div>
          <div><div class="pname">${p.name}${p.skip ? ' 🔒' : ''}</div>
          <div class="pmoney"><span class="coin"></span><span class="mval" data-id="${p.id}">${Math.round(p.shown)}</span> xu
          <span class="props">🏠 ${props}</span></div></div></div>`;
      })
      .join('');
  }

  function updateTurnUI() {
    const p = players[cur];
    $('#turn-label').textContent = over ? 'Ván đã kết thúc' : p.bot ? `${p.name} đang chơi…` : 'Lượt của bạn!';
    $('#roll-btn').disabled = over || busy || p.bot;
    markerMat.color.set(p.color);
    markerMat.emissive.set(p.color);
  }

  function banner(text, color) {
    const el = $('#banner');
    el.textContent = text;
    el.style.setProperty('--bc', color);
    el.classList.remove('show');
    void el.offsetWidth; // khởi động lại animation CSS
    el.classList.add('show');
  }

  function diceBadge(a, b) {
    const el = $('#dice-badge');
    el.innerHTML = `<span>${a}</span><i>+</i><span>${b}</span><i>=</i><b>${a + b}</b>`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  function log(msg) {
    const li = document.createElement('li');
    li.textContent = msg;
    const list = $('#log-list');
    list.prepend(li);
    while (list.children.length > 30) list.lastChild.remove();
  }

  function floatAt(pos, text, color) {
    const v = pos.clone();
    v.y += 0.9;
    v.project(camera);
    const el = document.createElement('div');
    el.className = 'float';
    el.textContent = text;
    el.style.color = color;
    el.style.left = `${((v.x + 1) / 2) * innerWidth}px`;
    el.style.top = `${((1 - v.y) / 2) * innerHeight}px`;
    $('#fx-layer').append(el);
    setTimeout(() => el.remove(), 1500);
  }

  function changeMoney(p, delta) {
    p.money += delta;
    renderPlayers();
    const card = document.querySelectorAll('.pcard')[p.id];
    card?.classList.add(delta > 0 ? 'gain' : 'loss');
    setTimeout(() => card?.classList.remove('gain', 'loss'), 700);
    floatAt(p.token.position, `${delta > 0 ? '+' : ''}${delta} xu`, delta > 0 ? '#1f9d55' : '#e0314b');
  }

  function showModal({ title, color = '#ff6fa5', html, buttons }) {
    return new Promise((resolve) => {
      const bd = $('#modal-backdrop');
      const m = $('#modal');
      m.innerHTML = `<div class="m-head" style="--mc:${color}">${title}</div>
        <div class="m-body">${html}</div><div class="m-actions"></div>`;
      const act = m.querySelector('.m-actions');
      buttons.forEach((b) => {
        const el = document.createElement('button');
        el.className = b.primary ? 'btn-primary' : 'btn-ghost';
        el.textContent = b.label;
        el.onclick = () => {
          bd.hidden = true;
          resolve(b.value);
        };
        act.append(el);
      });
      bd.hidden = false;
    });
  }

  // ---------- Luật ----------
  const ownsGroup = (o, g) => TILES.every((t, j) => t.group !== g || owners[j] === o);

  function rentFor(i) {
    const t = TILES[i];
    const o = owners[i];
    if (t.type === 'station') {
      const n = TILES.filter((x, j) => x.type === 'station' && owners[j] === o).length;
      return 25 * 2 ** (n - 1);
    }
    let r = baseRent(t) * RENT_MULT[levels[i]];
    if (levels[i] === 0 && ownsGroup(o, t.group)) r *= 2;
    return r;
  }

  function infoRows(i) {
    const t = TILES[i];
    const rows = [];
    if (t.price) rows.push(['Giá mua', `${t.price} xu`]);
    if (t.type === 'prop') {
      rows.push(['Thuê đất trống', `${baseRent(t)} xu`]);
      rows.push(['Thuê 1 / 2 / 3 nhà', RENT_MULT.slice(1).map((m) => baseRent(t) * m).join(' / ') + ' xu']);
      rows.push(['Xây mỗi nhà', `${upgradeCost(t)} xu`]);
    }
    if (t.type === 'station') rows.push(['Thuê', '25 / 50 / 100 / 200 xu']);
    if (t.type === 'tax') rows.push(['Phải nộp', `${t.amount} xu`]);
    if (owners[i] !== null) {
      rows.push(['Chủ', players[owners[i]].name]);
      rows.push(['Tiền thuê hiện tại', `${rentFor(i)} xu`]);
    }
    return rows.map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join('');
  }

  function tooltipHtml(i) {
    const t = TILES[i];
    const sub = t.sub ? `<div class="row"><span>${t.sub}</span></div>` : '';
    return `<div class="tt-title" style="--tc:${tileColor(t)}">${tileIcon(t)} ${t.name}</div>${infoRows(i)}${sub}`;
  }

  async function decide(p, { title, color, html, yes, no, botWants }) {
    if (p.bot) {
      await wait(500);
      return botWants;
    }
    return showModal({
      title,
      color,
      html,
      buttons: [
        { label: no, value: false },
        { label: yes, value: true, primary: true },
      ],
    });
  }

  async function moveSteps(p, n) {
    for (let s = 0; s < n; s++) {
      p.pos = (p.pos + 1) % TILES.length;
      await hop(p.token, board.slotPos(p.pos, p.id, players.length));
      if (p.pos === 0) {
        changeMoney(p, PASS_START);
        log(`${p.name} đi qua Xuất Phát, nhận ${PASS_START} xu.`);
      }
    }
  }

  async function drawGift(p) {
    const card = GIFTS[Math.floor(Math.random() * GIFTS.length)];
    log(`🎁 ${p.name}: ${card.text}`);
    if (!p.bot) {
      await showModal({ title: '🎁 Hộp Quà', html: `<p class="gift">${card.text}</p>`, buttons: [{ label: 'Nhận', value: true, primary: true }] });
    } else await wait(600);
    if (card.money) changeMoney(p, card.money);
    if (card.birthday) {
      players.filter((o) => o !== p && !o.out).forEach((o) => {
        changeMoney(o, -card.birthday);
        changeMoney(p, card.birthday);
      });
    }
    if (card.goto !== undefined) await moveSteps(p, (TILES.length - p.pos + card.goto) % TILES.length);
    if (card.steps) {
      await moveSteps(p, card.steps);
      await resolveTile(p);
    }
  }

  async function resolveTile(p) {
    const i = p.pos;
    const t = TILES[i];
    if (t.type === 'prop' || t.type === 'station') {
      const o = owners[i];
      if (o === null) {
        if (p.money < t.price) {
          log(`${p.name} không đủ tiền mua ${t.name}.`);
          return;
        }
        const ok = await decide(p, {
          title: `${tileIcon(t)} ${t.name}`,
          color: tileColor(t),
          html: `${infoRows(i)}<p>Bạn đang có <b>${p.money} xu</b>. Mua ô này nhé?</p>`,
          yes: `Mua ${t.price} xu`,
          no: 'Bỏ qua',
          botWants: p.money - t.price >= 150,
        });
        if (ok) {
          changeMoney(p, -t.price);
          owners[i] = p.id;
          board.setOwner(i, p.color);
          log(`${p.name} mua ${t.name} giá ${t.price} xu.`);
          renderPlayers();
        }
      } else if (o === p.id) {
        if (t.type !== 'prop' || levels[i] >= 3) return;
        const cost = upgradeCost(t);
        if (p.money < cost) return;
        const ok = await decide(p, {
          title: `🔨 Xây nhà ở ${t.name}`,
          color: tileColor(t),
          html: `${infoRows(i)}<p>Xây nhà thứ <b>${levels[i] + 1}</b> với giá <b>${cost} xu</b>?</p>`,
          yes: `Xây ${cost} xu`,
          no: 'Để sau',
          botWants: p.money - cost >= 300,
        });
        if (ok) {
          changeMoney(p, -cost);
          levels[i]++;
          board.setLevel(i, levels[i], p.color);
          log(`${p.name} xây nhà thứ ${levels[i]} ở ${t.name}.`);
        }
      } else {
        const owner = players[o];
        const r = rentFor(i);
        changeMoney(p, -r);
        changeMoney(owner, r);
        log(`${p.name} trả ${r} xu tiền thuê cho ${owner.name}.`);
        await wait(500);
      }
    } else if (t.type === 'tax') {
      changeMoney(p, -t.amount);
      log(`${p.name} nộp ${t.name} ${t.amount} xu.`);
      await wait(400);
    } else if (t.type === 'gift') {
      await drawGift(p);
    } else if (t.type === 'gotojail') {
      log(`🚨 ${p.name} bị đưa vào Trại Kẹo Dẻo, mất 1 lượt!`);
      p.pos = 8;
      await glide(p.token, board.slotPos(8, p.id, players.length));
      p.skip = true;
      renderPlayers();
    }
  }

  function checkBankrupt() {
    players.forEach((p) => {
      if (p.out || p.money >= 0) return;
      p.out = true;
      p.token.visible = false;
      owners.forEach((o, i) => {
        if (o !== p.id) return;
        owners[i] = null;
        levels[i] = 0;
        board.setOwner(i, null);
        board.setLevel(i, 0);
      });
      log(`💥 ${p.name} phá sản và rời bàn!`);
    });
  }

  async function takeTurn() {
    if (busy || over) return;
    busy = true;
    updateTurnUI();
    const p = players[cur];
    if (p.skip) {
      p.skip = false;
      log(`${p.name} ở Trại Kẹo Dẻo, mất lượt này.`);
      await wait(800);
      return endTurn();
    }
    const a = d6();
    const b = d6();
    await dice.roll(a, b);
    diceBadge(a, b);
    log(`${p.name} đổ được ${a} + ${b} = ${a + b}.`);
    await moveSteps(p, a + b);
    board.highlight(p.pos);
    await resolveTile(p);
    endTurn();
  }

  async function endTurn() {
    checkBankrupt();
    const alive = players.filter((p) => !p.out);
    if (alive.length === 1) {
      over = true;
      renderPlayers();
      updateTurnUI();
      const w = alive[0];
      await showModal({
        title: '🏆 Kết thúc ván',
        color: w.color,
        html: `<p class="gift">${w.emoji} <b>${w.name}</b> trở thành Tỷ Phú Kẹo với ${w.money} xu!</p>`,
        buttons: [{ label: 'Chơi lại', value: true, primary: true }],
      });
      location.reload();
      return;
    }
    do cur = (cur + 1) % players.length;
    while (players[cur].out);
    busy = false;
    renderPlayers();
    updateTurnUI();
    const n = players[cur];
    banner(n.bot ? `Lượt của ${n.name}` : '✨ Lượt của bạn! ✨', n.color);
    if (n.bot) setTimeout(takeTurn, 1100);
  }

  // ---------- Sự kiện ----------
  $('#roll-btn').addEventListener('click', () => {
    if (!players[cur].bot) takeTurn();
  });
  addEventListener('keydown', (e) => {
    if (e.code === 'Space' && $('#modal-backdrop').hidden && !players[cur].bot) {
      e.preventDefault();
      takeTurn();
    }
  });

  // Rê chuột lên ô để xem thông tin
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const tip = $('#tooltip');
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.buttons) {
      tip.hidden = true;
      return;
    }
    mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(board.tileMeshes, false)[0];
    if (!hit) {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = tooltipHtml(hit.object.userData.index);
    tip.hidden = false;
    const x = Math.min(e.clientX + 16, innerWidth - tip.offsetWidth - 8);
    const y = Math.min(e.clientY + 16, innerHeight - tip.offsetHeight - 8);
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  });
  renderer.domElement.addEventListener('pointerleave', () => (tip.hidden = true));

  renderPlayers();
  updateTurnUI();
  log('Chào mừng tới Phố Kẹo! Bấm "Đổ xúc xắc" để bắt đầu.');
  setTimeout(() => banner('✨ Lượt của bạn! ✨', players[0].color), 900);

  return {
    update(now) {
      const p = players[cur];
      const pos = p.token.position;
      ring.visible = arrow.visible = !over && !p.out;
      ring.position.set(pos.x, 0.2, pos.z);
      ring.scale.setScalar(1 + Math.sin(now / 200) * 0.08);
      arrow.position.set(pos.x, pos.y + 1.05 + Math.sin(now / 180) * 0.08, pos.z);
      arrow.rotation.y = now / 600;
      // Tiền chạy số
      players.forEach((q) => {
        if (q.shown === q.money) return;
        const diff = q.money - q.shown;
        q.shown = Math.abs(diff) < 1 ? q.money : q.shown + diff * 0.12;
        const el = document.querySelector(`.mval[data-id="${q.id}"]`);
        if (el) el.textContent = Math.round(q.shown);
      });
    },
  };
}
