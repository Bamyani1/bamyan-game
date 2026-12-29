// The hero on skis on a plain slope, without the game: the same ride, body and gear, so the pose can be looked at in seconds. Driven by ski.mjs --pics.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import type { Game } from '../../src/core/types';
import { Rig, character, dyed } from '../../src/actors/rig';
import { steps } from '../../src/actors/steps';
import { Sets } from '../../src/actors/sets';
import { Limits } from '../../src/actors/limits';
import { gear, type Gear } from '../../src/ski/gear';
import { Glide, type Want } from '../../src/ski/glide';
import { Stance } from '../../src/ski/stance';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(r.domElement); scene.background = new THREE.Color(0x8fb0d0);
const sun = new THREE.DirectionalLight(0xfff0dc, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 }); scene.add(sun, sun.target, new THREE.HemisphereLight(0xd4e2f0, 0x9aa4b0, 2));
const cv = document.createElement('canvas'); cv.width = cv.height = 128; { const x = cv.getContext('2d')!; x.fillStyle = '#b9c0c8'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#a9b1bb'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); }
const tile = new THREE.CanvasTexture(cv); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(20, 20); tile.colorSpace = THREE.SRGBColorSpace; const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const g = { scene, camera: cam, assets: new Assets(), q: new URLSearchParams(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(); let rig: Rig, kit: Gear;
Object.assign(window, {
  async __load() { const [{ def, lib }, s] = await Promise.all([character(g, 'hero'), steps(g)]); rig = new Rig(def, lib); if (s) rig.steps = new Sets(s); rig.setMaterial((q) => dyed(q, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); scene.add(rig.root); rig.limits = new Limits(rig, () => ({ how: 'led', lean: 1.7, room: null, arms: false, stands: false, back: 0, state: 'ski' })); kit = gear(); for (const o of [...kit.skis, ...kit.poles]) { rig.root.add(o); o.frustumCulled = false; } },
  /** `script`: seconds and keys, e.g. [[2,''],[1.5,'wa']]; `speed` m/s down the slope at the start; pictures at `shots`, seen from `from` radians round him (0 = from ahead). */
  __ski(script: [number, string][], o: { deg: number; speed: number; yaw?: number; shots: number[]; from: number; up?: number; at?: number; dist: number; w: number; h: number; bump?: number }) {
    const t0 = Math.tan((o.deg * Math.PI) / 180), y = (_x: number, z: number) => -t0 * z + (o.bump && z > o.bump ? Math.min(1.4, (z - o.bump) * 0.35) * (z < o.bump + 4 ? 1 : 0) : 0), G = new Glide({ y, snow: () => 1 }), S = new Stance(), dt = 1 / 60, W: Want = { turn: 0, go: false, brake: false, hop: false }, pics: string[] = [], log: Record<string, unknown>[] = [];
    G.put(0, 0, o.yaw ?? 0); G.v.set(0, -t0, 1).normalize().multiplyScalar(o.speed); S.start(); S.shod(rig, true); rig.stop(undefined, 0.01); rig.heading = null; rig.speed = rig.ikOn = rig.legYaw = 0; rig.loose = true; let t = 0;
    for (const [secs, keys] of script) { let first = true; for (let n = 0; n < Math.round(secs * 60); n++, t += dt) {
      W.turn = +keys.includes('a') - +keys.includes('d'); W.go = keys.includes('w'); W.brake = keys.includes('s'); W.hop = keys.includes('_') && first; first = false; G.step(dt, W);
      const N = a.copy(G.n), f = b.set(Math.sin(G.heading), 0, Math.cos(G.heading)); f.addScaledVector(N, -f.dot(N)).normalize(); rig.root.quaternion.setFromRotationMatrix(m.makeBasis(c.crossVectors(N, f), N, f)); rig.lookYaw = rig.lookPitch = 0; S.pose(rig, G, dt); rig.root.position.copy(G.p).addScaledVector(f, -S.ahead); rig.update(dt); S.wear(rig, kit, false); rig.root.updateMatrixWorld(true);
      const foot = [0, 1].map((i) => rig.bone(i ? 'R_Foot' : 'L_Foot', a).distanceTo(b.set(0, 0, 0).applyMatrix4(kit.skis[i].matrixWorld))); log.push({ t: +t.toFixed(2), v: +G.speed.toFixed(1), lean: +G.lean.toFixed(2), foot: foot.map((q) => +(q * 100).toFixed(1)), hand: [0, 1].map((i) => +(rig.palms[i].miss * 100).toFixed(1)), air: +G.air.toFixed(2), push: G.push, fell: G.fell });
      if (t + 1e-6 >= o.shots[pics.length]) { const w = G.way + o.from, M = c.copy(G.p); M.y += o.at ?? 0.85; ground.position.set(Math.round(G.p.x / 2) * 2, 0, Math.round(G.p.z / 2) * 2); ground.position.y = -t0 * ground.position.z; ground.rotation.set(Math.atan(t0), 0, 0); sun.position.copy(M).add(a.set(5, 8, 2)); sun.target.position.copy(M); r.setSize(o.w, o.h); cam.aspect = o.w / o.h; cam.position.set(M.x + Math.sin(w) * o.dist, M.y + (o.up ?? 0.6) - Math.cos(w) * o.dist * t0 * 0.8, M.z + Math.cos(w) * o.dist); cam.lookAt(M); cam.updateProjectionMatrix(); r.render(scene, cam); pics.push(r.domElement.toDataURL('image/jpeg', 0.9)); }
    } }
    return { pics, log };
  },
});
document.title = 'ready';
