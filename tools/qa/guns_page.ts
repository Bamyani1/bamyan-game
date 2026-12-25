// The guns alone in the light of the game, without the game: loads in seconds, so shapes, colours and moving parts can be looked at one by one.
import * as THREE from 'three';
import { EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing'; import { Near } from '../../src/core/post/near';
import { Assets } from '../../src/core/assets';
import { Press } from '../../src/core/press';
import { shadePass } from '../../src/core/shade';
import { gunModel } from '../../src/combat/models';
import { sights } from '../../src/combat/sights';
import { GUNS } from '../../src/combat/guns';
import type { GunId } from '../../src/combat/types';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 200); scene.background = new THREE.Color(0xa9bccb);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.1, far: 20 }); sun.shadow.normalBias = 0.002; sun.shadow.bias = -0.0004; scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1));
{ // a sky and hills to be mirrored in the metal
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256); for (const [a, b] of [[0, '#5d86b8'], [0.42, '#b9cbd8'], [0.5, '#d9d6cb'], [0.51, '#8d7a5f'], [1, '#6d5c45']] as const) g.addColorStop(a, b); x.fillStyle = g; x.fillRect(0, 0, 512, 256); const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.PMREMGenerator(r); scene.environment = p.fromEquirectangular(t).texture; scene.environmentIntensity = 0.5;
}
const assets = new Assets(), all = new THREE.Group(), press = new Press(r); let mat!: THREE.MeshStandardMaterial;
for (const f of ['guns', 'guns2']) { const file = await assets.model(`guns/${f}.glb`); if (!file) continue; mat = (file.scene.getObjectByProperty('isMesh', true) as THREE.Mesh).material as THREE.MeshStandardMaterial; press.send(mat.map!); all.add(...file.scene.children.map((o) => o.clone())); } // packed as in the game
const plain = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.6 }), dots = new THREE.Group(); scene.add(dots);
/** g: name of the gun, move: part: x, y, z, turn about x, about z; at: place; yaw. */
interface Put { g: string; move?: Record<string, number[]>; hide?: string[]; at?: number[]; yaw?: number; grey?: boolean; spots?: boolean }
/** The loader numbers names that come twice; the name in the file stays in userData. */
const part = (o: THREE.Object3D, k: string) => o.children.find((q) => q.userData.name === k);
const shown: THREE.Object3D[] = [];
Object.assign(window, {
  THREE, __all: all, __mat: mat, __press: press,
  /** Lays guns out, looks from x,y,z to x,y,z with an angle of view (0: flat, c[7] metres wide) and gives one picture back. */
  __pic(list: Put[], c: number[], w: number, h: number, light = [-3, 5, 2]) {
    for (const o of shown.splice(0)) o.removeFromParent(); dots.clear();
    for (const p of list) {
      const o = all.getObjectByName(p.g)!.clone(true); o.position.fromArray(p.at ?? [0, 0, 0]); o.rotation.y = p.yaw ?? 0; scene.add(o); shown.push(o); if (p.grey) o.traverse((m) => { if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).material = plain; });
      for (const [k, v] of Object.entries(p.move ?? {})) { const q = part(o, k); if (!q) { console.warn('no part', p.g, k); continue; } q.position.add(new THREE.Vector3(v[0], v[1], v[2])); q.rotation.set(v[3] ?? 0, 0, v[4] ?? 0); } for (const k of p.hide ?? []) part(o, k)!.visible = false;
      o.updateMatrixWorld(true); if (p.spots) o.traverse((q) => { if (!(q as THREE.Mesh).isMesh && q !== o) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL((q.userData.name.length * 0.21 + q.userData.name.charCodeAt(0) * 0.137) % 1, 1, 0.5), depthTest: false, transparent: true, opacity: 0.8 })); q.getWorldPosition(s.position); dots.add(s); } });
    }
    const t = new THREE.Vector3(c[3], c[4], c[5]), a = w / h; let eye: THREE.Camera = cam; sun.target.position.copy(t); sun.position.copy(t).add(new THREE.Vector3(...light)); r.setSize(w, h);
    if (c[6]) { cam.aspect = a; cam.fov = c[6]; cam.position.set(c[0], c[1], c[2]); cam.lookAt(t); cam.updateProjectionMatrix(); } else { const s = c[7] / 2; eye = new THREE.OrthographicCamera(-s, s, s / a, -s / a, 0.01, 50); eye.position.set(c[0], c[1], c[2]); eye.lookAt(t); }
    eye.updateMatrixWorld(); r.render(scene, eye); return r.domElement.toDataURL('image/jpeg', 0.93);
  },
  /** Through the sights of a gun, as the game places the eye. bare: with the sights of the file. */
  async __look(id: GunId, w: number, h: number, o: { eye?: number; bare?: boolean; sharp?: boolean; light?: number[] } = {}) {
    const m = await gunModel({ assets }, id), S = sights(id, m), G = GUNS[id]; for (const q of shown.splice(0)) q.removeFromParent(); dots.clear(); scene.add(m.o); shown.push(m.o); m.o.traverse((q) => { q.castShadow = q.receiveShadow = q.name !== 'sights' || q.receiveShadow; }); S?.show(!o.bare); m.o.updateMatrixWorld(true);
    const at = new THREE.Vector3(...(S?.s.at ?? m.at('sight')!.toArray())), tip = new THREE.Vector3(...(S?.s.tip ?? m.at('front')!.toArray())), d = tip.sub(at).normalize(), l = o.light ?? [-3, 5, -2]; cam.position.copy(at).addScaledVector(d, -(o.eye ?? S?.s.eye ?? 0.2)); cam.lookAt(at.clone().addScaledVector(d, 9)); cam.near = 0.05; cam.fov = G.aim.fov; cam.aspect = w / h; cam.updateProjectionMatrix(); sun.target.position.copy(at); sun.position.copy(at).add(new THREE.Vector3(...(l as [number, number, number]))); r.setSize(w, h); if (o.bare || o.sharp) r.render(scene, cam); else { const c = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 4 }), n = new Near(cam); n.power = 1; c.addPass(new RenderPass(scene, cam)); c.addPass(n); c.addPass(new EffectPass(cam, new ToneMappingEffect({ mode: ToneMappingMode.LINEAR }))); c.setSize(w, h); c.render(0.016); c.dispose(); } cam.near = 0.01; return { url: r.domElement.toDataURL('image/jpeg', 0.95), fov: G.aim.fov };
  },
  /** What is in the file: triangles and places of parts and empties. */
  __list: () => all.children.map((o) => { const n = (q: THREE.Object3D) => ((q as THREE.Mesh).isMesh ? (q as THREE.Mesh).geometry.index!.count / 3 : 0), f = (v: THREE.Vector3) => v.toArray().map((z) => +z.toFixed(3)); const box = new THREE.Box3().setFromObject(o); let t = 0; o.traverse((q) => (t += n(q))); return { name: o.name, triangles: t, min: f(box.min), max: f(box.max), parts: o.children.map((q) => [q.userData.name, n(q), ...f(q.position)]) }; }),
});
document.title = 'ready';
