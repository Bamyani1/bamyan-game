import * as THREE from 'three';
import { ditchCells, ditchKey } from '../world/ground';
import type { Game } from '../core/types';
import { SHADE } from '../core/shade';
import type { Clip } from '../world/animals/clips';
import { Chase, alarm, banged, heard } from '../world/animals/chase';
import { crowd, pace, type Beast } from '../world/animals/crowd';
import { COATS, bones, material, model, type Beastly, type Coat } from '../world/animals/model';
import { fowlMesh, poultry, type One } from '../world/animals/poultry';
import { wrap } from './camera';
import { rel, vehicles } from './shared';
export type Kind = 'donkey' | 'sheep' | 'goat' | 'dog' | 'chicken' | 'cow' | 'horse';
const SIZE: Record<Kind, { h: number; l: number; w: number; leg: number; col: number; walk: number; run: number }> = {
  donkey: { h: 1.15, l: 1.15, w: 0.4, leg: 0.62, col: 0x7d7168, walk: 1.1, run: 4 },
  horse: { h: 1.45, l: 1.5, w: 0.5, leg: 0.8, col: 0x5c3420, walk: 1.4, run: 6 },
  cow: { h: 1.2, l: 1.5, w: 0.55, leg: 0.6, col: 0x6e3f22, walk: 0.9, run: 3 },
  sheep: { h: 0.72, l: 0.8, w: 0.4, leg: 0.32, col: 0xc9bea6, walk: 0.8, run: 3.4 },
  goat: { h: 0.7, l: 0.75, w: 0.28, leg: 0.38, col: 0x4a3c30, walk: 0.9, run: 3.8 },
  dog: { h: 0.6, l: 0.7, w: 0.22, leg: 0.34, col: 0xb08d5e, walk: 1.2, run: 5 },
  chicken: { h: 0.32, l: 0.22, w: 0.15, leg: 0.1, col: 0x8a4a26, walk: 0.45, run: 2.4 },
};
export interface Shape {
  root: THREE.Object3D;
  legs: THREE.Object3D[];
  mixer: THREE.AnimationMixer | null;
  acts: Partial<Record<Clip, THREE.AnimationAction>>;
  head: THREE.Object3D | null;
}
const mats = new Map<string, THREE.Material>();
/** Simple body with swinging legs, for when the model is missing. */
function plain(k: Kind): Shape {
  const s = SIZE[k];
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color: s.col, roughness: 1 })));
  const root = new THREE.Group(),
    r = s.w * 0.6,
    y = s.leg + r * 0.8;
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(r, s.l - r * 1.4, 6, 14).rotateX(Math.PI / 2).translate(0, y, 0), m),
    head = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.38, s.l * 0.17, 5, 10).rotateX(1.2), m);
  head.name = 'head';
  head.position.set(0, y + r * 0.9, s.l * 0.68);
  root.add(b, head);
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of k === 'chicken'
    ? [
        [1, 0],
        [-1, 0],
      ]
    : [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(s.w * 0.1, s.leg, 3, 7).translate(0, -s.leg * 0.5, 0), m);
    l.position.set(x * s.w * 0.3, s.leg + 0.03, z * s.l * 0.33);
    legs.push(l);
    root.add(l);
  }
  root.traverse((o) => {
    o.castShadow = o.receiveShadow = true;
  });
  return { root, legs, mixer: null, acts: {}, head };
}
/** One animal with real joints and an animation mixer, for the activities (rope, saddle, hands). Herds use the crowd instead. */
export async function shape(g: Game, k: Kind, coat?: Coat): Promise<Shape> {
  if (k === 'chicken') return bird();
  const m = await model(g, k);
  if (!m) return plain(k);
  const c = coat ?? COATS[k as Beastly][k === 'donkey' ? 0 : Math.floor(Math.random() * COATS[k as Beastly].length)],
    root = new THREE.Group(),
    js = bones(m.skel.bones),
    sk = new THREE.Skeleton(
      js,
      m.inv.map((i) => i.clone()),
    );
  root.add(js[0]);
  js[0].updateMatrixWorld(true);
  const mat = (p: 'near' | 'fur') => {
      const id = k + p + JSON.stringify(c);
      let q = mats.get(id);
      if (!q) mats.set(id, (q = material(m, p, false, c)));
      return q;
    },
    add = (geo: THREE.BufferGeometry, q: THREE.Material) => {
      const o = new THREE.SkinnedMesh(geo, q);
      o.bind(sk, new THREE.Matrix4());
      o.frustumCulled = false;
      o.receiveShadow = true;
      root.add(o);
      return o;
    };
  add(m.near, mat('near'));
  add(m.skin, SHADE).castShadow = true;
  if (m.fur) add(m.fur, mat('fur'));
  const mixer = new THREE.AnimationMixer(root),
    acts: Shape['acts'] = {};
  for (const n of ['idle', 'walk', 'trot', 'run', 'graze', 'alert', 'shake', 'lie', 'chew', 'drink', 'sit'] as Clip[]) {
    let a = m.clip(n);
    const want = n === 'walk' ? SIZE[k].walk : n === 'run' ? SIZE[k].run : 0;
    if (want) {
      /* the activities set timeScale = speed / this speed */ const f = m.clips[n].speed / want;
      a = a.clone();
      a.duration *= f;
      for (const q of a.tracks) q.times = q.times.map((x) => x * f) as never;
    }
    acts[n] = mixer.clipAction(a);
  }
  return { root, legs: [], mixer, acts, head: root.getObjectByName('head') ?? null };
}
function bird(): Shape {
  const root = new THREE.Group(),
    m = fowlMesh('hen');
  m.castShadow = m.receiveShadow = true;
  root.add(m);
  return { root, legs: [], mixer: null, acts: {}, head: null };
}

