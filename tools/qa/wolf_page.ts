// The wolf alone on a plain ground, without the game: poses and movements can be looked at one by one.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { frames } from '../../src/actors/frames';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import type { Engine } from '../../src/core/engine';
import { Wolf, wolfFile, TAKES, eats, type Act, type Rest } from '../../src/world/animals/wolf';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccb); const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200), placed: (() => void)[] = [], drawn: (() => void)[] = [];
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.position.set(4, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 }); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9c8768, roughness: 1 })); ground.receiveShadow = true; scene.add(ground); const grid = new THREE.GridHelper(400, 800, 0x6b5b45, 0x86745a); grid.position.y = 0.002; scene.add(grid);
frames.open({ renderer: r, scene, placed, drawn, view: { look() {}, ball: () => true } } as unknown as Engine);
const g = { scene, camera: cam, assets: new Assets(), engine: { adopt() {} } } as unknown as Game, f = await wolfFile(g), w = new Wolf(f!); scene.add(w.root);
export interface Shot { rest?: Rest; v?: number; /** turn, radians a second */ spin?: number; act?: Act; /** seconds into it */ t?: number; /** seconds run before the picture */ lead?: number; cam?: number[]; set?: Partial<Pick<Wolf, 'alert' | 'low' | 'limp' | 'breath' | 'meek' | 'glad'>>; look?: number[]; air?: number; slope?: number; far?: boolean; /** bread held here */ food?: number[]; }
const run = (s: Shot, t: number) => { for (let i = 0; i < Math.round(t * 60); i++) { w.go(1 / 60, s.v ?? 0, w.yaw + (s.spin ?? 0) * 0.3); if (s.spin === undefined) w.yaw = 0; w.step(1 / 60); } };
const bread = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.09), new THREE.MeshStandardMaterial({ color: 0xc98a45 })); scene.add(bread); bread.visible = false;
Object.assign(window, { wolf: w, THREE,
  async __pic(s: Shot, W: number, H: number, more = false) {
    if (more && s.rest) w.rest = s.rest; if (!more) { Object.assign(w, { alert: 0, low: 0, limp: 0, breath: 0, meek: 0, glad: 0, rest: s.rest ?? 'stand', air: null }, s.set); w.do(null); w.eye = null; const k = s.slope ?? 0; w.ground = (_x, z) => k * z; ground.rotation.x = grid.rotation.x = -Math.atan(k); w.put(0, 0, 0); run(s, s.lead ?? 1.5); if (s.look) w.eye = new THREE.Vector3(...s.look).add(w.position); if (s.look) run(s, 1); if (s.act) { w.do(s.act); } if (s.air !== undefined) { w.air = s.air; w.position.y += 0.45 * Math.sin(Math.PI * s.air); w.step(0); } } if (!more) { w.food = s.food ? new THREE.Vector3(s.food[0], s.food[1], eats(s.food[1])) : null; } run(s, s.t ?? 0); bread.visible = !!w.food && w.part < TAKES && !!w.doing; if (w.food) { bread.position.copy(w.food); bread.position.z += 0.05; (window as any).__gap = +w.mouth(new THREE.Vector3()).distanceTo(w.food).toFixed(3); } if (s.air === undefined) w.step(0);
    w.detail(s.far ? 20 : 3); const c = s.cam ?? [2.4, 0.9, 0, 0, 0.45, 0, 32], p = w.position; ground.position.set(0, 0, 0); r.setSize(W, H); cam.aspect = W / H; cam.position.set(p.x + c[0], p.y + c[1], p.z + c[2]); cam.fov = c[6] ?? 32; cam.lookAt(p.x + c[3], p.y + c[4], p.z + c[5]); cam.updateProjectionMatrix(); sun.position.set(p.x + 4, p.y + 7, p.z + 5); sun.target.position.copy(p); scene.updateMatrixWorld(); for (const f of placed) f(); r.render(scene, cam); for (const f of drawn) f(); return r.domElement.toDataURL('image/jpeg', 0.92);
  },
});
document.title = 'ready';
