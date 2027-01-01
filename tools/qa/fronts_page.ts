// Pieces of a city street without the game: geometry that Node has built, the real pictures, material and light. Loads in half a minute without a graphics chip.
import * as THREE from 'three';
import { pick } from '../../src/city';
import { Engine } from '../../src/core/engine';
import type { Game } from '../../src/core/types';
const E = new Engine(document.getElementById('c') as HTMLCanvasElement, { quality: 'low' } as never);
E.dynamic = false;
const city = await pick(new URLSearchParams(location.search)),
  Q = new URLSearchParams(location.search),
  roads = Q.has('road');
E.worn = roads && !!city.wear;
/* they read the city and the light when they load */ const [{ create }, { townTex }, { townMaterial, toGeometry }] = await Promise.all([import('../../src/world/town/bare'), import('../../src/world/town/index'), import('../../src/world/town/material')]);
const scene = E.scene,
  g = { engine: E, scene, camera: E.camera, assets: { base: '/assets/' }, world: {}, sky: { time: 12 } } as unknown as Game;
void create(g).init!();
if (E.worn) {
  const { wear, tidy } = await import('../../src/core/wear');
  await wear(E.uniforms, city.wear!);
  tidy(E, Q.has('clean'));
}
const tar: Record<string, THREE.Material> = {};
if (roads) {
  const [{ Assets }, { roadMaterial }] = await Promise.all([import('../../src/core/assets'), import('../../src/world/ground')]),
    a = { ...g, assets: new Assets() } as Game;
  [tar.asphalt, tar.dirt] = await Promise.all([roadMaterial(a, 'cracked_asphalt', true), roadMaterial(a, 'dirt_road', false)]);
  for (const m of Object.values(tar)) E.adoptMaterial(m);
}
const T = await townTex,
  mats = [0, 1, 2].map((l) => townMaterial(T, l)),
  root = new THREE.Group();
scene.add(root);
mats.forEach((m) => E.adoptMaterial(m));
const ground = new THREE.MeshStandardMaterial({ color: 0x8d8272, roughness: 1 });
E.adoptMaterial(ground);
const pm = new THREE.PMREMGenerator(E.renderer),
  sky = (top: number[], mid: number[], low: number[]) => {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: top }, b: { value: mid }, c: { value: low } }, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b,c; varying vec3 v; void main(){ float y=normalize(v).y; gl_FragColor=vec4(y>0.?mix(b,a,pow(y,.5)):c,1.); }' }),
      o = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), m),
      q = new THREE.Scene();
    q.add(o);
    const env = pm.fromScene(q).texture;
    o.scale.setScalar(20);
    o.renderOrder = -1;
    o.frustumCulled = false;
    scene.add(o);
    return { env, o };
  },
  DAY = sky([0.3, 0.62, 1.5], [1.5, 1.75, 2.0], [0.75, 0.6, 0.42]),
  NIGHT = sky([0.006, 0.009, 0.02], [0.016, 0.02, 0.032], [0.006, 0.006, 0.007]);
type Pack = { strips?: { kind: string; at: Record<string, [number, number]> }[]; parts: { lod: number; at: Record<string, [number, number]>; box: number[]; cast: number }[]; land: { n: number; s: number; x: number; z: number; at: [number, number] } };
const KIND: Record<string, new (b: ArrayBuffer, o: number, n: number) => ArrayLike<number>> = { p: Float32Array, n: Int8Array, uv: Float32Array, c: Uint8Array, d: Uint8Array, e: Uint8Array, i: Uint32Array };
Object.assign(window, {
  /** Puts what Node has built in the picture. */ async __load(name: string) {
    root.clear();
    const [j, b] = await Promise.all([fetch(`/work/fronts/${name}.json`).then((r) => r.json() as Promise<Pack>), fetch(`/work/fronts/${name}.bin`).then((r) => r.arrayBuffer())]);
    for (const q of j.parts) {
      const geo = Object.fromEntries(Object.entries(q.at).map(([k, [o, n]]) => [k, new KIND[k](b, o, n)])) as never,
        o = new THREE.Mesh(toGeometry({ ...(geo as object), box: q.box } as never), mats[q.lod]);
      o.castShadow = o.receiveShadow = true;
      root.add(o);
    }
    for (const q of j.strips ?? []) {
      const geo = new THREE.BufferGeometry();
      for (const [k, name, size] of [['p', 'position', 3], ['n', 'normal', 3], ['uv', 'uv', 2], ['a', 'aEdge', 2]] as const) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(b, ...q.at[k]), size));
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(b, ...q.at.ix), 1));
      const o = new THREE.Mesh(geo, tar[q.kind]);
      o.receiveShadow = true;
      o.renderOrder = q.kind === 'asphalt' ? 2 : 1;
      root.add(o);
    }
    const { n, s, x, z, at } = j.land,
      h = new Float32Array(b, at[0], at[1]),
      P = new THREE.PlaneGeometry((n - 1) * s, (n - 1) * s, n - 1, n - 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < n * n; i++) P.attributes.position.setY(i, h[i] - 0.02);
    P.translate(x + ((n - 1) * s) / 2, 0, z + ((n - 1) * s) / 2);
    P.computeVertexNormals();
    const o = new THREE.Mesh(P, ground);
    o.receiveShadow = true;
    root.add(o);
  },
  /** A picture from c[0..2] to c[3..5]; the sun stands behind the viewer, to one side. */ __pic(c: number[], w: number, h: number, night: boolean) {
    const U = E.uniforms,
      sun = new THREE.Vector3(c[0] - c[3], 0, c[2] - c[5]).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.8).setY(1.1).normalize();
    U.gLightDir.value.copy(sun);
    U.gSunDir.value.copy(sun).setY(night ? -0.6 : sun.y);
    U.gNight.value = +night;
    U.gDay.value = +!night;
    U.gHour.value = U.gShop.value = night ? 18.2 : 12;
    E.setSun(sun, night ? new THREE.Color(0.55, 0.68, 1) : new THREE.Color(1, 0.93, 0.8), night ? 0.5 : 7.2);
    E.exposure = night ? 1.6 : 0.95;
    scene.environment = night ? NIGHT.env : DAY.env;
    DAY.o.visible = !night;
    NIGHT.o.visible = night;
    (scene.fog as THREE.FogExp2).color.setRGB(...((night ? [0.01, 0.012, 0.02] : [0.6, 0.72, 0.9]) as [number, number, number]));
    for (const [k, v] of [['innerWidth', w], ['innerHeight', h]] as const) Object.defineProperty(window, k, { value: v, configurable: true });
    const cam = E.camera;
    cam.position.set(c[0], c[1], c[2]);
    cam.lookAt(c[3], c[4], c[5]);
    cam.fov = c[6] ?? 60;
    for (const o of [DAY.o, NIGHT.o]) o.position.copy(cam.position);
    E.resize();
    E.render(0);
    E.render(0);
    return E.canvas.toDataURL('image/jpeg', 0.92);
  },
  /** The sheet with the letters and pictures of the boards. */ __atlas() {
    const s = T.sign.image as HTMLCanvasElement | ImageBitmap,
      c = document.createElement('canvas');
    c.width = 2048;
    c.height = s.height * (2048 / s.width);
    const x = c.getContext('2d')!;
    x.fillStyle = '#456';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(s, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  },
});
document.title = 'ready';
