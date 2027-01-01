import * as THREE from 'three';
import type { Game } from '../core/types';
import { Rig, character, type KeyBone } from '../actors/rig';
import { plainBones } from '../actors/frames';
import { BASE, type Look, type Spec } from './specs';
import { along, rim } from './cabin';
import type { Model, Wheel } from './model';
import type { Cabin } from '../actors/board';
import { BENCH, type Door, DOORS, OPEN, REAR, SWING } from './doors';
/** People at the wheel, on the seat beside it and on two wheels: the street characters in a sitting pose, baked once into plain geometry. Origin at the hips' seat point, facing +z. */
export type Pose = 'drive' | 'sit' | 'ride' | 'foot' | 'pedal';
const WHO = ['man_a', 'man_b', 'man_c', 'elder_man', 'police', 'boy'] as const,
  POLICE = 4,
  BOY = 5;
/** One step of the drivers' hands on the wheel, radians. */
export const WIND = 0.24;
/** Pictures of one turn of the pedals. */
export const TURN = 10;
/** Crank axle and saddle of the bicycle, vehicle space. */
const AXLE = [0.285, -0.1],
  CRANK = 0.165;
/** Where the left hand holds the bars or the wheel, vehicle space. */
const GRIPS: Partial<Record<Look, [number, number, number]>> = {
  bicycle: [0.284, 0.995, 0.16],
  motorbike: [0.235, 1.013, 0.198],
  cargo: [0.325, 1.05, 0.55],
  zarang: [0.3, 0.985, 0.85],
  tractor: [0.17, 1.42, -0.23],
  roller: [0.16, 1.48, 0.37],
};
/** Low roofs: height factor of the figure and height of the floor. */
const FIT: Partial<Record<Look, [number, number]>> = {
  canter: [0.95, 0.74],
  hatch: [0.9, 0.33],
  corolla: [0.84, 0.25],
  taxi: [0.84, 0.25],
  wagon: [0.86, 0.29],
  hilux: [0.84, 0.42],
  police: [0.84, 0.42],
  surf: [0.94, 0.35],
  van: [0.93, 0.3],
  hiace: [0.93, 0.52],
  buggy: [1, 0.37],
  bugatti: [0.84, 0.2],
  urus: [0.95, 0.42],
  utopia: [0.82, 0.2],
  patrol: [0.97, 0.61],
  armored: [0.93, 0.985],
  cruiser: [0.96, 0.58],
};
/** Where the ankles are in an open car, whose footwell everybody can see: half the distance between them, height and z, vehicle space. */
const FEET: Partial<Record<Look, [number, number, number]>> = { buggy: [0.1, 0.45, 0.66], zarang: [0.13, 0.3, 0.68] };
/** The same where the driver sits over the front wheel: his feet are before it, not in it. */
const AHEAD: typeof FEET = { van: [0.12, 0.54, 1.7], minibus: [0.12, 0.77, 2.36] };
/** Height of the floor under the driver's feet. */
const floorOf = (look: Look, S: Spec) => FIT[look]?.[1] ?? S.seat[1] - 0.36;
/** Where people sit: 0 at the wheel, 1 beside him, 2 behind him, 3 behind the one beside him, in a van 4 and 5 in the row behind these. Null: no such seat, or no door leads to it. */
export function seatAt(look: Look, S: Spec, k: number): [number, number, number] | null {
  const [x, y, z] = S.seat;
  if (!k) return S.seat;
  const B = BENCH[S.file];
  if (B) return k === 2 || k === 3 ? [B.seat[0] * (k & 1 ? -1 : 1), B.seat[1], B.seat[2]] : null;
  if (k === 1 && OPEN[S.file]?.pair) return [-x, y, z];
  if (S.bike || BASE[look] === 'zarang' || OPEN[S.file]) return null;
  if (k === 1) return [-x, y, z];
  if (!REAR[S.file]) return null;
  const s = Math.sign(x) * (k & 1 ? -1 : 1);
  if (BASE[look] === 'van') return [0.4 * s, y - 0.02, z - (k > 3 ? 1.85 : 1)];
  return k > 3 ? null : [0.3 * s, y - 0.02, z - 0.86];
}
/** The door that leads there, 0 to 3: left and right in front, left and right behind; those of a van that slide are used on the right alone, away from the traffic. */
export const doorOf = (S: Spec, k: number, at: [number, number, number]) => (k > 1 ? (REAR[S.file]?.slide || at[0] < 0 ? 3 : 2) : at[0] >= -0.05 ? 0 : 1);
/** What somebody who gets in has to know of this vehicle: actors/board.ts. */
/** How far out the skin of a door is at its rear edge, at the foot of the window. */
const skins = new Map<string, number>();
function skinOf(look: Look, M: Model, D: Door, k: number) {
  const id = look + k,
    was = skins.get(id);
  if (was !== undefined) return was;
  let x = 0;
  for (const b of M.body) {
    const p = b.geo[0].attributes.position;
    for (let i = 0; i < p.count; i++)
      if (Math.abs(p.getY(i) - D.y[1]) < 0.14 && p.getZ(i) > D.z[0] - 0.01 && p.getZ(i) < D.z[0] + 0.3) x = Math.max(x, Math.abs(p.getX(i)));
  }
  x = x ? Math.min(x, M.hw) : M.hw - 0.05;
  skins.set(id, x);
  return x;
}
export function cabinOf(look: Look, S: Spec, M: Model, k = 0): Omit<Cabin, 'root' | 'open' | 'move'> {
  const D = (k > 1 ? REAR : DOORS)[S.file],
    O = (k > 1 && BENCH[S.file]) || OPEN[S.file],
    top = M.box.max.y,
    seat = seatAt(look, S, k) ?? S.seat;
  return {
    seat,
    hw: M.hw,
    sill: D?.y[0] ?? O?.sill ?? seat[1] - 0.2,
    belt: D?.y[1] ?? S.belt,
    roof: D?.y[2] ?? O?.roof ?? Math.max(top, seat[1] + 1.2),
    floor: O?.floor ?? O?.sill ?? floorOf(look, S),
    door: D && !D.slide ? D.z : null,
    swing: SWING,
    skin: D ? skinOf(look, M, D, k) : M.hw,
    tall: BASE[look] === 'truck' || (BASE[look] === 'zarang' && !k),
    clip: k ? 'sit_chair' : 'drive',
    feet: k ? undefined : (AHEAD[look] ?? FEET[look]),
    ...(D?.slide && { rail: D.z, gap: (D.z[0] + D.z[1]) / 2, grab: [M.hw - 0.03, 1.3, D.z[1] - 0.03] as [number, number, number] }),
    ...(O && { gap: O.gap, edge: O.edge, grab: O.grab, ...(O.pair && { stand: O.stand }) }),
  };
}
/** Foot on the pedal, vehicle space (i: 0 left, 1 right; turns: 0..1). */
export const pedalAt = (i: number, turns: number, out: THREE.Vector3) => {
  const a = turns * Math.PI * 2 + i * Math.PI;
  return out.set((i ? -1 : 1) * 0.105, AXLE[0] - Math.cos(a) * CRANK + 0.1, AXLE[1] + Math.sin(a) * CRANK - 0.07);
};
/** The driver's ankle in an open car, vehicle space. */
export const floorAt = (look: Look, i: number, x: number, out: THREE.Vector3) => {
  const f = FEET[look];
  return f ? out.set(x + (i ? -1 : 1) * f[0], f[1], f[2]) : null;
};
/** Middle of the grip, vehicle space, bars straight. */
export const gripAt = (look: Look, i: number, out: THREE.Vector3) => {
  const g = GRIPS[look];
  return g ? out.set((i ? -1 : 1) * g[0], g[1], g[2]) : null;
};
/** Ankle over the footrest of the motorbike. */
export const pegAt = (i: number, out: THREE.Vector3) => out.set((i ? -1 : 1) * 0.145, 0.395, -0.15);
export const CRANKS = AXLE;
type Solver = { solve(a: number, b: number, c: number, t: THREE.Vector3, knee?: boolean): void; write(): void };
export class Riders {
  private rigs: Rig[] = [];
  private px = new Map<THREE.Texture, Uint8ClampedArray | null>();
  private made = new Map<string, THREE.BufferGeometry>();
  private iA = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1, 0.08]), 4);
  private iB = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  constructor(private g: Game) {}
  async init() {
    for (const n of WHO) {
      try {
        const { def, lib } = await character(this.g, n);
        this.rigs.push(new Rig(def, lib));
      } catch (e) {
        console.warn('driver figure', n, e);
      }
    }
  }
  /** One more figure for a story ride; gives its number for `crew`. */
  async add(n: string) {
    const k = this.more.indexOf(n);
    if (k >= 0) return WHO.length + k;
    const { def, lib } = await character(this.g, n),
      i = this.more.indexOf(n);
    if (i >= 0) return WHO.length + i;
    this.more.push(n);
    this.rigs.push(new Rig(def, lib));
    return WHO.length + this.more.length - 1;
  }
  private more: string[] = [];
  get ready() {
    return this.rigs.length >= WHO.length;
  }
  private pixels(t: THREE.Texture | null) {
    if (!t) return null;
    let d = this.px.get(t);
    if (d !== undefined) return d;
    d = null;
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const x = c.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(t.image as CanvasImageSource, 0, 0, 256, 256);
      d = x.getImageData(0, 0, 256, 256).data;
    } catch {
      /* plain colour then */
    }
    this.px.set(t, d);
    return d;
  }
  /** One crew: driver plus passengers (bits: 1 beside him, 2 and 4 behind, 8 and 16 in the next row of a van). */
  crew(look: Look, seat: [number, number, number], who: number, pose: Pose, step = 0, pass = 0, wheel: Wheel | null = null): THREE.BufferGeometry | null {
    if (!this.ready) return null;
    const w = who < 0 ? POLICE : who >= WHO.length ? who : who % POLICE,
      k = `${look}|${w}|${pose}|${step}|${pass}`;
    let g = this.made.get(k);
    if (g) return g;
    const parts: Bag[] = [this.bake(look, w, pose, seat, step, GRIPS[look], wheel)];
    if (pass) {
      const van = BASE[look] === 'van',
        x = van ? 0.4 : 0.28,
        z = van ? -1 : -0.86;
      const at: [number, number, number][] = [
        [-2 * seat[0], 0, 0],
        [x - seat[0], -0.02, z],
        [-x - seat[0], -0.02, z],
        [x - seat[0], -0.02, z - 0.85],
        [-x - seat[0], -0.02, z - 0.85],
      ];
      at.forEach((o, i) => {
        if (pass & (1 << i)) {
          const b = this.bake(look, (w + i + 1) % POLICE, 'sit', seat, 0);
          for (let q = 0; q < b.P.length; q += 3) {
            b.P[q] += o[0];
            b.P[q + 1] += o[1];
            b.P[q + 2] += o[2];
          }
          parts.push(b);
        }
      });
    }
    if ((pose === 'pedal' || pose === 'foot') && look === 'bicycle') parts.push(crank(step, seat));
    g = this.pack(parts);
    this.made.set(k, g);
    return g;
  }
  /** The boy alone, on the seat beside the player. */
  mate(look: Look, seat: [number, number, number]) {
    if (!this.ready) return null;
    const k = `mate|${look}`;
    let g = this.made.get(k);
    if (!g) {
      const b = this.bake(look, BOY, 'sit', seat, 0);
      let top = 0;
      for (let q = 1; q < b.P.length; q += 3) top = Math.max(top, b.P[q]);
      const low = Math.min(0, 0.8 - top);
      /* the cap stays under the roof */ for (let q = 0; q < b.P.length; q += 3) {
        b.P[q] -= 2 * seat[0];
        b.P[q + 1] += low;
      }
      this.made.set(k, (g = this.pack([b])));
    }
    return g;
  }
  /** Pedals alone: a bicycle that stands, or one the player rides. */
  cranks(seat: [number, number, number], step: number): THREE.BufferGeometry {
    const k = `cranks|${step}`;
    let g = this.made.get(k);
    if (!g) this.made.set(k, (g = this.pack([crank(step, seat)])));
    return g;
  }
  private pack(parts: Bag[]): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const P: number[] = [],
      N: number[] = [],
      C: number[] = [],
      M: number[] = [],
      I: number[] = [];
    for (const b of parts) {
      const o = P.length / 3;
      for (const [to, from] of [
        [P, b.P],
        [N, b.N],
        [C, b.C],
        [M, b.M],
      ] as const)
        for (let i = 0; i < from.length; i++) to.push(from[i]);
      for (const i of b.I) I.push(i + o);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(M, 4));
    g.setAttribute('iA', this.iA);
    g.setAttribute('iB', this.iB);
    g.setIndex(I);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.1, -0.2), 1.6);
    return g;
  }
  private bake(
    look: Look,
    w: number,
    pose: Pose,
    seat: [number, number, number],
    step: number,
    grip?: [number, number, number],
    wheel: Wheel | null = null,
  ): Bag {
    const r = this.rigs[w],
      s = r as unknown as Solver,
      clip = pose === 'drive' ? 'drive' : pose === 'sit' ? 'sit_chair' : 'ride';
    r.play(clip, { loop: true, fade: 0.01 });
    r.handW[0] = r.handW[1] = 0;
    r.bend = pose === 'pedal' ? 0.25 : 0;
    for (let i = 0; i < 4; i++) r.update(0.05);
    const hip = r.local('Pelvis', new THREE.Vector3()).clone(),
      base = new THREE.Vector3(hip.x, hip.y - 0.1, hip.z);
    const key = (n: KeyBone) => r.key[n],
      leg = (l: 'L' | 'R', t: THREE.Vector3) => s.solve(key(`${l}_Thigh`), key(`${l}_Calf`), key(`${l}_Foot`), t.add(base), true);
    if (pose === 'pedal') {
      for (const [i, l] of (['L', 'R'] as const).entries()) {
        const a = (step / TURN) * Math.PI * 2 + i * Math.PI,
          x = i ? -1 : 1;
        leg(l, new THREE.Vector3(x * 0.105, AXLE[0] - Math.cos(a) * CRANK + 0.1 - seat[1], AXLE[1] + Math.sin(a) * CRANK - 0.07 - seat[2]));
      }
    } else if (pose === 'foot') {
      leg('L', new THREE.Vector3(0.33, 0.09 - seat[1], 0.12));
    }
    const feet = (pose === 'drive' && AHEAD[look]) || FEET[look];
    if (feet && (pose === 'drive' || pose === 'sit'))
      for (const [i, l] of (['L', 'R'] as const).entries()) leg(l, new THREE.Vector3((i ? -1 : 1) * feet[0], feet[1] - seat[1], feet[2] - seat[2]));
    if (grip)
      for (const [i, l] of (['L', 'R'] as const).entries())
        s.solve(
          key(`${l}_UpperArm`),
          key(`${l}_Forearm`),
          key(`${l}_Hand`),
          new THREE.Vector3((i ? -1 : 1) * grip[0], grip[1] + 0.05 - seat[1], grip[2] - 0.05 - seat[2]).add(base),
        );
    else if (wheel && pose === 'drive')
      for (const [i, l] of (['L', 'R'] as const).entries()) {
        const t = rim(wheel, i, along(i, step * WIND), new THREE.Vector3());
        t.lerp(wheel.pos, -0.12).addScaledVector(wheel.axis, 0.07);
        t.x -= seat[0];
        t.y = (t.y - seat[1]) / (FIT[look]?.[0] ?? 1);
        t.z -= seat[2];
        s.solve(key(`${l}_UpperArm`), key(`${l}_Forearm`), key(`${l}_Hand`), t.add(base));
      }
    s.write();
    const o = this.skin(r, base),
      fit = FIT[look];
    if (fit && (pose === 'drive' || pose === 'sit')) for (let q = 1; q < o.P.length; q += 3) o.P[q] = Math.max(o.P[q] * fit[0], fit[1] - seat[1]);
    /* under a low roof, feet on the floor */ return o;
  }
  /** Low version of the character with its bones applied; picture colours go into the corners. */
  private skin(r: Rig, base: THREE.Vector3): Bag {
    const o: Bag = { P: [], N: [], C: [], M: [], I: [] },
      v = new THREE.Vector3(),
      n = new THREE.Vector3(),
      a = new THREE.Vector3(),
      t = new THREE.Vector3(),
      tn = new THREE.Vector3(),
      M = new THREE.Matrix4(),
      col = new THREE.Color(),
      uv = new THREE.Vector2();
    for (const m of r.low.length ? r.low : r.full) {
      const g = m.geometry,
        A = g.attributes,
        mats = [m.material].flat() as THREE.MeshStandardMaterial[],
        sk = m.skeleton,
        own = (sk.update(), plainBones(sk)),
        B = sk.bones.map((_, i) => new THREE.Matrix4().fromArray(own, i * 16)),
        off = o.P.length / 3,
        cut = new Uint8Array(A.position.count),
        mi = new Uint8Array(A.position.count);
      const n0 = g.index ? g.index.count : A.position.count,
        at = (i: number) => (g.index ? g.index.getX(i) : i);
      for (const q of g.groups.length ? g.groups : [{ start: 0, count: n0, materialIndex: 0 }])
        for (let i = q.start; i < Math.min(n0, q.start + q.count); i++) mi[at(i)] = q.materialIndex ?? 0;
      for (let i = 0; i < A.position.count; i++) {
        a.fromBufferAttribute(A.position, i);
        n.fromBufferAttribute(A.normal, i);
        t.set(0, 0, 0);
        tn.set(0, 0, 0);
        for (let c = 0; c < 4; c++) {
          const w = A.skinWeight.getComponent(i, c);
          if (w <= 0) continue;
          M.copy(B[A.skinIndex.getComponent(i, c)]);
          t.addScaledVector(v.copy(a).applyMatrix4(M), w);
          tn.addScaledVector(v.copy(n).transformDirection(M), w);
        }
        t.sub(base);
        tn.normalize();
        o.P.push(t.x, t.y, t.z);
        o.N.push(tn.x, tn.y, tn.z);
        const mt = mats[mi[i]] ?? mats[0],
          d = this.pixels(mt.map);
        col.copy(mt.color ?? WHITE);
        if (d && A.uv) {
          uv.fromBufferAttribute(A.uv as THREE.BufferAttribute, i);
          mt.map!.updateMatrix();
          uv.applyMatrix3(mt.map!.matrix);
          const x = Math.min(255, ((uv.x - Math.floor(uv.x)) * 256) | 0),
            y = Math.min(255, ((uv.y - Math.floor(uv.y)) * 256) | 0),
            q = (y * 256 + x) * 4;
          col.multiply(_c.setRGB(d[q] / 255, d[q + 1] / 255, d[q + 2] / 255, THREE.SRGBColorSpace));
          if (mt.alphaTest > 0 && d[q + 3] < 110) cut[i] = 1;
        }
        o.C.push(col.r, col.g, col.b, 0);
        o.M.push(0.88, 0, 5, 1);
      }
      for (let i = 0; i < n0; i += 3) {
        const x = at(i),
          y = at(i + 1),
          z = at(i + 2);
        if (cut[x] + cut[y] + cut[z] < 2) o.I.push(off + x, off + y, off + z);
      }
    }
    return o;
  }
}
interface Bag {
  P: number[];
  N: number[];
  C: number[];
  M: number[];
  I: number[];
}
const WHITE = new THREE.Color(1, 1, 1),
  _c = new THREE.Color();
