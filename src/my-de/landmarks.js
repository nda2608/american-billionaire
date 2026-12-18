import * as THREE from 'three';

// Các công trình biểu tượng của nước Mỹ, dựng bằng hình khối thủ tục (không dùng file mô hình).
// Vật liệu được gắn userData.kind để đổi ngày/đêm: window | neon | lamp | glow.

export const blinkers = []; // vật liệu đèn nháy
export const lights = []; // { light, base }

let seed = 1776;
export function R() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function tag(m, kind) {
  m.userData.kind = kind;
  return m;
}
export function mat(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  if (o.emissive) m.userData.kind = 'glow';
  return m;
}
export function neon(color, i = 2.2) {
  return tag(new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.55), emissive: color, emissiveIntensity: i, roughness: 0.4 }), 'neon');
}
export function lamp(color, i = 3.5) {
  return tag(new THREE.MeshStandardMaterial({ color: '#e8e4da', emissive: color, emissiveIntensity: i }), 'lamp');
}
export function beam(from, to, r, material, seg = 8, r2 = r) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, dir.length(), seg), material);
  m.position.copy(from).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return m;
}
function addLight(light) {
  lights.push({ light, base: light.intensity });
  return light;
}
function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  return m;
}
function cyl(rt, rb, h, material, seg = 24, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y + h / 2, z);
  return m;
}
// Khối vuông vát (cylinder 4 cạnh xoay 45°)
function taper(wBot, wTop, h, material, y = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(wTop / Math.SQRT2, wBot / Math.SQRT2, h, 4).toNonIndexed(), material);
  m.geometry.computeVertexNormals();
  m.rotation.y = Math.PI / 4;
  m.position.y = y + h / 2;
  return m;
}

// ---------- Mặt tiền cửa sổ (bản đêm và bản ngày) ----------
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const WALL_DAY = { deco: '#d8cfbb', grid: '#b6bcc6', glass: '#7f9bb8', brick: '#9a6a52' };
function facadeTex(style, night) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = night ? '#06080f' : WALL_DAY[style];
    g.fillRect(0, 0, 128, 128);
    if (!night && style === 'glass') {
      const gr = g.createLinearGradient(0, 0, 128, 128);
      gr.addColorStop(0, 'rgba(255,255,255,0.35)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0)');
      gr.addColorStop(1, 'rgba(255,255,255,0.2)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    }
    const cols = style === 'deco' ? 6 : style === 'brick' ? 5 : 8;
    const cw = 128 / cols;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < cols; x++) {
        if (night) {
          const on = R() < 0.3;
          g.fillStyle = on ? (R() < 0.7 ? (R() < 0.5 ? '#b47c34' : '#d6a85a') : '#7fb0c8') : '#0d1222';
        } else {
          const v = 0.85 + R() * 0.3;
          const base = style === 'glass' ? [150, 185, 215] : [52, 74, 98];
          g.fillStyle = `rgb(${base.map((c) => Math.min(255, c * v)).join(',')})`;
        }
        if (style === 'deco') g.fillRect(x * cw + cw * 0.3, y * 16 + 2, cw * 0.4, 12);
        else if (style === 'glass') g.fillRect(x * cw + 1, y * 16 + 1, cw - 2, 14);
        else g.fillRect(x * cw + 3, y * 16 + 4, cw - 6, 9);
      }
    }
    if (!night && style === 'deco') {
      // gờ đá trắng giữa các tầng
      g.fillStyle = 'rgba(255,255,255,0.25)';
      for (let x = 0; x < cols; x++) g.fillRect(x * cw, 0, cw * 0.12, 128);
    }
  });
}
const FACADES = {};
for (const s of Object.keys(WALL_DAY)) {
  FACADES[s] = { night: [0, 1, 2].map(() => facadeTex(s, true)), day: [0, 1].map(() => facadeTex(s, false)) };
}

export function facadeMat(style, w, h, opts = {}) {
  const v = Math.floor(R() * 3);
  const rep = [Math.max(1, Math.round(w * (opts.density ?? 2.4))), Math.max(1, Math.round(h * 1.7))];
  const off = [R(), R()];
  const mk = (t) => {
    const c = t.clone();
    c.repeat.set(...rep);
    c.offset.set(...off);
    c.needsUpdate = true;
    return c;
  };
  const maps = { night: mk(FACADES[style].night[v]), day: mk(FACADES[style].day[v % 2]) };
  const m = new THREE.MeshStandardMaterial({
    map: maps.night,
    emissiveMap: maps.night,
    emissive: '#ffffff',
    emissiveIntensity: 0.9,
    color: style === 'glass' ? '#ffffff' : ['#ffffff', '#f3e3c8', '#e3e6ec', '#dcc7a6'][Math.floor(R() * 4)],
    roughness: style === 'glass' ? 0.18 : 0.6,
    metalness: style === 'glass' ? 0.45 : 0.05,
  });
  m.userData.maps = maps;
  return tag(m, 'window');
}

