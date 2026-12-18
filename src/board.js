import * as THREE from 'three';
import { drawIcon } from './icons.js';

// Làm sáng (+) hoặc tối (−) một màu hex
export function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt)), THREE.SRGBColorSpace);
  return `#${c.getHexString()}`;
}

// Kích thước bàn cờ (đơn vị three.js)
export const C = 2.2; // cạnh ô góc = chiều sâu mỗi ô
export const W = 1.5; // bề ngang ô thường
export const S = 2 * C + 7 * W; // cạnh bàn cờ
export const TILE_H = 0.18;
const HALF = S / 2;

export const GROUP_COLORS = {
  brown: '#b0703f',
  sky: '#4fc3f7',
  pink: '#ff7eb6',
  orange: '#ff9f43',
  red: '#ff5a5f',
  yellow: '#ffcf3f',
  green: '#3fcf86',
  blue: '#5b7cfa',
};

const P = (name, group, price) => ({ type: 'prop', name, group, price });
const GIFT = { type: 'gift', name: 'Hộp Quà' };

// 32 ô, đi theo chiều kim đồng hồ bắt đầu từ góc dưới-phải
export const TILES = [
  { type: 'start', name: 'Xuất Phát', sub: 'Qua ô +200 xu' },
  P('Ngõ Bánh Quy', 'brown', 60),
  GIFT,
  P('Hẻm Kẹo Gừng', 'brown', 80),
  { type: 'tax', name: 'Thuế Đường', amount: 100 },
  { type: 'station', name: 'Ga Sô-cô-la', price: 200 },
  P('Phố Kem Bạc Hà', 'sky', 100),
  P('Đường Sữa Chua', 'sky', 120),

  { type: 'jail', name: 'Trại Kẹo Dẻo', sub: 'Chỉ ghé thăm' },
  P('Vườn Kẹo Bông', 'pink', 140),
  P('Cầu Marshmallow', 'pink', 150),
  GIFT,
  P('Chợ Pudding', 'pink', 160),
  { type: 'station', name: 'Ga Cầu Vồng', price: 200 },
  P('Bến Nước Cam', 'orange', 180),
  P('Phố Bánh Flan', 'orange', 200),

  { type: 'free', name: 'Công Viên', sub: 'Nghỉ chân' },
  P('Đồi Dâu Tây', 'red', 220),
  GIFT,
  P('Lâu Đài Mứt', 'red', 240),
  P('Quảng Trường Mật Ong', 'yellow', 260),
  { type: 'station', name: 'Ga Kẹo Mút', price: 200 },
  P('Tháp Bánh Chuối', 'yellow', 280),
  { type: 'tax', name: 'Phí Sâu Răng', amount: 150 },

  { type: 'gotojail', name: 'Vào Trại', sub: 'Mất 1 lượt' },
  P('Rừng Bạc Hà', 'green', 300),
  P('Hồ Trà Xanh', 'green', 320),
  GIFT,
  { type: 'station', name: 'Ga Sao Băng', price: 200 },
  P('Đỉnh Pha Lê', 'blue', 350),
  { type: 'tax', name: 'Thuế Kẹo Cao Su', amount: 100 },
  P('Cung Điện Sô-cô-la', 'blue', 400),
];

export const ICONS = {
  start: '🏁',
  jail: '🍬',
  free: '🎡',
  gotojail: '🚨',
  gift: '🎁',
  station: '🚂',
  tax: '💸',
};

export const RENT_MULT = [1, 3, 6, 10]; // đất trống, nhà 1, 2, 3
export const baseRent = (t) => Math.max(5, Math.round((t.price * 0.12) / 5) * 5);
export const upgradeCost = (t) => Math.round((t.price * 0.5) / 10) * 10;

