// Today's Jan and the new one side by side, in the light and colours of the game (the line-up of tools/qa/cast_page.ts). look.mjs feeds it the new one from a folder.
import * as THREE from 'three';
let scene!: THREE.Scene;
const add = THREE.Object3D.prototype.add;
THREE.Object3D.prototype.add = function (...o) { if (this instanceof THREE.Scene && o.some((x) => x instanceof THREE.HemisphereLight)) scene = this; return add.apply(this, o); };
await import('../../qa/cast_page');
type Skin = { c?: number; rough: number; map?: string; nor?: string; size?: number; bump?: number; metal?: number; clamp?: boolean; two?: boolean; shine?: number; rmap?: string };
/** Colours are multiplied with the picture of the cloth; `size` is how many metres one picture covers. */
const LOOK: Record<string, Skin> = {
  wool: { c: 0x8f8d8b, rough: 0.95, map: 'wool_col', nor: 'wool_nor', size: 0.22, bump: 1.1, two: true }, leather: { c: 0x241a17, rough: 0.5, nor: 'leather_nor', size: 0.2, bump: 0.8 }, horn: { c: 0x1d1714, rough: 0.35 },
  trousers: { rough: 0.92, map: 'trousers_col', nor: 'trousers_nor', size: 1, bump: 1, two: true }, shirt: { c: 0x1d1b1f, rough: 0.95, nor: 'soft_nor', size: 0.3, bump: 0.5, two: true },
  bootleather: { c: 0x8f7258, rough: 0.52, map: 'leather_diff', nor: 'leather_nor', size: 0.25, bump: 1, two: true }, dark: { c: 0x211915, rough: 0.5, nor: 'leather_nor', size: 0.2 }, rubber: { c: 0x2b2723, rough: 0.9 }, brass: { c: 0x8a7446, rough: 0.35, metal: 0.8 }, lace: { c: 0x2a1c18, rough: 0.9 },
  canvas: { c: 0x47505a, rough: 0.85, nor: 'worn_nor', size: 0.6, bump: 0.5 }, base: { c: 0x4d4238, rough: 0.9, nor: 'canvas_nor', size: 0.12 }, webbing: { c: 0x62645a, rough: 0.9, map: 'webbing_col', size: 0.04 }, zip: { c: 0x2a2a2a, rough: 0.5, map: 'zip_col', size: 0.05 }, cream: { c: 0xb09c78, rough: 0.95, nor: 'canvas_nor', size: 0.08 }, plastic: { c: 0x16161a, rough: 0.4 }, steel: { c: 0xb8b8b8, rough: 0.3, metal: 0.9 }, rope: { c: 0xb8a88a, rough: 0.95, map: 'rope_col', size: 0.03 },
  scarf: { c: 0xcfcfcc, rough: 0.95, map: 'roll_col', nor: 'jersey_nor', size: 0.1, two: true }, scarffront: { c: 0xb2b2ae, rough: 0.95, map: 'front_col', size: 0.2, clamp: true, two: true }, fringe: { c: 0x6b6862, rough: 0.95 },
  skin: { rough: 1, map: 'face_col', nor: 'face_nor', rmap: 'face_rough', bump: 1 }, hand: { rough: 0.6, nor: 'skin_nor', size: 0.05, bump: 0.5 }, eye: { rough: 0.06 }, brow: { c: 0x17110e, rough: 1, shine: 0.15 }, hair: { c: 0x2a2422, rough: 0.6, shine: 0.6, map: 'hair_col', two: true },
};
const load = new THREE.TextureLoader(), pictures = new Map<string, THREE.Texture>();
const picture = async (n: string, colour: boolean, s: Skin) => { const k = n + s.size; let t = pictures.get(k); if (!t) { t = await load.loadAsync(`/newjan/tex/${n}.jpg`); t.wrapS = t.wrapT = s.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.repeat.setScalar(1 / (s.size ?? 1)); t.anisotropy = 8; t.flipY = false; if (colour) t.colorSpace = THREE.SRGBColorSpace; pictures.set(k, t); } return t; };
async function material(k: string) {
  const s = LOOK[k] ?? { rough: 0.8, c: 0xff00ff }, m = new THREE.MeshStandardMaterial({ color: s.c ?? 0xffffff, roughness: s.rough, metalness: s.metal ?? 0, vertexColors: true, side: s.two ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: s.shine ?? 1 });
  if (s.map) m.map = await picture(s.map, true, s); if (s.nor) { m.normalMap = await picture(s.nor, false, s); m.normalScale.setScalar(s.bump ?? 1); }
  if (s.rmap) m.roughnessMap = await picture(s.rmap, false, s);
  m.onBeforeCompile = (q) => { q.vertexShader = 'attribute float ao; varying float vAo;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAo = ao;'); q.fragmentShader = 'varying float vAo;\n' + q.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo * vAo; reflectedLight.directDiffuse *= mix( .62, 1., vAo ); reflectedLight.directSpecular *= vAo;'); };
  m.customProgramCacheKey = () => 'jan'; return m;
}
Object.assign(window, {
  async __jan(name: string, x: number, yaw = 0) {
    const [head, bytes] = await Promise.all([fetch(`/newjan/${name}.json`).then((r) => r.json()), fetch(`/newjan/${name}.bin`).then((r) => r.arrayBuffer())]), him = new THREE.Group();
    for (const [k, rec] of Object.entries(head) as [string, Record<string, [number, number]>][]) {
      const f = (n: string) => new Float32Array(bytes, ...rec[n]), g = new THREE.BufferGeometry(); for (const [n, d] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['ao', 1]] as const) g.setAttribute(n, new THREE.BufferAttribute(f(n), d)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes, ...rec.index), 1));
      const o = new THREE.Mesh(g, await material(k)); o.castShadow = o.receiveShadow = true; him.add(o);
    }
    him.position.x = x; him.rotation.y = yaw; scene.add(him); return Object.keys(head).length;
  },
  __gone() { for (const o of [...scene.children]) if (o instanceof THREE.Group && o.children.some((c) => (c as THREE.Mesh).geometry?.attributes.ao)) scene.remove(o); },
});
document.title = 'look ready';