const roofMat = mat('#3d4352', { roughness: 0.8 });
const steel = mat('#c9ced8', { metalness: 1, roughness: 0.25 });

function waterTank() {
  const g = new THREE.Group();
  const wood = mat('#6a4a32', { roughness: 0.9 });
  for (const [x, z] of [[-0.04, -0.04], [0.04, -0.04], [-0.04, 0.04], [0.04, 0.04]]) g.add(box(0.012, 0.06, 0.012, steel, x, 0, z));
  g.add(cyl(0.065, 0.065, 0.1, wood, 12, 0, 0.06));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.05, 12), wood);
  cone.position.y = 0.185;
  g.add(cone);
  return g;
}

// Tòa nhà phố thường, có mái kỹ thuật, bồn nước kiểu New York
export function tower(w, d, h, opts = {}) {
  const g = new THREE.Group();
  const side = facadeMat(opts.style ?? 'grid', w, h);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, roofMat, roofMat, side, side]);
  body.position.y = h / 2;
  g.add(body);
  // gờ mái
  g.add(box(w + 0.03, 0.03, d + 0.03, mat('#8b8f99'), 0, h - 0.015));
  if (opts.tank) {
    const t = waterTank();
    t.position.set(w * 0.2, h, d * 0.15);
    g.add(t);
  } else if (R() < 0.6) {
    g.add(box(w * 0.45, 0.07, d * 0.4, roofMat, -w * 0.1, h, 0));
  }
  if (opts.crown) g.add(box(w + 0.01, 0.035, d + 0.01, neon(opts.crown, 1.6), 0, h - 0.06));
  if (opts.antenna) {
    g.add(beam(new THREE.Vector3(0, h, 0), new THREE.Vector3(0, h + 0.45, 0), 0.012, steel));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lamp('#ff2030', 3));
    tip.position.y = h + 0.47;
    g.add(tip);
    blinkers.push(tip.material);
  }
  return g;
}

// ---------- Empire State: các tầng lùi Art Deco + chóp tháp ----------
export function empireState() {
  const g = new THREE.Group();
  let y = 0;
  const stack = [
    [1.0, 0.8, 0.22],
    [0.84, 0.66, 0.2],
    [0.7, 0.54, 0.14],
    [0.56, 0.42, 1.55],
    [0.48, 0.36, 0.16],
    [0.4, 0.3, 0.12],
    [0.32, 0.24, 0.1],
  ];
  const crownBands = [];
  stack.forEach(([w, d, h], k) => {
    const side = facadeMat('deco', w, h, { density: 3.2 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, roofMat, roofMat, side, side]);
    m.position.y = y + h / 2;
    g.add(m);
    // cánh trụ đá nhô ra ở 4 góc thân chính
    if (k === 3) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.05, h, 0.05, mat('#cfc6b2'), (x * w) / 2, y, (z * d) / 2));
    if (k >= 4) crownBands.push([w, d, y + h]);
    y += h;
  });
  // đèn pha chiếu đỉnh: đỏ - trắng - xanh
  ['#ff2440', '#ffffff', '#2f6bff'].forEach((c, k) => {
    const [w, d, yy] = crownBands[k];
    g.add(box(w + 0.015, 0.03, d + 0.015, neon(c, 1.5), 0, yy - 0.03));
  });
  // cột buồm (mooring mast) bát giác + kim thu sóng
  const deco = mat('#d9d2c2', { roughness: 0.5 });
  g.add(cyl(0.1, 0.12, 0.1, deco, 8, 0, y));
  y += 0.1;
  const mast = cyl(0.06, 0.09, 0.32, deco, 8, 0, y);
  g.add(mast);
  ['#ff2440', '#ffffff', '#2f6bff'].forEach((c, k) => g.add(cyl(0.083 - k * 0.009, 0.087 - k * 0.009, 0.03, neon(c, 1.6), 8, 0, y + 0.04 + k * 0.1)));
  y += 0.32;
  g.add(cyl(0.035, 0.05, 0.14, deco, 8, 0, y));
  y += 0.14;
  g.add(beam(new THREE.Vector3(0, y, 0), new THREE.Vector3(0, y + 0.55, 0), 0.016, steel, 6, 0.006));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lamp('#ff2030', 3));
  tip.position.y = y + 0.57;
  g.add(tip);
  blinkers.push(tip.material);
  return g;
}

