import * as THREE from 'three';
import { loadModel, fit } from './models.js';

// ---------- Làm sạch bản quét Rushmore: bỏ các tam giác "váy" kéo dài ở rìa ----------
function texSampler(m) {
  const img = m && m.map && m.map.image;
  if (!img) return null;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, 256, 256);
  const d = g.getImageData(0, 0, 256, 256).data;
  return (u, v) => {
    const x = Math.min(255, Math.max(0, Math.floor((u - Math.floor(u)) * 256)));
    const y = Math.min(255, Math.max(0, Math.floor((v - Math.floor(v)) * 256)));
    const k = (y * 256 + x) * 4;
    return [d[k], d[k + 1], d[k + 2]];
  };
}

function dropLongTriangles(root, ratio = 0.02) {
  root.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).length();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry;
    const pos = geo.attributes.position;
    const s = new THREE.Vector3();
    o.getWorldScale(s);
    const lim = (size * ratio) / Math.max(s.x, s.y, s.z);
    const idx = geo.index ? geo.index.array : null;
    const n = idx ? idx.length : pos.count;
    const keep = [];
    const sample = texSampler([].concat(o.material)[0]);
    const uv = geo.attributes.uv;
    for (let i = 0; i < n; i += 3) {
      const i0 = idx ? idx[i] : i;
      const i1 = idx ? idx[i + 1] : i + 1;
      const i2 = idx ? idx[i + 2] : i + 2;
      a.fromBufferAttribute(pos, i0);
      b.fromBufferAttribute(pos, i1);
      c.fromBufferAttribute(pos, i2);
      if (Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) >= lim) continue;
      if (sample && uv) {
        // bỏ mảnh bầu trời xanh dính vào bản quét
        const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
        const v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
        const [r, gg, bb] = sample(u, v);
        if (bb > r + 18 && bb > gg + 4) continue;
      }
      keep.push(i0, i1, i2);
    }
    geo.setIndex(keep);
  });
}

// Mô hình "night lit" có ánh sáng nướng sẵn vào emissive: tắt bớt khi trời sáng
function bakedLights(root, theme) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (!m.emissiveMap && m.emissive.getHex() === 0) continue;
      m.userData.kind = 'window';
      m.userData.base = 1.3;
      m.emissiveIntensity = theme() === 'day' ? 0 : 1.3 * 0.75;
    }
  });
}

// Ban đêm: chiếu đèn pha nhẹ lên công trình (dùng chính texture làm ánh sáng phát ra)
function floodlit(root, theme, power = 0.35) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (m.userData.kind || !m.emissive) continue;
      if (!m.emissiveMap) m.emissiveMap = m.map || null;
      m.emissive.set('#ffe6c4');
      m.userData.kind = 'glow';
      m.userData.base = power;
      m.emissiveIntensity = theme() === 'day' ? 0 : power;
      m.needsUpdate = true;
    }
  });
}

function matte(root, { rough, tint } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (rough !== undefined) m.roughness = rough;
      if (tint) m.color.multiply(new THREE.Color(tint));
    }
  });
}

// ---------- Biển "Welcome to Fabulous Las Vegas" (thiết kế 1959 của Betty Willis, phạm vi công cộng) ----------
const SW = 1024;
const SH = 700;
// Hình kim cương kéo dài, hai cạnh trên dưới cong
function signPath(g, inset = 0) {
  const l = 40 + inset;
  const r = SW - 40 - inset;
  const t = 70 + inset;
  const b = SH - 40 - inset;
  const cy = (t + b) / 2;
  g.beginPath();
  g.moveTo(l, cy - 40);
  g.quadraticCurveTo(l + 30, t + 40, SW / 2, t);
  g.quadraticCurveTo(r - 30, t + 40, r, cy - 40);
  g.lineTo(r, cy + 20);
  g.quadraticCurveTo(r - 30, b - 30, SW / 2, b);
  g.quadraticCurveTo(l + 30, b - 30, l, cy + 20);
  g.closePath();
}
function bulbPoints(n, inset) {
  const c = document.createElement('canvas').getContext('2d');
  signPath(c, inset);
  // Lấy mẫu đường viền bằng cách dò điểm theo góc từ tâm
  const pts = [];
  const cx = SW / 2;
  const cy = SH / 2 + 15;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    let lo = 0;
    let hi = 700;
    for (let it = 0; it < 18; it++) {
      const mid = (lo + hi) / 2;
      if (c.isPointInPath(cx + Math.cos(a) * mid, cy + Math.sin(a) * mid)) lo = mid;
      else hi = mid;
    }
    pts.push([cx + Math.cos(a) * lo, cy + Math.sin(a) * lo]);
  }
  return pts;
}

