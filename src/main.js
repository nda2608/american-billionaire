import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildBoard } from './board.js';
import { buildCity } from './city.js';
import { createDice } from './dice.js';
import { startGame } from './game.js';
import './style.css';

// Góc nhìn: "2D" chỉ là camera nhìn thẳng từ trên xuống cùng một cảnh 3D
const VIEWS = {
  top: { phi: 0.0001, theta: 0, dist: 28 },
  tilt: { phi: 0.6, theta: 0, dist: 28 },
  '3d': { phi: 0.98, theta: 0.55, dist: 25 },
};

async function init() {
  const canvas = document.getElementById('scene');
  // alpha: true để nền trời bằng CSS gradient hiện ra phía sau cảnh 3D
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200);
  camera.position.setFromSphericalCoords(42, 1.15, -1.2);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 9;
  controls.maxDistance = 45;
  controls.maxPolarAngle = 1.3;

  // Ánh sáng ấm + bóng đổ mềm
  scene.add(new THREE.HemisphereLight('#fff4e6', '#5b3d6e', 1.2));
  const sun = new THREE.DirectionalLight('#fff1d8', 2.3);
  sun.position.set(9, 18, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#ff9ad5', 0.6);
  rim.position.set(-10, 8, -10);
  scene.add(rim);

  // Mặt bàn tròn mờ dần ra mép để hoà vào nền trời
  const fadeCv = document.createElement('canvas');
  fadeCv.width = fadeCv.height = 256;
  const fg = fadeCv.getContext('2d');
  const grad = fg.createRadialGradient(128, 128, 30, 128, 128, 128);
  // alphaMap đọc độ sáng (kênh xanh lá), nên vẽ trắng → đen thay vì dùng độ trong suốt
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#a0a0a0');
  grad.addColorStop(1, '#000000');
  fg.fillStyle = grad;
  fg.fillRect(0, 0, 256, 256);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(19, 64),
    new THREE.MeshStandardMaterial({
      color: '#6a4a9a',
      roughness: 1,
      alphaMap: new THREE.CanvasTexture(fadeCv),
      transparent: true,
      depthWrite: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  scene.add(floor);

  // Chờ font tải xong để chữ vẽ trên ô cờ đúng font
  try {
    await Promise.race([document.fonts.load('800 40px "Baloo 2"'), new Promise((r) => setTimeout(r, 2500))]);
  } catch {
    /* dùng font dự phòng */
  }

  const board = buildBoard(scene, renderer.capabilities.getMaxAnisotropy());
  const city = buildCity(scene);
  const dice = createDice(scene);

  scene.traverse((o) => {
    if (o.isMesh && o !== floor) {
      o.castShadow = !o.userData.noShadow;
      o.receiveShadow = true;
    }
  });

  // ---------- Chuyển góc nhìn mượt ----------
  let anim = null;
  const fitDist = (d) => d * Math.max(1, 1.35 / camera.aspect);

  function setView(name) {
    const v = VIEWS[name];
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    let dTheta = v.theta - from.theta;
    dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta)); // đường quay ngắn nhất
    anim = { from, dTheta, to: { r: fitDist(v.dist), phi: v.phi }, start: performance.now(), dur: 1000 };
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
  }

  function stepView(now) {
    if (!anim) return;
    const t = Math.min(1, (now - anim.start) / anim.dur);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const { from, to, dTheta } = anim;
    camera.position
      .setFromSphericalCoords(
        THREE.MathUtils.lerp(from.radius, to.r, e),
        THREE.MathUtils.lerp(from.phi, to.phi, e),
        from.theta + dTheta * e,
      )
      .add(controls.target);
    camera.lookAt(controls.target);
    if (t >= 1) anim = null;
  }

  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  controls.addEventListener('start', () => {
    anim = null;
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('active'));
  });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  setView('3d');
  const game = startGame({ scene, camera, renderer, board, dice });

  renderer.setAnimationLoop((now) => {
    stepView(now);
    city.update(now / 1000, camera);
    board.update(now);
    game.update(now);
    controls.update();
    renderer.render(scene, camera);
  });
}

init();
