import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { S, C } from './board.js';
import { upgradeLandmarks, vegasSign, plantForest, dressVehicles, setNight } from './real.js';
import { mountCredits } from './models.js';
import {
  R, tag, mat, neon, lamp, beam, blinkers, lights, tower,
  empireState, chrysler, oneWTC, liberty, goldenGate, capitol, spaceNeedle, rushmore, stratTower, curvedHotel, vegasTower,
} from './landmarks.js';

// Thành phố Mỹ giữa bàn cờ. x: Tây → Đông, z: Bắc → Nam.
const G = 0.1; // mặt đất
export const PLAZA_TOP = 0.32;
const H = (S - 2 * C) / 2;

// Vịnh New York (Đông Nam) và vịnh San Francisco (Tây)
const HARBOR = [[H, 2.2], [3.4, 2.8], [2.75, 3.7], [2.6, 4.6], [2.75, H], [H, H]];
const BAY = [[-H, -1.35], [-4.2, -1.3], [-3.7, -0.6], [-3.55, 0.2], [-3.9, 1.0], [-4.4, 1.35], [-H, 1.3]];

const PAL = {
  night: { grass: '#0e231a', nyc: '#151b36', desert: '#2c1d17', street: '#262d50', road: '#1d223c', sand: '#3a3326', line: '#c9a040' },
  day: { grass: '#3f8f35', nyc: '#666d7c', desert: '#d3a76c', street: '#5c616d', road: '#363a45', sand: '#ecc985', line: '#ffd23a' },
};