const _v = new THREE.Vector3();
const ditch = (x: number, z: number, r: number) => {
  for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) if (ditchCells.has(ditchKey(x + a, z + b))) return true;
  return false;
};
/** An animal that wanders round a place, shies from cars and hurried people, and never gets hurt. */
export class Animal {
  pos = new THREE.Vector3();
  yaw = Math.random() * 6;
  private b: Beast | null = null;
  private f: One | null = null;
  private v = 0;
  private t = Math.random() * 4;
  private tx: number;
  private tz: number;
  private want = 0;
  private fear = 0;
  private n = Math.floor(Math.random() * 30);
  private still: Clip = 'graze';
  private watch = 0;
  private run: Chase | null = null;
  gone = false;
  scale = 0.92 + Math.random() * 0.16;
  constructor(
    private g: Game,
    public kind: Kind,
    x: number,
    z: number,
    /** wander centre */ public home: { x: number; z: number; r: number },
  ) {
    this.pos.set(x, g.world.floorAt(x, z), z);
    this.tx = x;
    this.tz = z;
    if (kind !== 'chicken') {
      this.b = crowd(g).add(kind);
      this.b.scale = this.scale;
      this.rest();
      this.place(0);
      return;
    }
    this.f = poultry(g).led(Math.random() < 0.2 ? 'rooster' : 'hen');
    this.f.s = this.scale;
    this.place(0);
  }
  remove() {
    this.gone = true;
    if (this.b) crowd(this.g).drop(this.b);
    if (this.f) poultry(this.g).drop([this.f]);
  }
  scare(from: THREE.Vector3) {
    const a = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + (Math.random() - 0.5);
    this.tx = this.pos.x + Math.sin(a) * 12;
    this.tz = this.pos.z + Math.cos(a) * 12;
    this.fear = 2.5;
  }
  private rest() {
    const r = Math.random();
    this.still =
      this.kind === 'dog'
        ? r < 0.3
          ? 'idle'
          : r < 0.55
            ? 'sit'
            : r < 0.75
              ? 'lie'
              : r < 0.88
                ? 'sleep'
                : r < 0.95
                  ? 'scratch'
                  : 'shake'
        : r < 0.62
          ? 'graze'
          : r < 0.82
            ? 'chew'
            : r < 0.94
              ? 'idle'
              : 'shake';
  }
  private place(dt: number) {
    const p = this.pos,
      w = this.g.world,
      e = SIZE[this.kind].l * 0.4,
      sx = Math.sin(this.yaw) * e,
      sz = Math.cos(this.yaw) * e,
      gy = w.floorAt(p.x, p.z, p.y);
    p.y = dt ? p.y + (gy - p.y) * (1 - Math.exp(-14 * dt)) : gy;
    const pit = Math.atan2(w.heightAt(p.x + sx, p.z + sz) - w.heightAt(p.x - sx, p.z - sz), 2 * e);
    if (this.b) {
      this.b.x = p.x;
      this.b.y = p.y;
      this.b.z = p.z;
      this.b.yaw = this.yaw;
      this.b.pitch = pit;
    } else if (this.f) {
      const f = this.f;
      f.x = p.x;
      f.y = p.y;
      f.z = p.z;
      f.yaw = this.yaw;
      f.v = this.v;
    }
  }
  update(dt: number, flock: Animal[] | null) {
    const g = this.g,
      z = SIZE[this.kind],
      p = this.pos,
      d = p.distanceTo(g.camera.position),
      far = d > 260;
    this.n++;
    if (this.b) this.b.show = !far;
    if (far || dt <= 0) return;
    this.t -= dt;
    this.fear -= dt;
    if (this.t <= 0 && this.fear <= 0) {
      this.t = 5 + Math.random() * 12;
      this.rest();
      if (Math.random() < 0.6) {
        const a = Math.random() * 6.28,
          r = Math.sqrt(Math.random()) * this.home.r;
        this.tx = this.home.x + Math.cos(a) * r;
        this.tz = this.home.z + Math.sin(a) * r;
        if (this.b && ditch(this.tx, this.tz, 1)) {
          this.tx = p.x;
          this.tz = p.z;
        }
      }
    }
    if (flock && this.fear <= 0 && Math.hypot(p.x - this.home.x, p.z - this.home.z) > this.home.r * 1.15) {
      this.tx = this.home.x + Math.sin(this.scale * 90) * this.home.r * 0.6;
      this.tz = this.home.z + Math.cos(this.scale * 153) * this.home.r * 0.6;
    }
    if (this.kind === 'dog' && d < 90) {
      this.run ??= new Chase();
      if (this.run.step(g, dt, p.x, p.z, this.home)) {
        this.tx = this.run.x;
        this.tz = this.run.z;
        this.go(this.run.speed, this.tx - p.x, this.tz - p.z, dt, 6);
        this.watch = 1;
        return;
      }
    }
    // One that runs takes its neighbours along; a horn makes them all look up, and those close by jump aside.
    this.watch -= dt;
    if (this.fear < 1 && banged(g, p.x, p.z)) this.scare(_v.set(alarm.x, 0, alarm.z));
    else if (this.fear <= 0 && this.kind !== 'chicken') {
      const h = heard(g, p.x, p.z, 40);
      if (h < 0.3 && !alarm.bang && this.kind !== 'donkey' && Math.hypot(alarm.x - p.x, alarm.z - p.z) < 11) this.scare(_v.set(alarm.x, 0, alarm.z));
      else if (h < 2 && Math.random() < dt * 4) this.watch = 2 + Math.random() * 3;
    }
    if (flock && this.fear < 0.5)
      for (const o of flock)
        if (o.fear > 1.3 && o !== this && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 2.4) {
          this.tx = p.x + o.tx - o.pos.x;
          this.tz = p.z + o.tz - o.pos.z;
          this.fear = o.fear - 0.35;
          break;
        }
    const P = g.player.position;
    let q = 1e9;
    if (typeof P?.x === 'number') {
      q = Math.hypot(P.x - p.x, P.z - p.z);
      const sp = Math.hypot(g.player.velocity?.x ?? 0, g.player.velocity?.z ?? 0);
      if (this.fear < 1 && this.kind !== 'donkey' && q < (sp > 2.5 ? 3.6 : this.kind === 'dog' ? 0.6 : 1.3)) this.scare(P);
      if (this.b) {
        const a = wrap(Math.atan2(P.x - p.x, P.z - p.z) - this.yaw);
        this.b.lookTo = q < 6 && Math.abs(a) < 1.9 && this.still !== 'graze' && this.still !== 'sleep' ? Math.max(-1, Math.min(1, a)) : 0;
      }
    }
    if (this.n % 3 === 0)
      for (const v of vehicles(g))
        if (Math.abs(v.speed) > 1) {
          const r = rel(v, p.x, p.z),
            f = r.f * Math.sign(v.speed);
          if (f > -r.hl && f < 14 + r.hl && Math.abs(r.l) < r.hw + 1.4) {
            this.fear = 2;
            const s = Math.sign(r.l) || 1;
            this.tx = p.x + Math.cos(v.yaw) * s * 7;
            this.tz = p.z - Math.sin(v.yaw) * s * 7;
            if (f < r.hl + 0.5) {
              const k = r.hw + 0.7 - Math.abs(r.l);
              if (k > 0) {
                p.x += Math.cos(v.yaw) * s * Math.min(k, 0.4);
                p.z -= Math.sin(v.yaw) * s * Math.min(k, 0.4);
              }
            }
          }
        }
    let dx = this.tx - p.x,
      dz = this.tz - p.z;
    const l = Math.hypot(dx, dz);
    this.want = l < 0.5 ? 0 : this.fear > 0 ? z.run : flock && l > 6 ? z.walk * 1.8 : z.walk;
    if (flock)
      for (const o of flock)
        if (o !== this) {
          const ax = p.x - o.pos.x,
            az = p.z - o.pos.z,
            r = ax * ax + az * az;
          if (r < 1.1 && r > 1e-5) {
            dx += (ax * 2) / r;
            dz += (az * 2) / r;
            if (this.want === 0 && r < 0.4) this.want = 0.4;
          }
        }
    this.go(this.want, dx, dz, dt, this.fear > 0 ? 7 : 3);
  }
  private go(want: number, dx: number, dz: number, dt: number, quick: number) {
    const p = this.pos;
    this.want = want;
    this.v += (this.want - this.v) * (1 - Math.exp(-4 * dt));
    if (this.v < 0.05 && !this.want) this.v = 0;
    if (this.v > 0.05) {
      this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * (1 - Math.exp(-quick * dt));
      p.x += Math.sin(this.yaw) * this.v * dt;
      p.z += Math.cos(this.yaw) * this.v * dt;
    }
    this.place(dt);
    if (this.b) pace(this.b, crowd(this.g).info(this.b.kind), this.v, this.watch > 0 && this.still !== 'lie' && this.still !== 'sleep' ? 'alert' : this.still);
  }
}