function crank(step: number, seat: [number, number, number]): Bag {
  const o: Bag = { P: [], N: [], C: [], M: [], I: [] };
  const add = (g: THREE.BufferGeometry, c: number) => {
    const b = o.P.length / 3,
      a = g.attributes;
    for (let i = 0; i < a.position.count; i++) {
      o.P.push(a.position.getX(i), a.position.getY(i) - seat[1], a.position.getZ(i) - seat[2]);
      o.N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
      o.C.push(c, c, c, 0);
      o.M.push(0.4, c > 0.3 ? 0.8 : 0, 0, 1);
    }
    for (let i = 0; i < g.index!.count; i++) o.I.push(b + g.index!.getX(i));
  };
  for (const i of [0, 1]) {
    const a = (step / TURN) * Math.PI * 2 + i * Math.PI,
      x = i ? -1 : 1,
      y = AXLE[0] - Math.cos(a) * CRANK,
      z = AXLE[1] + Math.sin(a) * CRANK;
    add(
      new THREE.BoxGeometry(0.012, CRANK, 0.02)
        .translate(0, -CRANK / 2, 0)
        .rotateX(-a)
        .translate(x * 0.055, AXLE[0], AXLE[1]),
      0.55,
    );
    add(new THREE.BoxGeometry(0.085, 0.022, 0.07).translate(x * 0.105, y, z), 0.03);
  }
  return o;
}
