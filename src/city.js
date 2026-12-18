import * as THREE from 'three';
import { S, C, miniHouse } from './board.js';

// Thành phố kẹo giữa bàn cờ: toàn bộ dựng bằng khối hình cơ bản, không cần file mô hình.
const GROUND = 0.12;
export const PLAZA_TOP = 0.32;
const PASTEL = ['#ff9ec7', '#ffd36e', '#8fe3bd', '#a9c7ff', '#d6a8ff', '#ffb38a', '#fff1a8'];

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

function beam(from, to, radius, material) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 10), material);
  m.position.copy(from).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

function swirlTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  const n = 16;
  for (let k = 0; k < n; k++) {
    g.beginPath();
    g.moveTo(256, 256);
    g.arc(256, 256, 256, (k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2);
    g.closePath();
    g.fillStyle = k % 2 ? '#ffffff' : '#ffc2dc';
    g.fill();
  }
  g.beginPath();
  g.arc(256, 256, 70, 0, Math.PI * 2);
  g.fillStyle = '#ff7eb6';
  g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function lollipop(R) {
  const g = new THREE.Group();
  const h = 0.45 + R() * 0.3;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, h, 8), mat('#ffffff'));
  stick.position.y = h / 2;
  const candy = new THREE.Mesh(
    new THREE.SphereGeometry(0.2 + R() * 0.08, 20, 14),
    mat(PASTEL[Math.floor(R() * PASTEL.length)], { roughness: 0.25 }),
  );
  candy.position.y = h + 0.12;
  g.add(stick, candy);
  return g;
}

function gumdropTree(R) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 8), mat('#8a5a3b'));
  trunk.position.y = 0.1;
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 12), mat(R() < 0.5 ? '#4fd08b' : '#7ee0a8'));
  top.position.y = 0.5;
  g.add(trunk, top);
  return g;
}

