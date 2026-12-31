import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
export { RAPIER };
/** Collision groups. */
export const G = {
  TERRAIN: 1,
  STATIC: 2,
  PLAYER: 4,
  NPC: 8,
  VEHICLE: 16,
  PROP: 32,
  SENSOR: 64,
  /** only the camera notices these: what hides the hero from above, and shelves with goods */ COVER: 128,
  SHELF: 256,
  /** walls and things as they are drawn, for the body of the hero, see world/faces.ts */ FACE: 512,
  /** solid, but nobody stands on it */ BARE: 1024,
} as const;
export const groups = (member: number, collidesWith: number) => ((member << 16) | collidesWith) >>> 0;
export const SOLID = G.TERRAIN | G.STATIC;
export interface RayHit {
  dist: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  collider: RAPIER.Collider;
}
export interface Streamed {
  make: () => RAPIER.ColliderDesc;
  x: number;
  z: number;
  r: number;
  col: RAPIER.Collider | null;
  /** taken away for now */ off: boolean;
  tag?: unknown;
}

export class Physics {
  world!: RAPIER.World;
  static readonly STEP = 1 / 60;
  /** collider.handle -> whatever owns it (Vehicle, Npc, player, prop). */
  owners = new Map<number, unknown>();
  events!: RAPIER.EventQueue;
  private acc = 0;
  private cells = new Map<string, Streamed[]>();
  private tags = new Map<unknown, Set<string>>();
  private live = new Set<Streamed>();
  private lx = 1e9;
  private lz = 1e9;
  private contactCbs: ((a: number, b: number, force: number) => void)[] = [];
  async init() {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = Physics.STEP;
    this.world.mapNewSoftBodies = () => {};
    /* after every step it walks through all bodies and colliders for what torn cloth may have added; there is no cloth here */ this.events =
      new RAPIER.EventQueue(true);
  }
  /** Row = z, column = x, `n` samples per side over a square of `size` metres centred on the origin. */
  heightfield(h: Float32Array, n: number, size: number) {
    const m = new Float32Array(n * n); // column-major: rows run along z
    for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) m[x * n + z] = h[z * n + x];
    this.world.createCollider(
      RAPIER.ColliderDesc.heightfield(n - 1, n - 1, m, { x: size, y: 1, z: size })
        .setFriction(1)
        .setCollisionGroups(groups(G.TERRAIN, 0xffff)),
    );
  }
  /** Static triangle mesh in world space (matrixWorld applied). */
  trimesh(mesh: THREE.Mesh | THREE.BufferGeometry, matrix?: THREE.Matrix4) {
    const geo = mesh instanceof THREE.Mesh ? mesh.geometry : mesh;
    if (mesh instanceof THREE.Mesh) mesh.updateWorldMatrix(true, false);
    const mat = matrix ?? (mesh instanceof THREE.Mesh ? mesh.matrixWorld : new THREE.Matrix4());
    const p = geo.attributes.position;
    const v = new Float32Array(p.count * 3);
    const t = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      t.fromBufferAttribute(p, i).applyMatrix4(mat);
      v[i * 3] = t.x;
      v[i * 3 + 1] = t.y;
      v[i * 3 + 2] = t.z;
    }
    const idx = geo.index ? new Uint32Array(geo.index.array) : Uint32Array.from({ length: p.count }, (_, i) => i);
    return this.world.createCollider(this.meshDesc(v, idx));
  }
  /** Ground or walls as they are drawn, points in the world. */
  meshDesc(v: Float32Array, idx: Uint32Array) {
    return RAPIER.ColliderDesc.trimesh(v, idx, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0.9).setCollisionGroups(groups(G.STATIC, 0xffff));
  }
  staticBox(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0) {
    return this.world.createCollider(this.boxDesc(x, y, z, hx, hy, hz, yaw));
  }
  boxDesc(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0) {
    return RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setTranslation(x, y, z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setFriction(0.8)
      .setCollisionGroups(groups(G.STATIC, 0xffff));
  }
  /** A stone or a post as it is drawn, from the points of it in the world. */
  hullDesc(v: Float32Array) {
    return (RAPIER.ColliderDesc.convexHull(v) ?? RAPIER.ColliderDesc.ball(0.01).setTranslation(v[0], v[1], v[2]))
      .setFriction(0.8)
      .setCollisionGroups(groups(G.STATIC, 0xffff));
  }
  /** Static collider that exists only while the focus is within about 110 m. Use for the thousands of buildings, walls, trees. */
  stream(x: number, z: number, r: number, make: () => RAPIER.ColliderDesc, tag?: unknown) {
    const k = `${Math.floor(x / 64)},${Math.floor(z / 64)}`;
    let a = this.cells.get(k);
    if (!a) this.cells.set(k, (a = []));
    const s: Streamed = { make, x, z, r, col: null, off: false, tag };
    a.push(s);
    if (tag !== undefined) {
      let t = this.tags.get(tag);
      if (!t) this.tags.set(tag, (t = new Set()));
      t.add(k);
    }
    this.lx = 1e9;
    return s;
  }
  /** Gives a streamed box the height it is drawn with, see world/town/crest.ts. False if there is no such box yet. */
  crest([x, y, z, a, b, c, yaw, ...h]: number[]) {
    for (const s of this.cells.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) ?? []) {
      if (Math.abs(s.x - x) > 0.01 || Math.abs(s.z - z) > 0.01) continue;
      const o = s.make(),
        e = (o.shape as RAPIER.Cuboid).halfExtents;
      if (!e || Math.abs(o.translation.y - y) > 0.01 || Math.abs(e.x - a) > 0.01 || Math.abs(e.z - c) > 0.01) continue;
      if (!h.length) {
        this.bare(s);
        return true;
      }
      const low = y - b,
        first = this.pieces(x, low, z, a, c, yaw, h).map((v) => () => this.hullDesc(v));
      s.make = first.shift()!;
      if (s.col) {
        this.world.removeCollider(s.col, false);
        s.col = this.world.createCollider(s.make());
      }
      for (const make of first) this.stream(x, z, s.r, make, s.tag);
      return true;
    }
    return false;
  }
  /** Solid, but nobody stands on it: a parked bicycle, or a box with hardly anything drawn in it. */
  private bare(s: Streamed) {
    const make = s.make;
    s.make = () => make().setCollisionGroups(groups(G.STATIC | G.BARE, 0xffff));
    s.col?.setCollisionGroups(groups(G.STATIC | G.BARE, 0xffff));
  }
  /** The corners of the solid pieces of a box whose top goes up and down: `h` its heights in even steps along the longer side. */
  private pieces(x: number, low: number, z: number, a: number, c: number, yaw: number, h: number[]) {
    const long = Math.max(a, c),
      half = Math.min(a, c),
      n = h.length,
      at = (i: number) => (n < 2 || i === 0 ? -long : i === n - 1 ? long : -long + (2 * long * (i + 0.5)) / n),
      /* only the bends */ ends = (i: number, k: number): number[] => {
        let far = 0.05,
          m = -1;
        for (let q = i + 1; q < k; q++) {
          const d = Math.abs(h[q] - h[i] - ((h[k] - h[i]) * (q - i)) / (k - i));
          if (d > far) {
            far = d;
            m = q;
          }
        }
        return m < 0 ? [k] : [...ends(i, m), ...ends(m, k)];
      },
      cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      res: Float32Array[] = [];
    let i = 0;
    for (const k of n < 2 ? [0] : ends(0, n - 1)) {
      const v: number[] = [];
      for (const [u, y] of [
        [at(i), h[i]],
        [n < 2 ? long : at(k), h[k]],
      ])
        for (const w of [-half, half]) {
          const [lx, lz] = a >= c ? [u, w] : [w, u],
            X = x + cos * lx + sin * lz,
            Z = z - sin * lx + cos * lz;
          v.push(X, low, Z, X, Math.max(low + 0.05, y), Z);
        }
      res.push(new Float32Array(v));
      i = k;
    }
    return res;
  }
  /** Forgets everything that was streamed with this tag (a piece of map that is no longer there). */
  unstream(tag: unknown) {
    for (const k of this.tags.get(tag) ?? []) {
      const a = this.cells.get(k)!.filter((s) => {
        if (s.tag !== tag) return true;
        if (s.col) {
          this.world.removeCollider(s.col, false);
          this.live.delete(s);
        }
        return false;
      });
      if (a.length) this.cells.set(k, a);
      else this.cells.delete(k);
    }
    this.tags.delete(tag);
  }
  /** Something streamed that is taken away for a while, such as a stall at night. */
  away(s: Streamed, off: boolean) {
    if (s.off === off) return;
    s.off = off;
    if (off) {
      if (s.col) {
        this.world.removeCollider(s.col, false);
        s.col = null;
        this.live.delete(s);
      }
    } else if (Math.hypot(s.x - this.lx, s.z - this.lz) < 110 + s.r) {
      s.col = this.world.createCollider(s.make());
      this.live.add(s);
    }
  }
  /** Does a shape touch a streamed solid thing, also one that is far from the player and has no collider yet? */
  planned(p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number; w: number }, shape: RAPIER.Shape, r: number, mask: number) {
    const cx = Math.floor(p.x / 64),
      cz = Math.floor(p.z / 64);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const s of this.cells.get(`${cx + i},${cz + j}`) ?? []) {
          if (s.off || Math.hypot(s.x - p.x, s.z - p.z) > r + s.r) continue;
          const d = s.make();
          if ((d.collisionGroups >>> 16) & mask && d.shape.intersectsShape(d.translation, d.rotation, shape, p, q)) return true;
        }
    return false;
  }
  private restream(x: number, z: number) {
    if (Math.hypot(x - this.lx, z - this.lz) < 12) return;
    this.lx = x;
    this.lz = z;
    for (const s of this.live)
      if (Math.hypot(s.x - x, s.z - z) > 135 + s.r) {
        this.world.removeCollider(s.col!, false);
        s.col = null;
        this.live.delete(s);
      }
    const cx = Math.floor(x / 64),
      cz = Math.floor(z / 64);
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        for (const s of this.cells.get(`${cx + i},${cz + j}`) ?? [])
          if (!s.col && !s.off && Math.hypot(s.x - x, s.z - z) < 110 + s.r) {
            s.col = this.world.createCollider(s.make());
            this.live.add(s);
          }
  }
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
  /** `mask`: groups to hit. dir must be normalised. */
  raycast(o: THREE.Vector3, dir: THREE.Vector3, max: number, mask: number = SOLID, exclude?: RAPIER.RigidBody): RayHit | null {
    this.ray.origin = { x: o.x, y: o.y, z: o.z };
    this.ray.dir = { x: dir.x, y: dir.y, z: dir.z };
    const h = this.world.castRayAndGetNormal(this.ray, max, true, undefined, groups(0xffff, mask), undefined, exclude);
    if (!h) return null;
    return {
      dist: h.timeOfImpact,
      point: o.clone().addScaledVector(dir, h.timeOfImpact),
      normal: new THREE.Vector3(h.normal.x, h.normal.y, h.normal.z),
      collider: h.collider,
    };
  }
  /** Rays by the hundred: the same as world.castRay, but the package makes and throws away several objects around each call, and that takes longer than the ray. Directions from `aim` are kept, the starting point is moved. Gives the distance, or -1. */
  aim(x: number, y: number, z: number) {
    return RAPIER.VectorOps.intoRaw({ x, y, z });
  }
  private from: ReturnType<Physics['aim']> | null = null;
  private down: ReturnType<Physics['aim']> | null = null;
  far(x: number, y: number, z: number, dir: ReturnType<Physics['aim']>, max: number, mask: number = SOLID) {
    const f = (this.from ??= this.aim(0, 0, 0)),
      w = this.world;
    f.x = x;
    f.y = y;
    f.z = z;
    const h = w.broadPhase.raw.castRay(
      w.narrowPhase.raw,
      w.bodies.raw,
      w.colliders.raw,
      f,
      dir,
      max,
      true,
      0,
      groups(0xffff, mask),
      undefined,
      undefined,
      undefined as never /* no filter, the types ask for one */,
    );
    if (!h) return -1;
    const d = h.timeOfImpact();
    h.free();
    return d;
  }
  /** First solid surface under a point (terrain, floors, bridges). */
  groundY(x: number, y: number, z: number, max = 60) {
    const d = this.far(x, y, z, (this.down ??= this.aim(0, -1, 0)), max);
    return d < 0 ? null : y - d;
  }
  /** Fires for colliders with ActiveEvents.CONTACT_FORCE_EVENTS. */
  onContact(f: (a: number, b: number, force: number) => void) {
    this.contactCbs.push(f);
  }
  /** Interpolation factor between the last two fixed steps. */
  alpha = 0;
  step(dt: number, focus: THREE.Vector3, fixed: (dt: number) => void) {
    this.restream(focus.x, focus.z);
    this.acc = Math.min(this.acc + dt, Physics.STEP * 4);
    while (this.acc >= Physics.STEP) {
      this.acc -= Physics.STEP;
      fixed(Physics.STEP);
      this.world.step(this.events);
      this.events.drainContactForceEvents((e) => {
        const f = e.totalForceMagnitude();
        for (const c of this.contactCbs) c(e.collider1(), e.collider2(), f);
      });
    }
    this.alpha = this.acc / Physics.STEP;
  }
}
