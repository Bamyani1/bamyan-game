// One climb on a plain ground, without the game: the same Climb, rig and limits, so hands and feet can be looked at and measured in seconds.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets'; import { theirs } from './theirs';
import type { Game } from '../../src/core/types';
import { Rig, character, dyed } from '../../src/actors/rig';
import { steps } from '../../src/actors/steps';
import { Sets } from '../../src/actors/sets';
import { Limits } from '../../src/actors/limits';
import { fix } from '../../src/actors/keeper';
import { Climb, build, type Edge } from '../../src/actors/over';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.05, 100); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(r.domElement); scene.background = new THREE.Color(0xa9bccb);
const sun = new THREE.DirectionalLight(0xfff0dc, 3.2); sun.position.set(6, 7, -3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 30 }); scene.add(sun, new THREE.HemisphereLight(0xd4e2f0, 0xa08a68, 2.2));
const cv = document.createElement('canvas'); cv.width = cv.height = 128; { const x = cv.getContext('2d')!; x.fillStyle = '#a38d6d'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#8d785b'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); }
const tile = (n: number) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, n); t.colorSpace = THREE.SRGBColorSpace; return t; }, ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile(40), roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const g = { scene, camera: cam, assets: new Assets(), q: new URLSearchParams(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game, v = new THREE.Vector3(), w = new THREE.Vector3(); let rig: Rig, store: any, wall: THREE.Mesh | null = null;
interface Shape { /** height */ h: number; /** thickness, metres */ thick: number; /** m/s when he comes */ speed: number; /** metres before the wall */ gap: number; /** ground behind it, over the ground here */ far?: number }
Object.assign(window, {
  async __load() { await theirs(g); const [{ def, lib }, s] = await Promise.all([character(g, 'hero'), steps(g)]); store = s; rig = new Rig(def, lib); rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 })); scene.add(rig.root); rig.limits = new Limits(rig, () => ({ how: 'climbs', lean: 1.7, room: null, arms: false, stands: false, back: 0, state: 'climb' })); return build(rig); },
  /** The wall stands at z = 0, he comes along +z. Each picture: time, hips, and for hands and feet how far they are from what they hold. */
  __climb(s: Shape, shots: number[], view: { w: number; h: number; from: number; dist: number }, raw = false) {
    fix.on = !raw; if (wall) scene.remove(wall); const far = s.far ?? 0, T = s.thick; wall = new THREE.Mesh(new THREE.BoxGeometry(3, s.h, T), new THREE.MeshStandardMaterial({ map: tile(1), roughness: 1, color: 0xc9b08c })); wall.position.set(0, s.h / 2, T / 2); wall.castShadow = wall.receiveShadow = true; scene.add(wall);
    const over = T < (s.h <= 1.15 ? 0.6 : 0.45), beyond = Math.max(1, T + 0.5), e: Edge = { from: new THREE.Vector3(0, 0, -s.gap), dir: new THREE.Vector3(0, 0, 1), edge: new THREE.Vector3(0, s.h, 0), top: s.h, thick: Math.min(1, T), over, speed: s.speed, to: !over ? new THREE.Vector3(0, s.h, 0.42) : s.h <= 1.15 ? new THREE.Vector3(0, far, beyond) : new THREE.Vector3(0, Math.max(far, s.h - 0.75), T + 0.36) };
    const S = (rig.steps = new Sets(store)), P = rig.root.position, dt = 1 / 60; rig.stop(undefined, 0.01); rig.bend = rig.pitch = rig.roll = rig.squat = 0; for (const o of rig.palms) o.w = 0; rig.footW[0] = rig.footW[1] = 0; rig.loose = false; rig.stepping = true; rig.heading = 0; rig.speed = s.speed; void S;
    rig.foresee = (A) => { [0.2, 0.4, 0.6, 0.8, 1, 1.2].forEach((t, i) => { if (i * 3 + 2 < A.length) { A[i * 3] = 0; A[i * 3 + 1] = P.z + rig.speed * t; A[i * 3 + 2] = 0; } }); };
    rig.root.rotation.set(0, 0, 0); for (let n = 90; n > 0; n--) { P.set(0, 0, -s.gap - n * dt * s.speed); rig.update(dt); rig.root.updateMatrixWorld(true); }
    const c = new Climb(e, build(rig)), pics: string[] = [], log: any[] = []; let on: Climb | null = c, fall = 0; rig.loose = true; rig.stepping = false;
    for (let n = 0; n < (c.dur + 0.5) * 60; n++) {
      const t = n * dt; if (n > 0) { c.t += dt / c.dur; if (c.t < 1) c.at(Math.min(1, c.t), P); else { rig.loose = !!on; rig.stepping = true; const y = over ? far : s.h; if (P.y > y) { fall += 13.5 * dt; P.y = Math.max(y, P.y - fall * dt); } } } rig.speed *= Math.exp(-18 * dt); rig.root.updateMatrixWorld(true); if (on && !on.pose(rig, rig.root, c.t, dt)) on = null; const L = [0, 1].map((i) => ({ hand: rig.palms[i].w, foot: rig.footW[i], at: rig.root.localToWorld(rig.footT[i].clone()) })); rig.update(dt); rig.root.updateMatrixWorld(true);
      const row: any = { t: +t.toFixed(3), u: +c.t.toFixed(3) }; for (const k of ['Pelvis', 'Spine2', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0', 'L_UpperArm', 'R_UpperArm', 'L_Calf', 'R_Calf', 'L_Forearm', 'R_Forearm'] as const) row[k] = rig.bone(k, v).toArray(); row.miss = [0, 1].map((i) => (c.holds()[i] ? rig.palms[i].miss : -1)); row.off = [0, 1].map((i) => (c.holds()[2 + i] && L[i].foot > 0.95 ? rig.bone(i ? 'R_Foot' : 'L_Foot', v).distanceTo(L[i].at) : -1)); row.touch = [...c.holds()]; row.want = L.map((l) => l.at.toArray()); log.push(row);
      if (shots.some((q) => q >= t && q < t + dt - 1e-9)) { const a = view.from, m = w.set(0, over ? Math.max(0.95, s.h * 0.6) : 0.9 + s.h * 0.55, over ? 0.35 : 0.1); r.setSize(view.w, view.h); cam.aspect = view.w / view.h; cam.position.set(m.x + Math.sin(a) * view.dist, m.y + 0.25, m.z + Math.cos(a) * view.dist); cam.lookAt(m); cam.updateProjectionMatrix(); r.render(scene, cam); pics.push(r.domElement.toDataURL('image/jpeg', 0.9)); }
    }
    return { dur: c.dur, log, pics };
  },
});
document.title = 'ready';
