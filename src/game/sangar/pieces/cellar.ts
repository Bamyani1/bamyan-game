import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { G, groups } from '../../../core/physics';
import type { Game, V3 } from '../../../core/types';
import { K as KIND, Props, propMaterial } from '../../../world/heritage/props';
import { fb, smax, smin, type Frame } from '../../../world/heritage/lib';
import { rockMaterial, shared, type TexSet } from '../../../world/heritage/rock';
import { nets, type Sdf } from '../../../world/heritage/sdf';
import type { Hall } from '../../../world/town/rooms/halls';
import { lamp as lampModel } from '../../kit';
import { heap, share, std } from '../../life/things';
import type { Run } from '../../run';
/** Cellars under Bamyan and the ways dug between them. They lie at their true places on the map, but far below, where nothing of the town is drawn. In and out goes through a hatch, behind a fade. */
export const DEEP = -300;
/** Local frame of a room: `a` metres along `yaw` (0 looks to +z), `b` metres to the left of that. */
export interface Room {
  id: string;
  x: number;
  z: number;
  yaw: number;
  /** half length, half width, height in the middle */ L: number;
  W: number;
  h: number;
  /** what is in it */ use: 'tea' | 'store' | 'wet' | 'tin' | 'long' | 'bare';
  /** where the ladder stands: a, b */ hatch: [number, number];
  lamps: [number, number][];
}
/** A way from room to room: x, z of its corners, both ends inside a room. */
export interface Way {
  id: string;
  pts: [number, number][];
  /** half width and height */ w?: number;
  h?: number;
  /** a small lamp for whoever digs, so many metres from the far end */ lamp?: number;
}
export interface Plan {
  rooms: Room[];
  ways: Way[];
}
export interface Lamp {
  id: string;
  pos: V3;
  on: boolean;
  /** how bright now, and when it burns */ k: number;
  full: number;
  o: THREE.Object3D;
  room: string;
}
const E90 = Math.PI / 2,
  H = 0.2,
  TILE = 110,
  clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  step = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
/** The seven cellars between the tea house and the potato market. The two ends are real places; the owners are invented. */
export const SEVEN: Record<string, Room> = {
  tea: {
    id: 'tea',
    x: -35,
    z: -189,
    yaw: E90,
    L: 4.3,
    W: 2.7,
    h: 2.7,
    use: 'tea',
    hatch: [-3.3, -1.2],
    lamps: [
      [-0.6, 1.9],
      [3.2, -2],
    ],
  },
  hawa: {
    id: 'hawa',
    x: -23.6,
    z: -190,
    yaw: E90,
    L: 4.4,
    W: 3,
    h: 2.8,
    use: 'store',
    hatch: [-0.6, 2.1],
    lamps: [
      [-1.8, -2.2],
      [2.9, 2.2],
    ],
  },
  wet: {
    id: 'wet',
    x: 122,
    z: -180,
    yaw: E90 + 0.12,
    L: 4.6,
    W: 2.9,
    h: 2.7,
    use: 'wet',
    hatch: [-0.4, 2],
    lamps: [
      [-2.4, -2.1],
      [2.6, 2.1],
    ],
  },
  tin: {
    id: 'tin',
    x: 126,
    z: -207,
    yaw: E90 - 0.1,
    L: 4.4,
    W: 3,
    h: 2.8,
    use: 'tin',
    hatch: [-0.4, -2.1],
    lamps: [
      [-2.4, 2.2],
      [2.6, -2.1],
    ],
  },
  post: {
    id: 'post',
    x: 312,
    z: -186,
    yaw: E90 - 0.08,
    L: 4.3,
    W: 2.8,
    h: 2.6,
    use: 'bare',
    hatch: [-0.4, 2],
    lamps: [
      [-2.4, -2],
      [2.5, 2],
    ],
  },
  road: {
    id: 'road',
    x: 322,
    z: -217,
    yaw: E90 + 0.1,
    L: 4.8,
    W: 2.8,
    h: 2.8,
    use: 'long',
    hatch: [-0.4, -2],
    lamps: [
      [-2.6, 2],
      [2.8, -2],
    ],
  },
  market: {
    id: 'market',
    x: 523,
    z: -212,
    yaw: E90,
    L: 5,
    W: 3.2,
    h: 3,
    use: 'store',
    hatch: [3.4, 1.9],
    lamps: [
      [-2.6, -2.4],
      [1.6, 2.4],
    ],
  },
};
/** Bends a little, as hands dig: no way is a ruler line. */
export function between(a: Room, b: Room, bow = 0): Way {
  const A: [number, number] = spotOf(a, a.L - 0.6, 0),
    B: [number, number] = spotOf(b, -b.L + 0.6, 0),
    l = Math.hypot(B[0] - A[0], B[1] - A[1]),
    n = Math.max(1, Math.round(l / 24)),
    nx = -(B[1] - A[1]) / l,
    nz = (B[0] - A[0]) / l,
    pts: [number, number][] = [A];
  for (let i = 1; i < n; i++) {
    const t = i / n,
      o = Math.sin(t * Math.PI) * bow + Math.sin(i * 2.4 + a.x) * 2.6;
    pts.push([A[0] + (B[0] - A[0]) * t + nx * o, A[1] + (B[1] - A[1]) * t + nz * o]);
  }
  pts.push(B);
  return { id: `${a.id}-${b.id}`, pts };
}
const spotOf = (r: Room, a: number, b: number): [number, number] => {
  const s = Math.sin(r.yaw),
    c = Math.cos(r.yaw);
  return [r.x + a * s + b * c, r.z + a * c - b * s];
};
/** Along a way: place and direction at `s` metres. */
export function along(w: Way, s: number) {
  let i = 1;
  for (; i < w.pts.length - 1; i++) {
    const l = Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1]);
    if (s <= l) break;
    s -= l;
  }
  const [ax, az] = w.pts[i - 1],
    [bx, bz] = w.pts[i],
    l = Math.hypot(bx - ax, bz - az) || 1,
    k = s / l;
  return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(bx - ax, bz - az) };
}
export const lengthOf = (w: Way) => {
  let l = 0;
  for (let i = 1; i < w.pts.length; i++) l += Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1]);
  return l;
};