// ---------- Chrysler: vương miện thép không gỉ nhiều tầng vòm ----------
export function chrysler() {
  const g = new THREE.Group();
  g.add(tower(0.52, 0.52, 0.4, { style: 'brick' }));
  const shaft = tower(0.34, 0.34, 1.75, { style: 'deco' });
  shaft.position.y = 0.4;
  g.add(shaft);
  let y = 2.15;
  for (let k = 0; k < 5; k++) {
    const w = 0.3 - k * 0.05;
    g.add(taper(w, w * 0.86, 0.1, steel, y));
    // dải cửa sổ hình nan quạt phát sáng
    const band = taper(w * 0.93, w * 0.83, 0.02, neon('#fff1c8', 1.3), y + 0.05);
    band.scale.set(1.02, 1, 1.02);
    g.add(band);
    y += 0.1;
  }
  g.add(beam(new THREE.Vector3(0, y, 0), new THREE.Vector3(0, y + 0.42, 0), 0.03, steel, 8, 0.002));
  return g;
}

// ---------- One World Trade Center: khối vuông xoắn thành bát giác ----------
export function oneWTC() {
  const g = new THREE.Group();
  const glass = facadeMat('glass', 0.5, 2.6, { density: 3 });
  g.add(box(0.52, 0.28, 0.52, facadeMat('glass', 0.52, 0.28)));
  const h = 2.5;
  const geo = new THREE.CylinderGeometry(0.17, 0.36, h, 4, 16).toNonIndexed();
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) + h / 2) / h;
    const a = (Math.PI / 4) * t;
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), pos.getY(i), x * Math.sin(a) + z * Math.cos(a));
  }
  geo.computeVertexNormals();
  const shaft = new THREE.Mesh(geo, glass);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = 0.28 + h / 2;
  g.add(shaft);
  const top = 0.28 + h;
  g.add(box(0.26, 0.05, 0.26, steel, 0, top));
  g.add(beam(new THREE.Vector3(0, top + 0.05, 0), new THREE.Vector3(0, top + 0.95, 0), 0.018, mat('#f1f2f5', { metalness: 0.6, roughness: 0.3 }), 8, 0.007));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), lamp('#ffffff', 4));
  tip.position.y = top + 0.97;
  g.add(tip);
  blinkers.push(tip.material);
  return g;
}

