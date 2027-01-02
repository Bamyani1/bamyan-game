// What a person file is and how it comes in: bones, meshes and clips, read once and kept.
import * as THREE from 'three';
// @ts-expect-error three ships this file without types
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { LOADS, PICKS } from './loads';
import type { Game } from '../../core/types';
import { standinDef, standinClips } from '../standin';
import { Hang, hang, outward } from '../hang';
import { isBraid } from '../braid';
import { pivots, type Turns } from './pivot';
import { heroFile } from '../jan';
import { even } from '../even';
import { CLOTH } from './shade';
import { type FaceDef, prepare, tuck, slim, straight, thin, join, extra, grown, sewn, wider } from './build';
import { Rig } from '../rig';
import { BODY, readWays, type Plan, type Way } from '../ways';
import { get } from '../../core/get';
import { breath, inTurns } from '../../core/steps';
import { aj } from '../../ajian/aj';

// ---- skeleton ----

/** hips over the ground on the skeleton the clips were made for, metres */
export const HIPS = 0.864;

/** One clip resampled to 30 fps. q: frames x bones x 4 (local), p: frames x 3 (offset of the hip bone from rest). */
export interface Clip {
  name: string;
  dur: number;
  n: number;
  loop: boolean;
  q: Float32Array;
  p: Float32Array;
  /** natural ground speed, m/s */ speed: number;
  /** gait cycles in the clip */ cycles: number;
  /** cycle phase where the left foot is furthest forward */ phase: number;
}
export interface BoneDef {
  name: string;
  parent: number;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}
export interface Cloth {
  geo: THREE.BufferGeometry;
  mid?: THREE.BufferGeometry;
}
export interface MeshDef {
  geo: THREE.BufferGeometry;
  /** the same points with fewer triangles, for people a few steps away and for shadows */ mid?: THREE.BufferGeometry;
  /** a jacket: what is left to draw of the body under it */ under?: { geo: THREE.BufferGeometry; mid?: THREE.BufferGeometry };
  mat: THREE.Material | THREE.Material[];
  joints: number[];
  inv: THREE.Matrix4[];
  /** the first part with the same joints: all of these move with one skeleton */ skin?: MeshDef;
  /** first three rows of `inv` */ flat?: Float32Array;
  /** how `inv` turns, four numbers a joint */ spun?: Float32Array;
  /** what its points turn about, see pivot.ts */ turns?: Turns;
}
/** Everything needed to make copies of a character without cloning a scene graph. */
export interface CharDef {
  /** sewn clothes have no shirt under the waistcoat: a man with a whole one, from whom his winter jacket is cut */ whole?: () => Promise<CharDef>;
  bones: BoneDef[];
  /** parts of bone chains, by first and last bone */ chains?: Map<number, Int16Array>;
  meshes: MeshDef[];
  low: MeshDef[];
  /** one body that casts the shadow of all solid parts, full and low */ shade?: [THREE.BufferGeometry | null, THREE.BufferGeometry | null];
  base: THREE.Matrix4;
  height: number;
  /** longer legs than those of the clips, see Rig.tall */ tall?: number;
  face?: FaceDef;
  /** the skirts over crossed legs (1) and over bent knees (2) */ laps?: (THREE.BufferGeometry | undefined)[];
  /** how wide the body is along each bone, three numbers a bone */ girth?: Float32Array;
  /** the bones as plain numbers */ flat?: { parent: Int16Array; pos: Float32Array };
}

export const FPS = 30;
export const CLIPS =
  'idle idle_look walk run sprint jump_start fall land crouch_idle crouch_walk punch_l punch_r kick block hit knockdown getup drive ride sit_ground sit_chair talk_a talk_b wave point carry_idle carry_walk pickup photo cheer scared_run work_dig'.split(
    ' ',
  );