/* ---- the shape: negative is air, y from the floor ---- */
interface Seg {
  ax: number;
  az: number;
  dx: number;
  dz: number;
  l: number;
  w: number;
  h: number;
}
const segs = (w: Way): Seg[] =>
  w.pts.slice(1).map(([x, z], i) => {
    const [ax, az] = w.pts[i],
      l = Math.hypot(x - ax, z - az);
    return { ax, az, dx: (x - ax) / l, dz: (z - az) / l, l, w: w.w ?? 0.86, h: w.h ?? 2.2 };
  });
const flatRoom = (r: Room, x: number, z: number) => {
  const s = Math.sin(r.yaw),
    c = Math.cos(r.yaw),
    dx = x - r.x,
    dz = z - r.z,
    qa = Math.abs(dx * s + dz * c) - r.L + 0.7,
    qb = Math.abs(dx * c - dz * s) - r.W + 0.7;
  return Math.hypot(Math.max(qa, 0), Math.max(qb, 0)) + Math.min(Math.max(qa, qb), 0) - 0.7;
};
const offWay = (q: Seg, x: number, z: number) => {
  const px = x - q.ax,
    pz = z - q.az,
    t = clamp(px * q.dx + pz * q.dz, 0, q.l);
  return Math.hypot(px - q.dx * t, pz - q.dz * t);
};
/** Metres to the walls on the floor plan, negative inside. */
const onPlan = (rooms: Room[], ways: Seg[], x: number, z: number) => {
  let d = 1e9;
  for (const r of rooms) d = Math.min(d, flatRoom(r, x, z));
  for (const q of ways) d = Math.min(d, offWay(q, x, z) - q.w);
  return d;
};
function shape(rooms: Room[], ways: Seg[], rough: number): Sdf {
  const T = rooms.map((r) => ({ r, s: Math.sin(r.yaw), c: Math.cos(r.yaw) }));
  return (x, y, z) => {
    let d = 1e9;
    for (const { r, s, c } of T) {
      const p = flatRoom(r, x, z);
      if (p > 3) {
        d = Math.min(d, p);
        continue;
      }
      const b = clamp(((x - r.x) * c - (z - r.z) * s) / r.W, -1.2, 1.2);
      d = Math.min(d, smax(p, (y - r.h + 0.42 * r.h * b * b) * 0.86, 0.35));
    }
    for (const q of ways) {
      const o = offWay(q, x, z);
      if (o > q.w + 3) {
        d = Math.min(d, o - q.w);
        continue;
      }
      const u = o - q.w + 0.66,
        v = y - q.h + 0.66,
        a = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - 0.66;
      d = smin(d, a, 0.3);
    }
    if (rough && Math.abs(d) < 0.8) d += rough * (fb(x * 0.9, y * 0.9, z * 0.9, 2) * 0.34 + fb(x * 3.1, y * 3.1, z * 3.1, 2) * 0.15);
    return Math.max(d, -y + (rough ? fb(x * 1.4, 3, z * 1.4, 2) * 0.07 : 0));
  };
}
interface Tile {
  mesh: THREE.Mesh;
  walls: Float32Array;
  idx: Uint32Array;
  n: Float32Array;
}
const tiles = new Map<string, Tile>();
type Glow = [x: number, y: number, z: number];
/** Lamp light thrown about by the walls, 0..1. */
const shine = (L: Glow[], x: number, y: number, z: number, nx = 0, ny = 0, nz = 0) => {
  let g = 0;
  for (const [a, b, c] of L) {
    const X = a - x,
      Y = b - y,
      Z = c - z,
      d2 = X * X + Y * Y + Z * Z;
    if (d2 > 120) continue;
    const l = Math.sqrt(d2) || 1;
    g += ((0.35 + 0.65 * Math.max(0, (X * nx + Y * ny + Z * nz) / l)) / (1 + d2 * 0.3)) * (1 - d2 / 120);
  }
  return Math.min(1, g);
};
const mats = { earth: null as THREE.MeshStandardMaterial | null, prop: null as THREE.MeshStandardMaterial | null },
  env = shared();