// ---------- Tượng Nữ Thần Tự Do ----------
export function liberty() {
  const g = new THREE.Group();
  const granite = mat('#cdbf9f', { roughness: 0.85, emissive: '#7a6a48', emissiveIntensity: 0.22 });
  const graniteDark = mat('#a99b7c', { roughness: 0.9, emissive: '#5a4c30', emissiveIntensity: 0.2 });
  const copper = mat('#5aa48c', { roughness: 0.55, metalness: 0.25, emissive: '#215c4d', emissiveIntensity: 0.35 });
  const goldLeaf = mat('#ffcf4a', { metalness: 1, roughness: 0.25, emissive: '#ff9a1f', emissiveIntensity: 1.2 });

  // Pháo đài Wood hình ngôi sao 11 cánh
  const star = new THREE.Shape();
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2;
    const r = k % 2 ? 0.44 : 0.62;
    star[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const fort = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.1, bevelEnabled: false }), graniteDark);
  fort.rotation.x = -Math.PI / 2;
  g.add(fort);
  let y = 0.1;
  // Bệ đá granite: chân bệ, thân vát, gờ, tầng ban công, đỉnh
  g.add(box(0.5, 0.08, 0.5, granite, 0, y));
  y += 0.08;
  g.add(taper(0.46, 0.42, 0.12, granite, y));
  y += 0.12;
  g.add(taper(0.4, 0.36, 0.34, granite, y));
  // ô cửa trang trí trên thân bệ
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const p = box(0.12, 0.16, 0.01, graniteDark, 0, y + 0.08, 0);
    p.position.x = Math.sin(a) * 0.186;
    p.position.z = Math.cos(a) * 0.186;
    p.rotation.y = a;
    g.add(p);
  }
  y += 0.34;
  g.add(box(0.42, 0.035, 0.42, granite, 0, y));
  y += 0.035;
  g.add(box(0.34, 0.1, 0.34, granite, 0, y));
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    for (const s of [-1, 0, 1]) {
      const hole = box(0.04, 0.06, 0.01, mat('#2a261f'), 0, y + 0.02, 0);
      hole.position.x = Math.sin(a) * 0.171 + Math.cos(a) * s * 0.08;
      hole.position.z = Math.cos(a) * 0.171 - Math.sin(a) * s * 0.08;
      hole.rotation.y = a;
      g.add(hole);
    }
  }
  y += 0.1;
  g.add(box(0.37, 0.03, 0.37, granite, 0, y));
  y += 0.03;

  // Tượng đồng (mặt nhìn +z)
  const s = new THREE.Group();
  s.position.y = y;
  g.add(s);
  g.userData.statue = s;
  // Áo choàng nhiều nếp gấp
  const prof = [
    [0.15, 0], [0.155, 0.04], [0.145, 0.2], [0.125, 0.38], [0.11, 0.5], [0.112, 0.58], [0.104, 0.64], [0.08, 0.68], [0.045, 0.7], [0.03, 0.72],
  ].map(([r, h]) => new THREE.Vector2(r, h));
  const robeGeo = new THREE.LatheGeometry(prof, 64);
  const rp = robeGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i);
    const h = rp.getY(i);
    const z = rp.getZ(i);
    const a = Math.atan2(z, x);
    const fold = (Math.sin(a * 13 + h * 7) * 0.5 + Math.sin(a * 7 - h * 11) * 0.5) * 0.012 * (1.1 - h / 0.72);
    const k = 1 + fold / Math.max(0.03, Math.hypot(x, z));
    rp.setXYZ(i, x * k, h, z * k * 0.86);
  }
  robeGeo.computeVertexNormals();
  s.add(new THREE.Mesh(robeGeo, copper));
  // Khăn choàng vắt chéo qua vai trái
  const drape = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 24, Math.PI * 1.1), copper);
  drape.position.set(0.01, 0.55, 0.01);
  drape.rotation.set(0.25, 0.1, -0.9);
  s.add(drape);
  // Đầu, mũi, tóc
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 16), copper);
  head.scale.set(0.92, 1.1, 0.98);
  head.position.set(0, 0.78, 0.005);
  s.add(head);
  s.add(cyl(0.03, 0.035, 0.05, copper, 12, 0, 0.7));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.025, 6), copper);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.775, 0.052);
  s.add(nose);
  // Vương miện 7 tia
  s.add(cyl(0.052, 0.054, 0.022, copper, 20, 0, 0.805));
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + ((k - 3) / 3) * 1.25; // quạt về phía trước
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.1, 5), copper);
    const dir = new THREE.Vector3(Math.cos(a + Math.PI), 0.28, -Math.sin(a + Math.PI)).normalize();
    ray.position.set(0, 0.818, 0).addScaledVector(dir, 0.1);
    ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    s.add(ray);
  }
  // Tay phải giơ cao cầm đuốc (bên phải tượng = -x khi nhìn +z)
  const shoulderR = new THREE.Vector3(-0.08, 0.66, 0);
  const elbowR = new THREE.Vector3(-0.12, 0.83, 0.01);
  const handR = new THREE.Vector3(-0.125, 1.0, 0.0);
  s.add(beam(shoulderR, elbowR, 0.03, copper, 10, 0.026));
  s.add(beam(elbowR, handR, 0.024, copper, 10, 0.02));
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), copper);
  hand.position.copy(handR);
  s.add(hand);
  s.add(cyl(0.014, 0.012, 0.08, copper, 10, handR.x, handR.y + 0.005, handR.z));
  const balcony = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 20), goldLeaf);
  balcony.rotation.x = Math.PI / 2;
  balcony.position.set(handR.x, handR.y + 0.09, handR.z);
  s.add(balcony);
  s.add(cyl(0.028, 0.016, 0.03, copper, 12, handR.x, handR.y + 0.07, handR.z));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), goldLeaf);
  flame.scale.set(1, 1.7, 1);
  flame.position.set(handR.x, handR.y + 0.14, handR.z);
  s.add(flame);
  // Tay trái ôm phiến đá khắc "JULY IV MDCCLXXVI"
  const shoulderL = new THREE.Vector3(0.08, 0.66, 0);
  const elbowL = new THREE.Vector3(0.12, 0.52, 0.02);
  const handL = new THREE.Vector3(0.1, 0.55, 0.09);
  s.add(beam(shoulderL, elbowL, 0.028, copper, 10, 0.026));
  s.add(beam(elbowL, handL, 0.024, copper, 10, 0.022));
  const tablet = box(0.075, 0.15, 0.022, copper, 0, -0.075, 0);
  const tg = new THREE.Group();
  tg.add(tablet);
  tg.position.set(0.11, 0.6, 0.075);
  tg.rotation.set(-0.25, 0.25, -0.35);
  s.add(tg);
  // Chân phải bước tới, xích gãy dưới chân
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), copper);
  foot.scale.set(1, 0.5, 1.5);
  foot.position.set(-0.05, 0.01, 0.15);
  s.add(foot);

  s.scale.setScalar(1.05);
  g.userData.flame = flame;
  // Đèn: lửa đuốc + 2 đèn pha chiếu tượng
  const fl = addLight(new THREE.PointLight('#ffb347', 1.6, 2.5, 2));
  fl.position.set(handR.x * 1.05, y + (handR.y + 0.16) * 1.05, 0);
  g.add(fl);
  for (const sx of [-1, 1]) {
    const sp = addLight(new THREE.SpotLight('#fff0d8', 5, 3.2, 0.5, 0.6, 1.5));
    sp.position.set(sx * 0.45, 0.25, 0.6);
    sp.target.position.set(0, y + 0.6, 0);
    g.add(sp, sp.target);
  }
  return g;
}

