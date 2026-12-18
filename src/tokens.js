import * as THREE from 'three';

export function createToken(color) {
  const g = new THREE.Group();
  const m = (c, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 24), m('#ffffff'));
  base.position.y = 0.04;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, 0.34, 20), m(color));
  body.position.y = 0.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 16), m(color, 0.25));
  head.position.y = 0.5;
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), m('#ffffff', 0.1));
  shine.position.set(-0.05, 0.56, 0.09);
  g.add(base, body, head, shine);
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

function animate(dur, fn) {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      fn(t);
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

// Nhảy một ô: cung parabol + nhún nhẹ khi chạm đất
export function hop(obj, to, dur = 230, height = 0.55) {
  const from = obj.position.clone();
  return animate(dur, (t) => {
    obj.position.lerpVectors(from, to, t);
    obj.position.y += Math.sin(Math.PI * t) * height;
    const squash = 1 - Math.sin(Math.PI * t) * 0.12;
    obj.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  }).then(() => obj.scale.set(1, 1, 1));
}

export const glide = (obj, to) => hop(obj, to, 800, 2.2);
