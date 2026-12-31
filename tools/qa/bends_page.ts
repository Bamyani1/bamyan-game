// One body without the game, single joints bent as far as a human can: how skin and clothes follow. For tools/qa/bends.mjs.
import * as THREE from 'three';
import { Assets } from '../../src/core/assets';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import { blows } from '../../src/fight/clips';
import { Rig, THUMB, character, dyed, type KeyBone } from '../../src/actors/rig';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;'; // the game's own light brings it; here no snow lies
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.shadowMap.enabled = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
shadePass(r);
document.body.append(r.domElement);
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(24, 1, 0.02, 50),
  sun = new THREE.DirectionalLight(0xfff0dc, 6);
scene.background = new THREE.Color(0xa9b4bc);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0006;
Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 1, far: 12 });
scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfdcec, 0x9a8a74, 4));
const g = { scene, camera: cam, assets: new Assets(), engine: { adopt() {}, adoptMaterial() {} } } as unknown as Game;
type Turn = [string, 'x' | 'y' | 'z' | 'along', number];
/** x: to his left, y: up, z: before him; `along`: about its own length. Degrees, one after the other. */
const POSES: Record<string, { at: KeyBone; from: [number, number, number]; far: number; low?: number; does: Turn[]; clip?: string }> = {
  rest: { at: 'L_Forearm', from: [0.5, 0.15, 1], far: 3.4, does: [] },
  elbow: { at: 'L_Forearm', from: [1, 0.1, 0.35], far: 1.5, does: [['L_Forearm', 'x', -130]] },
  elbow_in: { at: 'L_Forearm', from: [-0.5, 0.3, 1], far: 1.5, does: [['L_UpperArm', 'z', 35], ['L_Forearm', 'x', -110]] },
  wrist_out: { at: 'L_Hand', from: [0.6, 0.9, 0.5], far: 1.3, does: [['L_Forearm', 'x', -90], ['L_Hand', 'along', 85]] },
  wrist_in: { at: 'L_Hand', from: [0.6, 0.9, 0.5], far: 1.3, does: [['L_Forearm', 'x', -90], ['L_Hand', 'along', -85]] },
  wrist_bent: { at: 'L_Hand', from: [1, 0.2, 0.1], far: 1.1, does: [['L_Forearm', 'x', -90], ['L_Hand', 'x', -65]] },
  arm_side: { at: 'L_UpperArm', from: [0.35, 0.25, 1], far: 1.7, does: [['L_Clavicle', 'z', 18], ['L_UpperArm', 'z', 70]] },
  arm_side_back: { at: 'L_UpperArm', from: [0.35, 0.45, -1], far: 1.7, does: [['L_Clavicle', 'z', 18], ['L_UpperArm', 'z', 70]] },
  arm_up: { at: 'L_UpperArm', from: [0.5, 0.1, 1], far: 1.8, does: [['L_Clavicle', 'z', 32], ['L_UpperArm', 'z', 130]] },
  arm_fore: { at: 'L_UpperArm', from: [1, 0.35, 0.3], far: 1.7, does: [['L_Clavicle', 'y', -8], ['L_UpperArm', 'x', -92]] },
  arm_across: { at: 'L_UpperArm', from: [0.5, 0.5, 1], far: 1.7, does: [['L_Clavicle', 'y', -14], ['L_UpperArm', 'x', -85], ['L_UpperArm', 'y', -45]] },
  arm_across_near: { at: 'L_UpperArm', from: [0.7, 0.9, 1], far: 0.8, does: [['L_Clavicle', 'y', -14], ['L_UpperArm', 'x', -85], ['L_UpperArm', 'y', -45]] },
  arm_turned: { at: 'L_UpperArm', from: [1, 0.2, 0.5], far: 1.8, does: [['L_UpperArm', 'along', 80]] },
  knee: { at: 'L_Calf', from: [1, 0.15, 0.4], far: 2.4, does: [['L_Thigh', 'x', -70], ['L_Calf', 'x', 125]] },
  knee_front: { at: 'L_Calf', from: [0.3, 0.3, 1], far: 2.4, does: [['L_Thigh', 'x', -70], ['L_Calf', 'x', 100]] },
  hip: { at: 'L_Thigh', from: [1, 0.3, 0.6], far: 2.6, does: [['L_Thigh', 'x', -95], ['R_Thigh', 'x', -95], ['L_Calf', 'x', 90], ['R_Calf', 'x', 90]] },
  hip_back: { at: 'L_Thigh', from: [0.7, 0.2, -1], far: 2.6, does: [['L_Thigh', 'x', -95], ['R_Thigh', 'x', -95], ['L_Calf', 'x', 90], ['R_Calf', 'x', 90]] },
  ankle: { at: 'L_Foot', from: [1, 0.3, 0.4], far: 1.5, does: [['L_Foot', 'x', 40]] },
  neck: { at: 'Neck', from: [0.2, 0.05, 1], far: 1.7, does: [['Head', 'y', 65]] },
  fist: { at: 'L_Hand', from: [0.2, 0.35, 1], far: 0.6, does: [], clip: 'b_ready' },
  fist_low: { at: 'L_Hand', from: [0.5, -1, 0.5], far: 0.6, does: [], clip: 'b_ready' },
  fist_back: { at: 'L_Hand', from: [-1, 0.2, 0.1], far: 0.6, does: [], clip: 'b_ready' },
};
let rig: Rig,
  now: Turn[] = [];
