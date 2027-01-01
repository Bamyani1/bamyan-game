/** City Park without the game, for quick pictures: SIGHT=citypark node tools/qa/khishti.mjs. Places in the park's axes (landmarks/citypark/plan.ts): s, height over the ground, o. */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { noisePicture } from '../../src/core/noise';
import { MOVERS, lampList, place, room, still, type Turns } from '../../src/city/kabul/landmarks/citypark/draw';
import { gloss, Kit, lamps, lit } from '../../src/city/kabul/landmarks/citypark/kit';
import { ground, WHEEL } from '../../src/city/kabul/landmarks/citypark/plan';
import { FLOOR, wheelBars, wheelLamps } from '../../src/city/kabul/landmarks/citypark/rides';
import { PARTS } from '../../src/city/kabul/landmarks/citypark/yard';
import type { Lod } from '../../src/city/kabul/landmarks/khishti/mesh';
import { paint } from '../../src/city/kabul/landmarks/khishti/art';
import { look } from '../../src/city/kabul/landmarks/khishti/look';
import * as Z from '../../src/city/kabul/landmarks/zarnegar/art';
import { Faces } from '../../src/city/steel/bars';
import { steel } from '../../src/city/steel/draw';
import type { Game } from '../../src/core/types';
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
  S = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(50, 1, 0.1, 5000),
  sun = new THREE.DirectionalLight(0xfff1dc, 4.2),
  sky = new Sky(),
  U = sky.material.uniforms,
  time = { value: 0 },
  night = { value: 0 };
R.shadowMap.enabled = true;
R.toneMapping = THREE.AgXToneMapping;
document.body.append(R.domElement);
sky.scale.setScalar(4000);
U.turbidity.value = 3;
U.rayleigh.value = 1.2;
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.05;
sun.shadow.bias = -0.0004;
S.add(sun, sun.target, sky);
/* the ground of the park, with a strip of road */
const G = new THREE.PlaneGeometry(420, 130, 210, 65).rotateX(-Math.PI / 2).translate(150, 0, 15),
  q = G.attributes.position;
for (let i = 0; i < q.count; i++) q.setY(i, ground(q.getX(i), Math.max(-8, q.getZ(i))) - (q.getZ(i) > 56 ? 4 : 0));
G.computeVertexNormals();
const floor = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ color: 0x77805c }));
floor.receiveShadow = true;
S.add(floor);
const fix = (m: THREE.Material) => {
    const old = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      s.uniforms.tNoise = { value: noisePicture() };
      old.call(m, s, r);
      Object.assign(s.uniforms, { gNight: night, gTime: time, gDay: { value: 1 } });
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { vec4 gWearK=vec4(0.);');
    };
    return m;
  },
  skin = fix(look(await paint(Z.PAINT), Z.KIT)),
  shiny = fix(gloss()),
  have = new Map<Lod, THREE.Group>(),
  turns: Turns = { wheel: 0.1, carousel: 0.4, cups: 0.5, swing: 0.3, tower: 40 },
  fake = { scene: S, camera: cam, engine: { renderer: R, adoptMaterial: () => {}, uniforms: { gNight: night } }, world: { blackout: false } } as unknown as Game,
  hub = new THREE.Group(),
  spokes = steel(fake, [0, 0], [{ id: 'wheel', bars: wheelBars(), faces: new Faces() }], []),
  bulbs = [lamps(lampList()), lamps(wheelLamps())];
hub.position.set(WHEEL.s, FLOOR.wheel + WHEEL.hub, WHEEL.o);
hub.add(spokes.root, bulbs[1]);
for (const b of bulbs) fix(b.material as THREE.Material);
S.add(hub, bulbs[0]);
const cabin = new THREE.Mesh(room(), shiny);
S.add(cabin);
function group(l: Lod) {
  let g = have.get(l);
  if (g) return g;
  g = new THREE.Group();
  for (const p of PARTS) {
    const t = performance.now(),
      d = still(p, l),
      n = [d.gloss, d.skin].map((e) => e.index!.count / 3);
    g.add(...[[d.gloss, shiny], [d.skin, skin]].map(([e, m]) => new THREE.Mesh(e as THREE.BufferGeometry, m as THREE.Material)));
    console.info('part', p[0], 'lod', l, n.join(' + '), 'triangles', Math.round(performance.now() - t), 'ms');
  }
  for (const M of MOVERS) {
    const k = new Kit(l);
    M.shape(k);
    const m = new THREE.InstancedMesh(k.geometry(), shiny, M.n);
    m.name = M.id;
    m.frustumCulled = false;
    M.paint?.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
    g.add(m);
    console.info(M.id, k.size, 'x', M.n);
  }
  g.traverse((o) => (o.castShadow = o.receiveShadow = true));
  have.set(l, g);
  return g;
}
(window as never as { __pic: unknown }).__pic = (o: { w: number; h: number; lod?: Lod; at: number[]; to: number[]; fov: number; sun?: [number, number]; night?: number; flat?: boolean; turns?: Partial<Turns>; speed?: number }) => {
  R.setSize(o.w, o.h);
  cam.aspect = o.w / o.h;
  cam.fov = o.fov;
  cam.updateProjectionMatrix();
  const P = (p: number[]) => new THREE.Vector3(p[0], p[1] + (o.flat ? 0 : ground(p[0], p[2])), p[2]);
  cam.position.copy(P(o.at));
  cam.up.set(0, 1, 0);
  const to = P(o.to);
  cam.lookAt(to);
  night.value = lit.value = o.night ?? 0;
  time.value = 3.3;
  Object.assign(turns, o.turns);
  const [c, e] = (o.sun ?? [200, 40]).map((v) => (v * Math.PI) / 180),
    a = Math.PI - c - 0.5518,
    d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
  const mid = new THREE.Vector3().lerpVectors(cam.position, to, 0.6),
    r = Math.max(25, cam.position.distanceTo(to) * 0.9);
  sun.target.position.copy(mid);
  sun.position.copy(mid).addScaledVector(d, 250);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: 500 });
  sun.shadow.camera.updateProjectionMatrix();
  U.sunPosition.value.copy(d);
  sun.intensity = o.night ? 0.05 : 4.2;
  R.toneMappingExposure = o.night ? 0.8 : 0.42;
  const w = new THREE.Scene();
  sky.visible = true;
  w.add(sky);
  S.environment = new THREE.PMREMGenerator(R).fromScene(w, 0, 1, 5000).texture;
  S.environmentIntensity = o.night ? 0.02 : 0.32;
  S.add(sky);
  sky.visible = !o.night;
  for (const g of have.values()) g.removeFromParent();
  const g = group(o.lod ?? 0);
  hub.rotation.x = turns.wheel;
  spokes();
  const M = new THREE.Matrix4();
  for (const m of g.children)
    if (m instanceof THREE.InstancedMesh) {
      for (let i = 0; i < m.count; i++) m.setMatrixAt(i, place(m.name, i, turns, o.speed ?? 1, M));
      m.instanceMatrix.needsUpdate = true;
    }
  S.add(g);
  R.render(S, cam);
  return R.domElement.toDataURL('image/png');
};
document.title = 'ready';
