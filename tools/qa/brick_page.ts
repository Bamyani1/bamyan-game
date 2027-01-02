/** Brick sights without the game, for quick pictures: tools/qa/brick.mjs. */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { draw } from '../../src/city/brick/pictures';
import { brickMaterial, shared } from '../../src/city/brick/material';
import { WEAR_PARS } from '../../src/core/wear';
import { noisePicture } from '../../src/core/noise';
import type { Built, Lod, P } from '../../src/city/brick/mesh';
const SIGHTS: Record<string, () => Promise<{ BLOCKS: readonly string[]; MID: P; build(b: never, l: Lod): Built }>> = {
  arg: () => import('../../src/city/kabul/landmarks/arg/shape'),
  bala: () => import('../../src/city/kabul/landmarks/bala/palace'),
  intercon: () => import('../../src/city/kabul/landmarks/bala/hotel'),
  ghazi: () => import('../../src/city/kabul/landmarks/ghazi/shape'),
  hissar: () => import('../../src/city/kabul/landmarks/hissar/shape'),
  babur: () => import('../../src/city/kabul/landmarks/babur/shape'),
  steps: () => import('../../src/city/kabul/landmarks/steps/shape'),
  river: () => import('../../src/city/kabul/landmarks/river/shape'),
  oldwall: () => import('../../src/city/kabul/landmarks/oldwall/shape'),
  hozori: () => import('../../src/city/kabul/landmarks/hozori/shape'),
  kolola: () => import('../../src/city/kabul/landmarks/kolola/shape'),
  mazang: () => import('../../src/city/kabul/landmarks/mazang/shape'),
  timur: () => import('../../src/city/kabul/landmarks/timur/shape'),
  zoo: () => import('../../src/city/kabul/landmarks/gates/zoo'),
  campus: () => import('../../src/city/kabul/landmarks/gates/campus'),
  schools: () => import('../../src/city/kabul/landmarks/schools/shape'),
  offices: () => import('../../src/city/kabul/landmarks/offices/shape'),
  column: () => import('../../src/city/kabul/landmarks/column/shape'),
  serena: () => import('../../src/city/kabul/landmarks/serena/shape'),
  citycentre: () => import('../../src/city/kabul/landmarks/citycentre/shape'),
  mansions: () => import('../../src/city/kabul/landmarks/mansions/shape'),
  ruscentre: () => import('../../src/city/kabul/landmarks/ruscentre/shape'),
  weddings: () => import('../../src/city/kabul/landmarks/weddings/shape'),
  towers: () => import('../../src/city/kabul/landmarks/towers/shape'),
  shahrara: () => import('../../src/city/kabul/landmarks/shahrara/shape'),
  squares: () => import('../../src/city/kabul/landmarks/squares/shape'),
  rounds: () => import('../../src/city/kabul/landmarks/rounds/shape'),
  crags: () => import('../../src/city/kabul/landmarks/crags/shape'),
  asmai: () => import('../../src/city/kabul/landmarks/asmai/shape'),
  university: () => import('../../src/city/kabul/landmarks/campus/university'),
  polytechnic: () => import('../../src/city/kabul/landmarks/campus/polytechnic'),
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
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${WEAR_PARS}`);
  s.uniforms.uGTidy = { value: 1 };
  s.uniforms.gNight = { value: +(new URLSearchParams(location.search).get('night') ?? 0) };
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
const steelTurn = await (async () => {
  if (!location.search.includes('asmai')) return null;
  const { unpack, inflate, sample, PAD, edgeOf } = await import('../../src/world/valley/format'),
    { masts } = await import('../../src/city/kabul/landmarks/asmai/masts'),
    { steel } = await import('../../src/city/steel/draw'),
    T = await Promise.all([3, 4].map(async (i) => unpack(await inflate(await fetch(`/data/kabul/${i}_2.bin`))))),
    at = (x: number, z: number) => {
      const i = x < edgeOf(4) ? 0 : 1;
      return sample(T[i].h, x - edgeOf(3 + i) + PAD, z - edgeOf(2) + PAD);
    },
    g = new THREE.PlaneGeometry(1100, 800, 550, 400);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + 2400, at(p.getX(i) + 2400, p.getZ(i) + 480) - 0.02, p.getZ(i) + 480);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a7a62 }));
  m.receiveShadow = true;
  S.add(m);
  const q = masts(),
    night = { value: +(new URLSearchParams(location.search).get('night') ?? 0) };
  console.info('bars', q.groups.map((e) => e.bars.d.length / 8).join(' '), 'faces', q.groups.map((e) => e.faces.i.length / 3).join(' '), 'lamps', q.lamps.length);
  const adoptMaterial = (m: THREE.Material) => {
    const own = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => (Object.assign(s.uniforms, { gNight: night, gTime: { value: 1 } }), own.call(m, s, r));
  };
  return steel({ engine: { adoptMaterial, renderer: R, uniforms: { gNight: night } }, camera: cam, scene: S, world: { blackout: false } } as never, sight.MID, q.groups, q.lamps);
})();
/** The hill of Kolola Pushta as its outlines shape it. */
if (location.search.includes('kolola')) {
  const { unpack, inflate, sample, PAD, edgeOf } = await import('../../src/world/valley/format'),
    { clearTile } = await import('../../src/world/valley/byhand'),
    { KOLOLA } = await import('../../src/city/kabul/landmarks/kolola/plan'),
    d = unpack(await inflate(await fetch('/data/kabul/4_0.bin')));
  clearTile(d, KOLOLA);
  const g = new THREE.PlaneGeometry(340, 290, 170, 145);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i) + 2830, p.getZ(i) - 1775];
    p.setXYZ(i, x, sample(d.h, x - edgeOf(4) + PAD, z - edgeOf(0) + PAD), z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9a8468 }));
  m.receiveShadow = true;
  S.add(m);
}
/** The real ground with its hand-laid yards round Babur's Gardens. */
if (location.search.includes('babur')) {
  const { unpack, inflate, sample, PAD, edgeOf } = await import('../../src/world/valley/format'),
    { layOut } = await import('../../src/world/valley/yard'),
    { YARDS } = await import('../../src/city/kabul/landmarks/babur/plan'),
    d = unpack(await inflate(await fetch('/data/kabul/4_4.bin')));
  layOut(d, YARDS);
  const g = new THREE.PlaneGeometry(600, 480, 300, 240);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position,
    c: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i) + 2480, p.getZ(i) + 2350];
    p.setXYZ(i, x, sample(d.h, x - edgeOf(4) + PAD, z - edgeOf(4) + PAD), z);
    const q = (Math.round((z - edgeOf(4) + PAD) / 2) * 577 + Math.round((x - edgeOf(4) + PAD) / 2)) * 4;
    c.push(...(d.A[q] > 128 ? [0.09, 0.14, 0.04] : d.A[q + 1] > 128 ? [0.3, 0.29, 0.26] : [0.27, 0.21, 0.14]));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true }));
  m.receiveShadow = true;
  S.add(m);
} else if (location.search.includes('crags')) {
  const { unpack, inflate, sample, PAD, edgeOf } = await import('../../src/world/valley/format');
  for (const [cx, cz] of [[2712, 620], [2895, 1768]]) {
    const [i, k] = [cx, cz].map((v) => Math.floor((v + 2048) / 1024)),
      d = unpack(await inflate(await fetch(`/data/kabul/${i}_${k}.bin`))),
      g = new THREE.PlaneGeometry(180, 180, 90, 90);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let q = 0; q < p.count; q++) {
      const [x, z] = [p.getX(q) + cx, p.getZ(q) + cz];
      p.setXYZ(q, x, sample(d.h, x - edgeOf(i) + PAD, z - edgeOf(k) + PAD), z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a7a62 }));
    m.receiveShadow = true;
    S.add(m);
  }
} else if (/bala|intercon/.test(location.search)) {
  /* the hill with what its plan does to it, and boxes for its pines */
  const { unpack, inflate, sample, PAD, edgeOf, tileAt } = await import('../../src/world/valley/format'),
    { clearTile } = await import('../../src/world/valley/byhand'),
    { layOut } = await import('../../src/world/valley/yard'),
    { HANDS, GROUNDS, wood } = await import('../../src/city/kabul/landmarks/bala/plan'),
    PINES = (await import('../../src/city/kabul/pines.json')).default,
    tiles = new Map<string, ReturnType<typeof unpack>>(),
    at = (x: number, z: number) => tiles.get(`${tileAt(x)}_${tileAt(z)}`)!;
  for (const x of [-700, 60]) for (const z of [-1950, -1250]) tiles.set(`${tileAt(x)}_${tileAt(z)}`, null!);
  for (const k of tiles.keys()) {
    const d = unpack(await inflate(await fetch(`/data/kabul/${k}.bin`)));
    clearTile(d, HANDS);
    layOut(d, GROUNDS);
    tiles.set(k, d);
  }
  const g = new THREE.PlaneGeometry(760, 700, 380, 350);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position,
    c: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i) - 320, p.getZ(i) - 1600],
      d = at(x, z),
      [X, Z] = [x - edgeOf(tileAt(x)) + PAD, z - edgeOf(tileAt(z)) + PAD],
      q = (Math.round(Z / 2) * 577 + Math.round(X / 2)) * 4;
    p.setXYZ(i, x, sample(d.h, X, Z), z);
    c.push(...(d.A[q] > 128 ? [0.09, 0.14, 0.04] : d.A[q + 1] > 128 ? [0.1, 0.1, 0.1] : [0.27, 0.21, 0.14]));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true }));
  m.receiveShadow = true;
  S.add(m);
  const T = wood(PINES.find((o) => o.id === 'baghbala')!.trees),
    cone = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 7, 6).translate(0, 4, 0), new THREE.MeshStandardMaterial({ color: 0x24341c }), T.length / 5),
    M = new THREE.Matrix4();
  for (let i = 0; i < T.length; i += 5) cone.setMatrixAt(i / 5, M.makeScale(T[i + 4], T[i + 4], T[i + 4]).setPosition(T[i], T[i + 1], T[i + 2]));
  cone.castShadow = true;
  S.add(cone);
} else if (!steelTurn) {
  const g = new THREE.PlaneGeometry(2000, 2000);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a7a62 }));
  m.position.set(sight.MID[0], (sight as { GROUND?: number }).GROUND ?? 9, sight.MID[1]);
  m.name = 'ground';
  m.receiveShadow = true;
  S.add(m);
}
/** The globe of Dahan-e Bagh with its frame. */
const frameTurn =
  new URLSearchParams(location.search).get('sight') !== 'rounds'
    ? null
    : await (async () => {
        const { frame } = await import('../../src/city/kabul/landmarks/rounds/globe'),
          { GLOBE } = await import('../../src/city/kabul/landmarks/rounds/plan'),
          { steel } = await import('../../src/city/steel/draw'),
          map = await new THREE.TextureLoader().loadAsync('/assets/props/kabul_globe.webp'),
          m = new THREE.Mesh(new THREE.SphereGeometry(GLOBE.ball, 64, 40), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }));
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
        m.castShadow = m.receiveShadow = true;
        m.position.set(GLOBE.at[0], GLOBE.y + GLOBE.mid, GLOBE.at[1]);
        S.add(m);
        return steel({ engine: { adoptMaterial() {}, renderer: R, uniforms: { gNight: { value: 0 } } }, camera: cam, scene: S, world: { blackout: false } } as never, GLOBE.at, [frame()], []);
      })();
let now = '';
const PM = new THREE.PMREMGenerator(R);
/** at, to: metres of the city, height above the map's zero. sun: compass and height in degrees. */
(window as never as { __pic: unknown }).__pic = (o: {
  w: number;
  h: number;
  lod?: Lod;
  /** height of the plain ground under `to` */ ground?: number;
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
    /* a sight with places all over the city: the ground goes along */ wide = o.ground !== undefined,
    key = s.join() + (steelTurn || wide ? o.to.join() : '');
  if (wide) S.getObjectByName('ground')?.position.set(o.to[0], o.ground!, o.to[2]);
  if (key !== now) {
    now = key;
    const a = ((180 - s[0]) * Math.PI) / 180,
      e = (s[1] * Math.PI) / 180,
      d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    if (steelTurn || wide) sun.target.position.set(o.to[0], o.to[1], o.to[2]);
    else sun.target.position.set(sight.MID[0], 0, sight.MID[1]);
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
  steelTurn?.();
  frameTurn?.();
  R.render(S, cam);
  console.info('drawn', R.info.render.triangles);
  return R.domElement.toDataURL('image/png');
};
document.title = 'ready';