// ---------- Cầu Cổng Vàng (chạy theo trục z) ----------
export function goldenGate() {
  const g = new THREE.Group();
  const orange = mat('#c0392b', { roughness: 0.5, emissive: '#5a1408', emissiveIntensity: 0.25 });
  const deckY = 0.42;
  const L = 1.65; // nửa chiều dài cầu
  const towerZ = 0.72;
  const top = 1.55;
  // mặt cầu + giàn thép bên dưới
  g.add(box(0.3, 0.035, L * 2, mat('#3a3d45', { roughness: 0.8 }), 0, deckY));
  g.add(box(0.3, 0.07, L * 2, orange, 0, deckY - 0.07));
  for (let z = -L; z <= L + 1e-6; z += 0.08) for (const x of [-0.15, 0.15]) {
    const d = beam(new THREE.Vector3(x, deckY - 0.07, z), new THREE.Vector3(x, deckY, z + 0.08), 0.006, orange, 4);
    g.add(d);
  }
  // hai trụ tháp kiểu Art Deco
  for (const zt of [-towerZ, towerZ]) {
    for (const x of [-0.16, 0.16]) {
      const leg = taper(0.075, 0.05, top, orange, 0);
      leg.position.x = x;
      leg.position.z = zt;
      g.add(leg);
      // khoảng lõm dọc thân trụ
      g.add(box(0.012, top - 0.2, 0.06, mat('#8e2a1f'), x + Math.sign(x) * 0.031, 0.1, zt));
    }
    for (const yy of [0.2, deckY + 0.42, deckY + 0.72, top - 0.22, top - 0.05]) g.add(box(0.34, 0.055, 0.05, orange, 0, yy, zt));
    // chân trụ bê tông dưới nước
    g.add(box(0.46, 0.08, 0.2, mat('#8d8a84'), 0, -0.02, zt));
  }
  // cáp chính + dây treo
  const cableMat = mat('#b3361f', { roughness: 0.4 });
  const hang = [];
  const lampPts = [];
  for (const x of [-0.16, 0.16]) {
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const z = -L + (i / 80) * 2 * L;
      let y;
      if (Math.abs(z) <= towerZ) y = deckY + 0.08 + (top - deckY - 0.08) * Math.pow(z / towerZ, 2);
      else {
        const t = (Math.abs(z) - towerZ) / (L - towerZ);
        y = top - (top - deckY - 0.05) * (1 - Math.pow(1 - t, 1.6));
      }
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.012, 6), cableMat));
    for (let i = 2; i < 80; i += 2) {
      const p = pts[i];
      if (Math.abs(Math.abs(p.z) - towerZ) < 0.03) continue;
      hang.push([p.x, p.y, p.z]);
      if (i % 4 === 0) lampPts.push(p);
    }
  }
  const hm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 3), cableMat, hang.length);
  const m4 = new THREE.Matrix4();
  hang.forEach(([x, y, z], i) => {
    const len = y - deckY;
    m4.compose(new THREE.Vector3(x, deckY + len / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, len, 1));
    hm.setMatrixAt(i, m4);
  });
  g.add(hm);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 6, 4), lamp('#ffd27a', 3), lampPts.length);
  lampPts.forEach((p, i) => lamps.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
  lamps.userData.noShadow = true;
  g.add(lamps);
  // khối neo cáp hai đầu
  for (const s of [-1, 1]) g.add(box(0.42, 0.42, 0.22, mat('#9c978d', { roughness: 0.9 }), 0, 0, s * (L - 0.05)));
  return g;
}

