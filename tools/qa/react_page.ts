// Somebody is pushed, bumped into or loses her step on a plain ground, without the game: loads in seconds.
import * as THREE from 'three';
import { CAST, type Who } from '../../src/actors/cast';
import { apparel } from '../../src/actors/person';
import { Rig, character, dyed } from '../../src/actors/rig';
import { Sets } from '../../src/actors/sets';
import { Steps, ease, steps, turn } from '../../src/actors/steps';
import { aj } from '../../src/ajian/aj';
import { Assets } from '../../src/core/assets';
import { Boxer } from '../../src/fight/boxer';
import { shadePass } from '../../src/core/shade';
import type { Game } from '../../src/core/types';
import { theirs } from './theirs';

THREE.ShaderChunk.common += '\nuniform vec4 uGSnow;';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.shadowMap.enabled = true;
r.toneMapping = THREE.ACESFilmicToneMapping;
shadePass(r);
document.body.append(r.domElement);
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200),
  sun = new THREE.DirectionalLight(0xfff0dc, 3.4);
scene.background = new THREE.Color(0xa9bccb);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 });
scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfd4ea, 0x8a7558, 1.1), new THREE.GridHelper(40, 80, 0x554433, 0x77664f).translateY(0.002));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa38d6d, roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);
const g = { scene, camera: cam, assets: new Assets(), on: () => () => {}, player: {}, time: 1e3, physics: { raycast: (o: THREE.Vector3) => ({ dist: o.y }) }, engine: { adopt() {}, adoptMaterial() {}, view: { only() {} } } } as unknown as Game;
let rig: Rig, T: Steps, store: ConstructorParameters<typeof Sets>[0];
const v3 = new THREE.Vector3(),
  PARTS = ['L_Toe0', 'R_Toe0', 'L_Hand', 'R_Hand', 'Head', 'Pelvis', 'L_Foot', 'R_Foot'] as const;
function shoot(x: number, z: number, a: number, w: number, h: number) {
  r.setSize(w, h);
  cam.aspect = w / h;
  cam.position.set(x + Math.sin(a) * 4.6, 1.25, z + Math.cos(a) * 4.6);
  cam.lookAt(x, 0.85, z);
  cam.updateProjectionMatrix();
  sun.position.set(x + 4, 7, z + 5);
  sun.target.position.set(x, 0, z);
  r.render(scene, cam);
  return r.domElement.toDataURL('image/jpeg', 0.85);
}
interface Case {
  /** speed of the push, m/s, and its direction in degrees to the right of ahead */ v: number;
  to: number;
  /** how it dies away: 6.5 she, 5.5 people */ die?: number;
  /** m/s she runs at */ run?: number;
  kind?: 'shove' | 'bump' | 'blast';
  /** after so many seconds she walks away */ walk?: number;
  /** her fists are up */ fists?: boolean;
  trip?: 'land' | 'bump' | 'slope';
  secs?: number;
  /** crouched, and so long he waits */ knee?: number;
}
Object.assign(window, {
  async __load(model: string) {
    await theirs(g);
    await aj.ready;
    const who = CAST[model as Who]?.is,
      [{ def, lib }, s] = await Promise.all([character(g, who?.m ?? model), steps(g)]);
    store = s!;
    rig?.dispose();
    rig = new Rig(def, lib);
    if (who) {
      apparel(rig, model, who);
      if (who.build) rig.root.scale.set(who.build[1], who.build[0], who.build[1]);
    } else rig.setMaterial((m) => dyed(m, 'hero', { age: 0.15, stubble: 0.35, dust: 0.5 }));
    scene.add(rig.root);
    (window as never as { rig: Rig }).rig = rig;
  },
  /** One push. Gives back where hands, feet and head are in each picture, and pictures from `from` (radians round her). */
  __react(q: Case, shots: number[], view: { w: number; h: number; from: number }) {
    const P = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, yaw: 0, w: 0, kx: 0, kz: 0 },
      dt = 1 / 60,
      o = [0, 0, 0],
      t2 = [0, 0],
      log: number[][] = [],
      pics: string[] = [],
      die = q.die ?? 6.5,
      at = q.run ? 1.5 : 0.5,
      who = {};
    (g as { time: number }).time += 400;
    let did = false,
      want = 0;
    rig.stop(undefined, 0.01);
    rig.steps = T = new Sets(store);
    rig.heading = 0;
    rig.loose = false;
    const box = new Boxer(rig);
    if (q.fists) box.guard(0.01);
    rig.fight = q.fists ? 1 : 0;
    rig.foresee = (A) =>
      Steps.times.forEach((t, i) => {
        ease(P.vz, P.az, want, 0.17, t, o);
        A[i * 3] = P.x;
        A[i * 3 + 1] = P.z + o[0];
        turn(P.yaw, P.w, 0, 0.16, t, t2);
        A[i * 3 + 2] = t2[0];
      });
    for (let n = -30; n < ((q.secs ?? 2.6) + at) * 60; n++) {
      const t = n * dt;
      want = t < 0 ? 0 : q.run ? q.run * (did && q.trip ? 0.8 : 1) : q.walk && t > at + q.walk ? 1.4 : 0;
      if (q.knee) {
        if (n === -30) T.duck(true);
        rig.crouch = 0;
        if (t < at + q.knee || rig.limp) aj.knee?.(who, rig, dt, t < at + q.knee);
      }
      if (!did && !q.knee && t >= at) {
        const a = (-q.to * Math.PI) / 180,
          d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
        did = true;
        P.kx = d.x * q.v;
        P.kz = d.z * q.v;
        if (!q.trip) void rig.play('hit', { upper: true, speed: 1.2, fade: 0.06 });
        const ok = q.trip ? aj.trip?.(who, rig, q.trip, q.run ?? 0) : aj.react?.(who, rig, q.kind ?? 'shove', d, q.v);
        console.log(JSON.stringify(q), 'answered', ok);
      }
      ease(P.vz, P.az, want, 0.17, dt, o);
      P.z += o[0] + P.kz * dt;
      P.x += P.kx * dt;
      P.vz = o[1];
      P.az = o[2];
      P.kx *= Math.exp(-die * dt);
      P.kz *= Math.exp(-die * dt);
      rig.root.position.set(P.x, 0, P.z);
      rig.root.rotation.y = P.yaw;
      rig.speed = Math.abs(P.vz);
      box.step(!!q.fists, !!q.fists, dt);
      if (q.fists && did && !rig.playing('b_ready') && !rig.playing('hit')) box.guard();
      rig.update(dt);
      rig.root.updateMatrixWorld(true);
      log.push([t - at, P.x, P.z, ...PARTS.flatMap((b) => (rig.bone(b, v3), [v3.x, v3.y, v3.z]))]);
      if (shots.some((s) => Math.round((s + at) * 60) === n)) pics.push(shoot(q.run ? P.x : 0, q.run ? P.z : 0, view.from, view.w, view.h));
    }
    return { log, pics };
  },
});
document.title = 'ready';