/** The earth of the walls and everything of wood and iron: the programs of the caves, with other pictures. */
export async function materials(g: Game) {
  if (mats.earth) return mats as { earth: THREE.MeshStandardMaterial; prop: THREE.MeshStandardMaterial };
  const set = async (n: string, avg: number[]): Promise<TexSet> => {
    const e = await g.assets.ext(n),
      [col, nor, arm] = await Promise.all([
        g.assets.texture(`textures/${n}_col.${e}`, true),
        g.assets.texture(`textures/${n}_nor.${e}`),
        g.assets.texture(`textures/${n}_arm.${e}`),
      ]);
    return { col, nor, arm, avg: new THREE.Vector3(...avg.map((v) => (v / 255) ** 2.2)) };
  };
  const [a, b] = await Promise.all([set('cliff_rock_b', [180, 146, 108]), set('dry_dirt', [176, 146, 110])]),
    far: Frame = { ox: 1e5, oz: 1e5, tx: 1, tz: 0, nx: 0, nz: 1, y0: 0, u: 0 };
  env.env.value = 1.1;
  env.lamp.value = 0.5;
  mats.earth = rockMaterial(env, null, far, far, 'mud', a, b);
  mats.prop = propMaterial(env);
  mats.prop.userData.snow = false;
  for (const m of [mats.earth, mats.prop]) g.engine.adoptMaterial(m);
  return mats as { earth: THREE.MeshStandardMaterial; prop: THREE.MeshStandardMaterial };
}
function bake(t: Tile, L: Glow[]) {
  const p = t.mesh.geometry.attributes.position.array,
    k = t.mesh.geometry.attributes.k as THREE.BufferAttribute,
    a = k.array as Uint8Array;
  for (let i = 0, n = p.length / 3; i < n; i++)
    a[i * 4 + 2] = shine(L, p[i * 3], p[i * 3 + 1] - DEEP, p[i * 3 + 2], t.n[i * 3], t.n[i * 3 + 1], t.n[i * 3 + 2]) * 255;
  k.needsUpdate = true;
}
/** One square of the plan with everything of it that is hollow. */
function tile(i: number, k: number, rooms: Room[], ways: Seg[], mat: THREE.Material): Tile {
  const key = JSON.stringify([i, k, rooms.map((r) => [r.x, r.z, r.yaw, r.L, r.W, r.h]), ways]),
    old = tiles.get(key);
  if (old) return old;
  const f = shape(rooms, ways, 1),
    top = Math.ceil(3.6 / H),
    N = nets(f, H, [i * TILE, -2, k * TILE], [(i + 1) * TILE, top, (k + 1) * TILE], true),
    n = N.pos.length / 3,
    nor = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    kd = new Uint8Array(n * 4),
    P = N.pos,
    e = 0.09;
  for (let q = 0; q < n; q++) {
    const x = P[q * 3],
      y = P[q * 3 + 1],
      z = P[q * 3 + 2],
      X = f(x - e, y, z) - f(x + e, y, z),
      Y = f(x, y - e, z) - f(x, y + e, z),
      Z = f(x, y, z - e) - f(x, y, z + e),
      l = Math.hypot(X, Y, Z) || 1;
    nor[q * 3] = X / l;
    nor[q * 3 + 1] = Y / l;
    nor[q * 3 + 2] = Z / l;
    uv[q * 2 + 1] = y;
    kd[q * 4] = 255;
    kd[q * 4 + 1] = 60 + 50 * step(0, 1.2, y);
    kd[q * 4 + 3] = 128;
    P[q * 3 + 1] = y + DEEP;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('k', new THREE.BufferAttribute(kd, 4, true));
  g.setIndex(new THREE.BufferAttribute(N.idx, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'cellar';
  mesh.castShadow = mesh.receiveShadow = true;
  const c = nets(shape(rooms, ways, 0), H * 2, [(i * TILE) / 2, -2, (k * TILE) / 2], [((i + 1) * TILE) / 2, Math.ceil(top / 2), ((k + 1) * TILE) / 2]);
  for (let q = 1; q < c.pos.length; q += 3) c.pos[q] += DEEP;
  const t = { mesh, walls: c.pos, idx: c.idx, n: nor };
  tiles.set(key, t);
  return t;
}
/** Lamps of the town above that burn down here while he is below: their number is part of every material, so none may be added. */
class Borrowed {
  private l: { o: THREE.PointLight; p: V3; c: THREE.Color; d: number; e: number }[] = [];
  private f = () => this.set();
  private t = 0;
  constructor(
    private g: Game,
    private lamps: () => Iterable<Lamp>,
  ) {}
  get on() {
    return this.l.length > 0;
  }
  take() {
    if (this.on) return;
    for (const o of this.g.scene.getObjectByName('town')?.children ?? [])
      if ((o as THREE.PointLight).isPointLight) {
        const q = o as THREE.PointLight;
        this.l.push({ o: q, p: q.position.clone(), c: q.color.clone(), d: q.distance, e: q.decay });
      }
    this.g.engine.before.push(this.f);
  }
  give() {
    const b = this.g.engine.before,
      i = b.indexOf(this.f);
    if (i >= 0) b.splice(i, 1);
    for (const q of this.l) {
      q.o.position.copy(q.p);
      q.o.color.copy(q.c);
      q.o.distance = q.d;
      q.o.decay = q.e;
      q.o.intensity = 0;
    }
    this.l = [];
  }
  private set() {
    this.t = this.g.time;
    for (const q of this.g.engine.csm.lights) q.intensity = 0;
    /* no moon through the joints of the walls */ const c = this.g.camera.position,
      near = [...this.lamps()]
        .filter((q) => q.k > 0.01)
        .map((q) => ({ q, d: q.pos.distanceTo(c) }))
        .filter((q) => q.d < 30)
        .sort((a, b) => a.d - b.d);
    this.l.forEach(({ o }, i) => {
      if (i === this.l.length - 1) {
        /* what the walls throw back, so that nobody is a black figure from behind */ o.position.copy(c);
        o.position.y += 0.35;
        o.color.setRGB(1, 0.76, 0.52);
        o.distance = 7;
        o.decay = 0.9;
        o.intensity = 0.12 + Math.min(0.5, near.reduce((q, n) => q + n.q.k / (1 + n.d * n.d * 0.06), 0) * 0.5);
        return;
      }
      const n = near[i];
      if (!n) {
        o.intensity = 0;
        return;
      }
      const { q, d } = n,
        s = q.pos.x * 3.1 + q.pos.z;
      o.position.copy(q.pos);
      o.position.y += 0.1;
      o.color.setRGB(1, 0.66, 0.36);
      o.distance = 15;
      o.decay = 1.6;
      o.intensity = 7.5 * q.k * step(30, 20, d) * (0.94 + 0.04 * Math.sin(this.t * 7 + s) + 0.03 * Math.sin(this.t * 17.3 + s * 2));
    });
  }
}
const dark = () => (dim ??= std(0x2a2622, 0.4));
let dim: THREE.MeshStandardMaterial | undefined;
export class Cellars {
  readonly root = new THREE.Group();
  lamps = new Map<string, Lamp>();
  below = false;
  /** water on the floor of a room, metres */ water = new Map<string, number>();
  private cols: RAPIER.Collider[] = [];
  private shown: Tile[] = [];
  private dress: THREE.Object3D[] = [];
  private pools = new Map<string, THREE.Mesh>();
  private halls: Hall[] = [];
  private lights: Borrowed;
  private segs: Seg[] = [];
  private rain: ReturnType<Game['audio']['loop']> | null = null;
  plan: Plan = { rooms: [], ways: [] };
  private floor = (x: number, z: number) => (onPlan(this.plan.rooms, this.segs, x, z) < 0.5 ? DEEP : null);
  constructor(private m: Run) {
    const g = m.g;
    this.root.name = 'cellars';
    g.scene.add(this.root);
    g.world.deep.push(this.floor);
    this.lights = new Borrowed(g, () => this.lamps.values());
    m.after(() => this.remove());
    m.each((dt) => this.tick(dt), true);
  }
  room(id: string) {
    return this.plan.rooms.find((r) => r.id === id) ?? SEVEN[id];
  }
  way(id: string) {
    return this.plan.ways.find((w) => w.id === id)!;
  }
  /** A place in a room. */ at(id: string, a: number, b: number, up = 0) {
    const [x, z] = spotOf(this.room(id), a, b);
    return new THREE.Vector3(x, DEEP + up, z);
  }
  /** The same with the way he looks: `turn` from the room's own direction. */ spot(id: string, a: number, b: number, turn = 0) {
    const p = this.at(id, a, b);
    return { x: p.x, y: p.y, z: p.z, yaw: this.room(id).yaw + turn };
  }
  /** A place on a way. */ on(id: string, s: number, side = 0, turn = 0) {
    const w = this.way(id),
      p = along(w, s < 0 ? lengthOf(w) + s : s);
    return { x: p.x + Math.cos(p.yaw) * side, y: DEEP, z: p.z - Math.sin(p.yaw) * side, yaw: p.yaw + turn };
  }
  /** The room or way he stands in. */ get where() {
    const p = this.m.g.player.position;
    return this.plan.rooms.find((r) => flatRoom(r, p.x, p.z) < 0.2)?.id ?? null;
  }

  /** Digs the plan. Rooms and ways that were there before stay as they are. */
  async dig(plan: Plan) {
    const m = this.m,
      g = m.g,
      M = await m.guard(materials(g));
    this.bare();
    this.plan = plan;
    this.segs = plan.ways.flatMap(segs);
    for (const r of plan.rooms) r.lamps.forEach(([a, b], i) => this.lamp(`${r.id}${i}`, this.at(r.id, a, b, 1.72), r.id));
    for (const w of plan.ways) {
      const l = lengthOf(w);
      if (w.lamp) {
        const p = this.on(w.id, -w.lamp, 0.68);
        this.lamp(`${w.id}-dig`, new THREE.Vector3(p.x, DEEP + 1.12, p.z), w.id, 0.45);
      }
      for (let s = 6, i = 0; s < l - (w.lamp ?? 0) - 4.5; s += 11, i++) {
        const p = this.on(w.id, s, i % 2 ? 0.66 : -0.66);
        this.lamp(`${w.id}${i}`, new THREE.Vector3(p.x, DEEP + 1.55, p.z), w.id);
      }
    }
    const S = TILE * H,
      todo = new Map<string, [number, number]>(),
      touch = (x: number, z: number, r: number) => {
        for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++)
          for (let k = Math.floor((z - r) / S); k <= Math.floor((z + r) / S); k++) todo.set(`${i},${k}`, [i, k]);
      };
    for (const r of plan.rooms) touch(r.x, r.z, r.L + 1);
    for (const q of this.segs) for (let s = 0; s <= q.l; s += 4) touch(q.ax + q.dx * s, q.az + q.dz * s, 2);
    let t = performance.now();
    for (const [i, k] of todo.values()) {
      const X = (i + 0.5) * S,
        Z = (k + 0.5) * S,
        R = S * 0.71 + 3,
        rooms = plan.rooms.filter((r) => Math.hypot(r.x - X, r.z - Z) < R + Math.hypot(r.L, r.W)),
        ways = this.segs.filter((q) => offWay(q, X, Z) < R),
        q = tile(i, k, rooms, ways, M.earth);
      bake(q, this.glow(X, Z, S));
      this.root.add(q.mesh);
      this.shown.push(q);
      if (q.idx.length)
        this.cols.push(
          g.physics.world.createCollider(RAPIER.ColliderDesc.trimesh(q.walls, q.idx).setFriction(0.9).setCollisionGroups(groups(G.STATIC, 0xffff))),
        );
      if (performance.now() - t > 12) {
        await m.wait(0);
        t = performance.now();
      }
    }
    const box = (x: number, z: number, hx: number, hz: number, yaw: number) => this.cols.push(g.physics.staticBox(x, DEEP - 0.5, z, hx, 0.5, hz, yaw));
    for (const r of plan.rooms) box(r.x, r.z, r.W + 0.6, r.L + 0.6, r.yaw);
    for (const q of this.segs) box(q.ax + (q.dx * q.l) / 2, q.az + (q.dz * q.l) / 2, q.w + 0.6, q.l / 2 + 0.6, Math.atan2(q.dx, q.dz));
    for (const r of plan.rooms) this.halls.push(this.hall(r.id, r.x, r.z, Math.cos(r.yaw), -Math.sin(r.yaw), r.W * 2, r.L * 2, r.h));
    for (const q of this.segs) this.halls.push(this.hall('way', q.ax + (q.dx * q.l) / 2, q.az + (q.dz * q.l) / 2, q.dz, -q.dx, q.w * 2, q.l, q.h));
    this.list(true);
    this.frames(M.prop);
    await m.guard(this.furnish(M.prop));
    g.engine.adopt(this.root);
  }
  private hall(id: string, x: number, z: number, ax: number, az: number, w: number, d: number, h: number): Hall {
    return { kind: 'shop', group: `cellar_${id}`, x, y: DEEP, z, ax, az, w, d, h: h + 0.6, door: [x, DEEP + 60, z], fire: null, leaf: false };
  }
  private list(on: boolean) {
    const w = this.m.g.world;
    w.halls = (w.halls ?? []).filter((h) => !this.halls.includes(h));
    if (on) w.halls.push(...this.halls);
  }
  private glow(x: number, z: number, r: number): Glow[] {
    return [...this.lamps.values()].filter((l) => l.on && Math.hypot(l.pos.x - x, l.pos.z - z) < r + 10).map((l) => [l.pos.x, l.pos.y - DEEP, l.pos.z]);
  }
  private lamp(id: string, pos: V3, room: string, full = 1) {
    const o = lampModel();
    o.position.copy(pos);
    o.position.y -= 0.17;
    this.root.add(o);
    this.lamps.set(id, { id, pos, on: true, k: full, full, o, room });
  }
  /** Lights or puts out one lamp; the walls round it go dark with it. */
  light(id: string, on: boolean) {
    const l = this.lamps.get(id);
    if (!l || l.on === on) return;
    l.on = on;
    const S = TILE * H;
    l.o.traverse((q) => {
      const n = q as THREE.Mesh;
      if ((q as unknown as THREE.Sprite).isSprite) q.visible = on;
      else if (n.isMesh) {
        const k = n.userData as { was?: THREE.Material };
        k.was ??= n.material as THREE.Material;
        if ((k.was as THREE.MeshStandardMaterial).emissiveIntensity > 2) n.material = on ? k.was : dark();
      }
    });
    this.m.g.engine.adopt(l.o);
    for (const t of this.shown) {
      const b = t.mesh.geometry.boundingBox!;
      if (b.distanceToPoint(l.pos) < 11) bake(t, this.glow((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, S));
    }
  }
  /** Posts and beams of the ways, thicker and thinner, none quite straight. */
  private frames(mat: THREE.Material) {
    for (const w of this.plan.ways) {
      const L = lengthOf(w);
      for (let a = 0; a < L; a += 24) {
        const P = new Props();
        P.sky = 0.25;
        let n = 0;
        for (let s = Math.max(1.6, a); s < Math.min(L - 1.6, a + 24); s += 2.9 + 0.7 * Math.sin(a + s * 5)) {
          const p = along(w, s),
            c = Math.cos(p.yaw),
            d = -Math.sin(p.yaw),
            half = (w.w ?? 0.86) - 0.05,
            j = (k: number) => Math.sin(s * 12.9 + k * 7.3),
            top = (w.h ?? 2.2) - 0.13;
          P.lamp = shine(this.glow(p.x, p.z, 0), p.x, 1.2, p.z);
          n++;
          const at = (o: number, y: number): [number, number, number] => [p.x + c * o, DEEP + y, p.z + d * o];
          for (const e of [-1, 1]) {
            const n = P.p.length;
            P.rod(
              at(e * (half + 0.03 * j(e)), -0.1),
              at(e * (half - 0.09 + 0.03 * j(e + 3)), top),
              0.062 + 0.012 * j(e + 5),
              'wood',
              j(e) > 0 ? 0x7a5c3a : 0x67492e,
              8,
            );
            /* for him alone: his friends keep to the middle by themselves */ const ph = this.m.g.physics;
            this.cols.push(ph.world.createCollider(ph.hullDesc(P.since(n)).setFriction(0).setCollisionGroups(groups(G.FACE, G.PLAYER))));
          }
          P.rod(at(-half - 0.12, top + 0.03 * j(9)), at(half + 0.12, top + 0.03 * j(11)), 0.075, 'wood', 0x72532f, 8);
          if (j(2) > 0.1) P.box([p.x, DEEP + top + 0.12, p.z], [half * 1.7, 0.035, 1.3], 'wood', 0x6f5536, [0, p.yaw, 0.04 * j(4)]);
        }
        if (n) this.add(P.mesh(mat, 'cellar-frames'));
      }
    }
  }
  private add<T extends THREE.Object3D>(o: T) {
    this.root.add(o);
    this.dress.push(o);
    return o;
  }
  private solid(p: V3, yaw: number, hx: number, hy: number, hz: number) {
    this.cols.push(this.m.g.physics.staticBox(p.x, DEEP + hy, p.z, hx, hy, hz, yaw));
  }
  /** A thing from the props folder. */
  async prop(
    name: string,
    room: string,
    a: number,
    b: number,
    turn = 0,
    o: { up?: number; solid?: [number, number, number]; tilt?: number; size?: number } = {},
  ) {
    const g = share(await this.m.guard(this.m.g.assets.instance(`props/${name}.glb`)));
    if (!g) return null;
    const p = this.at(room, a, b, o.up ?? 0);
    g.position.copy(p);
    g.rotation.set(o.tilt ?? 0, this.room(room).yaw + turn, 0, 'YXZ');
    if (o.size) g.scale.setScalar(o.size);
    this.add(g);
    if (o.solid) this.solid(p, this.room(room).yaw + turn, ...o.solid);
    return g;
  }
  private async furnish(mat: THREE.Material) {
    const jobs: Promise<unknown>[] = [];
    for (const r of this.plan.rooms) {
      const P = new Props(),
        id = r.id,
        Y = r.yaw,
        [ha, hb] = r.hatch,
        box = (a: number, b: number, up: number, s: [number, number, number], kind: keyof typeof KIND, c: number, turn = 0, tilt = 0) => {
          const p = this.at(id, a, b, up);
          P.lamp = shine(this.glow(p.x, p.z, 4), p.x, up, p.z) * 0.8;
          P.sky = 0.25;
          P.box([p.x, p.y, p.z], s, kind, c, [tilt, Y + turn, 0]);
        },
        rod = (a: number, b: number, u: number, a1: number, b1: number, u1: number, w: number, c = 0x74552f) => {
          const p = this.at(id, a, b, u),
            q = this.at(id, a1, b1, u1);
          P.lamp = shine(this.glow(p.x, p.z, 4), (p.x + q.x) / 2, (u + u1) / 2, (p.z + q.z) / 2) * 0.8;
          P.sky = 0.25;
          P.rod([p.x, p.y, p.z], [q.x, q.y, q.z], w, 'wood', c, 9);
        };
      /* two beams across on posts */ for (const a of [-r.L * 0.42, r.L * 0.42]) {
        const top = r.h * 0.84;
        for (const e of [-1, 1]) rod(a, e * (r.W - 0.32), -0.1, a + 0.03 * e, e * (r.W - 0.36), top, 0.085);
        rod(a, -r.W, top + 0.05, a, r.W, top + 0.02, 0.1);
      }
      /* the hatch: a ladder up to a wooden lid */ const s = hb > 0 ? 1 : -1,
        lid = r.h - 0.42 * r.h * (hb / r.W) ** 2;
      for (const e of [-0.24, 0.24]) rod(ha + e, hb - 0.75 * s, -0.05, ha + e, hb - 0.08 * s, lid + 0.35, 0.032, 0x8a6a42);
      for (let i = 1; i < 9; i++) {
        const k = i / 9.4;
        rod(ha - 0.27, hb - 0.75 * s + 0.67 * s * k, lid * 1.13 * k, ha + 0.27, hb - 0.75 * s + 0.67 * s * k, lid * 1.13 * k, 0.02, 0x94734a);
      }
      for (let i = -2; i <= 2; i++) box(ha + i * 0.2, hb, lid + 0.02 * Math.sin(i * 5), [0.95, 0.05, 0.185], 'wood', i % 2 ? 0x6d5233 : 0x7c5f3c, 0);
      this.solid(this.at(id, ha, hb - 0.4 * s), Y, 0.2, 1, 0.32);
      const shelf = (a: number, e: number, n: number) => {
        for (const u of [0.55, 1.05, 1.5]) box(a, e * (r.W - 0.36), u, [0.34, 0.035, 1.7], 'wood', 0x76592f, 0);
        for (const q of [-0.82, 0.82]) for (const w of [0.2, 0.5]) rod(a + q, e * (r.W - w), 0, a + q, e * (r.W - w), 1.6, 0.025);
        for (let i = 0; i < n; i++) {
          const q = -0.7 + (i % 5) * 0.34,
            u = [0.57, 1.07, 1.52][i % 3],
            p = this.at(id, a + q, e * (r.W - 0.35), u);
          P.lathe(
            [p.x, p.y, p.z],
            [
              [0.001, 0],
              [0.07 + 0.02 * (i % 2), 0.01],
              [0.085, 0.09],
              [0.06, 0.17],
              [0.062, 0.2],
              [0.001, 0.2],
            ],
            i % 4 ? 'mud' : 'metal',
            [0x9c6a43, 0x7d5a3e, 0xb08a5e, 0x6a7478][i % 4],
            undefined,
            12,
          );
        }
        this.solid(this.at(id, a, e * (r.W - 0.36)), Y, 0.2, 0.8, 0.9);
      };
      const roots = (a: number, b: number, R: number, n: number) => {
        const o = this.add(heap(tuber(), tuberM(), R, 0.052, n, [0xb8926a, 0x8d6a49]));
        o.position.copy(this.at(id, a, b, -0.02));
        o.rotation.y = a * 3;
        this.solid(o.position, 0, R * 0.7, 0.25, R * 0.7);
      };
      const put = (n: string, a: number, b: number, turn = 0, o: Parameters<Cellars['prop']>[5] = {}) => jobs.push(this.prop(n, id, a, b, turn, o));
      const sack = (a: number, b: number, t: number, open = false) => put(open ? 'sack_potatoes_open' : 'sack', a, b, t, { solid: [0.24, 0.35, 0.24] });
      if (r.use === 'tea') {
        shelf(-0.9, 1, 13);
        put('chest_wood', 0.9, -2.2, 0, { solid: [0.4, 0.3, 0.3] });
        sack(-1.6, -2.2, 0.4);
        sack(-2.1, -2.0, 1.4);
        sack(-1.1, -2.25, 2.2, true);
        put('barrel_metal', 2.4, 2.1, 0.5, { solid: [0.3, 0.45, 0.3] });
        put('wicker_basket', 1.7, 2.1, 0.8);
      }
      if (r.use === 'store') {
        roots(-3.2, -1.7, 0.85, 7);
        sack(-1.9, -2.3, 0.2);
        sack(-1.35, -2.35, 1.2);
        sack(-0.7, -2.3, 2.6, true);
        put('crate_potatoes', 1.2, -2.3, 0.1, { solid: [0.27, 0.17, 0.18] });
        put('crate_potatoes', 1.8, -2.35, -0.06, { solid: [0.27, 0.17, 0.18] });
        put('crate_potatoes', 1.5, -2.33, 0.2, { up: 0.33 });
        shelf(1.6, 1, 9);
      }
      if (r.use === 'wet') {
        put('crate_wood', 2.6, -2.1, 0.2, { solid: [0.3, 0.2, 0.25] });
        put('bucket_wood', -2.6, 1.9, 0.4);
        roots(-3.3, -1.5, 0.6, 5);
        shelf(1.6, 1, 6);
      }
      if (r.use === 'tin') {
        shelf(1.6, 1, 14);
        put('water_jug', -1.9, 2.4, 0.3);
        put('barrel_metal', -3.4, 1.9, 0.2, { solid: [0.3, 0.45, 0.3] });
        for (let i = 0; i < 6; i++) {
          const p = this.at(id, -1.2 + (i % 3) * 0.42, 2.3 - 0.4 * (i > 2 ? 1 : 0), 0.004);
          P.lamp = 0.4;
          P.lathe(
            [p.x, p.y, p.z],
            [
              [0.001, 0.01],
              [0.13, 0.01],
              [0.17, 0.1],
              [0.175, 0.11],
              [0.165, 0.1],
              [0.12, 0.02],
              [0.001, 0.02],
            ],
            'metal',
            0xa9b0b0,
            undefined,
            20,
          );
        }
        box(0.9, -1.9, 0.2, [0.32, 0.4, 0.32], 'wood', 0x5e452c);
        box(0.9, -1.9, 0.44, [0.12, 0.09, 0.3], 'metal', 0x5c6164);
        this.solid(this.at(id, 0.9, -1.9), Y, 0.18, 0.25, 0.18);
      }
      if (r.use === 'bare') {
        sack(2.7, -2, 0.3);
        put('crate_wood', -2.7, -1.9, 0.3, { solid: [0.3, 0.2, 0.25] });
        for (const a of [-0.6, 0.8]) rod(a, 0.9, -0.1, a + 0.05, 0.9, 2.5, 0.09, 0x67492e);
        this.solid(this.at(id, -0.6, 0.9), Y, 0.09, 1.2, 0.09);
        this.solid(this.at(id, 0.8, 0.9), Y, 0.09, 1.2, 0.09);
      }
      if (r.use === 'long') {
        roots(-3.6, 1.6, 0.7, 6);
        put('crate_onions', 1.6, 2.2, 0.1, { solid: [0.27, 0.17, 0.18] });
        put('crate_onions', 2.2, 2.2, 0.2, { solid: [0.27, 0.17, 0.18] });
        sack(0.4, 2.2, 0.9);
      }
      this.add(P.mesh(mat, `cellar-${id}`));
    }
    await Promise.all(jobs);
  }
  /** Water on the floor of a room; walking gets heavy in it. */
  flood(id: string, deep: number) {
    this.water.set(id, deep);
    let o = this.pools.get(id);
    if (!o) {
      const r = this.room(id);
      o = new THREE.Mesh(new THREE.PlaneGeometry(r.W * 2 + 0.5, r.L * 2 + 0.5).rotateX(-E90), (murk ??= std(0x453d31, 0.15)));
      o.receiveShadow = true;
      o.position.set(r.x, DEEP, r.z);
      o.rotation.y = r.yaw;
      this.add(o);
      this.pools.set(id, o);
      this.m.g.engine.adopt(o);
    }
    o.position.y = DEEP + deep;
    o.visible = deep > 0.01;
  }
  private brook: { x: number; z: number; len: number; deep: number } | null = null;
  /** Water over the last `len` metres of a way. */
  stream(id: string, len: number, deep: number) {
    const end = this.on(id, -0.1);
    this.brook = { x: end.x, z: end.z, len, deep };
    let o = this.pools.get(id);
    if (!o) {
      const p = this.on(id, -len / 2);
      o = new THREE.Mesh(new THREE.PlaneGeometry(2.4, len).rotateX(-E90), (murk ??= std(0x453d31, 0.15)));
      o.receiveShadow = true;
      o.position.set(p.x, DEEP, p.z);
      o.rotation.y = p.yaw;
      this.add(o);
      this.pools.set(id, o);
      this.m.g.engine.adopt(o);
    }
    o.position.y = DEEP + deep;
    o.visible = deep > 0.01;
  }
  /** Under the ground: other lamps, no weather, the rain only as a murmur over the hatch. */
  /** `rain`: the rain of Bamyan's autumn is heard on the roofs above. */
  down(on: boolean, rain = true) {
    const g = this.m.g;
    if (on === this.below) return;
    this.below = on;
    if (on) {
      this.lights.take();
      this.rain = rain ? g.audio.loop('rain_roof', { vol: 0.16 }) : null;
    } else {
      this.lights.give();
      g.world.below = null;
      this.rain?.stop(0.4);
      this.rain = null;
    }
  }
  private tick(dt: number) {
    if (!this.below) return;
    const g = this.m.g,
      P = g.player.position,
      r = this.where,
      b = this.brook,
      w = r ? (this.water.get(r) ?? 0) : b && Math.hypot(P.x - b.x, P.z - b.z) < b.len ? b.deep : 0;
    g.world.below = w > 0.05 ? 'water' : 'dirt';
    for (const l of this.lamps.values()) {
      l.k += ((l.on ? l.full : 0) - l.k) * Math.min(1, dt * (l.on ? 4 : 9));
      l.o.visible = l.pos.distanceTo(P) < 60;
    }
    for (const o of this.pools.values()) if (o.visible) o.rotation.x = 0.0016 * Math.sin(g.time * 0.9);
  }
  private bare() {
    this.brook = null;
    this.list(false);
    this.halls = [];
    for (const c of this.cols.splice(0)) this.m.g.physics.world.removeCollider(c, false);
    for (const t of this.shown.splice(0)) t.mesh.removeFromParent();
    for (const o of this.dress.splice(0)) {
      o.removeFromParent();
      o.traverse((q) => {
        const n = q as THREE.InstancedMesh;
        if (n.isInstancedMesh) n.dispose();
        else if (n.isMesh && n.name.startsWith('cellar')) n.geometry.dispose();
      });
    }
    for (const l of this.lamps.values()) l.o.removeFromParent();
    this.lamps.clear();
    this.pools.clear();
  }
  remove() {
    this.down(false);
    this.bare();
    this.root.removeFromParent();
    const d = this.m.g.world.deep,
      i = d.indexOf(this.floor);
    if (i >= 0) d.splice(i, 1);
  }
}
let murk: THREE.MeshStandardMaterial | undefined, tubG: THREE.BufferGeometry | undefined, tubM: THREE.MeshStandardMaterial | undefined;
/** One potato. */
export const tuber = () => {
  if (!tubG) {
    tubG = new THREE.IcosahedronGeometry(0.052, 1);
    const p = tubG.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.3 + p.getY(i) * 0.12, p.getY(i) * 0.86, p.getZ(i));
    tubG.computeVertexNormals();
    share(new THREE.Mesh(tubG));
  }
  return tubG;
};
export const tuberM = () => (tubM ??= std(0xffffff, 0.94));
