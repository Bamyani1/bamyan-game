/** A piece of the real town without the game: its walls, houses and ground as the physics of the game had them, taken from a running game (tools/qa/minds.mjs --take). */
import fs from 'fs';
import { gunzipSync } from 'zlib';
import { G, Physics, RAPIER, SOLID, groups } from '../../../src/core/physics';

interface Piece { m: number; t: number[]; q: number[]; box?: number[]; hull?: number[]; v?: number[]; i?: number[]; rad?: number; hh?: number }
interface File { x: number; z: number; N: number; S: number; h: number[]; out: Piece[] }
/** Sandbags as in Latif's Roof: x, z, yaw, bags long. */
const BAGS: Record<string, [number, number, number, number][]> = { corner: [[96.5, -219.6, 1.5, 4], [95.5, -208.6, 1.62, 3], [139, -222.6, 1.45, 4]], post: [[206, -223.4, 1.5, 4], [229, -231.6, 1.35, 4], [245.4, -233.2, 1.45, 5], [259.6, -232.4, 1.45, 5], [250.6, -230.9, 0.02, 4]] };

/** Cars that stand there in Latif's Roof: x, z, yaw. */
const CARS: Record<string, [number, number, number][]> = { corner: [[73.2, -212.4, -1.46], [88, -222, -1.45]] };

export class Place {
  physics = new Physics(); x: number; z: number; private f: File;
  /** `bare`: without the sandbags and cars of the old fights */ constructor(public name: string, dir: string, private bare = false) { this.f = JSON.parse(gunzipSync(fs.readFileSync(`${dir}/${name}.json.gz`)).toString()); this.x = this.f.x; this.z = this.f.z; }
  async build() {
    const p = this.physics, f = this.f; await p.init(); const w = p.world;
    for (const o of f.out) {
      const d = o.box ? RAPIER.ColliderDesc.cuboid(o.box[0], o.box[1], o.box[2]) : o.hull ? RAPIER.ColliderDesc.convexHull(new Float32Array(o.hull)) : o.v ? RAPIER.ColliderDesc.trimesh(new Float32Array(o.v), new Uint32Array(o.i!)) : RAPIER.ColliderDesc.capsule(o.hh || 0.5, o.rad!); if (!d) continue;
      w.createCollider(d.setTranslation(o.t[0], o.t[1], o.t[2]).setRotation({ x: o.q[0], y: o.q[1], z: o.q[2], w: o.q[3] }).setCollisionGroups(groups(o.m & G.VEHICLE ? G.VEHICLE : G.STATIC, 0xffff)));
    }
    const n = f.N, v = new Float32Array(n * n * 3), ix: number[] = []; for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) v.set([f.x + (i - (n >> 1)) * f.S, f.h[k * n + i], f.z + (k - (n >> 1)) * f.S], (k * n + i) * 3);
    for (let k = 0; k < n - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    w.createCollider(RAPIER.ColliderDesc.trimesh(v, new Uint32Array(ix)).setCollisionGroups(groups(G.TERRAIN, 0xffff)));
    for (const [x, z, yaw, l] of (!this.bare && BAGS[this.name]) || []) p.staticBox(x, this.height(x, z) + 0.44, z, l * 0.25, 0.46, 0.2, yaw); for (const [x, z, yaw] of (!this.bare && CARS[this.name]) || []) p.staticBox(x, this.height(x, z) + 0.75, z, 0.9, 0.72, 2.2, yaw);
    w.step(); return this;
  }
  height(x: number, z: number) {
    const f = this.f, n = f.N, a = Math.max(0, Math.min(n - 1.001, (x - f.x) / f.S + (n >> 1))), b = Math.max(0, Math.min(n - 1.001, (z - f.z) / f.S + (n >> 1))), i = a | 0, k = b | 0, u = a - i, v = b - k, o = k * n + i, h = f.h;
    return (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + n] * (1 - u) + h[o + n + 1] * u) * v;
  }
  floor = (x: number, z: number) => this.height(x, z);
  private body = new RAPIER.Capsule(0.35, 0.27);
  fits(x: number, y: number, z: number) { return !this.physics.world.intersectionWithShape({ x, y: y + 1.05, z }, { x: 0, y: 0, z: 0, w: 1 }, this.body, undefined, groups(0xffff, G.STATIC | G.VEHICLE)); }
  /** A free place near there, or null: not in a house and not shut in. */
  free(x: number, z: number) { const y = this.height(x, z), p = this.physics; return this.fits(x, y, z) && p.far(x, y + 2, z, p.aim(0, 1, 0), 8, SOLID) < 0; }
}
