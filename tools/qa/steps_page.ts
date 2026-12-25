// One person on a plain ground, without the game: loads in seconds, so the way he moves can be looked at and measured.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import { Rig, character, dyed } from '../../src/actors/rig';
import { Steps, ease, steps, turn } from '../../src/actors/steps';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; shadePass(r); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccb); const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.position.set(4, 7, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 }); sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1));
const cv = document.createElement('canvas'); cv.width = cv.height = 256; { const x = cv.getContext('2d')!; x.fillStyle = '#a38d6d'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#8d785b'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); } const tile = new THREE.CanvasTexture(cv); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(100, 100); tile.colorSpace = THREE.SRGBColorSpace;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const assets = new Assets(), g = { scene, camera: cam, assets, engine: { adopt() {} } } as unknown as Game;
let rig: Rig, T: Steps; const P = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, yaw: 0, w: 0 };
/** What the player presses: t seconds, a speed, the direction to go and to look, radians. */
interface Key { t: number; v: number; dir: number; look?: number }
const HV = 0.17, HY = 0.16; const o = [0, 0, 0], q = [0, 0];
const v3 = new THREE.Vector3(), PARTS = ['L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0', 'L_Hand', 'R_Hand', 'Head', 'Pelvis'] as const;
Object.assign(window, {
  THREE,
  async __load(model: string) { const [{ def, lib }, s] = await Promise.all([character(g, model), steps(g)]); if (!s) throw new Error('no steps'); rig?.dispose(); rig = new Rig(def, lib); rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); scene.add(rig.root); T = new Steps(s); (window as any).rig = rig; (window as any).T = T; return s.parts; },
  /** A moment of the store as it is. */
  __raw(at: number, mirror: boolean) { rig.steps = T; rig.heading = null; T.update = () => {}; T.at = at; T.mirror = mirror; const S = T as any; S.o.fill(0); S.raw(at, mirror, S.pose); const h = S.hips(at, mirror, [0, 0, 0]); T.hx = h[0]; T.hy = h[1]; T.hz = h[2]; T.ox = T.oz = T.turn = 0; rig.root.position.set(0, 0, 0); rig.root.rotation.y = 0; rig.update(1 / 60); rig.root.updateMatrixWorld(true); },
  /** Plays keys at 60 steps a second; gives back the numbers of each step, and pictures at the times asked for. */
  __play(keys: Key[], secs: number, shots: number[], view: { w: number; h: number; from: number; dist: number; up: number; turn?: boolean }) {
    Object.assign(P, { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, yaw: 0, w: 0 }); T = new Steps(T.s); T.allow = T.s.only('walk', 'run', 'turn', 'any', 'strafe', 'stand'); rig.steps = T; (window as any).T = T; rig.heading = 0; rig.root.position.set(0, 0, 0); const dt = 1 / 60, log: number[][] = [], pics: string[] = []; let want = { x: 0, z: 0, yaw: 0 };
    rig.foresee = (s) => { Steps.times.forEach((t, i) => { ease(P.vx, P.ax, want.x, HV, t, o); s.ahead[i * 3] = P.x + o[0]; ease(P.vz, P.az, want.z, HV, t, o); s.ahead[i * 3 + 1] = P.z + o[0]; turn(P.yaw, P.w, want.yaw, HY, t, q); s.ahead[i * 3 + 2] = q[0]; }); };
    for (let n = 0; n < secs * 60; n++) {
      const t = n * dt; let k = keys[0]; for (const e of keys) if (e.t <= t) k = e; want = { x: Math.sin(k.dir) * k.v, z: Math.cos(k.dir) * k.v, yaw: k.look ?? (k.v > 0.1 ? k.dir : want.yaw) };
      ease(P.vx, P.ax, want.x, HV, dt, o); P.x += o[0]; P.vx = o[1]; P.ax = o[2]; ease(P.vz, P.az, want.z, HV, dt, o); P.z += o[0]; P.vz = o[1]; P.az = o[2]; turn(P.yaw, P.w, want.yaw, HY, dt, q); P.yaw = q[0]; P.w = q[1];
      rig.root.position.set(P.x, 0, P.z); rig.root.rotation.y = P.yaw; rig.heading = P.yaw; rig.update(dt); rig.root.updateMatrixWorld(true);
      log.push([t, P.x, P.z, P.yaw, T.at, +T.mirror, T.cost, T.jumps, T.ox, T.oz, T.turn, +T.down[0], +T.down[1], ...PARTS.flatMap((b) => { rig.bone(b, v3); return [v3.x, v3.y, v3.z]; })]);
      if (shots.some((s) => s >= t && s < t + dt - 1e-9)) { const a = view.from + (view.turn ? P.yaw : 0); pics.push(shoot(P.x, P.z, a, view.dist, view.up, view.w, view.h)); }
    }
    return { log, pics };
  },
  __shot(a: number, dist: number, up: number, w: number, h: number) { return shoot(rig.root.position.x, rig.root.position.z, a, dist, up, w, h); },
});
function shoot(x: number, z: number, a: number, dist: number, up: number, w: number, h: number) { r.setSize(w, h); cam.aspect = w / h; cam.fov = 30; cam.position.set(x + Math.sin(a) * dist, up, z + Math.cos(a) * dist); cam.lookAt(x, 0.85, z); cam.updateProjectionMatrix(); sun.position.set(x + 4, 7, z + 5); sun.target.position.set(x, 0, z); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.85); }
document.title = 'ready';
