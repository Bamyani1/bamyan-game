import * as THREE from 'three';
import type { Game } from '../../../../core/types';
import type { Front } from '../../../chapter2/rope';
import { once, std } from '../../things';
import type { Stone } from './stone';
/** One way up one step of rock. */
export interface Pitch {
  /** the way it belongs to; some belong to several */ ways: number[];
  /** 1 easy, 2 hard, 3 very hard: how fast it tires the hands and how far apart the holds are */ hard: 1 | 2 | 3;
  /** the line his feet follow on the face */ p: [number, number][];
  /** stretches without holds, metres along it: only a leap gets over them */ gaps?: [number, number][];
  /** big holds to shake out the hands, metres along it */ rests?: number[];
  /** holds that break out, metres along it */ loose?: number[];
  /** a chimney: half its width. He goes up between its two sides */ flue?: number;
}
/** A line on the face, by metres along it. */
export class Line {
  len = 0;
  private at0: number[] = [0];
  constructor(private p: [number, number][]) {
    for (let i = 1; i < p.length; i++) this.at0.push((this.len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])));
  }
  /** Beyond its ends it goes straight on. */
  at(s: number): [number, number] {
    let i = 0;
    while (i < this.p.length - 2 && s > this.at0[i + 1]) i++;
    const [a, b] = [this.p[i], this.p[i + 1]],
      k = (s - this.at0[i]) / (this.at0[i + 1] - this.at0[i]);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }
  near(x: number, y: number) {
    let s = 0,
      d = 1e9;
    for (let i = 0; i < this.p.length - 1; i++) {
      const [a, b] = [this.p[i], this.p[i + 1]],
        l = this.at0[i + 1] - this.at0[i],
        k = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (l * l))),
        e = Math.hypot(a[0] + (b[0] - a[0]) * k - x, a[1] + (b[1] - a[1]) * k - y);
      if (e < d) {
        d = e;
        s = this.at0[i] + k * l;
      }
    }
    return { s, d };
  }
}
export interface Hold {
  x: number;
  y: number;
  r: number;
  loose: boolean;
  gone: boolean;
  /** place in the drawn lot */ i: number;
}
const stone = once(() => {
    const g = new THREE.IcosahedronGeometry(1, 2),
      p = g.attributes.position,
      c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
        k = 0.82 + 0.1 * Math.sin(x * 5 + y * 3) + 0.08 * Math.sin(y * 7 - z * 4);
      /* flat on top, where the fingers lie, and white there with chalk */ p.setXYZ(i, x * k * 1.25, Math.min(y * k, 0.5), z * k);
      const w = y > 0 ? 1 : 0.5;
      c.set([w, w * 0.93, w * 0.84], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  }),
  rock = once(() => std(0xeee6d8, 1, { vertexColors: true, emissive: 0xc8d4e8, emissiveIntensity: 0 }));
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);
const OFF = new THREE.Color(0x8a5a3c),
  ON = new THREE.Color(0xffffff);
/** The holds of a pitch, for the hands and the feet. */
export function holds(p: Pitch, line: Line, top: number, seed: number): Hold[] {
  let s = seed * 7919 + 13;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    o: Hold[] = [],
    step = [0, 0.27, 0.34, 0.4][p.hard];
  if (p.flue) return o;
  const bare = (q: number) => (p.gaps ?? []).some(([a, b]) => q > a + 1.95 && q < b + 1.5);
  let side = 1;
  for (let q = 0.1; ; q += step) {
    const [x, y] = line.at(q);
    if (y > top - 0.12) break;
    side = -side;
    if (bare(q)) continue;
    o.push({ x: x + side * (0.13 + 0.16 * R()), y: y + (R() - 0.5) * 0.12, r: 0.045 + 0.025 * R(), loose: false, gone: false, i: 0 });
  }
  for (const q of p.rests ?? [])
    for (const e of [-0.24, 0.24]) {
      const [x, y] = line.at(q + 1.6);
      o.push({ x: x + e, y, r: 0.1, loose: false, gone: false, i: 0 });
    }
  for (const q of p.loose ?? []) {
    const [x, y] = line.at(q + 1.62);
    for (const h of o) if (Math.hypot(h.x - x, h.y - y) < 0.42) h.gone = true;
    o.push({ x: x + (R() < 0.5 ? -0.2 : 0.2), y, r: 0.085, loose: true, gone: false, i: 0 });
  }
  return o.filter((h) => !h.gone);
}
/** All the holds of one rock, drawn in one go. */
export class Lot {
  o: THREE.InstancedMesh;
  private falls: { h: Hold; p: THREE.Vector3; v: THREE.Vector3; t: number }[] = [];
  constructor(
    private g: Game,
    root: THREE.Object3D,
    private front: Front,
    private stone_: Stone,
    private all: Hold[],
  ) {
    this.o = new THREE.InstancedMesh(stone(), rock(), all.length);
    this.o.receiveShadow = true;
    root.worldToLocal(this.o.position.set(0, 0, 0));
    this.o.quaternion.copy(root.quaternion).invert();
    all.forEach((h, i) => {
      h.i = i;
      this.set(h);
      this.o.setColorAt(i, h.loose ? OFF : ON);
    });
    this.o.computeBoundingSphere();
    root.add(this.o);
  }
  private set(h: Hold, at?: THREE.Vector3) {
    this.stone_.n(h.x, h.y, _n);
    _p.set(h.x, h.y, this.stone_.z(h.x, h.y));
    _q.setFromAxisAngle(UP, this.front.yaw + Math.atan2(_n.x, _n.z));
    this.o.setMatrixAt(h.i, _m.compose(at ?? this.front.out(_p), _q, _s.setScalar(h.gone && !at ? 0 : h.r)));
    this.o.instanceMatrix.needsUpdate = true;
  }
  /** It comes out of the rock and falls. */
  drop(h: Hold) {
    h.gone = true;
    const p = this.front.out(new THREE.Vector3(h.x, h.y, this.stone_.z(h.x, h.y) + 0.1));
    this.falls.push({ h, p, v: this.front.turn(new THREE.Vector3(0, -0.5, 1.4)), t: 0 });
    this.g.audio.play('crash_light', { pos: p, vol: 0.5, rate: 0.8 });
    this.g.audio.play('step_gravel', { pos: p, vol: 1, rate: 0.6 });
  }
  /** Everything is back in its place. */
  mend() {
    this.falls = [];
    for (const h of this.all)
      if (h.gone) {
        h.gone = false;
        this.set(h);
      }
  }
  tick(dt: number) {
    /* chalk shows in the dark, a little */ rock().emissiveIntensity = 0.05 * (this.g.sky as unknown as { night: number }).night;
    for (const f of this.falls) {
      f.t += dt;
      f.v.y -= 9.81 * dt;
      f.p.addScaledVector(f.v, dt);
      this.set(f.h, f.p);
      if (f.t > 2.5) this.set(f.h);
    }
    this.falls = this.falls.filter((f) => f.t <= 2.5);
  }
}