const LOOPS = new Set(
  'idle idle_look walk run sprint fall crouch_idle crouch_walk block drive ride sit_ground sit_ground_b sit_ground_c sit_ground_d sit_ground_w sit_chair sit_chair_b talk_a talk_b carry_idle carry_walk photo scared_run work_dig walk_b walk_old walk_f walk_f2 walk_fast idle_b idle_c idle_wait idle_f idle_f2 talk_c talk_d talk_e talk_f talk_f2 listen_a listen_b listen_f squat squat_talk'.split(
    ' ',
  ),
);
const NEAREST: Record<string, string> = {
  squat: 'sit_ground',
  sit_ground_b: 'sit_ground',
  sit_ground_c: 'sit_ground',
  sit_ground_d: 'sit_ground',
  sit_ground_w: 'sit_ground',
  sit_chair_b: 'sit_chair',
  squat_talk: 'squat',
  idle_look: 'idle',
  sprint: 'run',
  run: 'walk',
  scared_run: 'sprint',
  crouch_walk: 'walk',
  crouch_idle: 'idle',
  carry_walk: 'walk',
  carry_idle: 'idle',
  punch_r: 'punch_l',
  kick: 'punch_r',
  ride: 'drive',
  drive: 'sit_chair',
  sit_chair: 'sit_ground',
  talk_b: 'talk_a',
  talk_a: 'idle',
  point: 'wave',
  wave: 'talk_a',
  cheer: 'wave',
  pickup: 'land',
  work_dig: 'pickup',
  getup: 'land',
  knockdown: 'hit',
  hit: 'land',
  land: 'idle',
  fall: 'jump_start',
  jump_start: 'idle',
  block: 'idle',
  photo: 'idle',
  walk_b: 'walk',
  walk_old: 'walk',
  walk_f: 'walk',
  walk_f2: 'walk',
  walk_fast: 'walk',
  idle_b: 'idle',
  idle_c: 'idle',
  idle_wait: 'idle',
  idle_f: 'idle',
  idle_f2: 'idle',
  talk_c: 'talk_a',
  talk_d: 'talk_b',
  talk_e: 'talk_a',
  talk_f: 'talk_a',
  talk_f2: 'talk_b',
  listen_a: 'idle',
  listen_b: 'idle',
  listen_f: 'idle',
  nod: 'idle',
  nod_b: 'idle',
  laugh: 'talk_a',
  laugh_f: 'talk_a',
  shrug: 'idle',
  dust_off: 'idle',
  scratch: 'idle',
};
const GAIT: Record<string, number> = {
  walk: 1.45,
  run: 3.4,
  sprint: 5.6,
  crouch_walk: 1.1,
  carry_walk: 1.2,
  scared_run: 4.6,
  walk_b: 1.35,
  walk_old: 0.79,
  walk_f: 1.28,
  walk_f2: 0.86,
  walk_fast: 1.44,
};

