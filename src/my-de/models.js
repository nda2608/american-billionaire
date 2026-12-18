import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Mô hình 3D thật (Sketchfab, giấy phép CC-BY): tên file, tác giả, link gốc
export const MODELS = {
  liberty: { file: 'liberty.glb', title: 'Statue Of Liberty', author: 'gravityjack', url: 'https://sketchfab.com/3d-models/84094e8d5e724b5c882cf576ca12e44e' },
  goldengate: { file: 'goldengate.glb', title: 'Golden Gate Bridge', author: 'juang3d', url: 'https://sketchfab.com/3d-models/a0ee5a9c285849c0819af5f366be3835' },
  empire: { file: 'esb.glb', title: 'Empire State Building', author: 'krprom', url: 'https://sketchfab.com/3d-models/0b5b5e4c66a7433f8f8ad24536eac167' },
  chrysler: { file: 'chrysler.glb', title: 'Chrysler Building', author: 'NanoRay', url: 'https://sketchfab.com/3d-models/26be9287b12d4234af009e4162135897' },
  wtc: { file: 'wtc.glb', title: 'One World Trade Center', author: 'NanoRay', url: 'https://sketchfab.com/3d-models/44e60b2d0d764fdab74d33703847d38e' },
  needle: { file: 'needle.glb', title: 'Space Needle', author: 'alkatraz_1988', url: 'https://sketchfab.com/3d-models/c27d90cadcf64c03bea1c433ae32c1c6' },
  rushmore: { file: 'rushmore.glb', title: 'Mt Rushmore', author: 'artist88mcardle', url: 'https://sketchfab.com/3d-models/d19d9343b00048fa81ef8cb3fdf142c9' },
  capitol: { file: 'capitol.glb', title: 'US Capitol, Washington (night lit)', author: 'Dimitera', url: 'https://sketchfab.com/3d-models/c105090aa66448128a0b8541ba7014c2' },
  tree: { file: 'tree.glb', title: 'Realistic Tree 2 Free', author: 'NextSpring', url: 'https://sketchfab.com/3d-models/2cd58e603ae542c78dd9cada46496921' },
  palm: { file: 'palm.glb', title: 'Realistic Palm Tree 4 Free', author: 'NextSpring', url: 'https://sketchfab.com/3d-models/917c18d6b2d04d33950dea6e20bc074f' },
  pine: { file: 'pine.glb', title: 'Pine Trees Pack | PS1 Low Poly', author: 'FlowOff', url: 'https://sketchfab.com/3d-models/347d7f6122af4bf684f752df2dd0eb5a' },
  house1: { file: 'house1.glb', title: '2 Story House', author: 'designedbyjonathan', url: 'https://sketchfab.com/3d-models/faa69249ddb84765921401fa9438861f' },
  house2: { file: 'house2.glb', title: 'Suburbian House', author: 'Dyuhaaa', url: 'https://sketchfab.com/3d-models/7af6b3aa47af45f0a8693cca9ccf0c50' },
  house3: { file: 'house3.glb', title: 'Suburban House', author: 'mbuannoart', url: 'https://sketchfab.com/3d-models/b8375c5e5e6b40639fc06492fbd95fcb' },
  nyc1: { file: 'nyc1.glb', title: 'New York Buildings', author: '99.Miles', url: 'https://sketchfab.com/3d-models/98faceefdc154d60a2b8617ca5e182e7' },
  nyc2: { file: 'nyc2.glb', title: 'Modern Apartment Complex', author: '99.Miles', url: 'https://sketchfab.com/3d-models/ec3905031a734cb88b4aa00f571c2deb' },
  nyc3: { file: 'nyc3.glb', title: 'CSD Building', author: 'novusod', url: 'https://sketchfab.com/3d-models/21c9b57e950a490ca84ddfe605402241' },
  nyc4: { file: 'nyc4.glb', title: '270 Park Avenue', author: 'NanoRay', url: 'https://sketchfab.com/3d-models/60dee9e4d2564a12a59a009adfb37d7b' },
  nyc5: { file: 'nyc5.glb', title: 'Citigroup Center', author: 'NanoRay', url: 'https://sketchfab.com/3d-models/ff93086fa20345d4b4562ce95095e292' },
  nyc6: { file: 'nyc6.glb', title: 'Woolworth Building', author: 'augustgamer1808', url: 'https://sketchfab.com/3d-models/ca4d7aa385eb4c45b516fb4df9c9255e' },
  nyc7: { file: 'nyc7.glb', title: '40 Wall Street', author: 'NanoRay', url: 'https://sketchfab.com/3d-models/f393883a2c1e4eb196dd1853e06cd6cb' },
  nyc8: { file: 'nyc8.glb', title: '4 World Trade Center', author: 'NanoRay', url: 'https://sketchfab.com/3d-models/2054475d0f1d44bfa955ce399aeac73c' },
  luxor: { file: 'luxor.glb', title: 'Luxor, Las Vegas (night lit)', author: 'Dimitera', url: 'https://sketchfab.com/3d-models/7517e308471140bf86e9220d2e12dbfe' },
  // Xe và du thuyền
  taxi: { file: 'taxi.glb', title: 'Taxi 1', author: 'solid3ddd', url: 'https://sketchfab.com/3d-models/5fc4effcf14b4ae4b990e04a83abedb5' },
  police: { file: 'police.glb', title: 'Dodge Charger Police NYPD', author: 'David_Holiday', url: 'https://sketchfab.com/3d-models/578e2bfb9c8f415d932527a938e2fc64' },
  tesla: { file: 'tesla.glb', title: 'Tesla Model 3', author: 'David_Holiday', url: 'https://sketchfab.com/3d-models/123c10f376ec4f18b93c73afc382808b' },
  camaro: { file: 'camaro.glb', title: '2017 Chevy Camaro 50th Anniversary', author: 'ddiaz-design', url: 'https://sketchfab.com/3d-models/3561f21d49cd45a18cfee52611f843a4' },
  escalade: { file: 'escalade.glb', title: 'Cadillac Escalade 2006', author: 'David_Holiday', url: 'https://sketchfab.com/3d-models/68ec88df589b47e797f35a15fa4e977c' },
  mustang: { file: 'mustang.glb', title: '1965 Ford Mustang', author: 'David_Holiday', url: 'https://sketchfab.com/3d-models/7e93cc22b96a4788897a513374ef4486' },
  cybertruck: { file: 'cybertruck.glb', title: 'Tesla Cybertruck', author: 'David_Holiday', url: 'https://sketchfab.com/3d-models/8e0687a8180c4f7392441dfb8e3598bb' },
  f150: { file: 'f150.glb', title: 'Ford F150 Tremor', author: 'David_Holiday', url: 'https://sketchfab.com/3d-models/9d08472f29d146e2b37475f9725aad97' },
  jeep: { file: 'jeep.glb', title: 'jeep wrangler rubicon', author: 'amogusstrikesback2', url: 'https://sketchfab.com/3d-models/66410e0ac84f4766ba56b72434517d1e' },
  bus: { file: 'bus.glb', title: 'School Bus', author: 'Macaroniii', url: 'https://sketchfab.com/3d-models/a959ee8ce17d434f9fdbc93cad199a21' },
  yacht: { file: 'yacht.glb', title: 'Yacht', author: 'sergeif', url: 'https://sketchfab.com/3d-models/0dd451f295d049cea20c17d3ffa87ee3' },
  yacht2: { file: 'yacht2.glb', title: 'Yatch I (second edition)', author: 'dannzjs', url: 'https://sketchfab.com/3d-models/b826e1c52d604c599b893967bed8a254' },
  riva: { file: 'riva.glb', title: 'Riva aquarama lamborghini', author: 'AntonKovalev', url: 'https://sketchfab.com/3d-models/9d5716a2ab6645b9a1452f1d6b0372ef' },
};

