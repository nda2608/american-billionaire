import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PLAZA_TOP } from './city.js';

const PIPS = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
};

// Mặt của BoxGeometry theo thứ tự +x, -x, +y, -y, +z, -z (mặt đối diện cộng lại = 7)
const FACE_VALUES = [3, 4, 1, 6, 2, 5];
// Góc xoay [x, z] để đưa mặt có giá trị v lên trên (thứ tự Euler 'YXZ')
const TOP_ROT = {
  1: [0, 0],
  6: [Math.PI, 0],
  3: [0, Math.PI / 2],
  4: [0, -Math.PI / 2],
  2: [-Math.PI / 2, 0],
  5: [Math.PI / 2, 0],
};

function faceTexture(n) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#fffaf2';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = n === 1 ? '#ff3d6e' : '#3a2a4a';
  for (const [x, y] of PIPS[n]) {
    g.beginPath();
    g.arc(x * 128, y * 128, n === 1 ? 17 : 12, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createDice(scene) {
  const mats = FACE_VALUES.map((v) => new THREE.MeshStandardMaterial({ map: faceTexture(v), roughness: 0.35 }));
  const geo = new RoundedBoxGeometry(0.8, 0.8, 0.8, 4, 0.12);
  const restY = PLAZA_TOP + 0.4;
  const REST = [new THREE.Vector3(-0.6, restY, 0.15), new THREE.Vector3(0.6, restY, -0.15)];
  const dice = REST.map((p, i) => {
    const d = new THREE.Mesh(geo, mats);
    d.rotation.order = 'YXZ';
    d.position.copy(p);
    d.rotation.set(TOP_ROT[i ? 4 : 1][0], 0.4, TOP_ROT[i ? 4 : 1][1]);
    scene.add(d);
    return d;
  });

  return {
    roll(a, b) {
      return new Promise((resolve) => {
        const start = performance.now();
        const dur = 1300;
        const from = dice.map((_, i) => new THREE.Vector3(4.5 + i * 0.8, 5, 4.5 - i * 0.6));
        const targets = [a, b].map((v) => ({ x: TOP_ROT[v][0], y: Math.random() * Math.PI * 2, z: TOP_ROT[v][1] }));
        // Quay thêm số vòng nguyên để kết thúc đúng mặt
        const spins = dice.map(() => ({
          x: (2 + Math.floor(Math.random() * 2)) * Math.PI * 2,
          y: (Math.random() < 0.5 ? 1 : -1) * Math.PI * 2,
          z: (1 + Math.floor(Math.random() * 2)) * Math.PI * 2,
        }));
        const tick = (now) => {
          const t = Math.min(1, (now - start) / dur);
          const e = 1 - Math.pow(1 - t, 3);
          dice.forEach((d, i) => {
            d.position.x = THREE.MathUtils.lerp(from[i].x, REST[i].x, e);
            d.position.z = THREE.MathUtils.lerp(from[i].z, REST[i].z, e);
            d.position.y = REST[i].y + Math.pow(1 - t, 2) * 4.5 * Math.abs(Math.cos(t * Math.PI * 2.5));
            const k = 1 - e;
            d.rotation.set(targets[i].x + spins[i].x * k, targets[i].y + spins[i].y * k, targets[i].z + spins[i].z * k);
          });
          if (t < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });
    },
  };
}
