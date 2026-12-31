/** Brick sights without the game, for quick pictures: tools/qa/brick.mjs. */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { draw } from '../../src/city/brick/pictures';
import { brickMaterial, shared } from '../../src/city/brick/material';
import { noisePicture } from '../../src/core/noise';
import type { Built, Lod, P } from '../../src/city/brick/mesh';
const SIGHTS: Record<string, () => Promise<{ BLOCKS: readonly string[]; MID: P; build(b: never, l: Lod): Built }>> = {
  arg: () => import('../../src/city/kabul/landmarks/arg/shape'),
  hissar: () => import('../../src/city/kabul/landmarks/hissar/shape'),
};
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.shadowMap.enabled = true;
R.toneMapping = THREE.AgXToneMapping;
R.toneMappingExposure = 0.42;
document.body.append(R.domElement);
const S = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(50, 1, 0.1, 5000);
const sky = new Sky();
sky.scale.setScalar(4000);
const U = sky.material.uniforms;
U.turbidity.value = 3;
U.rayleigh.value = 1.2;
U.mieCoefficient.value = 0.003;
const sun = new THREE.DirectionalLight(0xfff1dc, 4.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const c = sun.shadow.camera;
c.left = c.bottom = -150;
c.right = c.top = 150;
c.far = 700;
sun.shadow.normalBias = 0.08;
sun.shadow.bias = -0.0002;
S.add(sun, sun.target, sky);
const sight = await SIGHTS[new URLSearchParams(location.search).get('sight') ?? 'arg'](),
  t0 = performance.now(),
  sh = shared(draw());
console.info('pictures', Math.round(performance.now() - t0), 'ms');
const mat = brickMaterial(sh, { lo: { value: 0 }, hi: { value: 1e9 } }),
  own = mat.onBeforeCompile,
  tNoise = { value: noisePicture() };
mat.onBeforeCompile = (s, r) => {
  s.uniforms.tNoise = tNoise;
  own.call(mat, s, r);
};
const have = new Map<Lod, THREE.Group>();
function group(lod: Lod) {
  let g = have.get(lod);
  if (g) return g;
  g = new THREE.Group();
  g.position.set(sight.MID[0], 0, sight.MID[1]);
  for (const b of sight.BLOCKS) {
    const t = performance.now(),
      d = sight.build(b as never, lod),
      e = new THREE.BufferGeometry();
    e.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
    e.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
    e.setAttribute('bu', new THREE.BufferAttribute(d.uv, 2));
    e.setAttribute('k', new THREE.BufferAttribute(d.k, 4, true));
    e.setAttribute('w', new THREE.BufferAttribute(d.w, 2));
    e.setIndex(new THREE.BufferAttribute(d.idx, 1));
    const m = new THREE.Mesh(e, mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    console.info('lod', lod, b, d.idx.length / 3, 'triangles', Math.round(performance.now() - t), 'ms');
  }
  have.set(lod, g);
  return g;
}
{
  const g = new THREE.PlaneGeometry(2000, 2000);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a7a62 }));
  m.position.set(sight.MID[0], 9, sight.MID[1]);
  m.receiveShadow = true;
  S.add(m);
}
let now = '';
const PM = new THREE.PMREMGenerator(R);
/** at, to: metres of the city, height above the map's zero. sun: compass and height in degrees. */
(window as never as { __pic: unknown }).__pic = (o: {
  w: number;
  h: number;
  lod?: Lod;
  at: number[];
  to: number[];
  fov: number;
  sun?: [number, number];
}) => {
  R.setSize(o.w, o.h);
  cam.aspect = o.w / o.h;
  cam.fov = o.fov;
  cam.updateProjectionMatrix();
  cam.position.set(o.at[0], o.at[1], o.at[2]);
  cam.lookAt(o.to[0], o.to[1], o.to[2]);
  const s = o.sun ?? [230, 40],
    key = s.join();
  if (key !== now) {
    now = key;
    const a = ((180 - s[0]) * Math.PI) / 180,
      e = (s[1] * Math.PI) / 180,
      d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    sun.target.position.set(sight.MID[0], 0, sight.MID[1]);
    sun.target.updateMatrixWorld();
    sun.position.copy(d).multiplyScalar(300).add(sun.target.position);
    U.sunPosition.value.copy(d);
    const q = new THREE.Scene();
    q.add(sky);
    S.environment = PM.fromScene(q, 0, 1, 5000).texture;
    S.environmentIntensity = 0.32;
    S.add(sky);
    sky.position.copy(sun.target.position);
  }
  for (const g of have.values()) g.removeFromParent();
  S.add(group(o.lod ?? 0));
  R.render(S, cam);
  console.info('drawn', R.info.render.triangles);
  return R.domElement.toDataURL('image/png');
};
document.title = 'ready';
