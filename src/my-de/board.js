import * as THREE from 'three';
import { drawTile } from './tiletex.js';

// Bàn 40 ô: góc C×C, ô thường W×C. Tất cả mặt chữ cùng hướng (đọc từ phía người chơi).
export const C = 2.2;
export const W = 1.4;
export const S = 2 * C + 9 * W;
export const TILE_H = 0.16;
const HALF = S / 2;

export const GROUPS = {
  brown: '#c97a3c',
  sky: '#45d6ff',
  pink: '#ff4fb4',
  orange: '#ff9a1f',
  red: '#ff3149',
  yellow: '#ffe03a',
  green: '#2ee77c',
  blue: '#3f6bff',
};

const P = (name, sub, group, price) => ({ type: 'prop', name, sub, group, price });
const CHEST = { type: 'chest', name: 'Khí Vận' };
const CHANCE = { type: 'chance', name: 'Cơ Hội' };

export const TILES = [
  { type: 'go', name: 'Xuất Phát', sub: 'Nhận $200' },
  P('Route 66', 'Arizona', 'brown', 60),
  CHEST,
  P('Phố Bourbon', 'New Orleans', 'brown', 60),
  { type: 'tax', name: 'Thuế Thu Nhập', price: 200 },
  { type: 'rail', name: 'Ga Union', sub: 'Los Angeles', price: 200 },
  P('Grand Canyon', 'Arizona', 'sky', 100),
  CHANCE,
  P('Yellowstone', 'Wyoming', 'sky', 100),
  P('Thác Niagara', 'New York', 'sky', 120),
  { type: 'jail', name: 'Alcatraz', sub: 'Nhà tù · Thăm tù' },
  P('Bãi biển Miami', 'Florida', 'pink', 140),
  { type: 'power', name: 'Đập Hoover', sub: 'Điện lực', price: 150 },
  P('Austin', 'Texas', 'pink', 140),
  P('Nashville', 'Tennessee', 'pink', 160),
  { type: 'rail', name: 'Ga Union', sub: 'Chicago', price: 200 },
  P('Las Vegas', 'Nevada', 'orange', 180),
  CHEST,
  P('Hollywood', 'California', 'orange', 180),
  P('Cầu Cổng Vàng', 'San Francisco', 'orange', 200),
  { type: 'park', name: 'Bãi Đỗ Xe', sub: 'Miễn phí' },
  P('Space Needle', 'Seattle', 'red', 220),
  CHANCE,
  P('Cloud Gate', 'Chicago', 'red', 220),
  P('Cảng Boston', 'Massachusetts', 'red', 240),
  { type: 'rail', name: 'Ga Penn', sub: 'New York', price: 200 },
  P('Núi Rushmore', 'Nam Dakota', 'yellow', 260),
  P('Chuông Tự Do', 'Philadelphia', 'yellow', 260),
  { type: 'water', name: 'Hồ Tahoe', sub: 'Cấp nước', price: 150 },
  P('Đài Lincoln', 'Washington D.C.', 'yellow', 280),
  { type: 'gojail', name: 'Vào Tù', sub: 'Đi thẳng tới Alcatraz' },
  P('Phố Wall', 'New York', 'green', 300),
  P('Quảng trường Thời Đại', 'New York', 'green', 300),
  CHEST,
  P('Tượng Nữ Thần Tự Do', 'New York', 'green', 320),
  { type: 'rail', name: 'Ga Grand Central', sub: 'New York', price: 200 },
  CHANCE,
  P('Empire State', 'New York', 'blue', 350),
  { type: 'tax', name: 'Thuế Xa Xỉ', price: 100 },
  P('Nhà Trắng', 'Washington D.C.', 'blue', 400),
];

// Vị trí ô i: tâm (x,z), kích thước theo trục x/z, và hướng "vào trong" (phía giữa bàn)
export function placement(i) {
  if (i % 10 === 0) {
    const k = i / 10; // 0 dưới-phải, 1 dưới-trái, 2 trên-trái, 3 trên-phải
    const sx = k === 0 || k === 3 ? 1 : -1;
    const sz = k === 0 || k === 1 ? 1 : -1;
    return { x: sx * (HALF - C / 2), z: sz * (HALF - C / 2), sx: C, sz: C, inward: 'none', corner: true };
  }
  const side = Math.floor(i / 10);
  const k = (i % 10) - 1;
  const off = HALF - C - W * k - W / 2;
  if (side === 0) return { x: off, z: HALF - C / 2, sx: W, sz: C, inward: 'up' }; // hàng dưới, mép trong ở phía trên
  if (side === 1) return { x: -(HALF - C / 2), z: off, sx: C, sz: W, inward: 'right' }; // cột trái
  if (side === 2) return { x: -off, z: -(HALF - C / 2), sx: W, sz: C, inward: 'down' }; // hàng trên
  return { x: HALF - C / 2, z: -off, sx: C, sz: W, inward: 'left' }; // cột phải
}

const INWARD_VEC = { up: [0, -1], down: [0, 1], right: [1, 0], left: [-1, 0], none: [0, 0] };

