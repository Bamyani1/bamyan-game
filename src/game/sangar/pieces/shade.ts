import * as THREE from 'three';
import { G, SOLID } from '../../../core/physics';
import type { Game, V3 } from '../../../core/types';
import type { Building } from '../../../world/world';
import { rod } from '../../life/things';
import type { Run } from '../../run';
import { pole, striped } from './cloth';
/**
 * Sun or shade for every person, from the real sun and what stands in its way: houses, walls, carts and cars (the physics), cloth roofs (`sail`, exact),
 * and the loose cloth of the town's own awnings (round patches, only roughly). A person is in the sun only when head, both shoulders and hip are lit:
 * at the edge of a shadow he counts as in the shade, so nobody is punished for a hand's breadth.
 * The Teacher asks `of(id)` whom the sun shows and `clear(a, b)` whether a bullet has a free way.
 */
const { sin, hypot, min, max, exp, sqrt, floor, ceil, abs, PI } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _p = V(),
  _e1 = V(),
  _e2 = V(),
  _h = V(),
  _s = V(),
  _q = V(),
  _d = V(),
  _a = V(),
  _b = V();
/** Where on a body the light is asked for: metres to the side across the light, and part of his height. */
const BODY: [number, number][] = [
    [0, 0.95],
    [0.24, 0.78],
    [-0.24, 0.78],
    [0, 0.5],
  ],
  CELL = 48,
  NX = 8,
  NZ = 6,
  LOW = 0.06;
