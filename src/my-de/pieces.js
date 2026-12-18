import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// ---------- Xúc xắc ----------
const PIPS = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
};
const FACE_VALUES = [3, 4, 1, 6, 2, 5]; // +x, -x, +y, -y, +z, -z
const TOP_ROT = { 1: [0, 0], 6: [Math.PI, 0], 3: [0, Math.PI / 2], 4: [0, -Math.PI / 2], 2: [-Math.PI / 2, 0], 5: [Math.PI / 2, 0] };

function faceTex(n) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#fbfbff';
  g.fillRect(0, 0, 128, 128);
  for (const [x, y] of PIPS[n]) {
    g.beginPath();
    g.arc(x * 128, y * 128, n === 1 ? 18 : 12, 0, Math.PI * 2);
    g.fillStyle = n === 1 ? '#d61f3a' : '#13204f';
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createDice(scene, restY) {
  const mats = FACE_VALUES.map((v) => new THREE.MeshStandardMaterial({ map: faceTex(v), roughness: 0.25, metalness: 0.05, emissive: '#30344a', emissiveIntensity: 0.3 }));
  const geo = new RoundedBoxGeometry(0.75, 0.75, 0.75, 4, 0.12);
  const REST = [new THREE.Vector3(-0.55, restY + 0.375, 0.2), new THREE.Vector3(0.6, restY + 0.375, -0.15)];
  const dice = REST.map((p, i) => {
    const d = new THREE.Mesh(geo, mats);
    d.rotation.order = 'YXZ';
    d.position.copy(p);
    const [rx, rz] = TOP_ROT[i ? 5 : 3];
    d.rotation.set(rx, 0.5 + i, rz);
    d.castShadow = true;
    scene.add(d);
    return d;
  });
  return {
    // roll(a) chỉ với 1 số: chỉ lăn 1 hột ở giữa (đổ thoát tù), hột còn lại ẩn đi
    roll(a, b) {
      const one = b == null;
      dice[1].visible = !one;
      const rest = one ? [new THREE.Vector3(0, REST[0].y, 0), REST[1]] : REST;
      return new Promise((resolve) => {
        const start = performance.now();
        const from = dice.map((_, i) => new THREE.Vector3(5 + i, 6, 5 - i * 0.6));
        const tg = [a, b ?? 1].map((v) => ({ x: TOP_ROT[v][0], y: Math.random() * 6.28, z: TOP_ROT[v][1] }));
        const sp = dice.map(() => ({ x: (2 + Math.floor(Math.random() * 2)) * 6.283, y: 6.283, z: (1 + Math.floor(Math.random() * 2)) * 6.283 }));
        const tick = (now) => {
          const t = Math.min(1, (now - start) / 1300);
          const e = 1 - Math.pow(1 - t, 3);
          dice.forEach((d, i) => {
            d.position.x = THREE.MathUtils.lerp(from[i].x, rest[i].x, e);
            d.position.z = THREE.MathUtils.lerp(from[i].z, rest[i].z, e);
            d.position.y = rest[i].y + Math.pow(1 - t, 2) * 5 * Math.abs(Math.cos(t * Math.PI * 2.5));
            const k = 1 - e;
            d.rotation.set(tg[i].x + sp[i].x * k, tg[i].y + sp[i].y * k, tg[i].z + sp[i].z * k);
          });
          if (t < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
    },
  };
}

// ---------- Quân cờ kim loại ----------
export function createPawn(color) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.22, emissive: color, emissiveIntensity: 0.25 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e8ecff', metalness: 1, roughness: 0.15 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.07, 28), chrome);
  base.position.y = 0.035;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 40), new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: 3 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.075;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.3, 24), metal);
  body.position.y = 0.22;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 24), chrome);
  collar.position.y = 0.38;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), metal);
  head.position.y = 0.48;
  g.add(base, ring, body, collar, head);
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