// Vị trí + hướng của ô thứ i. Mặt trên texture: mép trên canvas luôn hướng vào giữa bàn.
function placement(i) {
  if (i % 8 === 0) {
    const k = i / 8; // 0 dưới-phải, 1 dưới-trái, 2 trên-trái, 3 trên-phải
    const sx = k === 0 || k === 3 ? 1 : -1;
    const sz = k === 0 || k === 1 ? 1 : -1;
    return { x: sx * (HALF - C / 2), z: sz * (HALF - C / 2), rot: 0, w: C, d: C, corner: true };
  }
  const side = Math.floor(i / 8);
  const k = (i % 8) - 1;
  const off = HALF - C - W * k - W / 2;
  switch (side) {
    case 0: return { x: off, z: HALF - C / 2, rot: 0, w: W, d: C };
    case 1: return { x: -(HALF - C / 2), z: off, rot: -Math.PI / 2, w: W, d: C };
    case 2: return { x: -off, z: -(HALF - C / 2), rot: Math.PI, w: W, d: C };
    default: return { x: HALF - C / 2, z: -off, rot: Math.PI / 2, w: W, d: C };
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function wrapText(g, text, cx, cy, maxW, lineH) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  lines.push(line);
  const top = cy - ((lines.length - 1) * lineH) / 2;
  lines.forEach((l, n) => g.fillText(l, cx, top + n * lineH));
}

const FONT = '"Baloo 2", "Segoe UI", sans-serif';
const INK = '#5a3420';
const PX = 240; // số pixel canvas trên mỗi đơn vị 3D — càng cao chữ càng nét

function pricePill(g, text, cx, cy, fill = '#ffe3e8', color = '#d0344a') {
  g.font = `800 40px ${FONT}`;
  const w = g.measureText(text).width + 40;
  roundRect(g, cx - w / 2, cy - 27, w, 54, 27);
  g.fillStyle = fill;
  g.fill();
  g.fillStyle = color;
  g.fillText(text, cx, cy + 2);
}

// Vẽ mặt ô lên canvas 2D rồi dùng làm texture — cách đơn giản để có chữ sắc nét trong 3D
function makeTileTexture(tile, w, d, anisotropy) {
  const pw = Math.round(w * PX);
  const ph = Math.round(d * PX);
  const cv = document.createElement('canvas');
  cv.width = pw;
  cv.height = ph;
  const g = cv.getContext('2d');
  const tint = { gift: '#ffe1f0', station: '#e3ecff', tax: '#fff0d2' }[tile.type] || '#fff8ee';

  // khung gỗ + nền giấy có chút chuyển màu
  g.fillStyle = '#7a4a2e';
  g.fillRect(0, 0, pw, ph);
  const paper = g.createLinearGradient(0, 0, 0, ph);
  paper.addColorStop(0, '#fffdf8');
  paper.addColorStop(1, tint);
  roundRect(g, 9, 9, pw - 18, ph - 18, 26);
  g.fillStyle = paper;
  g.fill();
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  if (tile.type === 'prop') {
    const col = GROUP_COLORS[tile.group];
    g.save();
    roundRect(g, 9, 9, pw - 18, ph - 18, 26);
    g.clip();
    const band = g.createLinearGradient(0, 0, 0, ph * 0.25);
    band.addColorStop(0, col);
    band.addColorStop(1, shade(col, -0.12));
    g.fillStyle = band;
    g.fillRect(0, 0, pw, ph * 0.25);
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.fillRect(0, 22, pw, 12);
    // hoạ tiết chấm bi mờ
    g.fillStyle = 'rgba(255,255,255,0.18)';
    for (let x = 30; x < pw; x += 46) for (let y = 60; y < ph * 0.24; y += 40) {
      g.beginPath(); g.arc(x + ((y / 40) % 2) * 23, y, 7, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.fillStyle = INK;
    g.font = `800 50px ${FONT}`;
    wrapText(g, tile.name, pw / 2, ph * 0.52, pw - 44, 54);
    pricePill(g, `${tile.price} xu`, pw / 2, ph * 0.86);
  } else if (tile.type === 'gift' || tile.type === 'station' || tile.type === 'tax') {
    g.fillStyle = INK;
    g.font = `800 44px ${FONT}`;
    wrapText(g, tile.name, pw / 2, ph * 0.16, pw - 40, 46);
    drawIcon(g, tile.type, pw / 2, ph * 0.5, pw * 0.62);
    const bottom = tile.type === 'station' ? `${tile.price} xu` : tile.type === 'tax' ? `-${tile.amount} xu` : 'Bốc thẻ';
    const fill = tile.type === 'gift' ? '#ffd0e4' : tile.type === 'station' ? '#d3e0ff' : '#ffe3e8';
    const color = tile.type === 'station' ? '#3d5bd9' : tile.type === 'gift' ? '#c2185b' : '#d0344a';
    pricePill(g, bottom, pw / 2, ph * 0.86, fill, color);
  } else {
    // ô góc
    drawIcon(g, tile.type, pw / 2, ph * 0.38, pw * 0.5);
    g.fillStyle = INK;
    g.font = `800 64px ${FONT}`;
    g.fillText(tile.name, pw / 2, ph * 0.72);
    g.fillStyle = '#9a6b4c';
    g.font = `700 40px ${FONT}`;
    g.fillText(tile.sub, pw / 2, ph * 0.86);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function miniHouse(roofColor, size = 0.3) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(size, size * 0.8, size),
    new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.6 }),
  );
  body.position.y = size * 0.4;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(size * 0.78, size * 0.6, 4),
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.5 }),
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = size * 0.8 + size * 0.3;
  g.add(body, roof);
  g.userData.roof = roof;
  return g;
}