export function buildBoard(scene, anisotropy = 8) {
  const root = new THREE.Group();
  scene.add(root);

  // Đế gỗ óc chó + viền vàng
  const wood = new THREE.MeshStandardMaterial({ color: '#2a170d', roughness: 0.45, metalness: 0.1 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(S + 0.9, 0.5, S + 0.9), wood);
  base.position.y = -0.25;
  root.add(base);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(S + 1.3, 0.22, S + 1.3), new THREE.MeshStandardMaterial({ color: '#170c06', roughness: 0.6 }));
  foot.position.y = -0.5;
  root.add(foot);
  const gold = new THREE.MeshStandardMaterial({ color: '#f0bf55', roughness: 0.22, metalness: 1, emissive: '#5a3a00', emissiveIntensity: 0.4 });
  const L = S + 0.95;
  for (const [x, z, rot] of [[0, (S + 0.9) / 2, 0], [0, -(S + 0.9) / 2, 0], [(S + 0.9) / 2, 0, Math.PI / 2], [-(S + 0.9) / 2, 0, Math.PI / 2]]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(L, 0.09, 0.1), gold);
    t.position.set(x, 0.01, z);
    t.rotation.y = rot;
    root.add(t);
  }

  const sideMat = new THREE.MeshStandardMaterial({ color: '#0d1233', roughness: 0.5, metalness: 0.3 });
  const tiles = [];
  const tops = [];
  const neons = [];
  TILES.forEach((tile, i) => {
    const pl = placement(i);
    const tex = drawTile(tile, pl, GROUPS, 'night');
    const dayTex = drawTile(tile, pl, GROUPS, 'day');
    tex.anisotropy = dayTex.anisotropy = anisotropy;
    const top = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: '#ffffff',
      emissiveIntensity: 0.42,
      roughness: 0.42,
      metalness: 0.15,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(pl.sx - 0.05, TILE_H, pl.sz - 0.05), [sideMat, sideMat, top, sideMat, sideMat, sideMat]);
    mesh.position.set(pl.x, TILE_H / 2, pl.z);
    mesh.userData.index = i;
    root.add(mesh);
    tops.push({ top, tex, dayTex });

    // Ống neon theo màu nhóm dọc mép trong của ô đất
    if (tile.type === 'prop') {
      const [ix, iz] = INWARD_VEC[pl.inward];
      const along = ix === 0 ? pl.sx - 0.22 : pl.sz - 0.22;
      const geo = ix === 0 ? new THREE.BoxGeometry(along, 0.035, 0.05) : new THREE.BoxGeometry(0.05, 0.035, along);
      const neon = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#000', emissive: GROUPS[tile.group], emissiveIntensity: 1.8 }));
      neons.push(neon.material);
      const depth = ix === 0 ? pl.sz : pl.sx;
      neon.position.set(pl.x + ix * (depth / 2 - 0.07), TILE_H + 0.02, pl.z + iz * (depth / 2 - 0.07));
      neon.userData.noShadow = true;
      root.add(neon);
    }
    tiles.push({ mesh, pl });
  });

  // Ánh sáng xanh hắt xuống mặt sàn quanh bàn
  const glowCv = document.createElement('canvas');
  glowCv.width = glowCv.height = 256;
  const gg = glowCv.getContext('2d');
  const rg = gg.createRadialGradient(128, 128, 60, 128, 128, 128);
  rg.addColorStop(0, 'rgba(70,110,255,0.55)');
  rg.addColorStop(1, 'rgba(70,110,255,0)');
  gg.fillStyle = rg;
  gg.fillRect(0, 0, 256, 256);
  const under = new THREE.Mesh(
    new THREE.PlaneGeometry(S * 1.9, S * 1.9),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  under.rotation.x = -Math.PI / 2;
  under.position.y = -0.6;
  under.userData.noShadow = true;
  root.add(under);

  return {
    setTheme(name) {
      const day = name === 'day';
      for (const t of tops) {
        t.top.map = t.top.emissiveMap = day ? t.dayTex : t.tex;
        t.top.emissiveIntensity = day ? 0.05 : 0.42;
        t.top.roughness = day ? 0.6 : 0.42;
        t.top.needsUpdate = true;
      }
      neons.forEach((m) => (m.emissiveIntensity = day ? 0.5 : 1.8));
      sideMat.color.set(day ? '#2c2f3d' : '#0d1233');
      under.visible = false; // nền thảm cỏ: bỏ quầng sáng neon dưới bàn cờ
      wood.color.set(day ? '#6b3f22' : '#2a170d');
    },
    tileMeshes: tiles.map((t) => t.mesh),
    // Điểm đứng của quân thứ slot (trong n quân) trên ô i
    slotPos(i, slot, n) {
      const { pl } = tiles[i];
      if (pl.corner) {
        const col = slot % 3;
        const row = Math.floor(slot / 3);
        return new THREE.Vector3(pl.x + (col - 1) * 0.58, TILE_H, pl.z + (row - 1) * 0.58 + 0.1);
      }
      const [ix, iz] = INWARD_VEC[pl.inward];
      const spread = (slot - (n - 1) / 2) * Math.min(0.3, 1.1 / n);
      // dàn quân dọc theo cạnh, lệch nhẹ ra phía ngoài
      return ix === 0
        ? new THREE.Vector3(pl.x + spread, TILE_H, pl.z - iz * 0.35)
        : new THREE.Vector3(pl.x - ix * 0.35, TILE_H, pl.z + spread);
    },
    // Điểm đặt nhà thứ k (0..3) hoặc khách sạn (k = -1) trên mép trong của ô
    housePos(i, k) {
      const { pl } = tiles[i];
      const [ix, iz] = INWARD_VEC[pl.inward];
      const depth = ix === 0 ? pl.sz : pl.sx;
      const off = k < 0 ? 0 : (k - 1.5) * 0.3;
      const inn = depth / 2 - 0.3;
      return ix === 0
        ? new THREE.Vector3(pl.x + off, TILE_H, pl.z + iz * inn)
        : new THREE.Vector3(pl.x + ix * inn, TILE_H, pl.z + off);
    },
  };
}
