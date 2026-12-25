// The riding horse alone on a plain ground, without the game: paces and movements can be looked at one by one.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { frames } from '../../src/actors/frames';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import type { Engine } from '../../src/core/engine';
import { Horse, horseFile, COATS, type Coat } from '../../src/world/animals/horse';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccb); const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 300), placed: (() => void)[] = [], drawn: (() => void)[] = [];
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 40 }); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9c8768, roughness: 1 })); ground.receiveShadow = true; scene.add(ground); const grid = new THREE.GridHelper(900, 900, 0x6b5b45, 0x86745a); grid.position.y = 0.002; scene.add(grid);
frames.open({ renderer: r, scene, placed, drawn, view: { look() {}, ball: () => true } } as unknown as Engine);
const g = { scene, camera: cam, assets: new Assets(), engine: { adopt() {} } } as unknown as Game, f = await horseFile(g), all = Object.fromEntries(COATS.map((c) => { const h = new Horse(f!, c); scene.add(h.root); return [c, h]; })) as Record<Coat, Horse>;
export interface Shot { coat?: Coat; v?: number; /** turn, radians a second */ spin?: number; /** seconds into it */ t?: number; /** seconds run before the picture */ lead?: number; cam?: number[]; set?: Partial<Pick<Horse, 'alert' | 'graze' | 'fear' | 'breath' | 'rider' | 'rein' | 'crouch'>>; look?: number[]; air?: number; slope?: number; far?: boolean; more?: boolean }
let w = all.bay; const run = (s: Shot, t: number) => { for (let i = 0; i < Math.round(t * 60); i++) { w.go(1 / 60, s.v ?? 0, w.yaw + (s.spin ?? 0)); w.step(1 / 60); } };
Object.assign(window, { all, THREE,
  async __pic(s: Shot, W: number, H: number, more = false) {
    if (!more) { w = all[s.coat ?? 'bay']; Object.assign(w, { alert: 0, graze: 0, fear: 0, breath: 0, rider: 0, rein: 0, crouch: 0, air: null, eye: null }, s.set); const k = s.slope ?? 0; w.ground = (_x, z) => k * z; ground.rotation.x = grid.rotation.x = -Math.atan(k); w.put(0, 0, 0); if (s.v) w.speed = s.v; w.slip = 0; if (s.look) w.eye = new THREE.Vector3(...s.look); run(s, s.lead ?? 1.5); if (s.air !== undefined) { w.air = s.air; w.position.y += 0.75 * Math.sin(Math.PI * s.air); w.step(1 / 60); } }
    run(s, s.t ?? 0); for (const c of COATS) all[c].root.visible = false; w.detail(s.far ? 30 : 3); const c = s.cam ?? [4.4, 1.5, 0, 0, 1, 0, 32], p = w.position, S = Math.sin(w.yaw), C = Math.cos(w.yaw), P = (x: number, z: number): [number, number] => (s.spin ? [p.x + x * C + z * S, p.z - x * S + z * C] : [p.x + x, p.z + z]), a = P(c[0], c[2]), b = P(c[3], c[5]);
    r.setSize(W, H); cam.aspect = W / H; cam.position.set(a[0], p.y + c[1], a[1]); cam.fov = c[6] ?? 32; cam.lookAt(b[0], p.y + c[4], b[1]); cam.updateProjectionMatrix(); sun.position.set(p.x + 5, p.y + 9, p.z + 5); sun.target.position.copy(p); scene.updateMatrixWorld(); for (const q of placed) q(); r.render(scene, cam); for (const q of drawn) q(); return r.domElement.toDataURL('image/jpeg', 0.92);
  },
  /** Numbers for a pace: farthest a hoof is pulled off its place, and what gait he has. */
  __run(v: number, spin = 0, T = 6) { w = all.bay; Object.assign(w, { air: null, graze: 0 }); w.ground = () => 0; w.put(0, 0, 0); w.speed = v; run({ v, spin }, 2); w.slip = 0; let n = 0, worst = 0; for (let i = 0; i < T * 60; i++) { run({ v, spin }, 1 / 60); n += w.steps.length; worst = Math.max(worst, w.slip); } return { v, gait: w.gait, steps: n / T, slip: +worst.toFixed(3), speed: +w.speed.toFixed(2) }; },
});
document.title = 'ready';