export function buildBoard(scene, anisotropy = 4) {
  const root = new THREE.Group();
  scene.add(root);

  // Đế bàn cờ màu sô-cô-la
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(S + 0.7, 0.5, S + 0.7),
    new THREE.MeshStandardMaterial({ color: '#7a4a2e', roughness: 0.7 }),
  );
  base.position.y = -0.25;
  root.add(base);
  // Chân đế tối màu bên dưới + viền vàng quanh mép trên
  const foot = new THREE.Mesh(
    new THREE.BoxGeometry(S + 1.1, 0.25, S + 1.1),
    new THREE.MeshStandardMaterial({ color: '#4f2d1a', roughness: 0.8 }),
  );
  foot.position.y = -0.42;
  root.add(foot);
  const gold = new THREE.MeshStandardMaterial({ color: '#ffc94a', roughness: 0.25, metalness: 0.6 });
  for (const [x, z, len, rot] of [
    [0, (S + 0.7) / 2, S + 0.82, 0],
    [0, -(S + 0.7) / 2, S + 0.82, 0],
    [(S + 0.7) / 2, 0, S + 0.82, Math.PI / 2],
    [-(S + 0.7) / 2, 0, S + 0.82, Math.PI / 2],
  ]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.12), gold);
    trim.position.set(x, 0.01, z);
    trim.rotation.y = rot;
    root.add(trim);
  }
  // Khung sáng đánh dấu ô vừa đáp
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: 0, depthWrite: false });
  const glow = new THREE.Group();
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.09), glowMat);
    a.userData.axis = 'x';
    a.userData.side = s;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 1), glowMat);
    b.userData.axis = 'z';
    b.userData.side = s;
    glow.add(a, b);
  }
  glow.traverse((o) => (o.userData.noShadow = true));
  root.add(glow);
  let glowStart = -1e9;
  let lifted = -1;

  const sideMat = new THREE.MeshStandardMaterial({ color: '#f1dcbc', roughness: 0.7 });
  const groups = [];
  const tileMeshes = [];
  const ribbons = [];
  const houses = [];

  TILES.forEach((tile, i) => {
    const pl = placement(i);
    const grp = new THREE.Group();
    grp.position.set(pl.x, 0, pl.z);
    grp.rotation.y = pl.rot;
    grp.userData = { w: pl.w, d: pl.d, corner: !!pl.corner };

    const top = new THREE.MeshStandardMaterial({
      map: makeTileTexture(tile, pl.w, pl.d, anisotropy),
      roughness: 0.75,
    });
    // thứ tự vật liệu BoxGeometry: +x, -x, +y(mặt trên), -y, +z, -z
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(pl.w - 0.05, TILE_H, pl.d - 0.05),
      [sideMat, sideMat, top, sideMat, sideMat, sideMat],
    );
    mesh.position.y = TILE_H / 2;
    mesh.userData.index = i;
    grp.add(mesh);
    tileMeshes.push(mesh);

    // Dải màu chủ sở hữu ở mép ngoài ô
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(pl.w - 0.18, 0.04, 0.16),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }),
    );
    ribbon.position.set(0, TILE_H + 0.02, pl.d / 2 - 0.13);
    ribbon.visible = false;
    grp.add(ribbon);
    ribbons.push(ribbon);

    // Tối đa 3 nhà, đặt trên dải màu nhóm (mép trong)
    const hs = [];
    if (tile.type === 'prop') {
      for (let k = 0; k < 3; k++) {
        const h = miniHouse('#ffffff', 0.3);
        h.position.set((k - 1) * 0.42, TILE_H, -pl.d / 2 + 0.27);
        h.visible = false;
        grp.add(h);
        hs.push(h);
      }
    }
    houses.push(hs);

    root.add(grp);
    groups.push(grp);
  });
  root.updateMatrixWorld(true);

  return {
    tileMeshes,
    // Vị trí đứng của quân cờ thứ `slot` trên ô i (toạ độ thế giới)
    slotPos(i, slot, n) {
      const grp = groups[i];
      const { d, corner } = grp.userData;
      const p = corner
        ? new THREE.Vector3(((slot % 2) - 0.5) * 0.7, TILE_H, (Math.floor(slot / 2) - 0.3) * 0.7)
        : new THREE.Vector3((slot - (n - 1) / 2) * 0.42, TILE_H, d * 0.14);
      return grp.localToWorld(p);
    },
    setOwner(i, color) {
      ribbons[i].visible = !!color;
      if (color) ribbons[i].material.color.set(color);
    },
    setLevel(i, level, color) {
      houses[i].forEach((h, k) => {
        h.visible = k < level;
        if (color) h.userData.roof.material.color.set(color);
      });
    },
    // Làm ô i sáng lên và nhô cao một chút
    highlight(i) {
      const grp = groups[i];
      const { w, d } = grp.userData;
      glow.position.copy(grp.position);
      glow.rotation.y = grp.rotation.y;
      glow.children.forEach((m) => {
        if (m.userData.axis === 'x') {
          m.scale.x = w;
          m.position.set(0, TILE_H + 0.03, (m.userData.side * d) / 2);
        } else {
          m.scale.z = d;
          m.position.set((m.userData.side * w) / 2, TILE_H + 0.03, 0);
        }
      });
      if (lifted >= 0 && lifted !== i) groups[lifted].position.y = 0;
      lifted = i;
      glowStart = performance.now();
    },
    update(now) {
      const t = (now - glowStart) / 1000;
      const k = t < 2.2 ? Math.min(1, t * 6) * (t > 1.6 ? (2.2 - t) / 0.6 : 1) : 0;
      glowMat.opacity = k * (0.65 + 0.35 * Math.sin(now / 90));
      glow.visible = k > 0;
      if (lifted >= 0) {
        groups[lifted].position.y = k * 0.06;
        glow.position.y = groups[lifted].position.y;
      }
    },
  };
}