// ---------- Quân cờ đồ vật kim loại theo nhân vật ----------
// Mỗi nhân vật một món đồ bằng thiếc bóng (kiểu Cờ Tỷ Phú cổ điển), đế có vòng sáng màu người chơi.
const PEWTER = new THREE.MeshStandardMaterial({ color: '#e6e9f0', metalness: 0.75, roughness: 0.3, emissive: '#5a5f6c', emissiveIntensity: 0.35 });
const DARK = new THREE.MeshStandardMaterial({ color: '#9aa0ae', metalness: 0.75, roughness: 0.4, emissive: '#2c303a', emissiveIntensity: 0.35 });
const GOLD = new THREE.MeshStandardMaterial({ color: '#ffd36a', metalness: 0.8, roughness: 0.25, emissive: '#6a4a00', emissiveIntensity: 0.45 });

const V = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
const lathe = (pts, mat, seg = 40) => new THREE.Mesh(new THREE.LatheGeometry(V(pts), seg), mat);
const cyl = (rt, rb, h, mat, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
const at = (m, x, y, z, rx = 0, ry = 0, rz = 0) => (m.position.set(x, y, z), m.rotation.set(rx, ry, rz), m);

const TOKENS = {
  // Trump — tòa tháp vàng bậc thang
  tower(g) {
    const steps = [[0.24, 0.22], [0.19, 0.16], [0.14, 0.11], [0.09, 0.06]];
    let y = 0;
    steps.forEach(([w, h]) => {
      g.add(at(new THREE.Mesh(new RoundedBoxGeometry(w, h, w, 2, 0.012), GOLD), 0, y + h / 2, 0));
      for (let i = 1; i < 4; i++) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(w + 0.004, 0.006, w + 0.004), DARK), 0, y + (h * i) / 4, 0));
      y += h;
    });
    g.add(at(cyl(0.004, 0.012, 0.1, GOLD, 8), 0, y + 0.05, 0));
  },
  // Obama — micro đứng trên chân
  mic(g) {
    g.add(lathe([[0, 0], [0.1, 0], [0.1, 0.02], [0.03, 0.04], [0.018, 0.05], [0, 0.05]], DARK));
    g.add(at(cyl(0.012, 0.012, 0.2, PEWTER, 12), 0, 0.15, 0));
    g.add(at(cyl(0.035, 0.026, 0.16, DARK, 24), 0, 0.31, 0, 0.25));
    g.add(at(cyl(0.05, 0.04, 0.03, PEWTER, 24), 0, 0.395, 0.02, 0.25));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), new THREE.MeshStandardMaterial({ color: '#c3c8d2', metalness: 1, roughness: 0.55, wireframe: false }));
    g.add(at(head, 0, 0.47, 0.04));
    for (let i = -2; i <= 2; i++) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(0.0057 - (i * 0.028) ** 2), 0.004, 6, 32), DARK), 0, 0.47 + i * 0.028, 0.04, Math.PI / 2));
  },
  // Musk — tên lửa 3 cánh
  rocket(g) {
    g.add(lathe([[0, 0.12], [0.06, 0.12], [0.075, 0.2], [0.075, 0.38], [0.06, 0.47], [0.03, 0.54], [0, 0.57]], PEWTER));
    g.add(lathe([[0.03, 0.06], [0.05, 0.06], [0.06, 0.12], [0.03, 0.12]], DARK));
    const fin = new THREE.Shape(V([[0, 0], [0.09, -0.08], [0.09, -0.12], [0, -0.04]]));
    const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.014, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(fg, DARK);
      const p = new THREE.Group();
      f.position.set(0.06, 0.24, -0.007);
      p.add(f);
      p.rotation.y = (i * Math.PI * 2) / 3;
      g.add(p);
    }
    g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.008, 8, 32), GOLD), 0, 0.38, 0, Math.PI / 2));
    g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), new THREE.MeshStandardMaterial({ color: '#0b1a3a', metalness: 0.5, roughness: 0.1 })), 0, 0.33, 0.066));
  },
  // Michael Jackson — mũ phớt đặt nghiêng
  fedora(g) {
    const h = new THREE.Group();
    h.add(lathe([[0, 0], [0.19, 0], [0.205, 0.012], [0.19, 0.02], [0.1, 0.02], [0, 0.02]], PEWTER, 48));
    const crown = lathe([[0.1, 0.02], [0.105, 0.1], [0.09, 0.16], [0.04, 0.175], [0, 0.165]], PEWTER, 48);
    crown.scale.set(1, 1, 0.86);
    h.add(crown);
    const band = lathe([[0.101, 0.03], [0.104, 0.06], [0.1, 0.06], [0.097, 0.03]], DARK, 48);
    band.scale.set(1, 1, 0.86);
    h.add(band);
    h.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.02), DARK), 0.075, 0.075, 0.05, 0, 0.9));
    h.rotation.set(0.2, 0, -0.35);
    h.position.y = 0.13;
    g.add(h);
    // găng tay lấp lánh làm chân đỡ
    g.add(at(cyl(0.035, 0.05, 0.13, GOLD, 16), 0, 0.065, 0));
  },
  // Gordon Ramsay — chảo dựng đứng
  pan(g) {
    const pan = new THREE.Group();
    pan.add(lathe([[0, 0], [0.13, 0], [0.155, 0.045], [0.145, 0.047], [0.122, 0.01], [0, 0.01]], DARK, 48));
    pan.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.121, 48), new THREE.MeshStandardMaterial({ color: '#2a2e38', metalness: 0.6, roughness: 0.35 })), 0, 0.0105, 0, -Math.PI / 2));
    const handle = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.026, 0.04, 2, 0.012), PEWTER);
    pan.add(at(handle, 0.25, 0.03, 0, 0, 0, 0.12));
    pan.rotation.set(Math.PI / 2 - 0.25, 0, Math.PI / 2);
    pan.position.set(0, 0.2, -0.01);
    g.add(pan);
    g.add(at(new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.07, 0.1, 2, 0.02), PEWTER), 0, 0.035, 0));
  },
  // Zuckerberg — bàn tay "like"
  like(g) {
    const fist = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.16, 0.13, 4, 0.05), PEWTER);
    g.add(at(fist, 0, 0.17, 0));
    for (let i = 0; i < 4; i++) g.add(at(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.06, 4, 12), PEWTER), -0.015 + 0.002 * i, 0.115 + i * 0.037, 0.06, 0, 0, Math.PI / 2));
    g.add(at(new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.12, 4, 12), PEWTER), -0.045, 0.33, 0, 0, 0, 0.12));
    g.add(at(new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.15, 0.14, 2, 0.02), DARK), 0.105, 0.155, 0));
  },
  // The Rock — quả tạ dựng đứng
  dumbbell(g) {
    const plate = (y, r) => g.add(at(cyl(r, r, 0.035, DARK, 32), 0, y, 0), at(cyl(r * 0.55, r * 0.55, 0.04, PEWTER, 24), 0, y, 0));
    plate(0.03, 0.13);
    plate(0.075, 0.11);
    g.add(at(cyl(0.022, 0.022, 0.32, PEWTER, 16), 0, 0.25, 0));
    for (let i = 0; i < 6; i++) g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.004, 6, 16), DARK), 0, 0.2 + i * 0.02, 0, Math.PI / 2));
    plate(0.425, 0.11);
    plate(0.47, 0.13);
  },
  // Johnny Dang — viên kim cương lớn trên nhẫn vàng
  diamond(g) {
    const ice = new THREE.MeshStandardMaterial({ color: '#eef6ff', metalness: 0.35, roughness: 0.04, flatShading: true, emissive: '#7fb8ff', emissiveIntensity: 0.35 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 12, 40), GOLD);
    g.add(at(ring, 0, 0.12, 0));
    // giác cắt kiểu brilliant: đáy nhọn (pavilion) + mặt trên vát (crown), 8 cạnh cho lấp lánh
    const gem = lathe([[0, 0], [0.13, 0.12], [0.13, 0.135], [0.085, 0.19], [0, 0.19]], ice, 8);
    gem.rotation.y = Math.PI / 8;
    g.add(at(gem, 0, 0.215, 0));
    gem.rotation.y = Math.PI / 8;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      g.add(at(cyl(0.008, 0.012, 0.09, GOLD, 6), Math.cos(a) * 0.09, 0.27, Math.sin(a) * 0.09, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5));
    }
  },
  // Lincoln — mũ cao
  tophat(g) {
    g.add(lathe([[0, 0], [0.17, 0], [0.18, 0.01], [0.17, 0.022], [0.1, 0.022], [0, 0.022]], PEWTER, 48));
    g.add(lathe([[0.1, 0.02], [0.095, 0.2], [0.108, 0.37], [0.11, 0.38], [0, 0.38]], PEWTER, 48));
    g.add(lathe([[0.1, 0.03], [0.1, 0.09], [0.097, 0.09], [0.098, 0.03]], DARK, 48));
    g.children.forEach((m) => (m.scale.z = 0.9));
    g.position.y = 0.0;
  },
};