// Mô hình đã nén (meshopt + WebP) bằng gltf-transform; bản gốc ở models-src/
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = {};

export function loadModel(key) {
  cache[key] ??= loader.loadAsync(`/models/${MODELS[key].file}`).then((g) => g.scene);
  return cache[key];
}

// Đưa mô hình về: đáy chạm y=0, tâm tại (0,0), chiều cao (hoặc cạnh dài nhất) = size
export function fit(obj, { height, span, rotY = 0, rotX = 0 } = {}) {
  const wrap = new THREE.Group();
  obj.rotation.x = rotX;
  obj.rotation.y = rotY;
  wrap.add(obj);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const s = height ? height / size.y : span / Math.max(size.x, size.z);
  obj.scale.multiplyScalar(s);
  obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj);
  const c = b2.getCenter(new THREE.Vector3());
  obj.position.x -= c.x;
  obj.position.z -= c.z;
  obj.position.y -= b2.min.y;
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return wrap;
}

// Thông tin nhanh để kiểm tra mô hình
export async function inspect(key) {
  const s = await loadModel(key);
  s.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3());
  let meshes = 0;
  let tris = 0;
  const mats = new Set();
  s.traverse((o) => {
    if (o.isMesh) {
      meshes++;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      [].concat(o.material).forEach((m) => mats.add(m.name));
    }
  });
  return { size: size.toArray().map((v) => +v.toFixed(2)), meshes, tris: Math.round(tris), mats: [...mats].slice(0, 12) };
}

// Ghi công tác giả (bắt buộc với giấy phép CC-BY)
export function mountCredits() {
  if (document.getElementById('credits')) return;
  const box = document.createElement('details');
  box.id = 'credits';
  box.innerHTML =
    '<summary>Nguồn mô hình 3D</summary><ul>' +
    Object.values(MODELS)
      .map((m) => `<li><a href="${m.url}" target="_blank" rel="noopener">${m.title}</a> — ${m.author} (CC BY 4.0)</li>`)
      .join('') +
    '<li>Biển "Welcome to Fabulous Las Vegas": thiết kế 1959 của Betty Willis (phạm vi công cộng), dựng lại</li></ul>';
  document.body.appendChild(box);
}