function signFace(front) {
  const cv = document.createElement('canvas');
  cv.width = SW;
  cv.height = SH;
  const g = cv.getContext('2d');
  // viền đỏ ngoài, mặt trắng kem bên trong
  signPath(g);
  g.fillStyle = '#d81f26';
  g.fill();
  signPath(g, 18);
  g.fillStyle = '#ffffff';
  g.fill();
  signPath(g, 30);
  g.fillStyle = '#fbf7ec';
  g.fill();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (front) {
    // 7 "đồng đô la bạc", mỗi đồng một chữ đỏ của WELCOME
    const word = 'WELCOME';
    for (let k = 0; k < 7; k++) {
      const x = SW / 2 + (k - 3) * 92;
      const y = 175 + Math.abs(k - 3) * 9;
      g.beginPath();
      g.arc(x, y, 40, 0, Math.PI * 2);
      const grd = g.createRadialGradient(x - 12, y - 12, 4, x, y, 42);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(1, '#c9ccd4');
      g.fillStyle = grd;
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = '#8d93a0';
      g.stroke();
      g.fillStyle = '#d81f26';
      g.font = '700 54px "Oswald", sans-serif';
      g.fillText(word[k], x, y + 3);
    }
    g.fillStyle = '#1f4fb5';
    g.font = '62px "Yellowtail", cursive';
    g.fillText('to Fabulous', SW / 2, 278);
    // LAS VEGAS đỏ lớn, có viền neon trắng mảnh
    g.font = '150px "Alfa Slab One", serif';
    g.lineWidth = 10;
    g.strokeStyle = '#7a0f14';
    g.strokeText('LAS VEGAS', SW / 2, 418);
    g.fillStyle = '#e0242c';
    g.fillText('LAS VEGAS', SW / 2, 418);
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.strokeText('LAS VEGAS', SW / 2, 418);
    g.fillStyle = '#1f4fb5';
    g.font = '700 58px "Oswald", sans-serif';
    g.fillText('N E V A D A', SW / 2, 548);
  } else {
    g.fillStyle = '#1f4fb5';
    g.font = '96px "Yellowtail", cursive';
    g.fillText('Drive Carefully', SW / 2, 300);
    g.fillStyle = '#d81f26';
    g.font = '92px "Yellowtail", cursive';
    g.fillText('Come Back Soon', SW / 2, 450);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Ngôi sao 8 cánh đỏ viền vàng trên đỉnh
function star8(r) {
  const s = new THREE.Shape();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + Math.PI / 2;
    const rr = k % 2 ? r * 0.45 : r;
    const p = [Math.cos(a) * rr, Math.sin(a) * rr];
    if (k) s.lineTo(...p);
    else s.moveTo(...p);
  }
  return s;
}

export async function vegasSign() {
  await Promise.all(['62px "Yellowtail"', '150px "Alfa Slab One"', '700 54px "Oswald"'].map((f) => document.fonts.load(f).catch(() => {})));
  const g = new THREE.Group();
  const w = 1.5;
  const h = (w * SH) / SW;
  const white = new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.5 });
  // hai cột và thanh ngang
  for (const x of [-0.42, 0.42]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.75, 12), white);
    p.position.set(x, 0.375, 0);
    g.add(p);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.04), white);
  bar.position.y = 0.42;
  g.add(bar);
  const board = new THREE.Group();
  board.position.y = 0.7 + h / 2;
  g.add(board);
  // thân biển dày
  const outline = new THREE.Shape();
  const sp = bulbPoints(96, 0).map(([x, y]) => [(x / SW - 0.5) * w, -(y / SH - 0.5) * h]);
  sp.forEach(([x, y], k) => (k ? outline.lineTo(x, y) : outline.moveTo(x, y)));
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#d81f26', roughness: 0.5 }));
  body.position.z = -0.025;
  board.add(body);
  const faceMat = (front) => {
    const t = signFace(front);
    const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.45, transparent: true, alphaTest: 0.5 });
    return m;
  };
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat(true));
  front.position.z = 0.027;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat(false));
  back.rotation.y = Math.PI;
  back.position.z = -0.027;
  board.add(front, back);
  // bóng đèn vàng chạy quanh viền (cả hai mặt)
  const pts = bulbPoints(64, 9);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), pts.length * 2);
  const m4 = new THREE.Matrix4();
  pts.forEach(([x, y], k) => {
    const px = (x / SW - 0.5) * w;
    const py = -(y / SH - 0.5) * h;
    bulbs.setMatrixAt(k, m4.makeTranslation(px, py, 0.034));
    bulbs.setMatrixAt(k + pts.length, m4.makeTranslation(px, py, -0.034));
  });
  board.add(bulbs);
  // ngôi sao
  const starG = new THREE.Group();
  starG.position.set(0.02, h / 2 + 0.13, 0);
  const st = new THREE.Mesh(new THREE.ExtrudeGeometry(star8(0.15), { depth: 0.03, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#e0242c', roughness: 0.4, emissive: '#ff2a2a', emissiveIntensity: 0.4 }));
  st.position.z = -0.015;
  const rim = new THREE.Mesh(new THREE.ShapeGeometry(star8(0.12)), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd23a').multiplyScalar(1.6), toneMapped: false, wireframe: true }));
  rim.position.z = 0.02;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), white);
  post.position.y = -0.12;
  starG.add(st, rim, post);
  board.add(starG);
  const col = new THREE.Color();
  const faces = [front.material, back.material];
  g.userData.tick = (t, day) => {
    faces.forEach((m) => (m.emissiveIntensity = day ? 0 : 0.5));
    st.material.emissiveIntensity = day ? 0.05 : 0.5;
    pts.forEach((_, k) => {
      const on = Math.floor(t * 9 - k) % 3 === 0;
      col.set(on ? '#fff3b0' : '#ffb21a').multiplyScalar(day ? (on ? 1.05 : 0.8) : on ? 3.2 : 1.1);
      bulbs.setColorAt(k, col);
      bulbs.setColorAt(k + pts.length, col);
    });
    bulbs.instanceColor.needsUpdate = true;
  };
  g.userData.tick(0, false);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}

// ---------- Thay các công trình tự dựng bằng mô hình thật ----------
// spots: { key: procedural group } ; theme(): 'day' | 'night'
export function upgradeLandmarks(city, spots, theme) {
  const swap = async (key, old, opts, after) => {
    const src = await loadModel(key);
    const m = fit(src, opts);
    m.position.copy(old.position);
    m.rotation.y = old.rotation.y + (opts.turn || 0);
    if (after) after(m);
    floodlit(m, theme, opts.glow ?? 0.35);
    if (opts.win) m.traverse((o) => o.isMesh && [].concat(o.material).forEach((mt) => windowLights(mt, { cell: [0.03, 0.035], density: 0.3, warm: 0.5, strength: 0.5, base: 0.12 })));
    old.parent.add(m);
    old.parent.remove(old);
    return m;
  };
  const jobs = [
    swap('empire', spots.empire, { height: 3.1, glow: 0.12, win: true }),
    swap('chrysler', spots.chrysler, { height: 2.45, glow: 0.12, win: true }),
    swap('wtc', spots.wtc, { height: 3.7, glow: 0.08, win: true }),
    swap('needle', spots.needle, { height: 2.3 }, (m) => matte(m, { rough: 0.45 })),
    swap('goldengate', spots.goldengate, { span: 3.0, turn: Math.PI / 2 }),
    swap('capitol', spots.capitol, { span: 2.3 }, (m) => bakedLights(m, theme)),
    // Luxor: giữ cột sáng trên đỉnh, bỏ kim tự tháp khối
    (async () => {
      const src = await loadModel('luxor');
      const m = fit(src, { span: 2.2, rotY: Math.PI / 2 });
      bakedLights(m, theme);
      const p = spots.luxor;
      p.children.forEach((c) => (c.visible = false));
      const ph = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).y;
      p.userData.beam.position.y = ph + 8;
      p.add(m);
      return m;
    })(),
    // Tượng Nữ Thần: giữ pháo đài + bệ đá, thay phần tượng đồng
    (async () => {
      const src = await loadModel('liberty');
      const s = spots.liberty.userData.statue;
      const m = fit(src, { height: s.position.y * 1.05 });
      m.position.copy(s.position);
      s.visible = false;
      floodlit(m, theme, 0.5);
      s.parent.add(m);
      return m;
    })(),
    // Rushmore: bản quét thật, cắt phần viền thừa
    (async () => {
      const src = await loadModel('rushmore');
      dropLongTriangles(src);
      const m = fit(src, { span: 2.4 });
      floodlit(m, theme, 0.3);
      m.position.copy(spots.rushmore.position);
      m.rotation.y = spots.rushmore.rotation.y;
      spots.rushmore.parent.add(m);
      spots.rushmore.parent.remove(spots.rushmore);
      return m;
    })(),
  ];
  return Promise.allSettled(jobs).then((r) => {
    r.forEach((x) => x.status === 'rejected' && console.warn('Không tải được mô hình', x.reason));
    return r;
  });
}


