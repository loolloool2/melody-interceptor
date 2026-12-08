import * as THREE from 'three';

const settings = new URLSearchParams(location.search);
function positiveSetting(name, fallback) {
  const value = Number(settings.get(name));
  return Number.isFinite(value) && value > 0 ? value : fallback;
}
export const SCALE_DENOMINATOR = positiveSetting('scale', 70);
export const MODEL_TO_SCENE = SCALE_DENOMINATOR;
export const EYE_HEIGHT = positiveSetting('eye', 1.6);

function label(lines, color = '#fff1d3') {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#172522';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(lines[0], 256, 58);
  ctx.font = '22px monospace';
  ctx.fillText(lines[1], 256, 98);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1.66, .415), new THREE.MeshBasicMaterial({ map }));
}

export function buildEnvironment(scene) {
  scene.background = new THREE.Color('#819b99');
  scene.fog = new THREE.Fog('#819b99', 20, 75);
  scene.add(new THREE.HemisphereLight('#fff1d5', '#60756a', 2.4));
  const sun = new THREE.DirectionalLight('#fff5de', 2.1);
  sun.position.set(-8, 12, 6);
  scene.add(sun);
  const root = new THREE.Group();
  root.scale.setScalar(MODEL_TO_SCENE);
  scene.add(root);
  const toModel = n => n / MODEL_TO_SCENE;
  const groups = new Map();
  function box(color, w,h,d,x,y,z) {
    if (!groups.has(color)) groups.set(color, []);
    groups.get(color).push([w,h,d,x,y,z]);
  }

  box('#b8a88d', 16,.22,14,0,-.11,0);
  box('#687f73', 120,.15,120,0,-.3,0);
  for (const x of [-7.9,7.9]) box('#e0caa6', .2,3.1,14,x,1.55,0);
  box('#e0caa6', 16,3.1,.2,0,1.55,-6.9);
  for (const z of [-2, 2]) {
    for (const x of [-4.55,4.55]) box('#dac6a1', 6.9,3.1,.22,x,1.55,z);
    box('#dac6a1', 2.2,.8,.22,0,2.7,z);
    for (const x of [-1.12,1.12]) box('#436459',.075,2.3,.24,x,1.15,z);
    box('#436459',2.31,.07,.24,0,2.30,z);
    box('#9a8c76',2.2,.012,.35,0,.007,z);
  }
  for (const [x,z,h] of [[-3.4,4,.45],[3.4,4,.9],[-3.6,0,1.35],[3.6,0,1.7],[-3.6,-4,.7],[3.6,-4,1.2]]) {
    box('#a36343',1.15,h,1.15,x,h/2,z);
    box('#e2ba82',1.2,.06,1.2,x,h+.03,z);
  }
  for (let i=0; i<17; i++) box(i%2 ? '#e2ba82' : '#436459',.075,.1,.075,2.75,.05+i*.1,4.75);
  const geom = new THREE.BoxGeometry(1,1,1);
  const dummy = new THREE.Object3D();
  for (const [color, entries] of groups) {
    const mesh = new THREE.InstancedMesh(geom, new THREE.MeshStandardMaterial({ color, roughness: .9 }), entries.length);
    entries.forEach(([w,h,d,x,y,z], i) => {
      dummy.scale.set(toModel(w),toModel(h),toModel(d));
      dummy.position.set(toModel(x),toModel(y),toModel(z));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    root.add(mesh);
  }
  const grid = new THREE.GridHelper(toModel(14),14,'#857662','#a2937d');
  grid.position.y = toModel(.015);
  root.add(grid);

  for (const [name, detail, x,y,z] of [
    ['NORTH ↑','GALLERY',0,2.7,-1.87], ['NORTH ↑','PASSAGE',0,2.7,2.13],
    ['1.70 m','HUMAN HEIGHT',2.75,1.34,4.7], ['WEST ←','REFERENCE BLOCKS',-4.1,2.1,-6.75],
    ['EAST →','REFERENCE BLOCKS',4.1,2.1,-6.75]
  ]) {
    const sign = label([name, detail]);
    sign.position.set(toModel(x),toModel(y),toModel(z));
    sign.scale.setScalar(toModel(1));
    root.add(sign);
  }
  return root;
}

export async function loadArchitecture(root, url, { unitsToModelMetres = 1 } = {}) {
  if (!Number.isFinite(unitsToModelMetres) || unitsToModelMetres <= 0) throw new RangeError('Enter a valid model unit conversion factor.');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { scene } = await new GLTFLoader().loadAsync(url);
  const imported = new THREE.Group();
  imported.scale.setScalar(unitsToModelMetres);
  imported.add(scene);
  root.add(imported);
  return imported;
}
