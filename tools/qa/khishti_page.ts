/** The mosques of Pul-e Khishti, Id Gah and Abdul Rahman, the Sakhi shrine and the mausoleum in Zarnegar park without the game, for quick pictures: tools/qa/khishti.mjs. */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { noisePicture } from '../../src/core/noise';
import * as I from '../../src/city/kabul/landmarks/idgah/art';
import * as idgah from '../../src/city/kabul/landmarks/idgah/shape';
import * as A from '../../src/city/kabul/landmarks/rahman/art';
import * as rahman from '../../src/city/kabul/landmarks/rahman/shape';
import { paint } from '../../src/city/kabul/landmarks/khishti/art';
import { look } from '../../src/city/kabul/landmarks/khishti/look';
import type { Lod } from '../../src/city/kabul/landmarks/khishti/mesh';
import { cards, needles, pineMaterial, pineShape, portraits } from '../../src/city/pine';
import { court, mosque } from '../../src/city/kabul/landmarks/khishti/shape';
import * as Z from '../../src/city/kabul/landmarks/zarnegar/art';
import * as zarnegar from '../../src/city/kabul/landmarks/zarnegar/shape';
import * as park from '../../src/city/kabul/landmarks/zarnegar/park';
import { sightOf } from '../../src/city/kabul/landmarks/mosques/parts';
import * as M from '../../src/city/kabul/landmarks/mosques/art';
import * as sakhi from '../../src/city/kabul/landmarks/sakhi/index';
const RA = location.search.includes('rahman'),
  ZA = location.search.includes('zarnegar'),
  NEW = sightOf(location.search.slice(1)),
  ID = !!NEW || RA || ZA || location.search.includes('idgah'),
  PINES = location.search.includes('pines'),
  SAKHI = location.search.includes('sakhi'),
  R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
  S = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(50, 1, 0.3, 5000),
  sun = new THREE.DirectionalLight(0xfff1dc, 4.2),
  sky = new Sky(),
  U = sky.material.uniforms;
R.shadowMap.enabled = true;
R.toneMapping = THREE.AgXToneMapping;
R.toneMappingExposure = 0.42;
document.body.append(R.domElement);
sky.scale.setScalar(4000);
U.turbidity.value = 3;
U.rayleigh.value = 1.2;
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, ID ? { left: -160, right: 160, top: 160, bottom: -160, far: 500 } : { left: -90, right: 90, top: 90, bottom: -90, far: 500 });
sun.shadow.normalBias = 0.06;
sun.shadow.bias = -0.0004;
sun.target.position.set(20, 0, 25);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a7a62 }));
floor.position.y = PINES || NEW ? 0 : SAKHI ? -14 : RA || ZA ? 0 : ID ? -1.05 : -0.7;
floor.receiveShadow = true;
S.add(sun, sun.target, sky, floor);
const parts = PINES ? [] : NEW ? NEW : SAKHI ? sakhi.PARTS : ZA ? (location.search.includes('park') ? [park.basin, park.pavers, park.things, ...[0, 1, 2, 3].map(park.fence)] : [zarnegar.tomb]) : RA ? [rahman.mosque, rahman.yard] : ID ? [idgah.mosque, idgah.park] : [mosque, court],
  mat = NEW ? look(await paint(M.PAINT), M.KIT) : SAKHI ? await sakhi.material() : ZA ? look(await paint(Z.PAINT), Z.KIT) : RA ? look(await paint(A.PAINT), A.KIT) : ID ? look(await paint(I.PAINT), I.KIT) : look(await paint()),
  shader = mat.onBeforeCompile,
  P = new THREE.PMREMGenerator(R),
  have = new Map<Lod, THREE.Group>();