// Lớp "chi tiết nhỏ" (cây, nhà, xe): camera chính thấy, ảnh phản chiếu mặt nước bỏ qua cho nhẹ
export const DETAIL = 1;
function detailOnly(o) {
  o.traverse((c) => c.layers.set(DETAIL));
}

// ---------- Cửa sổ sáng đèn ban đêm ----------
// Vẽ lưới cửa sổ theo toạ độ thế giới lên mặt tường đứng (không đụng mái/đáy);
// mỗi ô bật/tắt ngẫu nhiên. Ở xa, lưới quá dày thì hòa thành ánh sáng trung bình (chống nhiễu).
export const NIGHT = { value: 1 };
function windowLights(mat, { cell = [0.04, 0.05], density = 0.45, warm = 0.6, strength = 1.6, base = 0 } = {}) {
  if (mat.userData.windows) return mat;
  mat.userData.windows = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, {
      uNight: NIGHT,
      uCell: { value: new THREE.Vector2(...cell) },
      uDensity: { value: density },
      uWarm: { value: warm },
      uStrength: { value: strength },
      uBase: { value: base },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNorm;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 wwp = vec4(transformed, 1.0);
        vec3 wwn = objectNormal;
        #ifdef USE_INSTANCING
          wwp = instanceMatrix * wwp;
          wwn = mat3(instanceMatrix) * wwn;
        #endif
        vWPos = (modelMatrix * wwp).xyz;
        vWNorm = normalize(mat3(modelMatrix) * wwn);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWPos;
        varying vec3 vWNorm;
        uniform float uNight, uDensity, uWarm, uStrength, uBase;
        uniform vec2 uCell;
        float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uNight > 0.0 && abs(vWNorm.y) < 0.35 && vWPos.y > uBase) {
          vec2 dir = normalize(vec2(-vWNorm.z, vWNorm.x) + 1e-5);
          float side = floor(atan(vWNorm.z, vWNorm.x) * 1.2732 + 0.5); // 8 hướng mặt tường
          vec2 cell = vec2(dot(vWPos.xz, dir), vWPos.y - uBase) / uCell;
          vec2 id = floor(cell);
          vec2 f = fract(cell);
          float win = step(0.25, f.x) * step(f.x, 0.75) * step(0.28, f.y) * step(f.y, 0.72);
          float on = step(1.0 - uDensity, wHash(id + side * 17.3));
          float flick = 0.75 + 0.25 * wHash(id * 1.7 + side);
          vec3 col = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.78, 0.45), step(1.0 - uWarm, wHash(id + 3.1)));
          float aa = clamp(1.6 - max(fwidth(cell.x), fwidth(cell.y)) * 1.6, 0.0, 1.0);
          float lit = mix(uDensity * 0.2, win * on * flick, aa);
          totalEmissiveRadiance += col * lit * uStrength * uNight;
        }`,
      );
  };
  mat.customProgramCacheKey = () => `win${cell}${density}${warm}${strength}${base}`;
  mat.needsUpdate = true;
  return mat;
}
export function setNight(on) {
  NIGHT.value = on ? 1 : 0;
}

// ---------- Rừng cây thật (InstancedMesh: mỗi loài vẽ 1 lần) ----------
// Mỗi "loài" = các phần (thân, lá) đã chuẩn hóa: đáy ở y=0, cao 1, tâm (0,0)
const SPAN_KINDS = /^(house|nyc1|nyc2)/;
const TREE_KINDS = /^(tree|palm|pine)$/;
async function species(key) {
  const src = await loadModel(key);
  src.updateMatrixWorld(true);
  const meshes = [];
  src.traverse((o) => o.isMesh && meshes.push(o));
  // gói thông có 3 cây rời: mỗi mesh là 1 loài; các mẫu khác: cả mô hình là 1 loài
  const groups = key === 'pine' ? meshes.map((m) => [m]) : [meshes];
  return groups.map((list) => {
    const box = new THREE.Box3();
    list.forEach((m) => box.expandByObject(m));
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    // nhà: chuẩn hóa theo bề ngang (cạnh dài = 1); cây, cao ốc: theo chiều cao
    const k = SPAN_KINDS.test(key) ? 1 / Math.max(size.x, size.z) : 1 / size.y;
    const norm = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z));
    // Cao ốc phụ: bỏ tấm đế/vỉa hè phẳng có sẵn trong mô hình gốc (lộ thành mảng trắng dưới chân tòa nhà)
    if (!TREE_KINDS.test(key) && !/^house/.test(key)) {
      list = list.filter((m) => {
        const b = new THREE.Box3().setFromObject(m);
        const s = b.getSize(new THREE.Vector3());
        const flat = s.y < size.y * 0.06 && b.min.y < box.min.y + size.y * 0.06 && s.x * s.z > size.x * size.z * 0.3;
        if (flat) console.info('[nyc] bỏ tấm đế', key, m.name);
        return !flat;
      });
    }
    return list.map((m) => {
      const geo = m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(norm, m.matrixWorld));
      const mats = [].concat(m.material).map((src) => {
        const mat = src.clone();
        if (TREE_KINDS.test(key)) {
          mat.side = THREE.DoubleSide;
          if (mat.transparent || mat.alphaTest) {
            mat.transparent = false;
            mat.alphaTest = Math.max(mat.alphaTest || 0, 0.4);
          }
        } else if (/^house/.test(key)) {
          // nhà dân: cửa sổ vàng ấm, thưa
          windowLights(mat, { cell: [0.06, 0.075], density: 0.55, warm: 0.95, strength: 0.9 });
        } else {
          // cao ốc phụ New York: tường tối, cửa sổ sáng lốm đốm
          windowLights(mat, { cell: [0.035, 0.045], density: 0.3, warm: 0.55, strength: 0.55 });
        }
        return mat;
      });
      return { geo, mat: Array.isArray(m.material) ? mats : mats[0] };
    });
  });
}

// spots: [{ kind: khóa trong MODELS, x, z, h (cao hoặc ngang), ry }]
export async function plantForest(parent, spots, y0, theme = () => 'night') {
  const kinds = {};
  for (const k of new Set(spots.map((s) => s.kind))) kinds[k] = await species(k);
  const byVariant = new Map();
  spots.forEach((s, i) => {
    const vars = kinds[s.kind];
    const v = vars[i % vars.length];
    if (!byVariant.has(v)) byVariant.set(v, []);
    byVariant.get(v).push(s);
  });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const [parts, list] of byVariant) {
    for (const { geo, mat } of parts) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((s, k) => {
        q.setFromAxisAngle(up, s.ry);
        m4.compose(new THREE.Vector3(s.x, y0, s.z), q, new THREE.Vector3(s.h, s.h, s.h));
        im.setMatrixAt(k, m4);
      });
      im.castShadow = true;
      im.receiveShadow = true;
      for (const mm of [].concat(mat)) if (mm.userData.kind === 'glow') mm.emissiveIntensity = theme() === 'day' ? 0 : mm.userData.base;
      detailOnly(im);
      parent.add(im);
    }
  }
}

// ---------- Xe hơi và du thuyền thật ----------
// yaw: xoay thêm để đầu xe hướng +x / mũi thuyền hướng -z (chỉnh theo từng mô hình)
const CARS = [
  { key: 'taxi', len: 0.27, yaw: 0 },
  { key: 'tesla', len: 0.27, yaw: 0 },
  { key: 'police', len: 0.28, yaw: 0 },
  { key: 'f150', len: 0.31, yaw: 0 },
  { key: 'camaro', len: 0.28, yaw: 0 },
  { key: 'escalade', len: 0.3, yaw: 0 },
  { key: 'taxi', len: 0.27, yaw: 0 },
  { key: 'mustang', len: 0.27, yaw: 0 },
  { key: 'bus', len: 0.5, yaw: 0 },
  { key: 'jeep', len: 0.26, yaw: 0 },
  { key: 'cybertruck', len: 0.31, yaw: 0 },
  { key: 'tesla', len: 0.27, yaw: 0 },
  { key: 'police', len: 0.28, yaw: 0 },
  { key: 'taxi', len: 0.27, yaw: 0 },
];
const BOATS = [
  { key: 'yacht', len: 0.8, yaw: Math.PI },
  { key: 'yacht2', len: 0.42, yaw: Math.PI },
  { key: 'riva', len: 0.3, yaw: 0 },
  { key: 'yacht2', len: 0.36, yaw: Math.PI },
];

async function dress(holder, { key, len, yaw }, alongX, theme) {
  const src = (await loadModel(key)).clone(true);
  // bỏ khối 'luồng sáng' giả trong một số mẫu xe (hiện thành mảng tối)
  src.traverse((o) => o.isMesh && /glow/i.test(o.name) && (o.visible = false));
  // Kính "khúc xạ" (transmission) bắt máy vẽ lại cả cảnh thêm 1 lần mỗi khung hình → đổi sang kính trong thường
  src.traverse((o) => {
    if (!o.isMesh) return;
    for (const mt of [].concat(o.material)) {
      if (mt.transmission > 0) {
        mt.transmission = 0;
        mt.transparent = true;
        mt.opacity = Math.min(mt.opacity, 0.45);
        mt.depthWrite = false;
      }
    }
  });
  src.updateMatrixWorld(true);
  const sz = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3());
  // trục dài của mô hình -> trục chạy (+x cho xe, z cho thuyền)
  const longX = sz.x >= sz.z;
  const rot = (alongX === longX ? 0 : Math.PI / 2) + yaw;
  const m = fit(src, { span: len, rotY: rot });
  bakedLights(m, theme); // đèn nướng sẵn trong mô hình: chỉ sáng ban đêm
  holder.children.forEach((c) => !c.userData.keep && (c.visible = false));
  m.traverse((o) => (o.castShadow = false)); // xe/thuyền nhỏ: bỏ đổ bóng cho nhẹ
  detailOnly(m);
  holder.add(m);
  holder.userData.model = key;
  // đèn pha/đèn hậu khối cũ: chỉ hiện ban đêm
  holder.userData.lamps = holder.children.filter((c) => c.userData.keep && c.isMesh && !c.material.map);
}

export function dressVehicles(cars, boats, theme = () => 'night') {
  const jobs = [
    ...cars.map((c, i) => dress(c, CARS[i % CARS.length], true, theme)),
    ...boats.map((b, i) => dress(b, BOATS[i % BOATS.length], false, theme)),
  ];
  return Promise.allSettled(jobs).then((r) => {
    r.forEach((x) => x.status === 'rejected' && console.warn('Không tải được xe/thuyền', x.reason));
    return r;
  });
}
