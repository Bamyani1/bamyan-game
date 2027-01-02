// One climb on a plain ground, without the game: the same Climb, rig and limits, so hands and feet can be looked at and measured in seconds.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets'; import { theirs } from './theirs';
import type { Game } from '../../src/core/types';
import { Rig, character, dyed } from '../../src/actors/rig';
import { steps } from '../../src/actors/steps';
import { Sets } from '../../src/actors/sets';
import { Leap } from '../../src/actors/leap';
import { Limits } from '../../src/actors/limits';
import { fix } from '../../src/actors/keeper';
import { Climb, build, type Edge } from '../../src/actors/over';
import { G, Physics, RAPIER, groups } from '../../src/core/physics';
import { aj } from '../../src/ajian/aj';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.05, 100); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(r.domElement); scene.background = new THREE.Color(0xa9bccb);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.2); sun.position.set(6, 7, -3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 30 }); scene.add(sun, new THREE.HemisphereLight(0xd4e2f0, 0xa08a68, 2.2));
const cv = document.createElement('canvas'); cv.width = cv.height = 128; { const x = cv.getContext('2d')!; x.fillStyle = '#a38d6d'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#8d785b'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); }
const tile = (n: number) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, n); t.colorSpace = THREE.SRGBColorSpace; return t; }, ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile(40), roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const heard: [string, (e: any) => void][] = [], g = { scene, camera: cam, assets: new Assets(), q: new URLSearchParams(), engine: { adopt() {}, adoptMaterial() {} }, on: (k: string, f: (e: any) => void) => (heard.push([k, f]), () => {}) } as unknown as Game, v = new THREE.Vector3(), w = new THREE.Vector3(), v3 = new THREE.Vector3(); let rig: Rig, store: any, wall: THREE.Mesh | null = null;
interface Shape { /** height */ h: number; /** thickness, metres */ thick: number; /** m/s when he comes */ speed: number; /** metres before the wall */ gap: number; /** ground behind it, over the ground here */ far?: number; /** something in his right hand */ armed?: boolean }
/** the same walls for whoever feels for them with rays */ const phys = new Physics(); let blocks: RAPIER.Collider[] = [];
const block = (x: number, y: number, z: number, w: number, h: number, d: number) => blocks.push(phys.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y + h / 2, z).setCollisionGroups(groups(G.STATIC, 0xffff))));
const behind = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 12), ground.material); behind.receiveShadow = true; behind.visible = false; scene.add(behind);
Object.assign(window, {
  async __load(who = 'hero') { await phys.init(); (g as any).physics = phys; await theirs(g); const [{ def, lib }, s] = await Promise.all([character(g, who), steps(g)]); store = s; rig = new Rig(def, lib); if (who === 'hero') rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); scene.add(rig.root); rig.limits = new Limits(rig, () => ({ how: 'climbs', lean: 1.7, room: null, arms: false, stands: false, back: 0, state: 'climb' })); return build(rig); },
  /** One clip on the spot, as it is played now; `v`: he has just come down so fast. */
  async __clip(name: string, v: number, shots: number, view: { w: number; h: number; from: number; dist: number }) {
    for (const [k, f] of heard) if (k === 'player:land') f({ speed: v }); rig.steps = new Sets(store); rig.root.position.set(0, 0, 0); rig.speed = 0; rig.stepping = true; if (wall) scene.remove(wall); for (let n = 0; n < 40; n++) rig.update(1 / 60); void rig.play(name, { fade: 0.05, hold: true }); await Promise.resolve(); const dur = rig.lib.get(name)!.dur, pics: string[] = [], hips: number[] = [];
    for (let i = 0; i < shots; i++) { for (let n = 0; n < 6; n++) rig.update(dur / shots / 6); rig.root.updateMatrixWorld(true); hips.push(+rig.bone('Pelvis', v3).y.toFixed(2)); r.setSize(view.w, view.h); cam.aspect = view.w / view.h; cam.position.set(Math.sin(view.from) * view.dist, 1.2, Math.cos(view.from) * view.dist); cam.lookAt(0, 0.9, 0); cam.updateProjectionMatrix(); r.render(scene, cam); pics.push(r.domElement.toDataURL('image/jpeg', 0.9)); }
    rig.stop(undefined, 0.01); return { dur, pics, hips };
  },
  /** The wall stands at z = 0, he comes along +z. Each picture: time, hips, and for hands and feet how far they are from what they hold. */
  __climb(s: Shape, shots: number[], view: { w: number; h: number; from: number; dist: number }, raw = false) {
    fix.on = !raw; if (wall) scene.remove(wall); const far = s.far ?? 0, T = s.thick; wall = new THREE.Mesh(new THREE.BoxGeometry(3, s.h, T), new THREE.MeshStandardMaterial({ map: tile(1), roughness: 1, color: 0xc9b08c })); wall.position.set(0, s.h / 2, T / 2); wall.castShadow = wall.receiveShadow = true; scene.add(wall);
    const over = T < (s.h <= 1.15 ? 0.6 : 0.45), beyond = Math.max(1, T + 0.5), e: Edge = { from: new THREE.Vector3(0, 0, -s.gap), dir: new THREE.Vector3(0, 0, 1), edge: new THREE.Vector3(0, s.h, 0), top: s.h, thick: Math.min(1, T), over, speed: s.speed, to: !over ? new THREE.Vector3(0, s.h, 0.42) : s.h <= 1.15 ? new THREE.Vector3(0, far, beyond) : new THREE.Vector3(0, Math.max(far, s.h - 0.75), T + 0.36) };
    for (const b of blocks) phys.world.removeCollider(b, false); blocks = []; block(0, -1, -10, 40, 1, 20 + T); block(0, -1 + far, 10 + T, 40, 1, 20); block(0, 0, T / 2, 3, s.h, T); phys.world.step(); behind.visible = !!far; behind.position.set(0, far - 0.5, T + 6);
    const runs = s.speed > 1, S: Sets = (rig.steps = runs ? new Leap(store) : new Sets(store)), T2 = S as Leap, P = rig.root.position, dt = 1 / 60; rig.stop(undefined, 0.01); rig.bend = rig.pitch = rig.roll = rig.squat = 0; for (const o of rig.palms) o.w = 0; rig.footW[0] = rig.footW[1] = 0; rig.loose = false; rig.stepping = true; rig.heading = 0; rig.speed = s.speed; void S;
    rig.foresee = (A) => { [0.2, 0.4, 0.6, 0.8, 1, 1.2].forEach((t, i) => { if (i * 3 + 2 < A.length) { A[i * 3] = 0; A[i * 3 + 1] = P.z + rig.speed * t; A[i * 3 + 2] = 0; } }); };
    rig.root.rotation.set(0, 0, 0); if (!runs) for (let n = 90; n > 0; n--) { P.set(0, 0, -s.gap); rig.update(dt); rig.root.updateMatrixWorld(true); }
    /** as the hero goes in the game: the recording leads him, `v` metres a second straight on */ const B = rig.bs * rig.root.scale.y * rig.tall, go = (v: number) => { T2.size = B; T2.yaw = rig.root.rotation.y; T2.drive(dt, 0, v / B, 0); P.x += T2.vx * B * dt; P.z += T2.vz * B * dt; rig.root.rotation.y = rig.heading = T2.yaw; rig.speed = Math.hypot(T2.vx, T2.vz) * B; };
    if (runs) { P.set(0, 0, 0); rig.update(dt); T2.take(0, 0, 0, 0, s.speed / B); for (let n = 150; n > 0; n--) { if (n === 50) { P.x = 0; P.z = T2.x = T2.z = -s.gap - 50 * dt * s.speed; T2.x = 0; } go(s.speed); rig.update(dt); rig.root.updateMatrixWorld(true); } e.from.copy(P); e.edge.x = e.to.x = P.x; e.speed = rig.speed; rig.root.rotation.y = rig.heading = 0; T2.release(); }
    const c = aj.climb?.(e, { speed: e.speed, armed: !!s.armed, rig, child: false }) ?? new Climb(e, build(rig)), after = c.goes ?? (over && runs ? Math.max(2, e.speed * 0.9) : 0), pics: string[] = [], log: any[] = []; let on: Climb | null = c, fall = 0; rig.loose = true; rig.stepping = false;
    for (let n = 0; n < (c.dur + 0.7) * 60; n++) {
      const t = n * dt; if (n > 0) { c.t += dt / c.dur; if (c.t < 1) c.at(Math.min(1, c.t), P); else { if (on && c.t - dt / c.dur < 1) c.at(1, P); rig.loose = !!on; rig.stepping = true; if (after) { if (!T2.leading) T2.take(P.x / B, P.z / B, 0, 0, after / B); go(s.speed); } const y = over ? far : s.h; if (P.y > y) { fall += 13.5 * dt; P.y = Math.max(y, P.y - fall * dt); } } } if (c.t < 1) rig.speed *= Math.exp(-18 * dt);  rig.root.updateMatrixWorld(true); if (on && !on.pose(rig, rig.root, c.t, dt)) on = null; const L = [0, 1].map((i) => ({ hand: rig.palms[i].w, foot: rig.footW[i], at: rig.root.localToWorld(rig.footT[i].clone()) })); rig.update(dt); rig.root.updateMatrixWorld(true);
      const row: any = { t: +t.toFixed(3), u: +c.t.toFixed(3) }; for (const k of ['Pelvis', 'Spine2', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0', 'L_UpperArm', 'R_UpperArm', 'L_Calf', 'R_Calf', 'L_Forearm', 'R_Forearm'] as const) row[k] = rig.bone(k, v).toArray(); row.miss = [0, 1].map((i) => (c.holds()[i] ? rig.palms[i].miss : -1)); row.off = [0, 1].map((i) => (c.holds()[2 + i] && L[i].foot > 0.95 ? rig.bone(i ? 'R_Foot' : 'L_Foot', v).distanceTo(L[i].at) : -1)); row.touch = [...c.holds()]; row.want = L.map((l) => l.at.toArray()); log.push(row);
      if (shots.some((q) => q >= t && q < t + dt - 1e-9)) { const a = view.from, m = w.set(0, over ? Math.max(0.95, s.h * 0.6) : 0.9 + s.h * 0.55, over ? (after ? P.z * 0.8 : 0.35) : 0.1); r.setSize(view.w, view.h); cam.aspect = view.w / view.h; cam.position.set(m.x + Math.sin(a) * view.dist, m.y + 0.25, m.z + Math.cos(a) * view.dist); cam.lookAt(m); cam.updateProjectionMatrix(); r.render(scene, cam); pics.push(r.domElement.toDataURL('image/jpeg', 0.9)); }
    }
    return { dur: c.dur, log, pics, v: e.speed, gap: -e.from.z, way: (c as any).p ? `${(c as any).name} from row ${(c as any).p.row}, ${((c as any).p.off * 100).toFixed(0)} cm off its place` : 'ours' };
  },
});
document.title = 'ready';