/** Clips baked for one skeleton layout. */
export class Library {
  idx = new Map<string, number>();
  clips = new Map<string, Clip>();
  /** into vehicles and out of them */ ways = new Map<string, Way>();
  upper: Float32Array;
  /** arms and hands only */ arms: Float32Array;
  /** the arms, and his back a little: a load before his chest */ laden: Float32Array;
  /** height of the ankle over a foot flat on the ground, as measured from the walk */ ankle = 0.1;
  private said = new Set<string>();
  constructor(
    public names: string[],
    public hip: number,
  ) {
    names.forEach((n, i) => this.idx.set(n, i));
    this.arms = Float32Array.from(names, (n) => (/Arm|Forearm|Hand|Finger/.test(n) ? 1 : /Clavicle/.test(n) ? 0.5 : 0));
    this.laden = this.arms.map((w, i) => (w > 0 ? 1 : /Spine[12]/.test(names[i]) ? 0.5 : /Neck|Head/.test(names[i]) ? 0.3 : 0));
    this.upper = Float32Array.from(names, (n) =>
      /Clavicle|Arm|Forearm|Hand|Finger/.test(n) ? 1 : /Neck|Head/.test(n) ? 0.7 : /Spine2/.test(n) ? 0.85 : /Spine1/.test(n) ? 0.55 : 0,
    );
  }
  get(name: string): Clip {
    const theirs = aj.clip?.(name, this);
    if (theirs) return theirs;
    let n = name;
    for (let i = 0; i < 8; i++) {
      const c = this.clips.get(n);
      if (c) return c;
      n = NEAREST[n] ?? 'idle';
      if (!this.said.has(name)) {
        this.said.add(name);
        console.info('clip missing', name, '->', n);
      }
    }
    return this.clips.values().next().value!;
  }
}
/** Small recordings, one after the other: frames, bones, then the turns of the bones and the way of the hips. Written by tools/characters/getup.py and settle.py. */
export function readClips(lib: Library, data: ArrayBuffer, names: string[]) {
  const D = new Int16Array(data),
    B = lib.names.length,
    idle = lib.get('idle').q,
    to = BODY.map((k) => lib.names.findIndex((x) => x.replace(/^Bip01[_ ]/, '') === k));
  if (to.includes(-1)) return 0;
  let o = 0;
  for (const name of names) {
    const n = D[o++];
    if (D[o++] !== BODY.length) return 0;
    const q = new Float32Array(n * B * 4),
      p = new Float32Array(n * 3);
    for (let f = 0; f < n; f++) {
      q.set(idle.subarray(0, B * 4), f * B * 4);
      for (const b of to) for (let k = 0; k < 4; k++) q[(f * B + b) * 4 + k] = D[o++] / 32767;
      for (let k = 0; k < 3; k++) p[f * 3 + k] = D[o++] / 1e4;
    }
    lib.clips.set(name, { name, dur: (n - 1) / FPS, n, loop: false, q, p, speed: 0, cycles: 1, phase: 0 });
  }
  return o;
}
/** Down to the ground, up from it, down on a seat behind him, up from it. */ export const SETTLE = ['to_ground', 'from_ground', 'to_chair', 'from_chair'];
/** Reads bones and meshes out of a loaded glb. */
/** In pieces, `breath()` between them: several people are read while the menu is up, and one now and then while somebody plays. */
async function readDef(scene: THREE.Object3D, low?: THREE.Object3D | null): Promise<CharDef | null> {
  // a file with clips only has no skin, so its joints load as plain nodes
  let skinned = false;
  scene.traverse((o) => {
    if ((o as THREE.Bone).isBone) skinned = true;
  });
  const joint = (o: THREE.Object3D) => (skinned ? (o as THREE.Bone).isBone : /^Bip01/.test(o.name));
  scene.updateMatrixWorld(true);
  const bones: BoneDef[] = [],
    ids = new Map<THREE.Object3D, number>();
  let base = new THREE.Matrix4(),
    first = true;
  const all: THREE.Object3D[] = [];
  scene.traverse((o) => joint(o) && all.push(o));
  /* what no recording moves comes last */ all.sort((a, b) => +isBraid(a.name) - +isBraid(b.name));
  all.forEach((o) => {
    const p = o.parent && ids.has(o.parent) ? ids.get(o.parent)! : -1;
    if (p < 0 && first && o.parent) {
      base = o.parent.matrixWorld.clone();
      first = false;
    }
    ids.set(o, bones.length);
    bones.push({ name: o.name, parent: p, pos: o.position.clone(), quat: o.quaternion.clone() });
  });
  if (!bones.length) return null;
  const by = new Map(bones.map((b, i) => [b.name, i]));
  const read = (root: THREE.Object3D) => {
    const r: MeshDef[] = [];
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      if (m.isSkinnedMesh) {
        const j = m.skeleton.bones.map((b) => by.get(b.name) ?? 0);
        r.push({ geo: m.geometry, mat: m.material, joints: j, inv: m.skeleton.boneInverses });
        return;
      }
      // rigid part under a bone: give it a one-bone skin
      let p: THREE.Object3D | null = m.parent;
      while (p && !by.has(p.name)) p = p.parent;
      if (!p) return;
      const n = m.geometry.attributes.position.count,
        w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) w[i * 4] = 1;
      const geo = m.geometry.clone();
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
      r.push({ geo, mat: m.material, joints: [by.get(p.name)!], inv: [p.matrixWorld.clone().invert().multiply(m.matrixWorld)] });
    });
    return r;
  };
  await breath();
  const meshes = read(scene),
    far = low ? read(low) : [];
  await breath();
  await inTurns(tuck(meshes, bones));
  await inTurns(tuck(far, bones));
  await breath();
  slim(meshes, bones);
  await breath();
  slim(far, bones);
  await breath();
  const world = new Map<string, THREE.Matrix4>();
  scene.traverse((o) => {
    if (by.has(o.name)) world.set(o.name, o.matrixWorld);
  });
  const face = prepare(bones, meshes, far, world),
    box = new THREE.Box3().setFromObject(scene);
  if (skinned) {
    await breath();
    for (const m of [...meshes, ...far]) if (/_cowl/.test(([m.mat].flat()[0] as THREE.Material).name) && !sewn(m)) outward(m.geo);
    hang(bones, meshes, world, CLOTH);
    for (const m of meshes) {
      await breath();
      thin(m);
    }
    for (const m of far) {
      await breath();
      thin(m, 0.55);
    }
    /* the far version: under 1500 */ for (const m of [...meshes, ...far])
      for (const g of [m.geo, m.mid])
        if (g?.attributes.aBd) {
          await breath();
          even(g, /_body/.test(([m.mat].flat()[0] as THREE.Material).name));
        }
    await breath();
    pivots(bones, meshes, far, world);
  }
  return { bones, meshes, low: far, base, height: Math.min(2, Math.max(1.1, box.max.y || 1.75)), face };
}