mat.onBeforeCompile = (s, r) => {
  s.uniforms.tNoise = { value: noisePicture() };
  shader.call(mat, s, r);
  /* the city's wear (core/wear.ts) is not drawn here */ if (!/vec4 gWearK\b/.test(s.fragmentShader)) s.fragmentShader = 'vec4 gWearK = vec4(-1.);\n' + s.fragmentShader;
};
function group(l: Lod) {
  let g = have.get(l);
  if (g) return g;
  g = new THREE.Group();
  for (const f of parts) {
    const t = performance.now(),
      m = new THREE.Mesh(f(l).geometry(), mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    console.info(f.name, l, m.geometry.index!.count / 3, 'triangles', Math.round(performance.now() - t), 'ms');
  }
  have.set(l, g);
  return g;
}
/** at, to: metres along its own axes. c: a camera worked out from a photograph (f, cx, cy, x, z, y, yaw, pitch) for a picture of w by h. sun: compass and height in degrees. */
(window as never as { __pic: unknown }).__pic = (o: { w: number; h: number; k?: number; lod?: Lod; at: number[]; to: number[]; fov: number; c?: number[]; up?: number[]; sun?: [number, number] }) => {
  const k = o.k ?? 1;
  R.setSize(o.w * k, o.h * k);
  cam.aspect = o.w / o.h;
  cam.fov = o.fov;
  cam.updateProjectionMatrix();
  if (o.c) {
    const [f, cx, cy, x, z, y, yaw, pit] = o.c,
      n = cam.near;
    cam.position.set(x, y, z);
    cam.lookAt(x - Math.cos(yaw) * Math.cos(pit), y + Math.sin(pit), z - Math.sin(yaw) * Math.cos(pit));
    cam.projectionMatrix.makePerspective((-cx / f) * n, ((o.w - cx) / f) * n, (cy / f) * n, (-(o.h - cy) / f) * n, n, cam.far);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  } else {
    cam.position.fromArray(o.at);
    cam.up.fromArray(o.up ?? [0, 1, 0]);
    cam.lookAt(new THREE.Vector3().fromArray(o.to));
  }
  const [c, e] = (o.sun ?? [165, 42]).map((q) => (q * Math.PI) / 180),
    a = Math.PI - c - (SAKHI ? 0 : ZA ? 0.935 : RA ? 0.4985 : 0.3756),
    d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
  sun.position.copy(sun.target.position).addScaledVector(d, 250);
  U.sunPosition.value.copy(d);
  const q = new THREE.Scene();
  q.add(sky);
  S.environment = P.fromScene(q, 0, 1, 5000).texture;
  S.environmentIntensity = 0.32;
  S.add(sky);
  for (const g of have.values()) g.removeFromParent();
  S.add(group(o.lod ?? 0));
  R.render(S, cam);
  return R.domElement.toDataURL('image/png');
};
if (PINES) {
  /* a row near, one plain, one of pictures */ await needles();
  const m = pineMaterial(),
    at: number[] = [],
    how: number[] = [];
  for (let i = 0; i < 18; i++) {
    const row = (i / 6) | 0,
      x = (i % 6) * 8 - 20;
    if (row === 2) at.push(x, 0, -20, 1), how.push(i * 2.1, i % 3, 1);
    else {
      const t = new THREE.Mesh(pineShape((i % 3) + 1, !row), m);
      t.position.set(x, 0, row * -10);
      t.rotation.y = i * 2.1;
      t.castShadow = t.receiveShadow = true;
      S.add(t);
      if (i % 3 === 0) console.info('pine', t.geometry.index!.count / 3);
    }
  }
  const q = new THREE.InstancedBufferGeometry(),
    c = cards(portraits(R), new THREE.Vector3(0, 500, 500), { value: new THREE.Vector3() });
  q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  q.setIndex([0, 1, 2, 0, 2, 3]);
  q.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  q.setAttribute('aTurn', new THREE.InstancedBufferAttribute(new Float32Array(how), 3));
  const f = new THREE.Mesh(q, c.m);
  f.frustumCulled = false;
  S.add(f);
} else {
  await needles();
  const m = pineMaterial();
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(pineShape((i % 3) + 1, i < 3), m);
    t.position.set(110, -0.7, 0 + i * 9);
    if (ID) break;
    t.castShadow = t.receiveShadow = true;
    S.add(t);
    if (i % 3 === 0) console.info('pine', t.geometry.index!.count / 3);
  }
}
document.title = 'ready';
