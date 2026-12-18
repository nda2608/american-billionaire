import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildBoard, TILES, GROUPS } from './board.js';
import { buildCity, PLAZA_TOP } from './city.js';
import { createDice, createFigure, createHouse, createHotel, createFlag } from './pieces.js';
import { createGame, revealIntro, setupRules, setupExit } from './game.js';
import { runLobby } from './lobby.js';
import { mountAudioButtons } from './audio.js';
import './style.css';

const VIEWS = {
  top: { phi: 0.0001, theta: 0, dist: 29 },
  tilt: { phi: 0.55, theta: 0, dist: 29 },
  '3d': { phi: 0.92, theta: 0.32, dist: 29 },
};

const SKY = {
  night: ['#03040f', '#0b1236', '#1d1650', '#3a1540'],
  day: ['#0f3f8f', '#1f63c0', '#3f88d8', '#79b2e6'],
};
function skyTexture(stops) {
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 512;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, stops[0]);
  gr.addColorStop(0.45, stops[1]);
  gr.addColorStop(0.75, stops[2]);
  gr.addColorStop(1, stops[3]);
  g.fillStyle = gr;
  g.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

async function init() {
  try {
    await Promise.race([
      // Phải đưa kèm chữ có dấu: Google Fonts tách bộ ký tự tiếng Việt thành file riêng,
      // chỉ tải khi được yêu cầu — nếu không, chữ trên ô cờ bị vẽ bằng font dự phòng.
      Promise.all(
        ['500', '600', '700'].map((w) => document.fonts.load(`${w} 40px "Oswald"`, 'AÂĂĐÊÔƠƯẤẦẢẬẮỆỘỜỰỮ aâđươấậệộờựữ $0'))
          .concat(document.fonts.load('800 20px "Baloo 2"', 'Bạn Đại Bàng Ốc Ghi-ta Tên Lửa')),
      ),
      new Promise((r) => setTimeout(r, 5000)),
    ]);
  } catch {
    /* font dự phòng */
  }

  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;

  const scene = new THREE.Scene();
  // ban ngày: trời xanh nhạt, chân trời hoà vào thảm cỏ
  const skies = { night: skyTexture(SKY.night), day: skyTexture(['#5fa6ea', '#8cc3f2', '#c4e2f4', '#d9eed6']) };
  scene.background = skies.night;
  scene.fog = new THREE.FogExp2('#0a0d2c', 0.012);

  // Bản đồ môi trường (cho phản chiếu trên mặt nước, kính) tạo từ màu trời
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envs = {};
  for (const k of ['night', 'day']) {
    const s = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ map: skies[k], side: THREE.BackSide }));
    s.add(dome);
    if (k === 'day') {
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d6').multiplyScalar(8) }));
      sun.position.set(-5, 7, 4);
      s.add(sun);
    } else {
      for (let i = 0; i < 40; i++) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 3 ? '#ffcf8a' : '#ff6fd0').multiplyScalar(3) }));
        const a = Math.random() * Math.PI * 2;
        l.position.set(Math.cos(a) * 9, -0.5 + Math.random() * 1.5, Math.sin(a) * 9);
        s.add(l);
      }
    }
    envs[k] = pmrem.fromScene(s, 0.02).texture;
  }
  scene.environment = envs.night;

  // Bầu trời sao
  const starPos = [];
  for (let k = 0; k < 1500; k++) {
    const v = new THREE.Vector3().randomDirection();
    if (v.y < 0.05) v.y = Math.abs(v.y) + 0.05;
    starPos.push(...v.multiplyScalar(90).toArray());
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#cfd8ff', size: 0.25, sizeAttenuation: true, fog: false }));
  scene.add(stars);

  const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 300);
  camera.position.setFromSphericalCoords(55, 1.2, -1.4);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 55;
  controls.maxPolarAngle = 1.28;
  controls.target.set(0, 0.6, 0);

  // Ánh sáng đêm: trăng xanh lạnh + hắt ấm phía trước
  const hemi = new THREE.HemisphereLight('#5d6dff', '#120a1a', 0.45);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight('#a9bcff', 1.2);
  moon.position.set(-12, 22, -8);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 });
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  scene.add(moon);
  const warm = new THREE.DirectionalLight('#ffbe7a', 0.4);
  warm.position.set(10, 8, 14);
  scene.add(warm);

  // Sàn tối bóng loáng
  const floorMat = new THREE.MeshStandardMaterial({ color: '#070a1e', roughness: 0.35, metalness: 0.4 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.62;
  floor.receiveShadow = true;
  scene.add(floor);

  // Thảm cỏ công viên (ban ngày): vẽ bằng canvas, lặp lại trên sàn
  const grassTex = (() => {
    const N = 512;
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const g = cv.getContext('2d');
    g.fillStyle = '#4f9a3a';
    g.fillRect(0, 0, N, N);
    // mảng đậm nhạt lớn cho cỏ không bị đều
    for (let k = 0; k < 40; k++) {
      const x = Math.random() * N, y = Math.random() * N, r = 40 + Math.random() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const c = Math.random() < 0.5 ? '70,140,48' : '96,170,62';
      gr.addColorStop(0, `rgba(${c},0.55)`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) g.fillRect(x - r + dx, y - r + dy, r * 2, r * 2);
    }
    // ngọn cỏ
    const shades = ['#3f8a2e', '#5aa844', '#6cbc4f', '#357a27', '#7ccb5a'];
    for (let k = 0; k < 9000; k++) {
      const x = Math.random() * N, y = Math.random() * N, h = 3 + Math.random() * 6;
      g.strokeStyle = shades[k % shades.length];
      g.lineWidth = 1 + Math.random() * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (Math.random() - 0.5) * 3, y - h);
      g.stroke();
    }
    // vài bông hoa dại
    for (let k = 0; k < 60; k++) {
      g.fillStyle = ['#fff7c2', '#ffffff', '#ffd45a', '#ffb3d1'][k % 4];
      g.beginPath();
      g.arc(Math.random() * N, Math.random() * N, 1.6, 0, Math.PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(28, 28);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  })();

  // Ban đêm: ánh trăng bạc phủ dịu lên bãi cỏ quanh bàn cờ (không cần cột đèn)
  const moonGlow = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 30, 128, 128, 128);
    gr.addColorStop(0, 'rgba(170,215,200,0.2)');
    gr.addColorStop(0.5, 'rgba(130,190,170,0.09)');
    gr.addColorStop(1, 'rgba(120,160,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 52),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = -0.6;
    m.userData.noShadow = true;
    scene.add(m);
    return m;
  })();

  const board = buildBoard(scene, renderer.capabilities.getMaxAnisotropy());
  const city = buildCity(scene);
  const dice = createDice(scene, PLAZA_TOP);

  scene.traverse((o) => {
    if (o.isMesh && o !== floor) {
      o.castShadow = !o.userData.noShadow;
      o.receiveShadow = true;
    }
  });

  // Hậu kỳ: bloom làm neon, cửa sổ, đèn đường phát sáng
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.45, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // Vòng sáng đánh dấu người đang tới lượt
  const marker = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 10, 48), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveIntensity: 3.5 }));
  marker.rotation.x = -Math.PI / 2;
  scene.add(marker);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 4), marker.material);
  arrow.rotation.x = Math.PI;
  scene.add(arrow);

  // ---------- Góc nhìn ----------
  let anim = null;
  const fitDist = (d) => d * Math.max(1, 1.45 / (innerWidth / innerHeight));
  function setView(name) {
    const v = VIEWS[name];
    // zoom ra xa nhất = đúng khung nhìn mặc định
    controls.maxDistance = fitDist(29);
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    let dT = v.theta - from.theta;
    dT = Math.atan2(Math.sin(dT), Math.cos(dT));
    anim = { from, dT, to: { r: fitDist(v.dist), phi: v.phi }, start: performance.now(), dur: 1400 };
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
  }
  function stepView(now) {
    if (!anim) return;
    const t = Math.min(1, (now - anim.start) / anim.dur);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    camera.position
      .setFromSphericalCoords(THREE.MathUtils.lerp(anim.from.radius, anim.to.r, e), THREE.MathUtils.lerp(anim.from.phi, anim.to.phi, e), anim.from.theta + anim.dT * e)
      .add(controls.target);
    camera.lookAt(controls.target);
    if (t >= 1) anim = null;
  }
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  controls.addEventListener('start', () => {
    anim = null;
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('on'));
  });

  // ---------- Ván chơi ----------
  let activePawn = null;
  const game = createGame({
    board, dice, scene, camera, createFigure, createHouse, createHotel, createFlag,
    onActive(pawn, color) {
      activePawn = pawn;
      marker.material.emissive.set(color);
    },
    onQuit() {
      location.href = location.pathname;
    },
    onNetLost(reason) {
      const m = document.getElementById('modal');
      m.className = 'show';
      m.querySelector('.mbox').innerHTML = `<h2>VÁN ĐÃ KẾT THÚC</h2><div class="mbody"><p>${reason}</p></div><div class="mbtns"><button class="pri">VỀ SẢNH</button></div>`;
      m.querySelector('button').onclick = () => (location.href = location.pathname);
    },
  });

  // Canh bàn cờ vào khoảng trống giữa bảng người chơi (trái) và cột điều khiển (phải):
  // dựng hình lớn hơn màn hình rồi lấy đúng khung cần, để không panel nào che bàn cờ.
  function frameCamera() {
    const W = innerWidth;
    const H = innerHeight;
    const side = document.getElementById('side')?.getBoundingClientRect();
    const pl = document.getElementById('players')?.getBoundingClientRect();
    let L = 0, R = W, T = 0, B = H - 28; // chừa khoảng trống dưới đáy
    if (side && side.width) {
      if (side.top > H * 0.45) B = side.top - 10; // điện thoại: cột thành thanh đáy
      else R = side.left - 10;
    }
    if (pl && pl.width && pl.right < W * 0.45) L = pl.right + 10;
    const lg = document.getElementById('logo')?.getBoundingClientRect();
    if (lg && lg.height) T = lg.bottom + 10; // chữ AMERICAN BILLIONAIRE không đè lên bàn cờ
    // bàn cờ (góc nghiêng) rộng cỡ 1.25 lần chiều cao màn hình
    const s = Math.min(1, (R - L) / Math.min(W, H * 1.25), (B - T) / H);
    const fw = W * s; // khung đầy đủ nhỏ hơn màn hình = bàn cờ thu nhỏ theo tỉ lệ s
    const fh = H * s;
    camera.aspect = W / H;
    camera.setViewOffset(fw, fh, fw / 2 - (L + R) / 2, fh / 2 - (T + B) / 2, W, H);
    camera.updateProjectionMatrix();
  }
  frameCamera();
  requestAnimationFrame(frameCamera);
  new ResizeObserver(() => frameCamera()).observe(document.getElementById('side'));
  new ResizeObserver(() => frameCamera()).observe(document.getElementById('players'));
  let resizeT = 0;
  addEventListener('resize', () => {
    frameCamera();
    // canh lại khoảng cách camera theo khung mới
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      const on = document.querySelector('[data-view].on');
      if (on) setView(on.dataset.view);
    }, 250);
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
  });

  // ---------- Ngày / Đêm ----------
  const FACT = {
    night: { window: 0.75, neon: 0.85, lamp: 1, glow: 1 },
    day: { window: 0, neon: 0.3, lamp: 0.05, glow: 0 },
  };
  const THEME = {
    night: { exposure: 0.95, bloom: [0.5, 0.9], fog: ['#0b1426', 0.01], hemi: ['#5d6dff', '#120a1a', 0.45], key: ['#a9bcff', 1.2, [-12, 22, -8]], fill: ['#ffbe7a', 0.4], floor: '#5b8f74', env: 0.6 },
    day: { exposure: 1.0, bloom: [0.04, 1.0], fog: ['#cfe6d6', 0.006], hemi: ['#d8e8ff', '#3a2f24', 0.55], key: ['#fff0d6', 2.5, [-10, 20, 9]], fill: ['#9ec2ff', 0.25], floor: '#ffffff', env: 0.4 },
  };
  function applyTheme(name) {
    const T = THEME[name];
    scene.background = skies[name];
    scene.environment = envs[name];
    scene.environmentIntensity = T.env;
    scene.fog.color.set(T.fog[0]);
    scene.fog.density = T.fog[1];
    // ban ngày: nén màu trung tính để giữ màu đậm, ban đêm: ACES điện ảnh
    renderer.toneMapping = name === 'day' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = T.exposure;
    bloom.strength = T.bloom[0];
    bloom.threshold = T.bloom[1];
    hemi.color.set(T.hemi[0]);
    hemi.groundColor.set(T.hemi[1]);
    hemi.intensity = T.hemi[2];
    moon.color.set(T.key[0]);
    moon.intensity = T.key[1];
    moon.position.set(...T.key[2]);
    warm.color.set(T.fill[0]);
    warm.intensity = T.fill[1];
    floorMat.color.set(T.floor);
    floorMat.metalness = 0;
    floorMat.roughness = 0.95;
    // thảm cỏ cả ngày lẫn đêm; đêm thì tối màu dưới ánh trăng, có vũng sáng của đèn công viên
    floorMat.map = grassTex;
    moonGlow.visible = name === 'night';
    floorMat.needsUpdate = true;
    stars.visible = name === 'night';
    scene.traverse((o) => {
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) {
        const kind = m.userData.kind;
        if (!kind) continue;
        if (m.userData.base === undefined) m.userData.base = m.emissiveIntensity;
        m.emissiveIntensity = m.userData.base * FACT[name][kind];
        if (m.userData.maps) {
          m.map = m.emissiveMap = m.userData.maps[name];
          m.needsUpdate = true;
        }
      }
    });
    board.setTheme(name);
    city.setTheme(name);
    document.body.dataset.theme = name;
    document.querySelectorAll('[data-theme-btn]').forEach((b) => b.classList.toggle('on', b.dataset.themeBtn === name));
  }
  document.querySelectorAll('[data-theme-btn]').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeBtn)));
  applyTheme(new URLSearchParams(location.search).get('theme') === 'night' ? 'night' : 'day');

  setView('tilt');
  // Tối ưu: bóng đổ chỉ tính lại cách 1 khung hình (vật chuyển động chỉ có xe, thuyền nhỏ)
  renderer.shadowMap.autoUpdate = false;
  camera.layers.enable(1); // lớp chi tiết (cây, nhà, xe)
  let frameNo = 0;
  // Bộ đếm FPS: bấm phím F để bật/tắt (hoặc thêm ?fps vào link)
  const fpsBox = document.createElement('div');
  fpsBox.id = 'fps';
  fpsBox.style.cssText = 'position:fixed;top:12px;right:12px;z-index:50;font:700 14px Oswald,sans-serif;color:#7CFF9A;background:rgba(0,0,0,.55);padding:4px 10px;border-radius:8px;pointer-events:none';
  fpsBox.hidden = !new URLSearchParams(location.search).has('fps');
  document.body.appendChild(fpsBox);
  addEventListener('keydown', (e) => e.key.toLowerCase() === 'f' && !e.repeat && (fpsBox.hidden = !fpsBox.hidden));
  let fpsN = 0;
  let fpsT = performance.now();
  renderer.setAnimationLoop((now) => {
    if (frameNo++ % 2 === 0) renderer.shadowMap.needsUpdate = true;
    fpsN++;
    if (now - fpsT >= 500) {
      fpsBox.textContent = `${Math.round((fpsN * 1000) / (now - fpsT))} FPS`;
      fpsN = 0;
      fpsT = now;
    }
    const t = now / 1000;
    stepView(now);
    city.update(t, camera);
    const p = activePawn ? activePawn.position : new THREE.Vector3(0, -9, 0);
    marker.position.set(p.x, 0.2, p.z);
    marker.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
    arrow.position.set(p.x, 2.2 + Math.sin(t * 5.5) * 0.08, p.z);
    arrow.rotation.y = t * 1.6;
    // quân cờ tượng đứng luôn quay mặt về camera
    for (const pw of [...game.pawns, ...game.flags]) {
      const f = pw.userData.face;
      if (f) f.rotation.y = Math.atan2(camera.position.x - pw.position.x, camera.position.z - pw.position.z);
    }
    controls.update();
    composer.render();
  });

  // để kiểm tra nhanh trong console
  window.__myde = { TILES, GROUPS, setView, scene, camera, applyTheme, controls, renderer, composer, game, dice };

  setupRules();
  setupExit(() => game.mode);
  mountAudioButtons(document.getElementById('audio-btns'));
  // Sảnh chờ (đặt tên, tạo/vào phòng) -> lật thẻ nhân vật -> vào ván
  const plan = new URLSearchParams(location.search).has('auto') ? { mode: 'solo', name: '' } : await runLobby();
  if (plan.mode === 'solo') {
    const { char, n, rounds } = await revealIntro();
    game.startSolo(char, n, rounds, plan.name);
  } else game.startNet(plan.room, plan.you);
}

init();