export function buildCity(scene) {
  const city = new THREE.Group();
  scene.add(city);
  const R = rng(11);
  const inner = S - 2 * C;
  const H = inner / 2;

  // Nền cỏ
  const ground = new THREE.Mesh(new THREE.BoxGeometry(inner - 0.1, GROUND, inner - 0.1), mat('#9be3a8'));
  ground.position.y = GROUND / 2;
  city.add(ground);

  // Đường vòng + vạch kẻ
  const road = new THREE.Mesh(new THREE.RingGeometry(2.95, 3.75, 72), mat('#f3d9c6'));
  road.rotation.x = -Math.PI / 2;
  road.position.y = GROUND + 0.004;
  city.add(road);
  const dashMat = mat('#ffffff');
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2;
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.01, 0.05), dashMat);
    d.position.set(Math.cos(a) * 3.35, GROUND + 0.01, Math.sin(a) * 3.35);
    d.rotation.y = -a - Math.PI / 2;
    city.add(d);
  }
  // 4 đường thẳng từ vòng xuyến ra mép
  const len = H - 3.75;
  for (const [x, z, rot] of [[1, 0, 0], [-1, 0, 0], [0, 1, Math.PI / 2], [0, -1, Math.PI / 2]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.012, 0.75), mat('#f3d9c6'));
    r.position.set(x * (3.75 + len / 2), GROUND + 0.006, z * (3.75 + len / 2));
    r.rotation.y = rot;
    city.add(r);
  }

  // Quảng trường trung tâm — nơi xúc xắc rơi xuống
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 0.2, 64), mat('#fff0dc'));
  plaza.position.y = GROUND + 0.1;
  city.add(plaza);
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(2.1, 64), mat('#ffffff', { map: swirlTexture() }));
  swirl.rotation.x = -Math.PI / 2;
  swirl.position.y = PLAZA_TOP + 0.002;
  city.add(swirl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.07, 12, 80), mat('#ff7eb6', { roughness: 0.3 }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = PLAZA_TOP;
  city.add(rim);

  // Vòng đu quay (sau-phải)
  const wheelBase = new THREE.Vector3(3.5, GROUND, -3.6);
  const hubY = 1.55;
  const legMat = mat('#ffffff');
  for (const dz of [-0.25, 0.25]) {
    const top = new THREE.Vector3(wheelBase.x, GROUND + hubY, wheelBase.z + dz);
    city.add(beam(new THREE.Vector3(wheelBase.x - 0.75, GROUND, wheelBase.z + dz), top, 0.05, legMat));
    city.add(beam(new THREE.Vector3(wheelBase.x + 0.75, GROUND, wheelBase.z + dz), top, 0.05, legMat));
  }
  const wheel = new THREE.Group();
  wheel.position.set(wheelBase.x, GROUND + hubY, wheelBase.z);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.06, 10, 48), mat('#ff6fa5', { roughness: 0.3 })));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.03, 8, 40), mat('#ffd36e')));
  for (let k = 0; k < 8; k++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.04), mat('#ffffff'));
    sp.rotation.z = (k / 8) * Math.PI;
    wheel.add(sp);
  }
  const cabins = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.26), mat(PASTEL[k % PASTEL.length]));
    cab.position.set(Math.cos(a) * 1.2, Math.sin(a) * 1.2 - 0.12, 0);
    wheel.add(cab);
    cabins.push(cab);
  }
  wheel.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), mat('#ffd36e')));
  city.add(wheel);

  // Tháp bánh kem (sau-trái)
  const cake = new THREE.Group();
  cake.position.set(-3.55, GROUND, -3.55);
  const tiers = [
    [0.95, 0.5, '#ffc2dc'],
    [0.72, 0.45, '#fff4e0'],
    [0.5, 0.42, '#c98a5a'],
    [0.3, 0.38, '#ff9ec7'],
  ];
  let y = 0;
  tiers.forEach(([r, h, c]) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), mat(c));
    t.position.y = y + h / 2;
    cake.add(t);
    const icing = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 8, 32), mat('#ffffff'));
    icing.rotation.x = Math.PI / 2;
    icing.position.y = y + h;
    cake.add(icing);
    y += h;
  });
  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), mat('#ff3355', { roughness: 0.2 }));
  cherry.position.y = y + 0.14;
  cake.add(cherry);
  city.add(cake);

  // Hồ nước + vịt (trước-trái)
  const lakePos = new THREE.Vector3(-3.5, GROUND, 3.5);
  const lake = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.35, 0.04, 48),
    mat('#6fd3ff', { roughness: 0.1, metalness: 0.1 }),
  );
  lake.position.set(lakePos.x, GROUND + 0.02, lakePos.z);
  city.add(lake);
  for (let k = 0; k < 4; k++) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16), mat('#4fd08b'));
    const a = k * 1.7;
    pad.position.set(lakePos.x + Math.cos(a) * 0.9, GROUND + 0.05, lakePos.z + Math.sin(a) * 0.9);
    city.add(pad);
  }
  const duck = new THREE.Group();
  const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mat('#ffe14d'));
  duckBody.scale.set(1.2, 0.8, 1);
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), mat('#ffe14d'));
  duckHead.position.set(0.14, 0.14, 0);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 8), mat('#ff8a3d'));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.26, 0.13, 0);
  duck.add(duckBody, duckHead, beak);
  city.add(duck);

  // Nhà và cây rải quanh, tránh đường và các công trình lớn
  const features = [wheelBase, cake.position, lakePos];
  for (let x = -H + 0.55; x <= H - 0.5; x += 0.85) {
    for (let z = -H + 0.55; z <= H - 0.5; z += 0.85) {
      const jx = x + (R() - 0.5) * 0.25;
      const jz = z + (R() - 0.5) * 0.25;
      if (Math.abs(jx) < 0.8 || Math.abs(jz) < 0.8) continue;
      if (Math.hypot(jx, jz) < 4.15) continue;
      if (features.some((f) => Math.hypot(jx - f.x, jz - f.z) < 1.75)) continue;
      const roll = R();
      let obj;
      if (roll < 0.55) {
        obj = miniHouse(PASTEL[Math.floor(R() * PASTEL.length)], 0.45 + R() * 0.2);
        obj.children[0].material.color.set(R() < 0.5 ? '#fff6ea' : '#ffe9f3');
        obj.rotation.y = Math.floor(R() * 4) * (Math.PI / 2);
      } else if (roll < 0.8) obj = lollipop(R);
      else obj = gumdropTree(R);
      obj.position.set(jx, GROUND, jz);
      city.add(obj);
    }
  }

  // Tàu kẹo chạy vòng quanh quảng trường
  const train = [];
  const carColors = ['#ff5a5f', '#ffcf3f', '#4fc3f7', '#8fe3bd'];
  carColors.forEach((c, k) => {
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.3), mat(c, { roughness: 0.35 }));
    body.position.y = 0.2;
    car.add(body);
    if (k === 0) {
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 10), mat('#5a3420'));
      chimney.position.set(0.12, 0.42, 0);
      car.add(chimney);
    }
    for (const wx of [-0.14, 0.14]) {
      for (const wz of [-0.16, 0.16]) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), mat('#5a3420'));
        wh.rotation.x = Math.PI / 2;
        wh.position.set(wx, 0.07, wz);
        car.add(wh);
      }
    }
    car.position.y = GROUND;
    city.add(car);
    train.push(car);
  });

  // Mây trôi bên ngoài bàn cờ
  const clouds = [];
  for (let k = 0; k < 7; k++) {
    const cl = new THREE.Group();
    const cloudMat = mat('#ffffff', { roughness: 0.9, transparent: true, opacity: 0.92, depthWrite: false });
    cl.userData.mat = cloudMat;
    for (let b = 0; b < 4; b++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.6 + R() * 0.5, 16, 12), cloudMat);
      s.position.set(b * 0.7 - 1, R() * 0.3, (R() - 0.5) * 0.6);
      s.userData.noShadow = true;
      cl.add(s);
    }
    const a = (k / 7) * Math.PI * 2;
    cl.position.set(Math.cos(a) * 15, 2 + R() * 2.5, Math.sin(a) * 15);
    cl.userData.a = a;
    cl.userData.r = 14 + R() * 4;
    city.add(cl);
    clouds.push(cl);
  }

  return {
    update(t, camera) {
      wheel.rotation.z = t * 0.35;
      cabins.forEach((c) => (c.rotation.z = -wheel.rotation.z));
      train.forEach((car, k) => {
        const a = t * 0.35 - k * 0.15;
        car.position.x = Math.cos(a) * 3.35;
        car.position.z = Math.sin(a) * 3.35;
        car.rotation.y = -a - Math.PI / 2;
      });
      const da = t * 0.6;
      duck.position.set(lakePos.x + Math.cos(da) * 0.55, GROUND + 0.1 + Math.sin(t * 3) * 0.015, lakePos.z + Math.sin(da) * 0.55);
      duck.rotation.y = -da - Math.PI / 2;
      clouds.forEach((cl) => {
        const a = cl.userData.a + t * 0.02;
        cl.position.x = Math.cos(a) * cl.userData.r;
        cl.position.z = Math.sin(a) * cl.userData.r;
        // Mây mờ dần khi trôi tới gần camera để không che bàn cờ
        if (camera) {
          const d = cl.position.distanceTo(camera.position);
          cl.userData.mat.opacity = 0.92 * THREE.MathUtils.smoothstep(d, 11, 17);
          cl.visible = cl.userData.mat.opacity > 0.01;
        }
      });
      cherry.position.y = y + 0.14 + Math.sin(t * 2) * 0.04;
    },
  };
}