export interface Seen {
  /** in the sun now */ sun: boolean;
  /** seconds since that changed */ since: number;
  /** 0 shade .. 1 sun, a little behind: for pictures and sound */ k: number;
}
interface Watch extends Seen {
  at: () => V3 | null;
  tall: () => number;
  every: number;
  t: number;
}
interface Quad {
  a: V3;
  b: V3;
  c: V3;
  d: V3;
  /** middle on the ground, lowest corner, reach round the middle, and how high it stands */ x: number;
  y: number;
  z: number;
  r: number;
  h: number;
  /** its corners move: cloth on a line */ live: boolean;
}
interface Sail {
  mesh: THREE.Mesh;
  rest: Float32Array;
  seed: number;
  x: number;
  z: number;
  poles: THREE.Mesh[];
}
export interface SailOpts {
  /** metres across, and along its yaw */ long?: number;
  deep?: number;
  /** metres above the ground at the back and at the front */ high?: number;
  low?: number;
  /** which of the dyes */ dye?: number;
}
/** Does the ray from o along d go through the triangle, from either side? */
function through(o: V3, d: V3, a: V3, b: V3, c: V3) {
  _e1.subVectors(b, a);
  _e2.subVectors(c, a);
  _h.crossVectors(d, _e2);
  const det = _e1.dot(_h);
  if (abs(det) < 1e-7) return false;
  const f = 1 / det;
  _s.subVectors(o, a);
  const u = f * _s.dot(_h);
  if (u < 0 || u > 1) return false;
  _q.crossVectors(_s, _e1);
  const v = f * d.dot(_q);
  return v >= 0 && u + v <= 1 && f * _e2.dot(_q) > 0.05;
}
const inside = (p: number[], x: number, z: number) => {
  let in_ = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) in_ = !in_;
  return in_;
};
/** Does the straight way from a to b go through this house? His own house, on whose roof a lies, does not count. */
function crosses(B: Building, a: V3, b: V3) {
  const top = B.y + B.h + 0.2;
  if (a.y > top && b.y > top) return false;
  const p = B.p,
    dx = b.x - a.x,
    dz = b.z - a.z,
    ts: number[] = [];
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ex = p[i] - p[j],
      ez = p[i + 1] - p[j + 1],
      den = dx * ez - dz * ex;
    if (abs(den) < 1e-9) continue;
    const t = ((p[j] - a.x) * ez - (p[j + 1] - a.z) * ex) / den,
      u = ((p[j] - a.x) * dz - (p[j + 1] - a.z) * dx) / den;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
  }
  const own = inside(p, a.x, a.z);
  if (own) ts.push(0);
  if (inside(p, b.x, b.z)) ts.push(1);
  ts.sort((m, n) => m - n);
  for (let i = 0; i + 1 < ts.length; i += 2) {
    if (own && i === 0 && a.y > top - 0.6) continue;
    if (min(a.y + (b.y - a.y) * ts[i], a.y + (b.y - a.y) * ts[i + 1]) < top) return true;
  }
  return false;
}
/** Things a mission shows for the first time: drawn once while the game loads. */
export function shadeKit(): THREE.Object3D[] {
  return [new THREE.Mesh(new THREE.PlaneGeometry(1, 1), striped(0)), new THREE.Mesh(rod(0.03, 1, 6), pole())];
}
export class Shade {
  private g: Game;
  private quads: Quad[] = [];
  private seen = new Map<string, Watch>();
  private sails: Sail[] = [];
  private root = new THREE.Group();
  /** x, y, z, radius of the town's loose cloth near the player */ private cloth: number[] = [];
  private clothT = 0;
  private hash: Map<number, Building[]> | null = null;
  private t = 0;
  /** false: the town's own awnings are left out, where only exact shade may count */ awnings = true;
  constructor(m: Run) {
    this.g = m.g;
    this.root.name = 'shade-sails';
    m.g.scene.add(this.root);
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
  }
  /** Towards the sun, length 1. */ get sun() {
    return this.g.sky.sunDir;
  }
  /** The sun is down: nobody stands in it. */ get none() {
    return this.sun.y < LOW;
  }
  /** Does sunlight reach this point? steady: cloth that swings on a line does not count, only shade that stays. */
  ray(p: V3, steady = false) {
    const s = this.sun;
    if (s.y < LOW) return false;
    for (const q of this.quads) {
      if (steady && q.live) continue;
      /* far from where the light passes its height: not this one */ const t = max(0, (q.y - p.y) / s.y);
      if (hypot(p.x + s.x * t - q.x, p.z + s.z * t - q.z) > q.r + 0.5 + (q.h * hypot(s.x, s.z)) / s.y) continue;
      if (through(p, s, q.a, q.b, q.c) || through(p, s, q.a, q.c, q.d)) return false;
    }
    if (this.awnings)
      for (let c = this.cloth, i = 0; i < c.length; i += 4) {
        const t = (c[i + 1] - p.y) / s.y;
        if (t > 0.25 && hypot(p.x + s.x * t - c[i], p.z + s.z * t - c[i + 2]) < c[i + 3]) return false;
      }
    return !this.g.physics.raycast(p, s, 170, SOLID | G.VEHICLE | G.PROP);
  }
  /** A person with his feet at p: in the sun only if all of him is. */
  lit(p: V3, tall = 1.72, steady = false) {
    const s = this.sun;
    if (s.y < LOW) return false;
    const l = hypot(s.x, s.z) || 1,
      ax = -s.z / l,
      az = s.x / l,
      { x, y, z } = p;
    for (const [side, up] of BODY) if (!this.ray(_p.set(x + ax * side, y + tall * up, z + az * side), steady)) return false;
    return true;
  }
  /** The same for a spot on the ground. */ at(x: number, z: number, steady = false) {
    return this.lit(_a.set(x, this.g.world.floorAt(x, z), z), 1.72, steady);
  }
  /** Keeps an eye on somebody: four looks a second, or `every` seconds. Without a place he is out of the sun. */
  watch(id: string, at: () => V3 | null, o: { tall?: () => number; every?: number } = {}): Seen {
    const w: Watch = { sun: false, since: 0, k: 0, at, tall: o.tall ?? (() => 1.72), every: o.every ?? 0.25, t: (this.seen.size * 0.07) % 0.25 };
    this.seen.set(id, w);
    const p = at();
    if (p) {
      w.sun = this.lit(p, w.tall());
      w.k = +w.sun;
    }
    return w;
  }
  /** The one the camera follows, looked at fifteen times a second; crouching he is smaller. */
  hero(): Seen {
    const P = this.g.player as Game['player'] & { crouching?: boolean };
    return this.seen.get('hero') ?? this.watch('hero', () => P.position, { tall: () => (P.crouching ? 1.15 : 1.72), every: 1 / 15 });
  }
  of(id: string): Seen | undefined {
    return this.seen.get(id);
  }
  drop(id: string) {
    this.seen.delete(id);
  }
  /** A patch that gives shade exactly: four corners in order round it. live: the corners move, as those of cloth on a line (gust.ts), and are read again in every frame. */
  cover(a: V3, b: V3, c: V3, d: V3, live = false) {
    const q: Quad = { a, b, c, d, x: 0, y: 0, z: 0, r: 0, h: 0, live };
    place(q);
    this.quads.push(q);
    return () => {
      const i = this.quads.indexOf(q);
      if (i >= 0) this.quads.splice(i, 1);
    };
  }
  /** A cloth roof on four poles: it is drawn, moves in the wind, throws its shadow, and is shade exactly where it hangs. yaw: where its low front looks. */
  sail(x: number, z: number, yaw = 0, o: SailOpts = {}) {
    const g = this.g,
      long = o.long ?? 5,
      deep = o.deep ?? 3.4,
      hi = o.high ?? 3.15,
      lo = o.low ?? 2.55,
      n = this.sails.length,
      y0 = g.world.floorAt(x, z),
      cs = Math.cos(yaw),
      sn = sin(yaw);
    const at = (u: number, v: number, out = V()) => out.set(x + cs * u + sn * v, y0 + hi + ((lo - hi) * (v + deep / 2)) / deep, z - sn * u + cs * v),
      q = new THREE.PlaneGeometry(1, 1, NX, NZ),
      P = q.attributes.position as THREE.BufferAttribute,
      rest = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      const fu = (i % (NX + 1)) / NX - 0.5,
        fv = floor(i / (NX + 1)) / NZ - 0.5,
        p = at(fu * long, fv * deep, _p),
        bow = 1 - 4 * fu * fu,
        dip = 1 - 4 * fv * fv;
      rest.set([p.x, p.y - 0.26 * bow * dip - 0.07 * (bow + dip), p.z], i * 3);
      P.setXYZ(i, rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]);
    }
    q.computeVertexNormals();
    const mesh = new THREE.Mesh(q, striped(o.dye ?? [1, 0, 2, 4][n % 4])),
      poles: THREE.Mesh[] = [];
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    this.root.add(mesh);
    for (const [u, v] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ]) {
      const c = at(u * long, v * deep),
        f = g.world.floorAt(c.x, c.z),
        l = c.y - f + 0.18,
        p = new THREE.Mesh(rod(0.028, l, 7), pole());
      p.position.set(c.x, f + l / 2, c.z);
      p.rotation.set(0.02 * sin(n + u * 7), 0, 0.025 * sin(n * 3 + v * 5));
      p.castShadow = true;
      this.root.add(p);
      poles.push(p);
    }
    g.engine.adopt(this.root);
    this.sails.push({ mesh, rest, seed: n * 1.7, x, z, poles });
    this.cover(at(-long / 2, -deep / 2), at(long / 2, -deep / 2), at(long / 2, deep / 2), at(-long / 2, deep / 2));
  }
  /** Can a bullet fly from a to b? Hills and mapped houses all the way; walls, stalls and cars for the last 120 m, where the physics has them round the player. */
  clear(a: V3, b: V3) {
    const g = this.g,
      w = g.world,
      dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z,
      flat = hypot(dx, dz),
      n = ceil(flat / 5);
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (w.heightAt(a.x + dx * k, a.z + dz * k) > a.y + dy * k - 0.15) return false;
    }
    const H = (this.hash ??= this.index()),
      tried = new Set<Building>();
    for (let d = 0; d <= flat; d += CELL / 2) {
      const k = d / (flat || 1);
      for (const B of H.get(key(a.x + dx * k, a.z + dz * k)) ?? []) {
        if (tried.has(B)) continue;
        tried.add(B);
        if (crosses(B, a, b)) return false;
      }
    }
    const l = hypot(dx, dy, dz),
      near = min(l - 0.5, 120);
    if (near < 0.5) return true;
    _d.set(dx / l, dy / l, dz / l);
    return !g.physics.raycast(_b.copy(b).addScaledVector(_d, -near - 0.4), _d, near, SOLID | G.VEHICLE | G.PROP);
  }
  /** The houses of the map by squares of 48 m, each in every square it comes near. */
  private index() {
    const H = new Map<number, Building[]>(),
      e = CELL / 2;
    for (const B of this.g.world.buildings) {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let i = 0; i < B.p.length; i += 2) {
        x0 = min(x0, B.p[i]);
        x1 = max(x1, B.p[i]);
        z0 = min(z0, B.p[i + 1]);
        z1 = max(z1, B.p[i + 1]);
      }
      for (let cx = floor((x0 - e) / CELL); cx <= floor((x1 + e) / CELL); cx++)
        for (let cz = floor((z0 - e) / CELL); cz <= floor((z1 + e) / CELL); cz++) {
          const k = cx * 4096 + cz;
          let l = H.get(k);
          if (!l) H.set(k, (l = []));
          l.push(B);
        }
    }
    return H;
  }
  /** The mapped houses that stand in a circle, for whoever looks for roofs. */
  houses(x: number, z: number, r: number) {
    const H = (this.hash ??= this.index()),
      out = new Set<Building>();
    for (let cx = floor((x - r) / CELL); cx <= floor((x + r) / CELL); cx++)
      for (let cz = floor((z - r) / CELL); cz <= floor((z + r) / CELL); cz++) for (const B of H.get(cx * 4096 + cz) ?? []) out.add(B);
    return [...out];
  }
  private update(dt: number) {
    const g = this.g,
      P = g.camera.position;
    this.t += dt;
    for (const q of this.quads) if (q.live) place(q);
    if ((this.clothT -= dt) <= 0) {
      this.clothT = 1.5;
      const c = ((this.cloth.length = 0), this.cloth);
      for (const l of g.world.cloth.values())
        for (let i = 0; i < l.length; i += 4)
          if (l[i + 3] > 1.2 && hypot(l[i] - P.x, l[i + 2] - P.z) < 150) c.push(l[i], l[i + 1], l[i + 2], min(2.5, sqrt(l[i + 3] / PI) * 1.12));
    }
    for (const w of this.seen.values()) {
      if ((w.t -= dt) <= 0) {
        w.t += w.every;
        if (w.t < 0) w.t = 0;
        const p = w.at(),
          sun = !!p && this.lit(p, w.tall());
        if (sun !== w.sun) {
          w.sun = sun;
          w.since = 0;
        }
      }
      w.since += dt;
      w.k += (+w.sun - w.k) * (1 - exp(-7 * dt));
    }
    /* the cloth roofs breathe with the wind: the corners hold, the middle lifts and beats */ const wind = g.sky.air.now.wind,
      t = this.t;
    for (const s of this.sails) {
      if (hypot(s.x - P.x, s.z - P.z) > 110) continue;
      const A = s.mesh.geometry.attributes.position as THREE.BufferAttribute,
        r = s.rest;
      for (let i = 0; i < A.count; i++) {
        const fu = (i % (NX + 1)) / NX - 0.5,
          fv = floor(i / (NX + 1)) / NZ - 0.5,
          free = (1 - 16 * fu * fu * fv * fv) * (0.3 + 0.7 * (1 - 4 * fu * fu) * (1 - 4 * fv * fv)),
          e = s.seed;
        A.setY(
          i,
          r[i * 3 + 1] +
            free *
              (wind * (0.17 + 0.13 * sin(t * 3.3 + fu * 5 + e) + 0.08 * sin(t * 6.1 + fv * 7 + e * 2) + 0.05 * sin(t * 11 + fu * 13 + fv * 9)) +
                0.012 * sin(t * 0.9 + e + fu * 3)),
        );
      }
      A.needsUpdate = true;
      s.mesh.geometry.computeVertexNormals();
    }
  }
  private end() {
    this.root.removeFromParent();
    for (const s of this.sails) {
      s.mesh.geometry.dispose();
      for (const p of s.poles) p.geometry.dispose();
    }
    this.sails = [];
    this.quads = [];
    this.seen.clear();
  }
}
const key = (x: number, z: number) => floor(x / CELL) * 4096 + floor(z / CELL);
function place(q: Quad) {
  const { a, b, c, d } = q;
  q.x = (a.x + b.x + c.x + d.x) / 4;
  q.y = min(a.y, b.y, c.y, d.y);
  q.h = max(a.y, b.y, c.y, d.y) - q.y;
  q.z = (a.z + b.z + c.z + d.z) / 4;
  q.r = max(hypot(a.x - q.x, a.z - q.z), hypot(b.x - q.x, b.z - q.z), hypot(c.x - q.x, c.z - q.z), hypot(d.x - q.x, d.z - q.z));
}