async function bake(anims: THREE.AnimationClip[], def: CharDef, speeds: (n: string) => number | undefined): Promise<Library> {
  // the hip is the bone whose position moves the most
  const move = new Map<string, number>();
  for (const a of anims)
    for (const t of a.tracks)
      if (t.name.endsWith('.position')) {
        let lo = 1e9,
          hi = -1e9;
        for (let i = 1; i < t.values.length; i += 3) {
          lo = Math.min(lo, t.values[i]);
          hi = Math.max(hi, t.values[i]);
        }
        for (let k = 0; k < 3; k++)
          for (let i = k; i < t.values.length; i += 3) move.set(t.name, Math.max(move.get(t.name) ?? 0, Math.abs(t.values[i] - t.values[k])));
      }
  let hip = def.bones.findIndex((b) => b.parent < 0),
    best = 1e-3;
  for (const [k, v] of move)
    if (v > best) {
      const i = def.bones.findIndex((b) => b.name + '.position' === k);
      if (i >= 0) {
        best = v;
        hip = i;
      }
    }
  const lib = new Library(
    def.bones.map((b) => b.name),
    hip,
  );
  for (const a of anims) {
    await breath();
    bakeClip(lib, def, a, speeds);
  }
  await breath();
  measureGaits(lib, def);
  return lib;
}
function bakeClip(lib: Library, def: CharDef, a: THREE.AnimationClip, speeds: (n: string) => number | undefined) {
  const hip = lib.hip,
    B = def.bones.length;
  const n = Math.max(2, Math.round(a.duration * FPS) + 1),
    q = new Float32Array(n * B * 4),
    p = new Float32Array(n * 3);
  const tr = new Map(a.tracks.map((t) => [t.name, (t as any).createInterpolant()]));
  def.bones.forEach((b, i) => {
    const it = tr.get(b.name + '.quaternion');
    for (let f = 0; f < n; f++) {
      const r = it ? it.evaluate(Math.min(a.duration, f / FPS)) : null,
        o = (f * B + i) * 4;
      if (r) {
        const l = 1 / Math.hypot(r[0], r[1], r[2], r[3]);
        for (let k = 0; k < 4; k++) q[o + k] = r[k] * l;
      } else b.quat.toArray(q, o);
    }
  });
  const pi = tr.get(def.bones[hip].name + '.position'),
    r0 = def.bones[hip].pos;
  for (let f = 0; f < n; f++) {
    const r = pi ? pi.evaluate(Math.min(a.duration, f / FPS)) : [r0.x, r0.y, r0.z];
    p[f * 3] = r[0] - r0.x;
    p[f * 3 + 1] = r[1] - r0.y;
    p[f * 3 + 2] = r[2] - r0.z;
  }
  /* another way to sit goes by the name of the first */ lib.clips.set(a.name, {
    name: a.name.replace(/^(sit_\w+)_\w$/, '$1'),
    dur: (n - 1) / FPS,
    n,
    loop: LOOPS.has(a.name),
    q,
    p,
    speed: speeds(a.name) ?? 0,
    cycles: 1,
    phase: 0,
  });
}
/** The second file of clips: it loads while the world is built and is unpacked one clip at a time, so nothing waits for it. Until then the nearest clip of the first file stands in. */
async function more(g: Game, lib: Library, def: CharDef, speeds: (n: string) => number | undefined) {
  const gl = await g.assets.model('characters/anims2.glb');
  if (!gl) return;
  for (const a of gl.animations) {
    await new Promise((r) => setTimeout(r, 12));
    bakeClip(lib, def, a, speeds);
    if (a.name in GAIT) measureGaits(lib, def, [a.name]);
  }
}

