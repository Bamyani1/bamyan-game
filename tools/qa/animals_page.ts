// The animals alone on a plain ground, without the game: loads in seconds, so shapes and movements can be looked at one by one.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import type { Clip } from '../../src/world/animals/clips';
import { crowd } from '../../src/world/animals/crowd';
import { load, type Load } from '../../src/world/animals/loads';
import { COATS, type Beastly } from '../../src/world/animals/model';
import { BIRDS, birdMesh, type Bird } from '../../src/world/animals/birds';
import { fowlMesh, type Fowl } from '../../src/world/animals/poultry';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccb); const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.position.set(4, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 30 }); sun.shadow.normalBias = 0.02; scene.add(sun, new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa38d6d, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const assets = new Assets(), g = { scene, camera: cam, assets, engine: { adopt() {} } } as unknown as Game, herd = crowd(g); const extra: THREE.Object3D[] = [];
interface Put { k: Beastly | Fowl | Bird; fly?: number; flap?: number; nod?: number; coat?: number; x?: number; z?: number; yaw?: number; clip?: Clip; t?: number; scale?: number; load?: Load; look?: number }
Object.assign(window, {
  THREE, __coats: COATS, __birds: BIRDS,
  /** Sets animals up, looks at them and gives one picture back. cam: from x,y,z to x,y,z and the angle of view. */
  async __pic(list: Put[], c: number[], w: number, h: number) {
    await herd.all(); for (const s of herd.sets.values()) s.list.length = 0; for (const o of extra.splice(0)) o.removeFromParent();
    for (const p of list) {
      if (p.k in COATS) { const b = herd.add(p.k as Beastly, COATS[p.k as Beastly][p.coat ?? 0]); Object.assign(b, { x: p.x ?? 0, z: p.z ?? 0, yaw: p.yaw ?? 0, clip: p.clip ?? 'idle', prev: p.clip ?? 'idle', t: p.t ?? 0, scale: p.scale ?? 1, seed: ((p.coat ?? 0) * 0.37 + 0.3) % 1, look: p.look ?? 0, lookTo: p.look ?? 0 }); if (p.load) { const o = load(p.load); o.position.set(b.x, 0, b.z); o.rotation.y = b.yaw; o.scale.setScalar(b.scale); scene.add(o); extra.push(o); } }
      else { const o = p.k in BIRDS ? birdMesh(p.k as Bird, p.fly, p.flap, p.nod) : fowlMesh(p.k as Fowl); o.position.set(p.x ?? 0, p.fly ? 0.12 : 0, p.z ?? 0); o.rotation.y = p.yaw ?? 0; o.castShadow = true; scene.add(o); extra.push(o); }
    }
    r.setSize(w, h); cam.aspect = w / h; cam.position.set(c[0], c[1], c[2]); cam.fov = c[6] ?? 30; cam.lookAt(c[3], c[4], c[5]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); herd.draw(0); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.92);
  },
  __speed: (k: Beastly, c: Clip) => herd.info(k)?.clips[c],
});
document.title = 'ready';