// ---------- Điện Capitol ----------
function portico(width, cols, h, material) {
  const g = new THREE.Group();
  const step = width / (cols - 1);
  for (let k = 0; k < cols; k++) g.add(cyl(0.012, 0.014, h, material, 8, -width / 2 + k * step, 0));
  g.add(box(width + 0.05, 0.025, 0.07, material, 0, h));
  const tri = new THREE.Shape([new THREE.Vector2(-width / 2 - 0.03, 0), new THREE.Vector2(width / 2 + 0.03, 0), new THREE.Vector2(0, 0.07)]);
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.07, bevelEnabled: false }), material);
  ped.position.set(0, h + 0.025, -0.035);
  g.add(ped);
  return g;
}
export function capitol() {
  const g = new THREE.Group();
  const white = mat('#f3efe4', { roughness: 0.65, emissive: '#efe2c2', emissiveIntensity: 0.28 });
  const grey = mat('#d9d3c4', { roughness: 0.7 });
  g.add(box(2.1, 0.06, 0.9, grey, 0, 0, 0)); // nền bậc thềm
  const y0 = 0.06;
  // khối giữa + 2 hành lang + 2 cánh (Thượng viện, Hạ viện)
  g.add(box(0.7, 0.3, 0.55, white, 0, y0));
  for (const s of [-1, 1]) {
    g.add(box(0.22, 0.26, 0.4, white, s * 0.46, y0));
    g.add(box(0.42, 0.28, 0.6, white, s * 0.78, y0));
    const pw = portico(0.3, 8, 0.2, white);
    pw.position.set(s * 0.78, y0 + 0.05, 0.33);
    g.add(pw);
    g.add(box(0.44, 0.02, 0.62, grey, s * 0.78, y0 + 0.28));
  }
  const pc = portico(0.4, 10, 0.24, white);
  pc.position.set(0, y0 + 0.04, 0.31);
  g.add(pc);
  g.add(box(0.72, 0.02, 0.57, grey, 0, y0 + 0.3));
  // mái vòm gang nhiều tầng
  let y = y0 + 0.32;
  g.add(cyl(0.28, 0.29, 0.05, white, 32, 0, y));
  y += 0.05;
  g.add(cyl(0.22, 0.22, 0.17, white, 32, 0, y));
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    g.add(cyl(0.008, 0.009, 0.17, white, 6, Math.cos(a) * 0.255, y, Math.sin(a) * 0.255));
  }
  y += 0.17;
  g.add(cyl(0.27, 0.27, 0.025, white, 32, 0, y));
  y += 0.025;
  g.add(cyl(0.22, 0.24, 0.07, white, 32, 0, y));
  y += 0.07;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white);
  dome.scale.y = 1.25;
  dome.position.y = y;
  g.add(dome);
  for (let k = 0; k < 18; k++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.004, 4, 16, Math.PI / 2), grey);
    const holder = new THREE.Group();
    holder.rotation.y = (k / 18) * Math.PI * 2;
    rib.rotation.y = 0;
    holder.add(rib);
    holder.scale.y = 1.25;
    holder.position.y = y;
    g.add(holder);
  }
  y += 0.27;
  // đèn lồng đỉnh vòm + tượng Tự Do bằng đồng
  g.add(cyl(0.045, 0.05, 0.08, white, 12, 0, y));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.add(cyl(0.004, 0.004, 0.08, white, 4, Math.cos(a) * 0.05, y, Math.sin(a) * 0.05));
  }
  y += 0.08;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), white);
  cap.position.y = y;
  g.add(cap);
  const bronze = mat('#4a3a2a', { metalness: 0.7, roughness: 0.4 });
  g.add(cyl(0.008, 0.014, 0.07, bronze, 8, 0, y + 0.04));
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), bronze);
  h.position.y = y + 0.12;
  g.add(h);
  // cờ Mỹ trên nóc cánh
  const flag = box(0.1, 0.06, 0.004, neon('#ff3149', 0.4), 0.05, 0, 0);
  const fg = new THREE.Group();
  fg.add(beam(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.22, 0), 0.004, steel));
  flag.position.y = 0.15;
  fg.add(flag);
  fg.position.set(0.78, y0 + 0.3, 0);
  g.add(fg);
  return g;
}

// ---------- Space Needle ----------
export function spaceNeedle() {
  const g = new THREE.Group();
  const white = mat('#eef0f4', { roughness: 0.35, metalness: 0.3, emissive: '#8892c0', emissiveIntensity: 0.15 });
  // 3 cặp chân dáng đồng hồ cát
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const p = (r, da, y) => new THREE.Vector3(Math.cos(a + s * da) * r, y, Math.sin(a + s * da) * r);
      const curve = new THREE.CatmullRomCurve3([p(0.46, 0.32, 0), p(0.22, 0.12, 0.55), p(0.11, 0.06, 1.0), p(0.14, 0.2, 1.55), p(0.2, 0.3, 1.95)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.022, 6), white));
    }
    // giằng ngang
    for (const yy of [0.35, 1.25]) {
      const r = yy < 1 ? 0.3 : 0.12;
      g.add(beam(new THREE.Vector3(Math.cos(a) * r, yy, Math.sin(a) * r), new THREE.Vector3(Math.cos(a + 2.094) * r, yy, Math.sin(a + 2.094) * r), 0.008, white, 4));
    }
  }
  g.add(cyl(0.055, 0.055, 2.0, mat('#b9bec9', { metalness: 0.5 }), 12));
  // tầng nhà hình đĩa bay
  const disc = new THREE.LatheGeometry(
    [[0.12, 1.92], [0.3, 2.0], [0.5, 2.08], [0.56, 2.12], [0.56, 2.15], [0.5, 2.19], [0.36, 2.25], [0.18, 2.3], [0.07, 2.33]].map(([r, y]) => new THREE.Vector2(r, y)),
    48,
  );
  g.add(new THREE.Mesh(disc, white));
  g.add(cyl(0.52, 0.52, 0.035, tag(mat('#1d3550', { metalness: 0.6, roughness: 0.15, emissive: '#ffd27a', emissiveIntensity: 0.9 }), 'lamp'), 48, 0, 2.115));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.012, 6, 64), neon('#ffffff', 1.4));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 2.1;
  g.add(halo);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    g.add(beam(new THREE.Vector3(Math.cos(a) * 0.5, 2.1, Math.sin(a) * 0.5), new THREE.Vector3(Math.cos(a) * 0.6, 2.1, Math.sin(a) * 0.6), 0.004, white, 3));
  }
  g.add(beam(new THREE.Vector3(0, 2.33, 0), new THREE.Vector3(0, 2.95, 0), 0.02, white, 8, 0.004));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), lamp('#ff2030', 3));
  tip.position.y = 2.96;
  g.add(tip);
  blinkers.push(tip.material);
  return g;
}