/** Finds cycle count, phase offset and natural speed of the walking clips from the feet themselves. */
export function measureGaits(lib: Library, def: CharDef, names = Object.keys(GAIT)) {
  const r = new Rig(def, lib),
    L = r.key.L_Foot,
    R = r.key.R_Foot;
  if (L < 0 || R < 0) return;
  for (const n of names) {
    const c = lib.clips.get(n);
    if (!c) continue;
    const d: number[] = [],
      lz: number[] = [],
      rz: number[] = [],
      ly: number[] = [],
      ry: number[] = [];
    for (let f = 0; f < c.n - 1; f++) {
      r.poseAt(c, f / FPS);
      lz.push(r.mp[L * 3 + 2]);
      rz.push(r.mp[R * 3 + 2]);
      ly.push(r.mp[L * 3 + 1]);
      ry.push(r.mp[R * 3 + 1]);
      d.push(lz[f] - rz[f]);
    }
    if (n === 'walk') lib.ankle = Math.min(...ly, ...ry) / r.bs;
    const amp = Math.max(...d.map(Math.abs)) * 0.4;
    let cyc = 0,
      up = d[d.length - 1] > 0;
    for (let k = 0; k < 2; k++) {
      cyc = 0;
      for (const x of d) {
        if (!up && x > amp) {
          up = true;
          cyc++;
        } else if (up && x < -amp) up = false;
      }
    }
    c.cycles = Math.max(1, cyc);
    const per = d.length / c.cycles;
    let bi = 0,
      bv = -1e9;
    for (let f = 0; f < per; f++)
      if (d[f] > bv) {
        bv = d[f];
        bi = f;
      }
    c.phase = bi / per;
    const v: number[] = [];
    for (let f = 0; f < d.length - 1; f++) {
      const s = ly[f] < ry[f] ? lz : rz;
      v.push((s[f] - s[f + 1]) * FPS);
    }
    v.sort((a, b) => a - b);
    const med = v[Math.floor(v.length * 0.55)];
    c.speed ||= med > 0.4 ? med : GAIT[n];
  }
}