export const TOKEN_KINDS = Object.keys(TOKENS);

export function createToken(kind, color) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.05, 32), DARK);
  base.position.y = 0.025;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.016, 8, 40), new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: 3 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.052;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.012, 32), new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.3 }));
  top.position.y = 0.056;
  const obj = new THREE.Group();
  TOKENS[kind](obj);
  obj.position.y += 0.062;
  obj.scale.setScalar(1.05);
  g.add(base, ring, top, obj);
  g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
  return g;
}

// ---------- Quân cờ tượng đứng (hình chibi tách nền, luôn quay mặt về camera) ----------
const texLoader = new THREE.TextureLoader();
const FIG_H = 1.6;
export function createFigure(key, color, fallbackKind) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.05, 32), DARK);
  base.position.y = 0.025;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 8, 40), new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: 3 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.052;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.012, 32), new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.3 }));
  top.position.y = 0.056;
  g.add(base, ring, top);
  [base, ring, top].forEach((o) => (o.castShadow = o.receiveShadow = true));

  // tấm hình: gốc ở chân để xoay quanh trục đứng
  const pivot = new THREE.Group();
  pivot.position.y = 0.06;
  g.add(pivot);
  g.userData.face = pivot;
  texLoader.load(
    `/quan-co/${key}.webp`,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const aspect = tex.image.width / tex.image.height;
      const mat = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75,
        emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.22,
      });
      const geo = new THREE.PlaneGeometry(FIG_H * aspect, FIG_H);
      geo.translate(0, FIG_H / 2, 0);
      const fig = new THREE.Mesh(geo, mat);
      fig.castShadow = true;
      fig.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
      fig.userData.noShadow = false;
      pivot.add(fig);
    },
    undefined,
    () => {
      // chưa có ảnh: dùng quân đồ vật kim loại
      const t = createToken(fallbackKind, color);
      t.children.slice(3).forEach((c) => pivot.add(c));
    },
  );
  return g;
}