// ---------- Núi Rushmore ----------
function craggy(radius, detail, amp, material) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 7.1) * Math.cos(v.y * 6.3) * Math.sin(v.z * 5.7 + v.x * 3.1);
    v.multiplyScalar(1 + n * amp);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}
function bust(k, stone) {
  const g = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), stone);
  skull.scale.set(0.82, 1.15, 0.85);
  g.add(skull);
  // trán, lông mày
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.05), stone);
  brow.position.set(0, 0.04, 0.105);
  g.add(brow);
  // mũi
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 4), stone);
  nose.rotation.x = Math.PI / 2 - 0.35;
  nose.position.set(0, -0.01, 0.13);
  g.add(nose);
  // hốc mắt
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), mat('#6f6860'));
    eye.position.set(s * 0.045, 0.015, 0.105);
    g.add(eye);
  }
  // cằm và hàm (Lincoln có râu, hàm dài hơn)
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), stone);
  jaw.scale.set(1, k === 3 ? 1.1 : 0.85, 0.8);
  jaw.position.set(0, k === 3 ? -0.11 : -0.09, 0.04);
  g.add(jaw);
  // Washington có cổ áo, Roosevelt đeo kính
  if (k === 0) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 16, Math.PI), stone);
    collar.position.set(0, -0.2, 0.03);
    collar.rotation.x = Math.PI / 2 + 0.2;
    g.add(collar);
  }
  if (k === 2) {
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.012, 0.01), mat('#7c766d'));
    glasses.position.set(0, 0.015, 0.128);
    g.add(glasses);
  }
  return g;
}
export function rushmore() {
  const g = new THREE.Group();
  const granite = mat('#a49b92', { roughness: 0.95, flatShading: true, emissive: '#3a3644', emissiveIntensity: 0.3 });
  const face = mat('#cfc8bc', { roughness: 0.85, emissive: '#d8c9a8', emissiveIntensity: 0.25 });
  const main = craggy(1, 3, 0.12, granite);
  main.scale.set(1.45, 0.82, 0.7);
  main.position.set(0, 0.3, -0.12);
  g.add(main);
  const side = craggy(0.6, 2, 0.15, granite);
  side.position.set(1.1, 0.15, -0.2);
  g.add(side);
  // mặt vách được cắt phẳng để tạc tượng
  const cliff = craggy(0.75, 2, 0.05, face);
  cliff.scale.set(1.3, 0.65, 0.35);
  cliff.position.set(-0.05, 0.55, 0.28);
  g.add(cliff);
  // Washington, Jefferson, Roosevelt, Lincoln (trái → phải, nhìn từ trước)
  [[-0.55, 0.72, 0.5], [-0.24, 0.66, 0.44], [0.06, 0.62, 0.42], [0.42, 0.6, 0.52]].forEach(([x, y, z], k) => {
    const b = bust(k, face);
    b.position.set(x, y, z);
    b.rotation.y = -0.12 + k * 0.05;
    g.add(b);
  });
  // đống đá vụn dưới chân vách
  for (let k = 0; k < 9; k++) {
    const rock = craggy(0.06 + R() * 0.06, 0, 0.2, granite);
    rock.position.set(-0.7 + k * 0.17, 0.04, 0.62 + R() * 0.12);
    g.add(rock);
  }
  // rừng thông Black Hills
  const pine = mat('#1f4a2e', { roughness: 0.9 });
  for (let k = 0; k < 22; k++) {
    const a = R() * Math.PI * 2;
    const r = 1.2 + R() * 0.45;
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28 + R() * 0.12, 6), pine);
    t.position.set(Math.cos(a) * r * 1.1, 0.15, Math.sin(a) * r * 0.55);
    g.add(t);
  }
  return g;
}