const defs = new Map<string, Promise<{ def: CharDef; lib: Library }>>();
let libP: Promise<{ lib: Library; real: boolean; manifest: any }> | null = null;
/** Real clips when the files exist, otherwise procedural ones on the stand-in skeleton. */
export function library(g: Game) {
  return (libP ??= (async () => {
    let man: any = null;
    try {
      const r = await get(g.assets.base + 'characters/manifest.json');
      man = r.ok ? JSON.parse(await r.text()) : null;
    } catch {
      /* not delivered yet */
    }
    if (man) {
      const file = (n: string) =>
        get(g.assets.base + 'characters/' + n).then(
          (r) => (r.ok ? r : null),
          () => null,
        );
      const [[gl, sits], settle, cabin, plan] = await Promise.all([
        Promise.all(['anims', 'sits'].map((n) => g.assets.model(`characters/${n}.glb`))),
        file('settle.bin').then((r) => r?.arrayBuffer()),
        file('cabin.bin').then((r) => r?.arrayBuffer()),
        file('cabin.json').then((r) => r?.json()),
      ]);
      const def = gl && (await readDef(gl.scene));
      if (gl && def && gl.animations.length) {
        const m = man.animations?.clips ?? man.clips ?? man.anims ?? man.animations ?? man;
        const sp = (n: string) => {
          const e = Array.isArray(m) ? m.find((x: any) => x.name === n) : m[n];
          const s = typeof e === 'number' ? e : e?.speed;
          return typeof s === 'number' && s > 0 ? s : undefined;
        };
        const lib = await bake(gl.animations, def, sp);
        for (const a of sits?.animations ?? []) {
          await breath();
          bakeClip(lib, def, a, sp);
        }
        await breath();
        if (settle) readClips(lib, settle, [...SETTLE, ...LOADS, ...PICKS]);
        await breath();
        if (cabin && plan) {
          const names = (plan as Plan).clips.map((c) => c.name);
          readWays(lib, cabin, readClips(lib, cabin, names), plan);
        }
        if (man.animations?.extra) void more(g, lib, def, sp);
        return { lib, real: true, manifest: man };
      }
      console.error('characters: manifest found but anims.glb could not be used, showing stand-ins');
    }
    const d = standinDef('man_a');
    const lib = new Library(
      d.bones.map((b) => b.name),
      0,
    );
    for (const c of standinClips(lib.names)) lib.clips.set(c.name, { ...c, loop: LOOPS.has(c.name) });
    measureGaits(lib, d);
    return { lib, real: false, manifest: null };
  })());
}
let standLib: Library | null = null;
export function character(g: Game, model: string): Promise<{ def: CharDef; lib: Library }> {
  let p = defs.get(model);
  Hang.air ??= (g.engine.uniforms?.gWind?.value as THREE.Vector2 | undefined) ?? null;
  if (!p && model.includes('+')) {
    defs.set(
      model,
      (p = Promise.all(model.split('+').map((f) => character(g, f))).then(([h, w, ...more]) => ({
        def: more.reduce((d, m) => extra(d, m.def), join(h.def, w.def)),
        lib: h.lib,
      }))),
    );
  }
  /* 'hero:cowl' is only the scarf of that file */ if (!p && model.includes(':')) {
    const [file, part] = model.split(':');
    defs.set(
      model,
      (p = character(g, file).then(({ def, lib }) => ({
        def: { ...def, low: [], meshes: def.meshes.filter((q) => ([q.mat].flat()[0] as THREE.Material).name.endsWith('_' + part)).map(wider) },
        lib,
      }))),
    );
  }
  if (!p && model.endsWith('~')) defs.set(model, (p = character(g, model.slice(0, -1)).then(({ def, lib }) => ({ def: straight(def), lib }))));
  if (!p)
    defs.set(
      model,
      (p = (async () => {
        const L = await library(g);
        if (L.real) {
          const file = model === 'hero' ? heroFile(g.q) : model;
          const [a, b] = await Promise.all([
            g.assets.model(`characters/${file}.glb`),
            file === 'hero' || (model === 'boy' && !JSON.stringify(L.manifest).includes('boy_lod1')) ? null : g.assets.model(`characters/${file}_lod1.glb`),
          ]);
          await MeshoptSimplifier.ready;
          const def = a && (await readDef(a.scene, b?.scene));
          if (def && /^(hero|man_|elder|h_|c_(coat|chapan|plain)|looter|police)/.test(file.split('/').pop()!)) grown(def);
          if (def && file === 'jan') def.tall = def.bones.find((b) => b.name === 'Bip01_Pelvis')!.pos.y / HIPS;
          if (def?.meshes.some(sewn)) def.whole = () => character(g, 'c_plain').then((r) => r.def);
          if (def) return { def, lib: L.lib };
          if (model !== 'man_a') return character(g, 'man_a');
        }
        const def = standinDef(model);
        if (!L.real) return { def, lib: L.lib };
        if (!standLib) {
          standLib = new Library(
            def.bones.map((b) => b.name),
            0,
          );
          for (const c of standinClips(standLib.names)) standLib.clips.set(c.name, { ...c, loop: LOOPS.has(c.name) });
          measureGaits(standLib, def);
        }
        return { def, lib: standLib };
      })()),
    );
  return p;
}