// ---------- Cờ đuôi nheo đánh dấu chủ đất (màu nhân vật, luôn quay về camera) ----------
const POLE_H = 0.62;
const flagGeo = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.lineTo(0.36, -0.12);
  sh.lineTo(0, -0.24);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.015, bevelEnabled: false });
  g.translate(0.012, POLE_H - 0.02, -0.0075);
  return g;
})();
export function createFlag() {
  const g = new THREE.Group();
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.04, 16), DARK);
  foot.position.y = 0.02;
  const face = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, POLE_H, 8), new THREE.MeshStandardMaterial({ color: '#e8e8ee', metalness: 0.8, roughness: 0.3 }));
  pole.position.y = POLE_H / 2;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffd45a', metalness: 1, roughness: 0.25 }));
  knob.position.y = POLE_H + 0.01;
  const mat = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.35, roughness: 0.5, side: THREE.DoubleSide });
  const cloth = new THREE.Mesh(flagGeo, mat);
  face.add(pole, knob, cloth);
  g.add(foot, face);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  g.scale.setScalar(1.4);
  g.userData.face = face;
  g.userData.setColor = (c) => (mat.color.set(c), mat.emissive.set(c));
  return g;
}

// ---------- Nhà (xanh) và khách sạn (đỏ) ----------
export function createHouse() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#21c463', roughness: 0.35, emissive: '#0d5a2c', emissiveIntensity: 0.6 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.18), m);
  b.position.y = 0.065;
  const r = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.11, 4), m);
  r.rotation.y = Math.PI / 4;
  r.position.y = 0.185;
  g.add(b, r);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}

export function createHotel() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#e0243b', roughness: 0.3, emissive: '#6a0a16', emissiveIntensity: 0.7 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.22), m);
  b.position.y = 0.1;
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.26), new THREE.MeshStandardMaterial({ color: '#ffd45a', metalness: 1, roughness: 0.3 }));
  r.position.y = 0.22;
  g.add(b, r);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}