function canvas(n, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  draw(cv.getContext('2d'));
  return cv;
}
function srgb(cv) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function groundTexture(p) {
  const N = 1024;
  const k = N / (2 * H);
  const P = (v) => (v + H) * k;
  const t = srgb(
    canvas(N, (g) => {
      g.fillStyle = p.grass;
      g.fillRect(0, 0, N, N);
      // cỏ lốm đốm
      for (let i = 0; i < 1800; i++) {
        g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.04)`;
        g.beginPath();
        g.arc(R() * N, R() * N, 4 + R() * 14, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = p.nyc;
      g.fillRect(P(0.3), P(-H), P(H) - P(0.3), P(-0.3) - P(-H));
      g.fillStyle = p.desert;
      g.fillRect(P(-H), P(1.6), P(-0.3) - P(-H), P(H) - P(1.6));
      // lưới phố Manhattan
      g.strokeStyle = p.street;
      g.lineWidth = 0.14 * k;
      for (let v = 1.3; v < H; v += 1.0) {
        g.beginPath(); g.moveTo(P(v), P(-H)); g.lineTo(P(v), P(-0.3)); g.stroke();
        g.beginPath(); g.moveTo(P(0.3), P(-v)); g.lineTo(P(H), P(-v)); g.stroke();
      }
      // bãi cát ven nước
      g.strokeStyle = p.sand;
      g.lineJoin = 'round';
      g.lineWidth = 0.32 * k;
      for (const poly of [HARBOR, BAY]) {
        g.beginPath();
        poly.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](P(x), P(z)));
        g.closePath();
        g.stroke();
      }
      // vành đai + 4 đại lộ
      const roads = [[0, -2.75, 0, -H], [0, 2.75, 0, H], [-2.75, 0, -3.6, 0], [2.75, 0, H, 0], [-3.3, 1.6, -3.3, H]];
      g.strokeStyle = p.road;
      g.lineWidth = 0.6 * k;
      g.beginPath(); g.arc(P(0), P(0), 2.75 * k, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 0.5 * k;
      for (const [x1, z1, x2, z2] of roads) { g.beginPath(); g.moveTo(P(x1), P(z1)); g.lineTo(P(x2), P(z2)); g.stroke(); }
      g.strokeStyle = p.line;
      g.lineWidth = 0.035 * k;
      g.setLineDash([0.18 * k, 0.16 * k]);
      g.beginPath(); g.arc(P(0), P(0), 2.75 * k, 0, Math.PI * 2); g.stroke();
      for (const [x1, z1, x2, z2] of roads) { g.beginPath(); g.moveTo(P(x1), P(z1)); g.lineTo(P(x2), P(z2)); g.stroke(); }
    }),
  );
  t.anisotropy = 8;
  return t;
}

function plazaTexture() {
  return srgb(
    canvas(1024, (g) => {
      const c = 512;
      for (let k = 0; k < 26; k++) {
        g.beginPath();
        g.moveTo(c, c);
        g.arc(c, c, 512, (k / 26) * Math.PI * 2, ((k + 1) / 26) * Math.PI * 2);
        g.closePath();
        g.fillStyle = k % 2 ? '#f4efe6' : '#c8243a';
        g.fill();
      }
      g.beginPath();
      g.arc(c, c, 400, 0, Math.PI * 2);
      g.fillStyle = '#16245c';
      g.fill();
      g.lineWidth = 10;
      g.strokeStyle = '#ffd45a';
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = '700 58px serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let k = 0; k < 13; k++) {
        const a = (k / 13) * Math.PI * 2 - Math.PI / 2;
        g.fillText('★', c + Math.cos(a) * 330, c + Math.sin(a) * 330);
      }
      g.fillStyle = '#ffd45a';
      g.font = '700 150px serif';
      g.fillText('★', c, c + 6);
    }),
  );
}

function signTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 384;
  const g = cv.getContext('2d');
  g.fillStyle = '#0a0620';
  g.fillRect(0, 0, 1024, 384);
  g.strokeStyle = '#ffd45a';
  g.lineWidth = 14;
  g.setLineDash([2, 26]);
  g.lineCap = 'round';
  g.strokeRect(24, 24, 976, 336);
  g.setLineDash([]);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 170px "Oswald", sans-serif';
  g.shadowColor = '#ff2d55';
  g.shadowBlur = 40;
  g.fillStyle = '#ff8aa0';
  g.fillText('CỜ MỸ ĐẾ', 512, 175);
  g.shadowBlur = 0;
  g.font = '600 54px "Oswald", sans-serif';
  g.shadowColor = '#3fd0ff';
  g.shadowBlur = 24;
  g.fillStyle = '#bff0ff';
  g.fillText('★  CHÀO MỪNG TỚI NƯỚC MỸ  ★', 512, 300);
  return srgb(cv);
}

function dotTexture() {
  return new THREE.CanvasTexture(
    canvas(64, (g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.3, 'rgba(255,255,255,0.8)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    }),
  );
}

// ---------- Nước ----------
// Normal map lặp liền mạch từ tổng các sóng sin có tần số nguyên
function waterNormals() {
  const N = 256;
  const waves = Array.from({ length: 14 }, () => ({
    kx: Math.round((R() - 0.5) * 16),
    ky: Math.round((R() - 0.5) * 16),
    ph: R() * 6.28,
    a: 0.4 + R(),
  }));
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let v = 0;
      for (const w of waves) v += Math.sin(((w.kx * x + w.ky * y) / N) * Math.PI * 2 + w.ph) * w.a;
      h[y * N + x] = v;
    }
  const cv = canvas(N, (g) => {
    const img = g.createImageData(N, N);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x - 1 + N) % N)];
        const dy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
        const n = new THREE.Vector3(-dx * 0.35, -dy * 0.35, 1).normalize();
        const i = (y * N + x) * 4;
        img.data[i] = (n.x * 0.5 + 0.5) * 255;
        img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
        img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  });
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const WATER_COL = { night: '#0a2452', day: '#1689c4' };
const waters = [];

function waterPatch(poly, city) {
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const w = x1 - x0;
  const h = z1 - z0;
  const geo = new THREE.PlaneGeometry(w, h, Math.ceil(w * 22), Math.ceil(h * 22));
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, G + 0.03, (z0 + z1) / 2);
  const M = 512;
  const toC = ([x, z]) => [((x - x0) / w) * M, ((z - z0) / h) * M];
  const shape = (g) => {
    g.beginPath();
    poly.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...toC(p)));
    g.closePath();
  };
  const alpha = new THREE.CanvasTexture(canvas(M, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, M, M); g.fillStyle = '#fff'; shape(g); g.fill(); }));
  // bọt trắng ven bờ
  const foamTex = new THREE.CanvasTexture(
    canvas(M, (g) => {
      g.save();
      shape(g);
      g.clip();
      g.strokeStyle = '#fff';
      g.shadowColor = '#fff';
      for (const [lw, a] of [[14, 0.2], [6, 0.45], [2, 0.9]]) {
        g.globalAlpha = a;
        g.lineWidth = lw;
        g.shadowBlur = lw;
        shape(g);
        g.stroke();
      }
      g.restore();
    }),
  );
  WATER_SHAPES.push(poly);
  const foam = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ color: '#ffffff', alphaMap: foamTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, opacity: 0.55 }),
  );
  foam.userData.noShadow = true;
  city.add(foam);
  waters.push({ foam });
}

// Mặt nước thật: phản chiếu bầu trời/công trình, gợn sóng, vệt nắng (three.js Water)
const WATER_SHAPES = [];
let water = null;
function buildWater(city) {
  const shapes = WATER_SHAPES.map((poly) => new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))));
  const geo = new THREE.ShapeGeometry(shapes);
  const nm = waterNormals();
  nm.colorSpace = THREE.NoColorSpace;
  water = new Water(geo, {
    textureWidth: 512,
    textureHeight: 512,
    waterNormals: nm,
    sunDirection: new THREE.Vector3(-0.45, 0.8, 0.4).normalize(),
    sunColor: 0xffffff,
    waterColor: WATER_COL.night,
    distortionScale: 0.9,
    fog: true,
  });
  water.material.uniforms.size.value = 30;
  // bớt lớp sáng xám của mặt trời, phản chiếu trời nhiều hơn một chút → nước xanh trong
  water.material.fragmentShader = water.material.fragmentShader
    .replace('float rf0 = 0.02;', 'float rf0 = 0.07;')
    .replace('sunColor * diffuseLight * 0.3', 'sunColor * diffuseLight * 0.05')
    .replace('max( 0.0, dot( surfaceNormal, eyeDirection ) ) * waterColor', '( 0.55 + 0.45 * max( 0.0, dot( surfaceNormal, eyeDirection ) ) ) * waterColor');
  water.rotation.x = -Math.PI / 2;
  water.position.y = G + 0.03;
  water.userData.noShadow = true;
  // Ảnh phản chiếu tốn bằng cả một lần vẽ cảnh: chỉ cập nhật cách 1 khung hình
  const reflect = water.onBeforeRender;
  let frame = 0;
  water.onBeforeRender = function (...a) {
    if (frame++ % 2 === 0) reflect.apply(this, a);
  };
  city.add(water);
}

function updateWater(t) {
  if (water) water.material.uniforms.time.value = t * 0.55;
  for (const w of waters) {
    w.foam.material.opacity = 0.42 + Math.sin(t * 1.4) * 0.12;
  }
}

function wake() {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.7),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(
        canvas(64, (g) => {
          const gr = g.createLinearGradient(0, 0, 0, 64);
          gr.addColorStop(0, 'rgba(255,255,255,0.9)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(26, 0); g.lineTo(38, 0); g.lineTo(64, 64); g.lineTo(0, 64);
          g.fill();
        }),
      ),
      transparent: true,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, -0.03, 0.4);
  m.userData.noShadow = true;
  return m;
}

function ferry() {
  const g = new THREE.Group();
  const orange = mat('#f07a1a', { roughness: 0.5 });
  const white = mat('#f4f4f0', { roughness: 0.5 });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.07, 16), orange);
  hull.scale.set(1, 1, 2.6);
  hull.position.y = 0.035;
  g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.06, 0.5), orange);
  deck.position.y = 0.1;
  g.add(deck);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.3), white);
  cab.position.y = 0.155;
  g.add(cab);
  for (const z of [-0.08, 0.08]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 8), mat('#222'));
    c.position.set(0, 0.2, z);
    g.add(c);
  }
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.018, 0.48), tag(new THREE.MeshStandardMaterial({ color: '#203040', emissive: '#ffd27a', emissiveIntensity: 1.2 }), 'lamp'));
  win.position.y = 0.105;
  g.add(win);
  const wk = wake();
  wk.userData.keep = true;
  g.add(wk);
  return g;
}

function sailboat() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.04, 10), mat('#f4f4f0'));
  hull.scale.set(1, 1, 2.6);
  hull.position.y = 0.02;
  g.add(hull);
  g.add(beam(new THREE.Vector3(0, 0.03, 0.02), new THREE.Vector3(0, 0.34, 0.02), 0.004, mat('#999')));
  const sail = new THREE.Mesh(
    new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.15, 0), new THREE.Vector2(0, 0.28)])),
    mat('#fffdf5', { side: THREE.DoubleSide, roughness: 0.8 }),
  );
  sail.rotation.y = -Math.PI / 2;
  sail.position.set(0, 0.05, 0.03);
  g.add(sail);
  const w = wake();
  w.userData.keep = true;
  w.scale.set(0.5, 0.5, 1);
  w.position.z = 0.22;
  g.add(w);
  return g;
}

// ---------- Công trình phụ ----------
function pyramid() {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(0.95, 1.35, 4);
  const p = new THREE.Mesh(geo, mat('#1b1b2c', { metalness: 0.9, roughness: 0.15 }));
  p.rotation.y = Math.PI / 4;
  p.position.y = 0.675;
  g.add(p);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: new THREE.Color('#ffcf5a').multiplyScalar(2) }));
  edges.rotation.y = Math.PI / 4;
  edges.position.y = 0.675;
  g.add(edges);
  const beamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.14, 16, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#dfe9ff').multiplyScalar(1.4), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  beamMesh.position.y = 1.35 + 8;
  beamMesh.userData.noShadow = true;
  beamMesh.visible = false; // người chơi không thích cột sáng chiếu lên trời
  g.add(beamMesh);
  // tượng nhân sư phía trước
  const sph = mat('#c9a874', { roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.36), sph);
  body.position.set(0.55, 0.06, -0.85);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.12), sph);
  head.position.set(0.55, 0.17, -1.0);
  g.add(body, head);
  g.userData = { beam: beamMesh, edges };
  return g;
}

function ferrisWheel() {
  const g = new THREE.Group();
  const white = mat('#dfe3f2', { metalness: 0.6, roughness: 0.3 });
  const r = 0.8;
  const hubY = r + 0.25;
  for (const z of [-0.1, 0.1]) {
    g.add(beam(new THREE.Vector3(-0.4, 0, z), new THREE.Vector3(0, hubY, z), 0.025, white));
    g.add(beam(new THREE.Vector3(0.4, 0, z), new THREE.Vector3(0, hubY, z), 0.025, white));
  }
  const wheel = new THREE.Group();
  wheel.position.y = hubY;
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 8, 64), neon('#ff4fb4', 2)));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, 0.012, 6, 48), neon('#45d6ff', 1.8)));
  const cabMat = mat('#e9f4ff', { metalness: 0.3, roughness: 0.2, transparent: true, opacity: 0.85 });
  for (let k = 0; k < 12; k++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.012, 0.012), white);
    sp.rotation.z = (k / 12) * Math.PI;
    wheel.add(sp);
    const a = (k / 12) * Math.PI * 2;
    const cab = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), cabMat);
    cab.scale.set(1, 0.8, 1.3);
    cab.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    wheel.add(cab);
  }
  g.add(wheel);
  g.userData.wheel = wheel;
  return g;
}

function billboard() {
  const g = new THREE.Group();
  const metal = mat('#3a3f5c', { metalness: 0.8, roughness: 0.4 });
  for (const x of [-0.6, 0.6]) g.add(beam(new THREE.Vector3(x, 0, 0), new THREE.Vector3(x, 1.0, 0), 0.03, metal));
  const tex = signTexture();
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.72), tag(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 1.1 }), 'neon'));
  panel.position.y = 1.35;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.78, 0.05), metal);
  back.position.set(0, 1.35, -0.03);
  g.add(back, panel);
  return g;
}

function houseTexture() {
  return srgb(
    canvas(64, (g) => {
      g.fillStyle = '#0a0a12';
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#e0a54a';
      g.fillRect(12, 22, 12, 12);
      g.fillStyle = '#3a2a1a';
      g.fillRect(38, 22, 12, 12);
    }),
  );
}
const HOUSE_TEX = houseTexture();
const HOUSE_WALLS = ['#e9dcc4', '#c9d4e0', '#e7c9b8'].map((c) =>
  tag(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, emissiveMap: HOUSE_TEX, emissive: '#ffffff', emissiveIntensity: 0.9 }), 'window'),
);
const ROOFS = ['#7a3a2e', '#3c4c6a', '#4a4a4a'].map((c) => mat(c, { roughness: 0.8 }));

function house() {
  const g = new THREE.Group();
  const s = 0.28 + R() * 0.12;
  const body = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.7, s * 1.2), HOUSE_WALLS[Math.floor(R() * 3)]);
  body.position.y = s * 0.35;
  // mái dốc hai mái
  const roofShape = new THREE.Shape([new THREE.Vector2(-s * 0.58, 0), new THREE.Vector2(s * 0.58, 0), new THREE.Vector2(0, s * 0.42)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: s * 1.28, bevelEnabled: false }), ROOFS[Math.floor(R() * 3)]);
  roof.position.set(0, s * 0.7, -s * 0.64);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(s * 0.14, s * 0.3, s * 0.14), mat('#8a5a48'));
  chimney.position.set(s * 0.25, s * 0.95, s * 0.2);
  g.add(body, roof, chimney);
  return g;
}

const LEAF = [mat('#2f6b3a', { roughness: 0.9 }), mat('#3d7d3f', { roughness: 0.9 }), mat('#24563a', { roughness: 0.9 })];
const TRUNK = mat('#5a4030', { roughness: 0.9 });
function tree(kind = R() < 0.5 ? 'pine' : 'oak') {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.14, 5), TRUNK);
  trunk.position.y = 0.07;
  g.add(trunk);
  if (kind === 'pine') {
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.17 - k * 0.04, 0.22, 7), LEAF[2]);
      c.position.y = 0.18 + k * 0.12;
      g.add(c);
    }
  } else if (kind === 'palm') {
    trunk.scale.set(0.7, 4, 0.7);
    trunk.position.y = 0.28;
    for (let k = 0; k < 6; k++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.28, 4), LEAF[1]);
      leaf.position.y = 0.56;
      leaf.rotation.set(1.1, (k / 6) * Math.PI * 2, 0, 'YXZ');
      leaf.translateY(0.12);
      g.add(leaf);
    }
  } else {
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 + R() * 0.04, 1), LEAF[Math.floor(R() * 2)]);
      b.position.set((R() - 0.5) * 0.1, 0.24 + R() * 0.08, (R() - 0.5) * 0.1);
      g.add(b);
    }
  }
  return g;
}

function car(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.14), mat(color, { metalness: 0.6, roughness: 0.3 }));
  body.position.y = 0.06;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.12), mat('#18202e', { metalness: 0.6, roughness: 0.15 }));
  cab.position.set(-0.02, 0.12, 0);
  g.add(body, cab);
  for (const [x, z] of [[-0.09, -0.07], [0.09, -0.07], [-0.09, 0.07], [0.09, 0.07]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10), mat('#111'));
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.03, z);
    g.add(w);
  }
  const head = lamp('#fff6d8', 3);
  const tail = lamp('#ff1a2e', 2.5);
  for (const z of [-0.045, 0.045]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.022, 0.03), head);
    h.position.set(0.145, 0.065, z);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.022, 0.03), tail);
    t.position.set(-0.145, 0.065, z);
    h.userData.keep = t.userData.keep = true;
    g.add(h, t);
  }
  return g;
}

function cloud() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92 });
  for (let k = 0; k < 6; k++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6 + R() * 0.5, 2), m);
    s.position.set((k - 2.5) * 0.55, R() * 0.3, (R() - 0.5) * 0.6);
    s.scale.y = 0.6;
    g.add(s);
  }
  g.traverse((o) => (o.userData.noShadow = true));
  return g;
}

// ---------- Pháo hoa ----------
function fireworks(scene) {
  const sprite = dotTexture();
  const palette = ['#ff2d4a', '#ffffff', '#3d7bff', '#ffd45a', '#ff6fd0'];
  const bursts = [];
  let next = 1.5;
  function spawn() {
    const n = 160;
    const pos = new Float32Array(n * 3);
    const vel = [];
    const o = new THREE.Vector3((R() - 0.5) * 10, 6 + R() * 3, (R() - 0.5) * 10);
    for (let k = 0; k < n; k++) {
      pos.set([o.x, o.y, o.z], k * 3);
      vel.push(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(2.2 + R() * 0.8));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.16, map: sprite, color: new THREE.Color(palette[Math.floor(R() * palette.length)]).multiplyScalar(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    scene.add(pts);
    bursts.push({ pts, vel, age: 0 });
  }
  return (dt, enabled) => {
    next -= dt;
    if (next <= 0 && enabled) {
      spawn();
      if (R() < 0.4) spawn();
      next = 2 + R() * 2.5;
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const arr = b.pts.geometry.attributes.position.array;
      b.vel.forEach((v, k) => {
        v.multiplyScalar(1 - 1.6 * dt);
        v.y -= 1.1 * dt;
        arr[k * 3] += v.x * dt;
        arr[k * 3 + 1] += v.y * dt;
        arr[k * 3 + 2] += v.z * dt;
      });
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.age / 2.2);
      if (b.age > 2.2 || !enabled) {
        scene.remove(b.pts);
        b.pts.geometry.dispose();
        b.pts.material.dispose();
        bursts.splice(i, 1);
      }
    }
  };
}

export function buildCity(scene) {
  const city = new THREE.Group();
  scene.add(city);
  const inner = 2 * H;
  const put = (o, x, z, ry = 0) => {
    o.position.set(x, G, z);
    o.rotation.y = ry;
    city.add(o);
    return o;
  };

  const grounds = { night: groundTexture(PAL.night), day: groundTexture(PAL.day) };
  const groundMat = new THREE.MeshStandardMaterial({ map: grounds.night, roughness: 0.9 });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(inner - 0.08, G, inner - 0.08), groundMat);
  ground.position.y = G / 2;
  city.add(ground);

  waterPatch(HARBOR, city);
  waterPatch(BAY, city);
  buildWater(city);

  // Đảo Liberty
  const island = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.85, 0.08, 40), mat('#4f7a3e', { roughness: 0.9 }));
  island.position.set(4.6, G + 0.02, 4.6);
  city.add(island);
  const walk = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.74, 40), mat('#cfc6b0'));
  walk.rotation.x = -Math.PI / 2;
  walk.position.set(4.6, G + 0.062, 4.6);
  city.add(walk);

  // Quảng trường trung tâm
  const plazaTex = plazaTexture();
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.22, 64), [
    mat('#1c2448', { metalness: 0.6, roughness: 0.3 }),
    tag(new THREE.MeshStandardMaterial({ map: plazaTex, emissiveMap: plazaTex, roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.12 }), 'glow'),
    mat('#1c2448'),
  ]);
  plaza.position.y = G + 0.11;
  city.add(plaza);
  const ringRed = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.04, 10, 96), neon('#ff2d4a', 1.8));
  ringRed.rotation.x = Math.PI / 2;
  ringRed.position.y = PLAZA_TOP;
  const ringBlue = new THREE.Mesh(new THREE.TorusGeometry(2.24, 0.025, 8, 96), neon('#3d7bff', 1.8));
  ringBlue.rotation.x = Math.PI / 2;
  ringBlue.position.y = G + 0.02;
  city.add(ringRed, ringBlue);

  // ---- New York ----
  const spots = {};
  const bldSpots = [];
  spots.empire = put(empireState(), 3.6, -3.6);
  spots.chrysler = put(chrysler(), 2.15, -4.85);
  spots.wtc = put(oneWTC(), 4.95, -1.75, 0.3);
  const used = [[3.6, -3.6, 0.95], [2.15, -4.85, 0.55], [4.95, -1.75, 0.6]];
  for (let x = 0.9; x < H - 0.3; x += 0.6) {
    for (let z = -H + 0.4; z < -0.7; z += 0.6) {
      const jx = x + (R() - 0.5) * 0.12;
      const jz = z + (R() - 0.5) * 0.12;
      if (Math.hypot(jx, jz) < 3.35) continue;
      if (used.some(([ux, uz, r]) => Math.hypot(jx - ux, jz - uz) < r)) continue;
      if (Math.abs(jx - 1.3) < 0.2 || Math.abs(jz + 1.3) < 0.2) continue;
      const near = Math.hypot(jx - 3.6, jz + 3.6);
      const h = 0.55 + R() * 1.1 + Math.max(0, 2.6 - near) * 0.6;
      const w = 0.32 + R() * 0.18;
      const style = h < 1 ? 'brick' : ['grid', 'glass', 'deco'][Math.floor(R() * 3)];
      const pool = h < 1 ? ['nyc1', 'nyc2'] : ['nyc3', 'nyc4', 'nyc5', 'nyc6', 'nyc7', 'nyc8'];
      // nhà thấp chuẩn hóa theo bề ngang, cao ốc theo chiều cao
      bldSpots.push({ kind: pool[Math.floor(R() * pool.length)], x: jx, z: jz, h: h < 1 ? 0.5 + R() * 0.08 : h, ry: Math.floor(R() * 4) * (Math.PI / 2) });
    }
  }

  // ---- Tượng Nữ Thần + Washington D.C. ----
  const lady = put(liberty(), 4.6, 4.6, -0.35);
  lady.position.y = G + 0.06;
  const cap = capitol();
  cap.scale.setScalar(0.92);
  spots.capitol = put(cap, 1.45, 4.75);
  spots.liberty = lady;

  // ---- San Francisco, Seattle, Rushmore ----
  spots.goldengate = put(goldenGate(), -4.85, 0);
  spots.needle = put(spaceNeedle(), -4.7, -4.3);
  for (const [x, z, h] of [[-5.6, -2.9, 1.3], [-5.65, -5.6, 0.9], [-3.4, -3.2, 0.8], [-3.0, -2.6, 0.6]]) bldSpots.push({ kind: h < 1 ? 'nyc2' : 'nyc4', x, z, h: h < 1 ? 0.5 : h, ry: 0 });
  const rush = rushmore();
  rush.scale.setScalar(0.85);
  spots.rushmore = put(rush, -2.05, -5.25);

  // ---- Las Vegas ----
  put(curvedHotel(2.1, '#ff3df2'), -4.3, 3.6, 0.5);
  put(vegasTower(0.5, 0.5, 1.8, '#7dff4a'), -5.6, 3.95);
  put(curvedHotel(1.5, '#38f2ff'), -2.75, 5.55, -0.4);
  put(stratTower(), -2.3, 3.8);
  const pyr = put(pyramid(), -4.85, 5.25);
  spots.luxor = pyr;
  const wheel = put(ferrisWheel(), -1.35, 5.55);
  let sign = null;
  vegasSign().then((s) => (sign = put(s, -4.4, 2.3, 0.35)));

  // ---- Nhà dân, cây xanh ----
  const keepOut = [
    [4.6, 4.6, 1.0], [1.45, 4.75, 1.25], [-4.85, 0, 0.5], [-4.7, -4.3, 0.75], [-2.05, -5.25, 1.6],
    [-4.85, 5.25, 1.15], [-1.35, 5.55, 0.95], [-4.4, 2.3, 1.1], [-4.3, 3.6, 0.75], [-2.3, 3.8, 0.45],
    [-2.75, 5.55, 0.7], [-5.6, 3.95, 0.45], [-5.6, -2.9, 0.35], [-5.65, -5.6, 0.35], [-3.4, -3.2, 0.35], [-3.0, -2.6, 0.35],
    [-4.85, -1.6, 0.35], [-4.85, 1.6, 0.35],
  ];
  const inPoly = (poly, x, z) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i];
      const [xj, zj] = poly[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  const wet = (x, z) => inPoly(HARBOR, x, z) || inPoly(BAY, x, z);
  const treeSpots = [];
  for (let x = -H + 0.35; x < H - 0.2; x += 0.5) {
    for (let z = -H + 0.35; z < H - 0.2; z += 0.5) {
      const jx = x + (R() - 0.5) * 0.15;
      const jz = z + (R() - 0.5) * 0.15;
      if (jx > 0.5 && jz < -0.5) continue;
      if (Math.hypot(jx, jz) < 3.3) continue;
      if (Math.abs(jx) < 0.42 || Math.abs(jz) < 0.42) continue;
      if (Math.abs(jx + 3.3) < 0.32 && jz > 1.6) continue;
      if (wet(jx, jz) || wet(jx + 0.2, jz) || wet(jx - 0.2, jz) || wet(jx, jz + 0.2) || wet(jx, jz - 0.2)) continue;
      if (keepOut.some(([kx, kz, r]) => Math.hypot(jx - kx, jz - kz) < r)) continue;
      const desert = jx < -0.3 && jz > 1.6;
      if (desert) {
        if (R() < 0.35) treeSpots.push({ kind: 'palm', x: jx, z: jz, h: 0.55 + R() * 0.25, ry: R() * 6.3 });
      } else if (R() < 0.5) bldSpots.push({ kind: ['house1', 'house2', 'house3'][Math.floor(R() * 3)], x: jx, z: jz, h: 0.5 + R() * 0.1, ry: Math.floor(R() * 4) * (Math.PI / 2) });
      else {
        // cụm 1–3 cây; tây bắc (Seattle, Rushmore) nhiều thông
        const n = 1 + Math.floor(R() * 2);
        for (let k = 0; k < n; k++) {
          const pine = jx < 0 && jz < 0 ? R() < 0.75 : R() < 0.2;
          treeSpots.push({ kind: pine ? 'pine' : 'tree', x: jx + (R() - 0.5) * 0.28, z: jz + (R() - 0.5) * 0.28, h: (pine ? 0.42 : 0.38) + R() * 0.2, ry: R() * 6.3 });
        }
      }
    }
  }
  plantForest(city, treeSpots.concat(bldSpots), G, () => theme).catch((e) => console.warn('Không tải được cây/nhà', e));

  // ---- Đèn đường ----
  const lampSpots = [];
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2 + 0.06;
    lampSpots.push([Math.cos(a) * 3.15, Math.sin(a) * 3.15]);
  }
  for (let v = 3.6; v < H - 0.2; v += 0.7) for (const s of [-1, 1]) lampSpots.push([0.33 * s, v], [0.33 * s, -v], [v, 0.33 * s]);
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.01, 0.012, 0.32, 5), mat('#2a2f48', { metalness: 0.8 }), lampSpots.length);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 8, 6), lamp('#ffd9a0', 2.6), lampSpots.length);
  const mtx = new THREE.Matrix4();
  lampSpots.forEach(([x, z], k) => {
    poles.setMatrixAt(k, mtx.makeTranslation(x, G + 0.16, z));
    bulbs.setMatrixAt(k, mtx.makeTranslation(x, G + 0.33, z));
  });
  bulbs.userData.noShadow = true;
  city.add(poles, bulbs);

  // ---- Xe, phà, thuyền buồm ----
  const cars = [];
  const carColors = ['#d0283c', '#f2f2f2', '#2850d0', '#ffcc33', '#1c1c1c', '#20a060'];
  for (let k = 0; k < 14; k++) {
    const c = car(carColors[k % carColors.length]);
    Object.assign(c.userData, { lane: k % 2 ? 2.62 : 2.88, dir: k % 2 ? 1 : -1, a0: (k / 14) * Math.PI * 2 + R() * 0.2, speed: 0.22 + R() * 0.08 });
    c.position.y = G;
    city.add(c);
    cars.push(c);
  }
  const boats = [];
  const f = ferry();
  f.userData.path = { cx: 4.55, cz: 4.55, rx: 1.15, rz: 1.15, speed: 0.12, a0: 0 };
  boats.push(f);
  for (let k = 0; k < 3; k++) {
    const b = sailboat();
    b.userData.path = { cx: -5.35, cz: 0, rx: 0.42 + k * 0.12, rz: 0.75 + k * 0.12, speed: 0.18 - k * 0.03, a0: k * 2.1 };
    boats.push(b);
  }
  boats.forEach((b) => city.add(b));
  dressVehicles(cars, boats, () => theme);

  // ---- Mây ban ngày ----
  const clouds = new THREE.Group();
  for (let k = 0; k < 7; k++) {
    const c = cloud();
    const a = (k / 7) * Math.PI * 2;
    c.position.set(Math.cos(a) * 24, 9 + R() * 3, Math.sin(a) * 24);
    c.rotation.y = R() * 3;
    c.scale.setScalar(1 + R() * 0.8);
    clouds.add(c);
  }
  clouds.visible = false;
  scene.add(clouds);

  const fw = fireworks(scene);
  let last = 0;
  let theme = 'night';
  let lampScale = 1;

  const ready = upgradeLandmarks(city, spots, () => theme);
  mountCredits();

  return {
    ready,
    setTheme(name) {
      theme = name;
      const day = name === 'day';
      setNight(!day);
      groundMat.map = grounds[name];
      groundMat.needsUpdate = true;
      if (water) {
        const u = water.material.uniforms;
        u.waterColor.value.set(WATER_COL[name]);
        u.sunColor.value.set(day ? '#fff4dc' : '#8fa6e6');
        u.sunDirection.value.set(day ? -0.45 : 0.5, 0.8, day ? 0.4 : -0.3).normalize();
        u.distortionScale.value = day ? 0.9 : 0.7;
      }
      waters.forEach((w) => {
        w.foam.material.color.set(day ? '#ffffff' : '#9fb8e8');
      });
      pyr.userData.edges.material.color.set('#ffcf5a').multiplyScalar(day ? 0.8 : 2);
      clouds.visible = false; // nền ngoài tối kiểu bàn game: không cần mây
      lampScale = day ? 0.05 : 1;
      lights.forEach((l) => (l.light.intensity = l.base * (day ? 0 : 1)));
    },
    update(t, camera) {
      const dt = Math.min(0.05, t - last || 0.016);
      last = t;
      if (sign) sign.userData.tick(t, theme === 'day');
      if (camera) {
        const up = camera.position.clone().normalize().y;
        pyr.userData.beam.material.opacity = theme === 'day' ? 0 : 0.18 * THREE.MathUtils.smoothstep(1 - up, 0.12, 0.4);
      }
      cars.forEach((c) => {
        const { lane, dir, a0, speed } = c.userData;
        const a = a0 + dir * t * speed;
        c.position.x = Math.cos(a) * lane;
        c.position.z = Math.sin(a) * lane;
        c.rotation.y = -a - (dir * Math.PI) / 2;
        c.userData.lamps?.forEach((l) => (l.visible = theme !== 'day'));
      });
      boats.forEach((b) => {
        const { cx, cz, rx, rz, speed, a0 } = b.userData.path;
        const a = a0 + t * speed;
        b.position.set(cx + Math.cos(a) * rx, G + 0.03 + Math.sin(t * 2 + a0) * 0.008, cz + Math.sin(a) * rz);
        // mũi thuyền (-z cục bộ) hướng theo chiều chuyển động
        const vx = -Math.sin(a) * rx;
        const vz = Math.cos(a) * rz;
        b.rotation.y = Math.atan2(-vx, -vz);
        b.rotation.z = Math.sin(t * 1.6 + a0) * 0.04;
      });
      wheel.userData.wheel.rotation.z = t * 0.2;
      const on = Math.sin(t * 3) > 0.2;
      blinkers.forEach((m) => {
        if (m.userData.base === undefined) m.userData.base = m.emissiveIntensity;
        m.emissiveIntensity = m.userData.base * (on ? 1 : 0.1) * lampScale;
      });
      lady.userData.flame.scale.y = 1.7 + Math.sin(t * 9) * 0.06;
      updateWater(t);
      fw(dt, theme === 'night');
    },
  };
}
