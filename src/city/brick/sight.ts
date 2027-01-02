/** Puts a brick sight into the game: four levels that take over from each other dot by dot, walls one cannot walk through, floors one stands on. All sights of a city share one worker, one set of pictures and four materials. */
import * as THREE from 'three';
import type { Game, System } from '../../core/types';
import { G, groups, RAPIER } from '../../core/physics';
import { brickMaterial, shared, type Range } from './material';
import type { Lod, P, V } from './mesh';
import type { Pictures } from './pictures';
import type { Ask, Cut, SightId } from './worker';
/** Metres up to which a level is drawn, and from which distance it is asked for. */
const REACH = [45, 160, 640],
  ASK = [130, 420],
  FAR = 9000;
interface Kit {
  ask<T>(q: object): Promise<T>;
  mats(g: Game): Promise<THREE.MeshStandardMaterial[]>;
  ranges: Range[];
  shade: THREE.MeshDepthMaterial;
}
let kit: Kit | null = null;
function open(): Kit {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    wait = new Map<number, [(r: never) => void, (e: Error) => void]>(),
    ranges: Range[] = [0, 1, 2, 3].map(() => ({ lo: { value: 0 }, hi: { value: FAR } })),
    shade = new THREE.MeshDepthMaterial();
  let n = 0,
    made: Promise<THREE.MeshStandardMaterial[]> | null = null;
  w.onmessage = (e: MessageEvent<{ id: number; r: never; err?: string }>) => {
    const c = wait.get(e.data.id)!;
    wait.delete(e.data.id);
    if (e.data.err) c[1](new Error(e.data.err));
    else c[0](e.data.r);
  };
  /* the third level throws the shadows for all, a hand thinner, so that it never darkens what it stands for */
  shade.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position-normal*.13;');
  };
  shade.customProgramCacheKey = () => 'brick-shade';
  const ask = <T>(q: object) =>
    new Promise<T>((ok, no) => {
      const id = ++n;
      wait.set(id, [ok as (r: never) => void, no]);
      w.postMessage({ id, ...q } as Ask);
    });
  return {
    ask,
    ranges,
    shade,
    mats: (g) =>
      (made ??= ask<Pictures>({ job: 'pictures' }).then((p) => {
        const sh = shared(p);
        return ranges.map((r) => {
          const m = brickMaterial(sh, r);
          g.engine.adoptMaterial(m);
          return m;
        });
      })),
  };
}
/** The flat faces of a mesh, to stand on. */
class Floors {
  private grid = new Map<number, number[]>();
  private t: Float32Array;
  box = [1e9, 1e9, -1e9, -1e9];
  constructor(d: Cut, mid: P) {
    const o: number[] = [],
      p = d.pos;
    for (let i = 0; i < d.idx.length; i += 3) {
      const [a, b, c] = [d.idx[i] * 3, d.idx[i + 1] * 3, d.idx[i + 2] * 3],
        ux = p[b] - p[a],
        uy = p[b + 1] - p[a + 1],
        uz = p[b + 2] - p[a + 2],
        vx = p[c] - p[a],
        vy = p[c + 1] - p[a + 1],
        vz = p[c + 2] - p[a + 2],
        nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      if (ny <= 0.55 * Math.hypot(nx, ny, nz) || ny < 1e-6) continue;
      const q = o.length / 9;
      o.push(p[a] + mid[0], p[a + 1], p[a + 2] + mid[1], p[b] + mid[0], p[b + 1], p[b + 2] + mid[1], p[c] + mid[0], p[c + 1], p[c + 2] + mid[1]);
      const X = [o[q * 9], o[q * 9 + 3], o[q * 9 + 6]],
        Z = [o[q * 9 + 2], o[q * 9 + 5], o[q * 9 + 8]],
        x0 = Math.min(...X),
        x1 = Math.max(...X),
        z0 = Math.min(...Z),
        z1 = Math.max(...Z);
      this.box = [Math.min(this.box[0], x0), Math.min(this.box[1], z0), Math.max(this.box[2], x1), Math.max(this.box[3], z1)];
      for (let i2 = x0 >> 2; i2 <= x1 >> 2; i2++)
        for (let k = z0 >> 2; k <= z1 >> 2; k++) {
          const key = i2 * 65536 + k,
            l = this.grid.get(key);
          if (l) l.push(q);
          else this.grid.set(key, [q]);
        }
    }
    this.t = new Float32Array(o);
  }
  /** The highest floor at a spot that is not more than a metre above y. */
  at(x: number, z: number, y: number) {
    const B = this.box;
    if (x < B[0] || z < B[1] || x > B[2] || z > B[3]) return null;
    const l = this.grid.get((x >> 2) * 65536 + (z >> 2)),
      t = this.t;
    let best: number | null = null;
    if (l)
      for (const q of l) {
        const o = q * 9,
          ax = t[o],
          az = t[o + 2],
          ux = t[o + 3] - ax,
          uz = t[o + 5] - az,
          vx = t[o + 6] - ax,
          vz = t[o + 8] - az,
          D = ux * vz - uz * vx,
          b = ((x - ax) * vz - (z - az) * vx) / D,
          c = (ux * (z - az) - uz * (x - ax)) / D;
        if (b < -1e-3 || c < -1e-3 || b + c > 1.001) continue;
        const h = t[o + 1] + b * (t[o + 4] - t[o + 1]) + c * (t[o + 7] - t[o + 1]);
        if (h <= y + 1 && (best === null || h > best)) best = h;
      }
    return best;
  }
}
interface Piece {
  b: string;
  box: THREE.Box3;
  at: (THREE.Mesh | null | 'asked')[];
}
interface Seen {
  box: Float32Array;
  on: Uint8Array;
  row: Map<number, number>;
  lod: Lod;
}
export interface SightOpt {
  id: SightId;
  blocks: readonly string[];
  mid: P;
  /** named spots: x, z, height to look for the floor from, way to look */ spots?: Record<string, [number, number, number, number]>;
  /** railings that stop people: from, to, height. The shape people walk on has none */ rails?: [V, V, number][];
  /** blocks nobody stands on, such as a roof on posts: whoever is put down there lands under it */ hung?: readonly string[];
  then?(g: Game): void;
}
const all: { parts: Piece[]; eye: THREE.Vector3 }[] = [];
export function sight(g: Game, o: SightOpt): System {
  const K = (kit ??= open()),
    group = new THREE.Group(),
    parts: Piece[] = o.blocks.map((b) => ({ b, box: new THREE.Box3(), at: [null, null, null, null] })),
    ready: { p: Piece; lod: Lod; m: THREE.Mesh }[] = [],
    seen = new Map<THREE.Mesh, Seen>(),
    eye = new THREE.Vector3();
  let mats: THREE.MeshStandardMaterial[] = [];
  const me = { parts, eye };
  all.push(me);
  group.name = o.id;
  group.position.set(o.mid[0], 0, o.mid[1]);
  group.updateMatrixWorld(true);
  const mesh = (d: Cut, lod: Lod) => {
    const e = new THREE.BufferGeometry();
    e.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
    e.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
    e.setAttribute('bu', new THREE.BufferAttribute(d.uv, 2));
    e.setAttribute('k', new THREE.BufferAttribute(d.k, 4, true));
    e.setAttribute('w', new THREE.BufferAttribute(d.w, 2));
    e.setIndex(new THREE.BufferAttribute(d.idx, 1));
    e.boundingBox = new THREE.Box3(new THREE.Vector3(...d.box.slice(0, 3)), new THREE.Vector3(...d.box.slice(3)));
    e.boundingSphere = e.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(e, mats[lod]);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    if (lod === 2) {
      m.castShadow = true;
      m.customDepthMaterial = K.shade;
    }
    const B = d.parts.box,
      s: Seen = { box: B, on: new Uint8Array(d.parts.key.length), row: new Map(Array.from(d.parts.key, (k, i) => [k, i])), lod };
    for (let i = 0; i < B.length; i += 3) {
      B[i] += o.mid[0];
      B[i + 2] += o.mid[1];
    }
    e.userData.parts = d.parts;
    seen.set(m, s);
    g.engine.view.divide(
      m,
      (key, _, pass) => {
        const v = s.on[s.row.get(key)!];
        return pass < 0 ? v === 1 : v > 0;
      },
      lod === 2,
    );
    return m;
  };
  const get = async (p: Piece, lod: Lod) => {
    p.at[lod] = 'asked';
    const d = await K.ask<Cut>({ job: 'build', sight: o.id, block: p.b, lod }),
      m = mesh(d, lod);
    m.name = `${o.id} ${p.b} ${lod}`;
    if (lod === 3) p.box.copy(m.geometry.boundingBox!).translate(group.position);
    return { d, m };
  };
  const put = (p: Piece, lod: Lod, m: THREE.Mesh) => {
    p.at[lod] = m;
    group.add(m);
    m.updateMatrixWorld(true);
  };
  const solid = (d: Cut, stand: boolean) => {
    const q = d.pos.slice();
    for (let i = 0; i < q.length; i += 3) {
      q[i] += o.mid[0];
      q[i + 2] += o.mid[1];
    }
    g.physics.world.createCollider(RAPIER.ColliderDesc.trimesh(q, d.idx).setFriction(0.9).setCollisionGroups(groups(G.STATIC, 0xffff)));
    if (!stand) return;
    const f = new Floors(d, o.mid);
    g.world.floors.push((x, z, y) => f.at(x, z, y));
  };
  return {
    name: o.id,
    async init() {
      mats = await K.mats(g);
      await Promise.all(
        parts.flatMap((p) =>
          ([3, 2] as Lod[]).map(async (lod) => {
            const { d, m } = await get(p, lod);
            if (lod === 2) solid(d, !o.hung?.includes(p.b));
            put(p, lod, m);
          }),
        ),
      );
      g.scene.add(group);
      for (const [n, [x, z, y, yaw]] of Object.entries(o.spots ?? {})) g.world.setAnchor(n, x, z, yaw, g.world.floorAt(x, z, y));
      if (o.rails?.length) {
        const at = o.rails.flatMap(([a, b, h]) => [...a, ...b, b[0], b[1] + h, b[2], a[0], a[1] + h, a[2]]),
          idx = o.rails.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
        g.physics.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(at), new Uint32Array(idx)).setCollisionGroups(groups(G.STATIC, 0xffff)));
      }
      o.then?.(g);
    },
    update() {
      eye.copy(g.camera.position);
      const r = ready.shift();
      if (r) put(r.p, r.lod, r.m);
      for (const p of parts) {
        const d = p.box.distanceToPoint(eye);
        for (const lod of [0, 1] as Lod[])
          if (!p.at[lod] && d < ASK[lod])
            get(p, lod).then(
              ({ m }) => ready.push({ p, lod, m }),
              (e) => console.error(o.id, e),
            );
      }
      if (all[0] === me) {
        const own = [true, true];
        for (const s of all)
          for (const p of s.parts) {
            const d = p.box.distanceToPoint(eye);
            for (const lod of [0, 1] as Lod[]) if (d < REACH[lod] && !(p.at[lod] instanceof THREE.Mesh)) own[lod] = false;
          }
        const a = own[0] ? REACH[0] : 0,
          b = own[1] ? REACH[1] : a,
          R = K.ranges;
        R[0].hi.value = R[1].lo.value = a;
        R[1].hi.value = R[2].lo.value = b;
        R[2].hi.value = R[3].lo.value = REACH[2];
      }
      const c = eye;
      for (const [m, s] of seen) {
        if (!m.parent) continue;
        const B = s.box,
          lo = K.ranges[s.lod].lo.value,
          hi = K.ranges[s.lod].hi.value;
        let any = false;
        for (let i = 0, e = 0; i < s.on.length; i++, e += 6) {
          const near = Math.hypot(
              Math.max(B[e] - c.x, 0, c.x - B[e + 3]),
              Math.max(B[e + 1] - c.y, 0, c.y - B[e + 4]),
              Math.max(B[e + 2] - c.z, 0, c.z - B[e + 5]),
            ),
            far = Math.hypot(
              Math.max(c.x - B[e], B[e + 3] - c.x),
              Math.max(c.y - B[e + 1], B[e + 4] - c.y),
              Math.max(c.z - B[e + 2], B[e + 5] - c.z),
            );
          s.on[i] = near < hi && far > lo * 0.88 ? 1 : s.lod === 2 && near < 320 ? 2 : 0;
          if (s.on[i]) any = true;
        }
        m.visible = any;
      }
    },
  };
}
