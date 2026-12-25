// One person on a plain ground with the signs of life of actors/alive.ts: breath, cold, a start, faces. Loads in seconds.
import './steps_page';
import type { Rig } from '../../src/actors/rig';
import { Mien } from '../../src/actors/alive';
import { Words, sign } from '../../src/actors/mind';

type View = { a: number; dist: number; up: number; w: number; h: number; mid: number; bone?: 'Head' | 'Spine2' };
import * as THREE from 'three';
const hv = new THREE.Vector3();
/** A view that names a bone looks at that bone, `mid` and `up` above it. */
const shot = (V: View & { bone?: 'Head' | 'Spine2' }) => { const y = V.bone ? W.rig.bone(V.bone, hv).y : 0; return W.__near(V.a, V.dist, V.up + y, V.w, V.h, V.mid + y); };
const W = window as unknown as { rig: Rig; T: unknown; __near(a: number, dist: number, up: number, w: number, h: number, mid: number): string };
/** What happens in each scene, frame by frame: t seconds, dt. */
const SCENES: Record<string, { secs: number; each(t: number, dt: number, r: Rig): void }> = {
  rest: { secs: 12, each() {} },
  /** out of breath after a sprint, getting it back */
  pant: { secs: 16, each(t, dt, r) { const v = r.vital; v.air = t < 1 ? 1 : v.air * Math.exp(-dt / 9); v.spent = Math.max(0, Math.min(1, (v.air - 0.55) / 0.25)); } },
  cold: { secs: 8, each(_t, _dt, r) { r.vital.cold = 1; } },
  start: { secs: 3, each(t, dt, r) { if (t >= 0.5 && t < 0.5 + dt) r.vital.startle(1, 0.3, 1); } },
  hurt: { secs: 5, each(t, dt, r) { const v = r.vital; if (t >= 0.5 && t < 0.5 + dt) v.pain = 1; v.pain *= Math.exp(-dt / 1.6); } },
  /** hands that say something: on the heart, on the hips, on the hurt side, rubbed and blown into */
  heart: { secs: 3, each(t, _dt, r) { const w = env(t, 0.4, 1.9); sign(r, 1, w, t - 0.4); r.vital.bow = 0.1 * w; r.vital.nod = 0.16 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.7) / 0.6))) ** 2; } },
  /** he answers a greeting from his left: chest and head turn, the hand goes to the heart, a nod */
  hail: { secs: 3, each(t, _dt, r) { const w = env(t, 0.4, 1.9), a = env(t, 0.15, 2.3); sign(r, 1, w, t - 0.4); r.vital.turn = 0.33 * a; r.lookYaw = 0.45 * a; r.vital.bow = 0.1 * w; r.vital.nod = 0.16 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.7) / 0.6))) ** 2; r.smile = 0.32 + 0.43 * a; } },
  /** he raises a hand to somebody while he goes on */
  wave: { secs: 2.5, each(t, _dt, r) { const w = env(t, 0.3, 1.3), a = env(t, 0.15, 1.7); sign(r, 2, w, t - 0.3); r.vital.turn = 0.25 * a; r.lookYaw = 0.5 * a; r.smile = 0.32 + 0.43 * a; } },
  hips: { secs: 4, each(t, _dt, r) { r.vital.air = 0.6; sign(r, 3, env(t, 0.3, 3), t); } },
  side: { secs: 4, each(t, _dt, r) { const w = env(t, 0.3, 3); r.vital.pain = 0.5 * w; r.vital.bow = 0.13 * w; sign(r, 4, w, t); } },
  rub: { secs: 4.5, each(t, _dt, r) { r.vital.cold = 0.8; const w = env(t, 0.3, 3.8), u = t - 0.3, b = sm((u - 1.7) / 0.5) * (1 - sm((u - 3.1) / 0.4)) * w; sign(r, 5, w, u); r.vital.say.round = b * 0.85; r.vital.say.open = b * 0.2; } },
  /** a line of Dari, letter by letter */
  words: { secs: 5, each(t, dt, r) { const l = { text: 'Peace, uncle. Is the bread fresh today?', dari: 'سلام کاکا. نان امروز تازه است؟', t }; r.talk = said.step(l, 4.6, dt) ? 1 : 0; r.words = said.mouth; } },
};
const said = new Words(), sm = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, env = (t: number, a: number, b: number) => sm((t - a) / 0.3) * (1 - sm((t - b) / 0.4));
const FACES: [string, Partial<Mien> & { smile?: number; pain?: number; effort?: number; fear?: number; heed?: number; cold?: number; air?: number }][] = [
  ['rest', {}], ['smile', { smile: 0.55 }], ['big smile', { smile: 1 }], ['pain', { pain: 1 }], ['effort', { effort: 1 }], ['fear', { fear: 1 }], ['heed', { heed: 1 }], ['cold', { cold: 1 }], ['panting', { air: 1 }],
  ['up', { up: 1 }], ['knit', { knit: 1 }], ['down', { down: 1 }], ['squint', { squint: 1 }], ['wide', { wide: 1 }], ['open', { open: 1 }], ['spread', { spread: 1 }], ['round', { round: 1 }], ['press', { press: 1 }], ['sneer', { sneer: 1 }], ['sad', { sad: 1 }], ['bite', { bite: 1 }],
];
function stand(r: Rig) { r.steps = W.T as Rig['steps']; r.heading = 0; r.loose = false; r.foresee = (A) => A.fill(0); r.root.position.set(0, 0, 0); r.root.rotation.y = 0; r.smile = 0.42; const v = r.vital; v.auto = false; v.air = v.cold = v.pain = v.effort = v.fear = v.heed = v.squint = v.spent = v.nod = v.tilt = v.bow = v.turn = 0; v.say.clear(); r.talk = 0; r.palms[0].w = r.palms[1].w = 0; }
Object.assign(window, {
  __vital: {
    names: Object.keys(SCENES), secs: (n: string) => SCENES[n]?.secs ?? 0,
    /** Plays a scene at 60 steps a second and takes a picture at each of `shots` (seconds), from each view. */
    run(name: string, shots: number[], views: View[]) {
      const r = W.rig, s = SCENES[name], dt = 1 / 60, pics: string[][] = views.map(() => []), log: number[][] = []; stand(r); for (let i = 0; i < 60; i++) r.update(dt);
      for (let n = 0; n < s.secs * 60; n++) { const t = n * dt; s.each(t, dt, r); r.update(dt); r.root.updateMatrixWorld(true); const v = r.vital; const mm = (k: 'L_UpperArm' | 'Head' | 'L_Hand' | 'Spine2') => { r.local(k, hv); return [Math.round(hv.x * 1000), Math.round(hv.y * 1000), Math.round(hv.z * 1000)]; }; log.push([+t.toFixed(3), +v.air.toFixed(3), +v.chest.toFixed(3), +v.drawing, ...mm('L_UpperArm'), ...mm('Head'), ...mm('L_Hand')]);
        if (shots.some((x) => x >= t && x < t + dt - 1e-9)) views.forEach((V, k) => pics[k].push(shot(V))); }
      return { pics, log };
    },
    /** Milliseconds per frame: the whole pose of one near body, and of that the signs of life alone (breath, bends, face). */
    cost(n = 4000) {
      const r = W.rig, dt = 1 / 60, v = r.vital, live = (r as unknown as { live(dt: number): void }), none = () => undefined; stand(r); v.air = 0.6; v.cold = 0.5; for (let i = 0; i < 200; i++) r.update(dt);
      let t = performance.now(); for (let i = 0; i < n; i++) r.update(dt); const all = (performance.now() - t) / n;
      t = performance.now(); for (let i = 0; i < n * 5; i++) { v.step(dt, 0); v.bend(none, none); } const vital = (performance.now() - t) / (n * 5);
      t = performance.now(); for (let i = 0; i < n * 5; i++) live.live(dt); const face = (performance.now() - t) / (n * 5);
      return { all: +all.toFixed(4), vital: +vital.toFixed(4), face: +face.toFixed(4) };
    },
    /** One picture of each face. */
    faces(V: View) {
      const r = W.rig, dt = 1 / 60, pics: string[] = [];
      for (const [, f] of FACES) { stand(r); const v = r.vital; r.smile = f.smile ?? 0; for (const k of ['pain', 'effort', 'fear', 'heed', 'cold', 'air'] as const) v[k] = f[k] ?? 0; for (const k of Object.keys(v.say) as (keyof Mien)[]) if (typeof v.say[k] === 'number') (v.say[k] as number) = (f as Record<string, number>)[k] ?? 0;
        (r as unknown as { bk: number }).bk = 9; for (let i = 0; i < 40; i++) { (r as unknown as { gz: number[] }).gz.fill(0); (r as unknown as { gz: number[] }).gz[4] = 9; r.update(dt); } r.root.updateMatrixWorld(true); pics.push(shot(V)); }
      return { pics, names: FACES.map((f) => f[0]) };
    },
  },
});