// ---------- Las Vegas ----------
export function stratTower() {
  const g = new THREE.Group();
  const conc = mat('#d9d4cc', { roughness: 0.7 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    g.add(beam(new THREE.Vector3(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12), new THREE.Vector3(Math.cos(a) * 0.06, 2.3, Math.sin(a) * 0.06), 0.035, conc, 8));
  }
  g.add(cyl(0.05, 0.07, 2.4, conc, 12));
  const pod = new THREE.LatheGeometry(
    [[0.06, 2.25], [0.22, 2.32], [0.27, 2.4], [0.27, 2.5], [0.22, 2.58], [0.1, 2.62]].map(([r, y]) => new THREE.Vector2(r, y)),
    32,
  );
  g.add(new THREE.Mesh(pod, conc));
  g.add(cyl(0.275, 0.275, 0.04, neon('#ff3df2', 1.8), 32, 0, 2.42));
  g.add(beam(new THREE.Vector3(0, 2.62, 0), new THREE.Vector3(0, 3.0, 0), 0.02, steel, 6, 0.008));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), lamp('#ff2030', 3));
  tip.position.y = 3.02;
  g.add(tip);
  blinkers.push(tip.material);
  return g;
}

// Khách sạn cong mặt kính vàng
// Khách sạn cong kiểu Vegas (Wynn/Encore): kính màu đồng, vạch tầng, cửa sổ sáng về đêm
const HOTEL_TEX = {};
function hotelTex(night) {
  const key = night ? 'n' : 'd';
  if (HOTEL_TEX[key]) return HOTEL_TEX[key];
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = night ? '#1a1208' : '#f0c98c';
  g.fillRect(0, 0, 64, 64);
  // kính: dải sáng tối xen kẽ theo chiều ngang
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, night ? 'rgba(255,190,110,0.0)' : 'rgba(255,235,200,0.35)');
  gr.addColorStop(1, night ? 'rgba(255,190,110,0.0)' : 'rgba(90,60,30,0.25)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  if (night) {
    for (let x = 0; x < 64; x += 8) for (let y = 6; y < 58; y += 26) if (Math.random() < 0.7) {
      g.fillStyle = `rgba(255,${190 + Math.random() * 50},${110 + Math.random() * 60},${0.55 + Math.random() * 0.45})`;
      g.fillRect(x + 1, y, 6, 18);
    }
  } else {
    g.fillStyle = 'rgba(255,240,215,0.5)';
    for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 1, 64);
  }
  // vạch sàn tầng
  g.fillStyle = night ? '#3a2a16' : '#e8d4ae';
  g.fillRect(0, 0, 64, 4);
  g.fillRect(0, 31, 64, 3);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (HOTEL_TEX[key] = t);
}

export function curvedHotel(h, color) {
  const g = new THREE.Group();
  const arc = (r0, r1, a) => {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, r1, -a, a, false);
    sh.absarc(0, 0, r0, a, -a, true);
    return sh;
  };
  const maps = { day: hotelTex(false).clone(), night: hotelTex(true).clone() };
  for (const t of Object.values(maps)) {
    t.repeat.set(5, h * 7);
    t.needsUpdate = true;
  }
  const glass = new THREE.MeshStandardMaterial({ map: maps.night, emissiveMap: maps.night, emissive: '#ffffff', emissiveIntensity: 0.9, color: '#ffffff', metalness: 0.08, roughness: 0.45 });
  glass.userData.maps = maps;
  tag(glass, 'window');
  const cap = mat('#6b5233', { metalness: 0.5, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(arc(0.44, 0.62, 0.55), { depth: h, bevelEnabled: false, curveSegments: 28 }), [cap, glass]);
  body.rotation.x = -Math.PI / 2;
  body.position.x = -0.53;
  g.add(body);
  // khối đế (sảnh casino) rộng, thấp
  const pod = new THREE.Mesh(new THREE.ExtrudeGeometry(arc(0.3, 0.74, 0.7), { depth: 0.16, bevelEnabled: false, curveSegments: 28 }), mat('#e9dcc2', { roughness: 0.6 }));
  pod.rotation.x = -Math.PI / 2;
  pod.position.x = -0.53;
  g.add(pod);
  // mái vát mỏng + dải đèn
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(arc(0.43, 0.64, 0.56), { depth: 0.04, bevelEnabled: false, curveSegments: 28 }), cap);
  roof.rotation.x = -Math.PI / 2;
  roof.position.set(-0.53, h, 0);
  g.add(roof);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.635, 0.012, 6, 40, 1.1), neon(color, 2));
  crown.rotation.set(Math.PI / 2, 0, -0.55);
  crown.position.set(-0.53, h - 0.02, 0);
  g.add(crown);
  return g;
}

export function vegasTower(w, d, h, color) {
  // khách sạn kính; chỉ giữ 1 dải đèn trên nóc (viền neon dọc cạnh nhìn như viền vẽ, người chơi không thích)
  return tower(w, d, h, { style: 'glass', crown: color });
}