const q = new THREE.Quaternion(),
  s = new THREE.Quaternion(),
  a = new THREE.Vector3(),
  b = new THREE.Vector3();
/** Turns one bone and all that hangs on it. */
function turn([k, about, deg]: Turn) {
  const { mp, mq } = rig,
    B = rig.def.bones,
    i = B.findIndex((x) => x.name.replace(/^Bip01_/, '') === k),
    kin = new Set([i]);
  if (i < 0) throw new Error('no bone ' + k);
  B.forEach((x, n) => kin.has(x.parent) && kin.add(n));
  for (let n = 0; n < B.length; n++) if (kin.has(B[n].parent)) kin.add(n);
  a.fromArray(mp, i * 3);
  if (about === 'along') {
    const c = B.findIndex((x) => x.parent === i && /Forearm|Hand|Finger2|Foot|Calf/.test(x.name));
    b.fromArray(mp, c * 3).sub(a).normalize();
  } else b.set(+(about === 'x'), +(about === 'y'), +(about === 'z'));
  q.setFromAxisAngle(b, (deg * Math.PI) / 180);
  for (const n of kin) {
    b.fromArray(mp, n * 3).sub(a).applyQuaternion(q).add(a).toArray(mp, n * 3);
    s.fromArray(mq, n * 4).premultiply(q).toArray(mq, n * 4);
  }
}
const rod = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0x3a5a90, transparent: true, opacity: 0.35, depthWrite: false }));
rod.visible = rod.castShadow = false;
scene.add(rod);
Object.assign(window, {
  THUMB,
  /** The left hand before him, closed so far, round a rod of this radius (0: none), seen from there. */
  __hand(grip: number, radius: number, from: [number, number, number], w: number, h: number) {
    const P = rig.palms[0];
    now = [];
    rig.stop(undefined, 0.01);
    void rig.play('idle', { fade: 0.01, from: 0.1, speed: 0, hold: true, loop: false });
    P.p.set(0.24, 1.2, 0.42);
    P.f.set(0, 0, 1);
    P.n.set(-1, 0, 0);
    P.grip = grip;
    P.w = P.dir = 1;
    for (let i = 0; i < 4; i++) rig.update(1 / 30);
    rig.root.updateMatrixWorld(true);
    rod.visible = radius > 0;
    rod.scale.set(radius, 1, radius);
    rod.position.copy(P.p).addScaledVector(P.n, Math.max(0, radius - 0.012));
    a.copy(P.p);
    a.z += 0.02;
    a.x -= 0.02;
    r.setSize(w, h);
    cam.aspect = w / h;
    cam.position.set(...from).setLength(0.42).add(a);
    cam.lookAt(a);
    cam.updateProjectionMatrix();
    sun.target.position.copy(a);
    sun.position.copy(cam.position).add(b.set(1, 3, 1));
    r.render(scene, cam);
    P.w = P.dir = 0;
    rod.visible = false;
    return r.domElement.toDataURL('image/jpeg', 0.9);
  },
  poses: Object.keys(POSES),
  /** plain: blended as three.js does it, to compare */ async __load(model: string, plain: boolean) {
    const { def, lib } = await character(g, model);
    await blows(g, lib, def.bones);
    if (rig) scene.remove(rig.root);
    if (plain) for (const m of def.meshes) for (let i = 0, p = m.geo.attributes.aPivot; i < p.count; i++) p.setW(i, 1);
    rig = new Rig(def, lib);
    rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.3 }));
    scene.add(rig.root);
    rig.steps = null;
    rig.heading = null;
    rig.limp = () => now.forEach(turn);
    (window as unknown as { rig: Rig }).rig = rig;
    return def.meshes.map((m) => [(m.mat as THREE.Material).name, m.geo.attributes.position.count, m.joints.length]);
  },
  __shot(name: string, w: number, h: number, plain: boolean) {
    const P = POSES[name];
    now = P.does;
    rig.stop(undefined, 0.01);
    void rig.play(P.clip ?? 'idle', { fade: 0.01, from: 0.1, speed: 0, hold: true, loop: false });
    for (let i = 0; i < 4; i++) rig.update(1 / 30);
    rig.root.updateMatrixWorld(true);
    rig.bone(P.at, a);
    scene.overrideMaterial = null;
    r.setSize(w, h);
    cam.aspect = w / h;
    cam.position.set(...P.from).setLength(P.far).add(a);
    cam.lookAt(a);
    cam.updateProjectionMatrix();
    sun.target.position.copy(a);
    sun.position.set(2.6, 3.2, 3.4).add(a);
    for (const m of [...rig.full, ...rig.low]) (m.material as THREE.MeshStandardMaterial).wireframe = plain;
    r.render(scene, cam);
    return r.domElement.toDataURL('image/jpeg', 0.9);
  },
});
document.title = 'ready';
