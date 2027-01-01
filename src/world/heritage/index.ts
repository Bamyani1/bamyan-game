/** The Buddha cliff with its niches, caves and stairs, the finale in light, and Shahr-e Gholghola. */
import * as THREE from 'three';
import type { Game, HeritageApi, System } from '../../core/types';
import { G, groups, RAPIER } from '../../core/physics';
import { breath } from '../../core/steps';
import type { Faces } from '../pieces';
import { bake, stone, type Maps } from './bake';
import { makeCaves, type Cave } from './caves';
import { BIG, SMALL } from './cells';
import type { CitadelOut } from './citadel';
import { basis, dig, fragments, handrails, lantern, projector, room, scaffold, shores, windowBars } from './furnish';
import { cap, frame, layout, type Layout } from './layout';
import { Buf, clamp, Field, lerp, n3, Path, rng, smooth, toLocal, toWorld, type Frame, type MeshData } from './lib';
import { Projection } from './projection';
import { hard, Props, propMaterial, stoneMaterial, stones, stoneTex } from './props';
import { rockMaterial, shared, type RockShared, type TexSet } from './rock';
import { anchors as steel, boards, canopy, heap, place, rope, shed } from './site';
import { DIG, DIGY, floorY, HALF, HW, LAMPS, pads, pieces, PLAT, TOP, wins } from './route';
import type { Parts } from '../../core/parts';
import type { Job } from './work';
import { Kakrak } from './kakrak';
import { Zohak } from './zohak';
const CW = 40;

class Pool {
  private idle: Worker[] = [];
  private q: { id: number; job: Job; pr: number }[] = [];
  private cb = new Map<number, [(v: never) => void, (e: Error) => void]>();
  private n = 0;
  ms: [string, number][] = [];
  constructor(k: number, init: unknown) {
    for (let i = 0; i < k; i++) {
      const w = new Worker(new URL('./work.ts', import.meta.url), { type: 'module' });
      w.postMessage({ id: 0, init });
      w.onerror = (e) => console.error('heritage worker', e.message);
      this.idle.push(w);
      w.onmessage = (e) => {
        const { id, r, err, ms, t } = e.data;
        const c = this.cb.get(id)!;
        this.cb.delete(id);
        this.idle.push(w);
        this.pump();
        if (err) c[1](new Error(err));
        else {
          this.ms.push([t, Math.round(ms)]);
          c[0](r as never);
        }
      };
    }
  }
  run<T>(job: Job, pr = 0): Promise<T> {
    return new Promise((a, b) => {
      const id = ++this.n;
      this.cb.set(id, [a as never, b]);
      this.q.push({ id, job, pr });
      this.q.sort((x, y) => y.pr - x.pr);
      this.pump();
    });
  }
  private pump() {
    while (this.idle.length && this.q.length) {
      const w = this.idle.pop()!,
        j = this.q.shift()!;
      w.postMessage({ id: j.id, job: j.job });
    }
  }
}
const geometry = (m: MeshData) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2));
  g.setAttribute('k', new THREE.BufferAttribute(m.k, 4, true));
  g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  const b = m.box;
  g.boundingBox = new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5]));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
};
/** Several shapes in one, each a part that is drawn or left out on its own (see view.ts). */
function join(l: MeshData[]): THREE.BufferGeometry {
  const sum = (f: (d: MeshData) => number) => l.reduce((a, d) => a + f(d), 0),
    n = sum((d) => d.pos.length / 3),
    all: MeshData = {
      pos: new Float32Array(n * 3),
      nor: new Float32Array(n * 3),
      uv: new Float32Array(n * 2),
      k: new Uint8Array(n * 4),
      idx: new Uint32Array(sum((d) => d.idx.length + (d.idx.length % 2 ? 3 : 0))),
      box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9],
    },
    P: Parts = {
      start: new Uint32Array(l.length),
      count: new Uint32Array(l.length),
      box: new Float32Array(l.length * 6),
      key: Uint16Array.from(l, (_, i) => i),
      group: new Uint8Array(l.length),
    };
  let v = 0,
    o = 0;
  l.forEach((d, i) => {
    all.pos.set(d.pos, v * 3);
    all.nor.set(d.nor, v * 3);
    all.uv.set(d.uv, v * 2);
    all.k.set(d.k, v * 4);
    for (let q = 0; q < d.idx.length; q++) all.idx[o + q] = d.idx[q] + v;
    /* an even number of triangles: see divide() in parts.ts */ const c = d.idx.length + (d.idx.length % 2 ? 3 : 0);
    P.start[i] = o;
    P.count[i] = c;
    P.box.set(d.box, i * 6);
    for (let q = 0; q < 3; q++) {
      all.box[q] = Math.min(all.box[q], d.box[q]);
      all.box[q + 3] = Math.max(all.box[q + 3], d.box[q + 3]);
    }
    o += c;
    v += d.pos.length / 3;
  });
  const g = geometry(all);
  g.userData.parts = P;
  return g;
}
interface Chunk {
  m: THREE.Mesh;
  c: number;
  x: number;
  z: number;
  geo: (THREE.BufferGeometry | undefined)[];
  busy: boolean;
}

/** A storm lantern on a dark slope: ten metres of ground, not more. */
const LANTERN = 9,
  FLAME = new THREE.Color(1, 0.72, 0.42);
class Heritage implements System, HeritageApi {
  name = 'heritage';
  path: Path;
  big: Frame;
  small: Frame;
  caves: Cave[];
  field: Field;
  pool: Pool;
  group = new THREE.Group();
  proj!: Projection;
  stats: Record<string, number> = {};
  /** Path to the top of Gholghola: x, y, z, yaw every 1.5 m. */ line!: Float32Array;
  private zohak!: Zohak;
  private kakrak!: Kakrak;
  private maps: Maps;
  private lay: Layout;
  private sh: RockShared = shared();
  private rock!: THREE.MeshStandardMaterial;
  private mud!: THREE.MeshStandardMaterial;
  private made!: () => void;
  private surfaces = new Promise<void>((r) => (this.made = r));
  private way!: THREE.MeshStandardMaterial;
  private grey: THREE.MeshStandardMaterial;
  private prop: THREE.MeshStandardMaterial;
  private chunks: Chunk[] = [];
  private near: {
    m: { visible: boolean; name?: string };
    x: number;
    z: number;
    r0: number;
    r: number;
    /** half extents: the distance counts from the edge of the group */ hx?: number;
    hz?: number;
  }[] = [];
  private lights: THREE.PointLight[] = [];
  private fill = 0;
  private lamps: THREE.Vector3[] = [];
  private spots: { x: number; z: number; y: number }[] = [];
  private jobs: Promise<unknown>[];
  private fine: Promise<MeshData>[] = [];
  private inner: THREE.Mesh[] = [];
  private fig: Promise<void> | null = null;
  private t = 1;
  private env = 1;
  private inside = 0;
  /** a lamp for faces while the projection is on */ faceLamp: THREE.Vector3 | null = null;
  constructor(private g: Game) {
    const t0 = performance.now(),
      w = g.world;
    this.lay = layout(w);
    const data = this.lay.data,
      P = (this.path = new Path(data));
    this.big = frame(P, data.ub, w, [12, 18], [0, 6]);
    this.small = frame(P, data.us, w, [-6, 6], [1, 9]);
    this.caves = makeCaves(P, this.lay.rooms);
    this.prop = propMaterial(this.sh);
    this.grey = stoneMaterial(this.sh, 0xaa9274);
    const b = bake(g.engine.renderer, P, this.caves);
    this.maps = b.maps;
    this.field = new Field(b.field);
    g.heritage = this;
    this.group.name = 'heritage';
    this.pool = new Pool(clamp((navigator.hardwareConcurrency || 4) - 3, 2, 6), {
      path: data,
      field: b.field,
      caves: this.caves,
      big: this.big,
      small: this.small,
    });
    for (const [f, z, r] of [
      [this.big, -22, 34],
      [this.small, -14, 24],
      [this.big, -90, 7],
    ] as [Frame, number, number][]) {
      const q = toWorld(f, 0, 0, z);
      w.clear.push([q[0], q[2], r]);
    }
    for (const c of this.caves) if (c.room !== undefined) w.clear.push([...P.at(c.u, 3), 5], [...P.at(c.u, -6), 5]);
    for (const [x, z, r] of [
      [-47, -18, 9],
      [-36, -18, 9],
      [-25, -18, 9],
      [33, -18, 9],
    ]) {
      const q = toWorld(this.big, x, 0, z);
      w.clear.push([q[0], q[2], r]);
    }
    w.clear.push([886, 565, 45], [800, 700, 20], [742, 742, 9]);
    const V = (o: Omit<Extract<Job, { t: 'void' }>, 't'>, pr = 5) => this.pool.run<MeshData>({ t: 'void', ...o }, pr),
      slab = (a: number, z: number) => V({ which: 'big', h: 0.3, lo: [-31, a, -3], hi: [33, z, 24] }, 1);
    this.fine = [slab(-1.2, 18), slab(18, 39), slab(39, 62.4), V({ which: 'small', h: 0.3, lo: [-14.4, -1.2, -3], hi: [14.4, 42, 18.6] }, 1)];
    this.jobs = [
      V({ which: 'big', h: 0.95, lo: [-15.2, -1.9, -2.85], hi: [15.2, 62.7, 18], far: true }),
      V({ which: 'small', h: 0.95, lo: [-9.5, -1.9, -2.85], hi: [14.25, 41.8, 18], far: true }),
      V({ which: 'big', h: 0.45, lo: [-31.05, -1.35, -3.15], hi: [33.3, 62.1, 24.3], col: true }),
      V({ which: 'small', h: 0.45, lo: [-14.4, -1.35, -3.15], hi: [14.4, 7.2, 18.9], col: true }),
      this.pool.run({ t: 'col' }, 5),
      this.pool.run({ t: 'rooms' }, 5),
      this.citadelJob(),
    ];
    this.oldBazaar();
    for (let c = 0; c < Math.ceil(P.U / CW); c++) this.jobs.push(this.pool.run<MeshData>({ t: 'face', c, lod: 3 }, 2));
    this.stats.create = Math.round(performance.now() - t0);
  }
  /** Roofless arcades of the old bazaar on their mapped outlines. They arrive after the rest. */
  private oldBazaar() {
    const w = this.g.world,
      at = w.ruins.map((b) => {
        const p = b.p,
          n = p.length;
        let yaw = 0,
          L = 0;
        for (let i = 0; i < n; i += 2) {
          const dx = p[(i + 2) % n] - p[i],
            dz = p[(i + 3) % n] - p[i + 1],
            l = Math.hypot(dx, dz);
          if (l > L) {
            L = l;
            yaw = Math.atan2(dz, dx);
          }
        }
        if (Math.cos(yaw) < 0) yaw += Math.PI;
        const c = Math.cos(yaw),
          s = Math.sin(yaw);
        let a0 = 1e9,
          a1 = -1e9,
          b0 = 1e9,
          b1 = -1e9;
        for (let i = 0; i < n; i += 2) {
          const u = p[i] * c + p[i + 1] * s,
            v = -p[i] * s + p[i + 1] * c;
          a0 = Math.min(a0, u);
          a1 = Math.max(a1, u);
          b0 = Math.min(b0, v);
          b1 = Math.max(b1, v);
        }
        const u = (a0 + a1) / 2,
          v = (b0 + b1) / 2;
        return { x: u * c - v * s, z: u * s + v * c, yaw, hx: (a1 - a0) / 2, hz: (b1 - b0) / 2 };
      });
    if (!at.length) return;
    const X0 = Math.min(...at.map((q) => q.x)) - 16,
      Z0 = Math.min(...at.map((q) => q.z)) - 16,
      n = Math.ceil((Math.max(...at.map((q) => q.x)) + 16 - X0) / 2) + 1,
      m = Math.ceil((Math.max(...at.map((q) => q.z)) + 16 - Z0) / 2) + 1,
      h = new Float32Array(n * m);
    for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) h[k * n + i] = w.heightAt(X0 + i * 2, Z0 + k * 2);
    for (const q of at) w.clear.push([q.x, q.z, q.hx + 1.5]);
    const o = { t: 'bazaar' as const, x0: X0, z0: Z0, n, m, h, at };
    Promise.all([
      this.pool.run<MeshData[]>({ ...o, step: 0.17 }, 1),
      this.pool.run<MeshData[]>({ ...o, step: 0.5 }, 3),
      this.surfaces /* the shapes can be there first: without it they stayed plain white */,
    ]).then(
      ([hi, lo]) => {
        at.forEach((q, i) => {
          this.pair(this.add(hi[i], this.mud, 'oldBazaar'), this.add(lo[i], this.mud, 'oldBazaarFar'), q.x, q.z, 70);
          this.collide(lo[i]);
        });
        this.t = 1;
      },
      (e) => console.error('old bazaar', e),
    );
  }
  private citadelJob() {
    const w = this.g.world,
      X0 = 660,
      Z0 = 400,
      n = 232,
      m = 212,
      h = new Float32Array(n * m);
    for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) h[k * n + i] = w.heightAt(X0 + i * 2, Z0 + k * 2);
    const avoid: number[] = [];
    for (const b of w.buildings) {
      let x = 0,
        z = 0,
        r = 0;
      const q = b.p.length / 2;
      for (let i = 0; i < b.p.length; i += 2) {
        x += b.p[i] / q;
        z += b.p[i + 1] / q;
      }
      if (x < X0 || z < Z0 || x > X0 + n * 2 || z > Z0 + m * 2) continue;
      for (let i = 0; i < b.p.length; i += 2) r = Math.max(r, Math.hypot(b.p[i] - x, b.p[i + 1] - z));
      avoid.push(x, z, r);
    }
    let best = 1e9,
      start: [number, number] = [742, 742];
    for (let x = 716; x <= 776; x += 3)
      for (let z = 716; z <= 766; z += 3) {
        let s = Math.hypot(x - 742, z - 740) * 0.02 + w.slopeAt(x, z) * 3;
        for (let i = 0; i < avoid.length; i += 3) s += Math.max(0, avoid[i + 2] + 5 - Math.hypot(x - avoid[i], z - avoid[i + 1])) * 2;
        if (s < best) {
          best = s;
          start = [x, z];
        }
      }
    let ty = -1e9,
      top: [number, number] = [886, 560];
    for (let x = 868; x <= 905; x += 3)
      for (let z = 545; z <= 580; z += 3) {
        const y = w.heightAt(x, z) - w.slopeAt(x, z) * 14;
        if (y > ty) {
          ty = y;
          top = [x, z];
        }
      }
    return this.pool.run<CitadelOut>({ t: 'citadel', x0: X0, z0: Z0, n, m, h, start, avoid, top }, 4);
  }

  async init() {
    const t0 = performance.now(),
      g = this.g;
    g.scene.add(this.group);
    const tex = await this.textures(),
      M = (m: Maps | null, k: 'rock' | 'mud' | 'way', a: TexSet, b: TexSet) => rockMaterial(this.sh, m, this.big, this.small, k, a, b);
    stoneTex.col.value = tex[1].col;
    stoneTex.nor.value = tex[1].nor;
    this.rock = M(this.maps, 'rock', tex[0], tex[1]);
    this.mud = M(null, 'mud', tex[2], tex[3]);
    this.way = M(null, 'way', tex[2], tex[0]);
    for (const m of [this.rock, this.mud, this.way, this.prop, this.grey]) g.engine.adoptMaterial(m);
    this.made();
    this.stats.tex = Math.round(performance.now() - t0);
    this.zohak = new Zohak(g, { sh: this.sh, big: this.big, small: this.small, rock: tex[0], brick: tex[3], geometry, run: (job) => this.pool.run(job, 3) });
    g.world.coming.push((x, z) => this.zohak.coming(x, z));
    const bare = M(null, 'rock', tex[0], tex[1]);
    {
      /* snow lies on it as on open ground, but not in the sooty cells */ const make = bare.onBeforeCompile;
      bare.onBeforeCompile = (s, r) => {
        make.call(bare, s, r);
        s.fragmentShader = s.fragmentShader.replace('gSnowK=vec4(n,1.-step(.5,inn));', 'gSnowK=vec4(n,step(.45,vK.w));');
      };
    }
    bare.customProgramCacheKey = () => 'heritage-bare';
    g.engine.adoptMaterial(bare);
    this.kakrak = new Kakrak(g, { mats: [bare, this.mud], geometry, run: (job) => this.pool.run(job, 3) });
    const [vf, sf, vc, sc, fc, rm, ct, ...far] = (await Promise.all(this.jobs)) as [
      MeshData,
      MeshData,
      MeshData,
      MeshData,
      MeshData[],
      MeshData,
      CitadelOut,
      ...MeshData[],
    ];
    this.stats.wait = Math.round(performance.now() - t0);
    far.forEach((d, c) => {
      const m = this.add(d, this.rock, 'cliff' + c),
        [x, z] = this.path.at((c + 0.5) * CW);
      this.chunks.push({ m, c, x, z, geo: [undefined, undefined, undefined, m.geometry], busy: false });
    });
    const B = this.big,
      S = this.small,
      bf = this.add(vf, this.rock, 'nicheFar'),
      nf = this.add(sf, this.rock, 'smallFar');
    this.add(rm, this.rock, 'rooms');
    /* the menu is up meanwhile: the page gets a turn between the pieces */ for (const piece of [
      () => this.cells(),
      () => this.top(),
      ...[vc, sc, ...fc, rm].map((d) => () => this.collide(d)),
      () => this.floors(),
      () => this.anchors(),
      () => this.scree(),
      () => this.citadel(ct),
      () => this.furnish(),
      () => this.finale(),
      () => this.lod(),
    ]) {
      await breath();
      piece();
    }
    // the fine meshes come a moment later; the coarse ones stand in until then
    Promise.all(this.fine).then(
      ([v0, v1, v2, s0]) => {
        const all = new THREE.Group();
        this.group.add(all);
        for (const v of [v0, v1, v2]) {
          const m = this.add(v, this.rock, 'niche');
          all.add(m);
          this.inner.push(m);
        }
        this.pair(all, bf, B.ox, B.oz, 170);
        this.pair(this.add(s0, this.rock, 'small'), nf, S.ox, S.oz, 150);
        this.t = 1;
        this.stats.late = Math.round(performance.now() - t0);
      },
      (e) => console.error('niche detail', e),
    );
    this.stats.build = Math.round(performance.now() - t0) - this.stats.wait;
    if (g.q.has('qa')) (window as unknown as { __heritage: Heritage }).__heritage = this;
  }
  /** Direction of the cliff line at each vertex of the open face, for the shader (one texture less). */
  private lined(g: THREE.BufferGeometry) {
    const uv = g.attributes.uv.array,
      k = g.attributes.k.array,
      n = uv.length / 2,
      a = new Float32Array(n * 2),
      P = this.path;
    for (let i = 0; i < n; i++)
      if (k[i * 4] < 255) {
        a[i * 2] = P.a('nx', uv[i * 2]);
        a[i * 2 + 1] = P.a('nz', uv[i * 2]);
      }
    g.setAttribute('pn', new THREE.BufferAttribute(a, 2));
    return g;
  }
  private add(d: MeshData, mat: THREE.Material, name: string) {
    const o = new THREE.Mesh(mat === this.rock ? this.lined(geometry(d)) : geometry(d), mat);
    o.name = name;
    o.castShadow = o.receiveShadow = true;
    this.group.add(o);
    return o;
  }
  private put(o: THREE.Object3D, x: number, z: number, r: number) {
    this.group.add(o);
    this.near.push({ m: o, x, z, r0: 0, r });
  }
  /** Fine meshes of every room one can enter; they arrive after the rest and show only nearby. */
  private cells() {
    const one = (at: 'big' | 'small' | 'walk', i: number, x: number, z: number) => {
      this.pool.run<MeshData>({ t: 'cell', at, i, h: 0.115 }, 1).then(
        (d) => {
          const m = this.add(d, this.rock, 'cell');
          m.castShadow = at !== 'walk';
          this.put(m, x, z, at === 'walk' ? 45 : 80);
          this.t = 1;
        },
        (e) => console.error('cave', e),
      );
      if (at === 'walk')
        this.pool.run<MeshData>({ t: 'cell', at, i, h: 0.23, col: true }, 4).then(
          (d) => this.collide(d),
          (e) => console.error('cave', e),
        );
    };
    BIG.forEach((_, i) => one('big', i, this.big.ox, this.big.oz));
    SMALL.forEach((_, i) => one('small', i, this.small.ox, this.small.oz));
    for (const c of this.caves) if (c.room !== undefined) one('walk', c.room, ...this.path.at(c.u));
    // a dark sheet closes each door while the room behind it is not drawn
    const dark = new THREE.MeshBasicMaterial({ color: 0x120e0b, side: THREE.DoubleSide }),
      sheet = (list: number[][], x: number, z: number, r: number) => {
        const g = new THREE.BufferGeometry(),
          p: number[] = [],
          ix: number[] = [];
        for (const q of list) {
          const [X, Y, Z, tx, tz, w, h] = q,
            o = p.length / 3;
          for (const [a, b] of [
            [-1, 0],
            [1, 0],
            [1, 1],
            [-1, 1],
          ])
            p.push(X + tx * w * a, Y - 0.6 + (h + 0.6) * b, Z + tz * w * a);
          ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setIndex(ix);
        const m = new THREE.Mesh(g, dark);
        m.name = 'dark';
        this.group.add(m);
        this.near.push({ m, x, z, r0: r, r: 1e9 });
      };
    for (const [f, l] of [
      [this.big, BIG],
      [this.small, SMALL],
    ] as const)
      sheet(
        l.map((c) => {
          const d = c.r + 0.5;
          return [...toWorld(f, c.x + c.dx * d, 0, c.z + c.dz * d), c.dx ? f.nx : f.tx, c.dx ? f.nz : f.tz, 0.85, 2.5];
        }),
        f.ox,
        f.oz,
        80,
      );
    for (const c of this.caves)
      if (c.room !== undefined) {
        const nx = this.path.a('nx', c.u),
          nz = this.path.a('nz', c.u),
          [x, z] = this.path.at(c.u, Math.min(this.field.at(c.u, c.h + 0.4), this.field.at(c.u, c.h + 2)) - 2);
        sheet([[x, this.path.a('foot', c.u) + c.h + 0.45, z, nz, -nx, 0.95, 2.9]], ...this.path.at(c.u), 45);
      }
  }
  /** Detailed object up to r metres, simple one beyond. */
  private pair(hi: THREE.Object3D, lo: THREE.Object3D, x: number, z: number, r: number, hx = 0, hz = 0) {
    this.near.push({ m: hi, x, z, r0: 0, r, hx, hz }, { m: lo, x, z, r0: r, r: 1e9, hx, hz });
  }
  /** Scanned sets when they are there, else the drawn conglomerate. */
  private textures(): Promise<TexSet[]> {
    const a = this.g.assets;
    let own: ReturnType<typeof stone> | null = null;
    const load = async (n: string, avg: number[]): Promise<TexSet> => {
      for (const x of new Set([await a.ext(n), 'webp', 'jpg'])) {
        const ok = await fetch(`${a.base}textures/${n}_col.${x}`, { method: 'HEAD' }).then(
          (r) => r.ok && !!r.headers.get('content-type')?.startsWith('image'),
          () => false,
        );
        if (!ok) continue;
        const [col, nor, arm] = await Promise.all([
          a.texture(`textures/${n}_col.${x}`, true),
          a.texture(`textures/${n}_nor.${x}`),
          a.texture(`textures/${n}_arm.${x}`),
        ]);
        if (col && nor && arm) return { col, nor, arm, avg: new THREE.Vector3(...avg.map((v) => Math.pow(v / 255, 2.2))) };
      }
      own ??= stone(this.g.engine.renderer);
      return { ...own, avg: new THREE.Vector3(0.4, 0.3, 0.2) };
    };
    return Promise.all([
      load('cliff_rock_b', [180, 146, 108]),
      load('cliff_rock', [186, 152, 112]),
      load('mud_plaster', [187, 154, 114]),
      load('mudbrick', [162, 133, 98]),
    ]);
  }
  /** Static collider. Edge repair is slow, only the floors need it. */
  private collide(d: { pos: Float32Array; idx: Uint32Array }, fix = false) {
    if (!d.idx.length) return;
    const c = RAPIER.ColliderDesc.trimesh(d.pos, d.idx, fix ? RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES : undefined)
      .setFriction(0.9)
      .setCollisionGroups(groups(G.STATIC, 0xffff));
    this.g.physics.world.createCollider(c);
  }
  private top() {
    const c = cap(this.lay, this.path, this.field, this.g.world),
      pn = this.lined(
        new THREE.BufferGeometry().setAttribute('uv', new THREE.BufferAttribute(c.uv, 2)).setAttribute('k', new THREE.BufferAttribute(c.k, 4, true)),
      ).attributes.pn,
      all = new THREE.BufferGeometry();
    all.setAttribute('position', new THREE.BufferAttribute(c.pos, 3));
    all.setIndex(c.parts.flat());
    all.computeVertexNormals();
    const v = new THREE.Vector3();
    for (const q of c.parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', all.attributes.position);
      g.setAttribute('normal', all.attributes.normal);
      g.setAttribute('uv', new THREE.BufferAttribute(c.uv, 2));
      g.setAttribute('k', new THREE.BufferAttribute(c.k, 4, true));
      g.setAttribute('pn', pn);
      g.setIndex(q);
      const b = (g.boundingBox = new THREE.Box3());
      for (const o of q) b.expandByPoint(v.fromArray(c.pos, o * 3));
      g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, this.rock);
      m.name = 'cap';
      m.receiveShadow = true;
      this.group.add(m);
    }
    this.collide({ pos: c.pos, idx: new Uint32Array(c.parts.flat()) });
  }
  /** Flat quads under the steps: what feet really stand on. */
  private floors() {
    const f = this.big,
      X = new THREE.Vector3(),
      Y = new THREE.Vector3(),
      Z = new THREE.Vector3(),
      M4 = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      TH = 0.3;
    /** Solid slab whose top runs from a to b (local), half width hw. Boxes, because thin triangles make the feet lose the ground. */
    const slab = (a: number[], b: number[], hw: number) => {
      const p = new THREE.Vector3(...toWorld(f, a[0], a[1], a[2])),
        q = new THREE.Vector3(...toWorld(f, b[0], b[1], b[2]));
      X.subVectors(q, p);
      const len = X.length();
      X.divideScalar(len);
      Z.crossVectors(X, Y.set(0, 1, 0)).normalize();
      Y.crossVectors(Z, X);
      Q.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
      p.add(q)
        .multiplyScalar(0.5)
        .addScaledVector(Y, -TH / 2);
      this.g.physics.world.createCollider(
        RAPIER.ColliderDesc.cuboid(len / 2, TH / 2, hw)
          .setTranslation(p.x, p.y, p.z)
          .setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w })
          .setFriction(0.9)
          .setCollisionGroups(groups(G.STATIC, 0xffff)),
      );
    };
    for (const p of pads) slab([p.x - HALF, p.y, p.z], [p.x + HALF, p.y, p.z], HALF);
    for (const p of pieces) slab([p.x0, p.y0, p.z0], [p.x1, p.y1, p.z1], HW + 0.12);
    slab([DIG.x - 3.3, DIG.y - 0.005, DIG.z], [DIG.x + 3.3, DIG.y - 0.005, DIG.z], 3.3);
    slab(
      [-PLAT.hw - 0.3, PLAT.y - 0.005, (PLAT.z0 + PLAT.z1) / 2 + 0.3],
      [PLAT.hw + 0.3, PLAT.y - 0.005, (PLAT.z0 + PLAT.z1) / 2 + 0.3],
      (PLAT.z1 - PLAT.z0) / 2,
    );
    // sloped aprons that bring the ground outside up to the first landing
    const apron = (at: (t: number, o: number) => [number, number]) => {
      const b = new Buf(),
        n = 14,
        m = 6;
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= m; j++) {
          const t = i / n,
            [x, z] = at(t, (j / m) * 2 - 1),
            q = toWorld(f, x, 0, z),
            gy = this.g.world.heightAt(q[0], q[2]) - f.y0,
            y = lerp(gy - 0.03, Math.max(0.01, gy + 0.02), smooth(0, 0.7, t));
          b.v(q[0], f.y0 + y, q[2], 0, 1, 0, x, y, 1, lerp(1, 0.45, t), 0.3 * t, 0.5);
          if (i && j) {
            const o = b.count - 1;
            b.quad(o - m - 2, o - 1, o, o - m - 1);
          }
        }
      b.smooth();
      if (b.n[1] < 0) {
        for (let i = 0; i < b.i.length; i += 3) [b.i[i], b.i[i + 1]] = [b.i[i + 1], b.i[i]];
        b.smooth();
      }
      const d = b.data();
      this.add(d, this.rock, 'apron').castShadow = false;
      this.collide(d);
    };
    apron((t, o) => [16 + o * 1.35, lerp(-1.4, 5.9, t)]);
    apron((t, o) => [lerp(8.8, 14.9, t), 4.6 + o * 1.1]);
    const yaw = Math.atan2(f.nx, f.nz),
      bar = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => {
        const [a, b, c] = toWorld(f, x, y, z);
        this.g.physics.staticBox(a, b, c, hx, hy, hz, yaw);
      };
    for (const w of wins) bar(w.x + w.dx * 0.9, w.y + w.h / 2, w.z + w.dz * 0.9, w.dx ? 0.08 : w.w, w.h, w.dx ? w.w : 0.08);
    bar(0, PLAT.y + 1.9, PLAT.z0 + 0.28, 7, 1.95, 0.26); /* up to the vault: a jump on the ledge must not end 55 m below */
    this.g.world.floors.push((x, z, y) => {
      const dx = x - f.ox,
        dz = z - f.oz;
      if (dx * dx + dz * dz > 1600) return null;
      const l = toLocal(f, x, 0, z),
        r = floorY(l[0], l[2], y + 1 - f.y0);
      return r === null || r < 0.05 ? null : r + f.y0;
    });
  }
  private anchors() {
    const w = this.g.world,
      B = this.big,
      S = this.small,
      out = Math.atan2(B.nx, B.nz),
      inn = out + Math.PI,
      set = (n: string, f: Frame, x: number, z: number, yaw: number, y?: number) => {
        const q = toWorld(f, x, y ?? 0, z);
        w.setAnchor(n, q[0], q[2], yaw, y === undefined ? undefined : q[1]);
      };
    set('big_base', B, 0, -6, inn);
    set('big_stairs', B, 16, -2.2, inn);
    set('big_head', B, 0, 16.2, out, TOP);
    set('dig_site', B, -24.2, 19, out - Math.PI / 2, DIGY);
    set('evidence_1', B, -27.05, 17.1, out, DIGY);
    set('evidence_2', B, -27.9, 20.4, out, DIGY);
    set('evidence_3', B, -24.75, 20.75, out, DIGY);
    set('projector', B, 0, -90, inn);
    set('crowd_centre', B, 0, -26, inn);
    set('small_base', S, 0, -6, Math.atan2(-S.nx, -S.nz));
  }
  private furnish() {
    const w = this.g.world,
      B = this.big,
      S = this.small,
      R = rng(77),
      bB = basis(B, B.ox, B.y0, B.oz),
      bS = basis(S, S.ox, S.y0, S.oz);
    const gy = (f: Frame) => (x: number, z: number) => {
        const q = toWorld(f, x, 0, z);
        return w.heightAt(q[0], q[2]) - f.y0;
      },
      solid = (f: Frame, x: number, y: number, z: number, hx: number, hy: number, hz: number) => {
        const q = toWorld(f, x, y, z);
        this.g.physics.staticBox(q[0], q[1], q[2], hx, hy, hz, Math.atan2(f.nx, f.nz));
      },
      rock = (v: Float32Array) => void this.g.physics.world.createCollider(this.g.physics.hullDesc(v));
    /** Scaffold feet: a post at every pole and the one bay with a low brace, the rest is open to walk through. */
    const legs = (f: Frame, x0: number, nb: number, zs: number[], braced: number[]) => {
      for (let i = 0; i <= nb; i++) for (const z of zs) solid(f, x0 + i * 2, 1.1, z, 0.05, 1.1, 0.05);
      for (const z of braced) solid(f, x0 + 3, 1.1, z, 1, 1.1, 0.05);
    };
    {
      const P = new Props();
      P.sky = 0.75;
      scaffold(P, bS, gy(S), -5, 5, 5.2, 7.1, 26, R);
      scaffold(P, bS, gy(S), -5, 5, 3.2, 5.2, 8, R);
      this.put(P.mesh(this.prop, 'scaffold-small'), S.ox, S.oz, 420);
      legs(S, -5, 5, [3.2, 5.2, 7.1], [3.2, 5.2]);
    }
    {
      const P = new Props();
      P.sky = 0.7;
      scaffold(P, bB, gy(B), 5.4, 3, 8.2, 10, 18, R);
      shores(P, bB, gy(B));
      P.sky = 1;
      fragments(P, bB, gy(B), R, rock);
      this.put(P.mesh(this.prop, 'scaffold-big'), B.ox, B.oz, 420);
      legs(B, 5.4, 3, [8.2, 10], [8.2]);
    }
    {
      const P = new Props();
      P.sky = 0.2;
      P.lamp = 1;
      LAMPS.forEach(([x, y, z], i) => {
        const v = new THREE.Vector3(...toWorld(B, x, y, z));
        this.lamps.push(v);
        lantern(P, v.x, v.y, v.z, i < LAMPS.length - 1);
      });
      P.lamp = 0.1;
      P.sky = 0.5;
      windowBars(P, bB);
      P.sky = 0.3;
      P.lamp = 0.45;
      handrails(P, bB, (v) => void this.g.physics.world.createCollider(this.g.physics.hullDesc(v).setFriction(0).setCollisionGroups(groups(G.FACE, G.PLAYER))));
      P.sky = 0.12;
      P.lamp = 0.55;
      dig(P, bB, R);
      this.put(P.mesh(this.prop, 'stairs-props'), B.ox, B.oz, 130);
    }
    {
      const P = new Props(),
        g = gy(B),
        so = (x: number, y: number, z: number, a: number, b: number, c: number) => solid(B, x, y, z, a, b, c);
      shed(P, bB, g, so, rock, -54, -19, -22, -14, 12);
      shed(P, bB, g, so, rock, 27, 38, -22, -14, 13);
      heap(P, bB, g, so, rock, -13.5, -18.5, 3.6, 1.9, 21);
      heap(P, bB, g, so, rock, 20.5, -15.5, 2.8, 1.5, 22);
      for (const l of [
        [-56, -47, -38.5],
        [-34.5, -26, -17],
      ])
        rope(
          P,
          bB,
          g,
          l.map((x) => [x, -10.6] as [number, number]),
        );
      this.put(P.mesh(this.prop, 'shelters'), B.ox, B.oz, 380);
    }
    {
      const P = new Props(),
        ox = -315.7,
        oz = -934.35,
        a = 0.2915,
        c = Math.cos(a),
        s = Math.sin(a),
        y0 = w.heightAt(ox, oz),
        W = (x: number, z: number): [number, number] => [ox + x * c + z * s, oz - x * s + z * c];
      canopy(
        P,
        new THREE.Matrix4().makeRotationY(a).setPosition(ox, y0, oz),
        (x, z) => w.heightAt(...W(x, z)) - y0,
        (x, y, z, hx, hy, hz) => {
          const [X, Z] = W(x, z);
          this.g.physics.staticBox(X, y0 + y, Z, hx, hy, hz, a);
        },
      );
      this.put(P.mesh(this.prop, 'path-shelter'), ox, oz, 380);
    }
    {
      const P = new Props();
      steel(P, bB, false);
      this.put(P.mesh(this.prop, 'anchors'), B.ox, B.oz, 150);
      const Q = new Props();
      steel(Q, bS, true);
      this.put(Q.mesh(this.prop, 'anchors'), S.ox, S.oz, 150);
    }
    {
      const P = new Props(),
        out = (f: Frame) => Math.atan2(f.nx, f.nz),
        r0 = this.caves.find((c) => c.room === 0)!,
        l: [number, number, number, number, number][] = [
          [0, ...place(B, 5.2, -17, out(B), w)],
          [3, ...place(B, -36.5, -10.4, out(B), w)],
          [1, ...place(S, 4.6, -13, out(S), w)],
        ];
      {
        const n = [this.path.a('nx', r0.u), this.path.a('nz', r0.u)],
          [x, z] = this.path.at(r0.u + 3.4, this.field.at(r0.u + 3.4, 1) + 2.2);
        l.push([2, x, w.heightAt(x, z), z, Math.atan2(n[0], n[1])]);
      }
      {
        const L = this.line,
          a = L[3],
          x = L[0] + Math.sin(a) * 6 + Math.cos(a) * 3.4,
          z = L[2] + Math.cos(a) * 6 - Math.sin(a) * 3.4;
        l.push([4, x, w.heightAt(x, z), z, a + Math.PI]);
      }
      const o = boards(P, l);
      this.g.engine.adoptMaterial(o.material as THREE.Material);
      this.group.add(o, P.mesh(this.prop, 'board-posts'));
      for (const [, x, y, z, a] of l) this.g.physics.staticBox(x, y + 1, z, 0.85, 1, 0.08, a);
    }
    for (const c of this.caves)
      if (c.room !== undefined) {
        const P = new Props(),
          s = room(P, c, this.path, this.field, w, R);
        this.spots.push(s);
        if (P.p.length) this.put(P.mesh(this.prop, 'room'), s.ox, s.oz, 60);
      }
  }
  /** Fallen blocks under the face, rubble in the niches. */
  private scree() {
    const w = this.g.world,
      P = this.path,
      R = rng(31),
      L: number[] = [],
      put = (x: number, y: number, z: number, s: number) => L.push(x, y, z, s, R() * 6.28);
    for (let i = 0; i < 5200; i++) {
      const u = 46 + R() * (P.U - 92),
        ta = P.a('talus', u);
      if (
        Math.abs(u - this.big.u) < 24 ||
        Math.abs(u - this.small.u) < 11 ||
        R() > 0.25 + ta / 7 ||
        this.caves.some((c) => c.room !== undefined && Math.abs(c.u - u) < 4)
      )
        continue;
      const h = R() * ta * 0.8,
        on = R() < 0.5,
        e = on ? this.field.at(u, h) : 1.5 + ta * 0.8 + R() * R() * 46;
      if (!on && n3(u / 7 + 3, e / 6, 8.5) + 0.22 / (1 + e * 0.12) < 0.6) continue;
      /* fallen blocks lie in groups */ let [x, z] = P.at(u, e),
        y = Math.max(w.heightAt(x, z), on ? P.a('foot', u) + h : -1e9);
      const s = 0.14 + Math.pow(R(), 5) * 1.5;
      // sink it into the slope along the normal, or its downhill side hangs in the air
      if (on) {
        const d = clamp(this.field.at(u, h + 0.5) - this.field.at(u, h - 0.5) || 0, -3, 0.5),
          q = (0.55 * s) / Math.hypot(1, d);
        [x, z] = P.at(u, e - q);
        y += q * d - 0.3 * s;
      } else y -= s * 0.6 * Math.min(0.8, w.slopeAt(x, z));
      if (!on && w.roadAt(x, z) > 0.05) continue;
      put(x, y, z, s);
    }
    // big fallen blocks close the back corners, where the plateau was cut
    for (const e of [-9.5, this.lay.L + 9.5])
      for (let i = 0; i < 26; i++) {
        const [x, z] = this.lay.E(e + (R() - 0.5) * 5, 34 + R() * 18),
          y = w.heightAt(x, z),
          s = 2 + R() * 3.2;
        put(x, y, z, s);
      }
    for (const west of [true, false])
      for (let i = 0; i < 9; i++) {
        const u = 40 + i * 1.9,
          U = west ? u : P.U - u,
          h = P.a('H', U),
          [x, z] = P.at(U, this.field.at(U, h) - 1.2);
        put(x, P.a('foot', U) + h - 1.4, z, 1.9 + R() * 1.3);
      }
    for (const [f, hw, z0, z1, n, door] of [
      [this.big, 10.4, 7, 14.6, 260, 7],
      [this.small, 6.4, 6, 10.6, 120, 5.3],
    ] as [Frame, number, number, number, number, number][])
      for (let i = 0; i < n; i++) {
        const x = (R() * 2 - 1) * hw,
          z = lerp(z0, z1, Math.sqrt(R()));
        if (Math.abs(x) < 1.2 || Math.abs(Math.abs(x) - door) < 1.5 || (Math.abs(x) > hw - 3 && z < 12)) continue;
        const q = toWorld(f, x, 0, z);
        put(q[0], w.heightAt(q[0], q[2]), q[2], 0.1 + R() * R() * 0.75);
      }
    const all = stones(new Float32Array(L), this.grey, 128, 0.3);
    hard(this.g.physics, all, 0.6);
    for (const o of all) {
      const c = o.boundingSphere!.center;
      this.put(o, c.x, c.z, o.name === 'pebbles' ? 130 : 260);
    }
  }
  private citadel(c: CitadelOut) {
    const w = this.g.world,
      L = (this.line = c.line),
      n = L.length / 4;
    c.solid.forEach((d) => {
      if (d.idx.length) this.collide(d);
    });
    const lay = (o: { visible: boolean }, b: ArrayLike<number>, r0: number, r: number) =>
      this.near.push({ m: o, x: (b[0] + b[3]) / 2, z: (b[2] + b[5]) / 2, r0, r, hx: (b[3] - b[0]) / 2, hz: (b[5] - b[2]) / 2 });
    const mid: [MeshData, ArrayLike<number>, number][] = [],
      back: typeof mid = [];
    for (let i = 0; i < 6; i++) {
      const b = c.rock[i + 6].box,
        [a, m, z] = [0, 6, 12].map((k) => c.rock[i + k]);
      if (a.idx.length) lay(this.add(a, this.mud, 'ruinRock'), b, 0, 45);
      mid.push([m, b, 45]);
      back.push([z, b, 260]);
    }
    c.near.forEach((d, i) => {
      if (!d.idx.length) return;
      const b = d.box;
      lay(this.add(d, this.mud, 'ruin'), b, 0, 26);
      mid.push([c.far[i], b, 26]);
      back.push([c.farthest[i], b, 260]);
      if (c.thin[i].idx.length) this.collide(c.thin[i]);
    });
    /* the hill is in the picture from all over the town: from 26 m on it is one mesh, from 260 m another one, and each piece of it goes over by itself */ for (const l of [
      mid,
      back,
    ]) {
      const L = l.filter((q) => q[0].idx.length),
        on = L.map(() => ({ visible: true })),
        o = new THREE.Mesh(join(L.map((q) => q[0])), this.mud);
      o.name = 'ruinFar';
      o.castShadow = o.receiveShadow = true;
      this.group.add(o);
      this.g.engine.view.divide(o, (k) => on[k].visible);
      L.forEach(([, b, r0], i) => lay(on[i], b, r0, l === mid ? 260 : 1e9));
    }
    this.add(c.way, this.way, 'way').castShadow = false;
    this.collide(c.way, true);
    this.stats.way = n * 1.5;
    // the walkable surface is the path mesh itself, which leans with the slope: triangles by 3 m cell
    const wp = c.way.pos,
      wi = c.way.idx,
      tris = new Map<number, number[]>(),
      key = (a: number, b: number) => a * 4096 + b;
    for (let i = 0; i < wi.length; i += 3) {
      const [a, b, d] = [wi[i] * 3, wi[i + 1] * 3, wi[i + 2] * 3];
      for (let u = Math.floor(Math.min(wp[a], wp[b], wp[d]) / 3); u <= Math.max(wp[a], wp[b], wp[d]) / 3; u++)
        for (let v = Math.floor(Math.min(wp[a + 2], wp[b + 2], wp[d + 2]) / 3); v <= Math.max(wp[a + 2], wp[b + 2], wp[d + 2]) / 3; v++) {
          const k = key(u, v),
            l = tris.get(k);
          if (l) l.push(i);
          else tris.set(k, [i]);
        }
    }
    const surf = (x: number, z: number, y: number) => {
      if (x < 680 || x > 960 || z < 520 || z > 780) return null;
      let r: number | null = null;
      for (const i of tris.get(key(Math.floor(x / 3), Math.floor(z / 3))) ?? []) {
        const a = wi[i] * 3,
          b = wi[i + 1] * 3,
          d = wi[i + 2] * 3,
          x1 = wp[b] - wp[a],
          z1 = wp[b + 2] - wp[a + 2],
          x2 = wp[d] - wp[a],
          z2 = wp[d + 2] - wp[a + 2],
          q = x1 * z2 - x2 * z1;
        if (Math.abs(q) < 1e-6) continue;
        const px = x - wp[a],
          pz = z - wp[a + 2],
          s = (px * z2 - x2 * pz) / q,
          t = (x1 * pz - px * z1) / q;
        if (s < -1e-4 || t < -1e-4 || s + t > 1.0001) continue;
        const h = wp[a + 1] + (wp[b + 1] - wp[a + 1]) * s + (wp[d + 1] - wp[a + 1]) * t;
        if (h <= y + 1 && (r === null || h > r)) r = h;
      }
      return r;
    };
    w.floors.push(surf);
    const far = c.stones.slice();
    for (let i = 3; i < far.length; i += 5) far[i] *= 0.5;
    const plain = stones(far, stoneMaterial(this.sh, 0xd9d3c6), 40, 0.2).map((o) => {
      const q = o.boundingSphere!.center,
        e = { m: o as THREE.Object3D, x: q.x, z: q.z, r0: 0, r: 190 };
      this.group.add(o);
      this.near.push(e);
      return e;
    });
    this.markers(c.stones, () => plain.forEach((e) => (e.r0 = 70))).catch((e) => console.error('marker stones', e));
    const rubble = stones(c.rubble, stoneMaterial(this.sh, 0xae987a), 90, 0.35);
    hard(this.g.physics, rubble, 0.6);
    for (const o of rubble) {
      const q = o.boundingSphere!.center;
      this.put(o, q.x, q.z, o.name === 'pebbles' ? 110 : 330);
    }
    const at = (name: string, i: number) => {
      i = clamp(i, 0, n - 1);
      w.setAnchor(name, L[i * 4], L[i * 4 + 2], L[i * 4 + 3], (surf(L[i * 4], L[i * 4 + 2], L[i * 4 + 1]) ?? L[i * 4 + 1]) + 0.03);
    };
    at('ghol_parking', 0);
    at('ghol_gate', c.gate);
    at('ghol_yard', c.yardI);
    at('ghol_top', n - 1);
    c.guards.forEach((p, i) => {
      let b = 1e9,
        s = 0;
      for (let k = 0; k < n; k++) {
        const d = Math.hypot(L[k * 4] - p[0], L[k * 4 + 2] - p[2]);
        if (d < b) {
          b = d;
          s = L[k * 4 + 3];
        }
      }
      w.setAnchor(`ghol_guard_${i + 1}`, p[0], p[2], s + Math.PI, (surf(p[0], p[2], p[1]) ?? p[1]) + 0.03);
    });
    for (let i = 0; i < n; i += 3) w.clear.push([L[i * 4], L[i * 4 + 2], 3]);
    w.clear.push([c.yard[0], c.yard[2], 13]);
    // low plinth where the relic is set down
    const x = c.top[0] + 3.2,
      z = c.top[2] - 2.2,
      y = w.heightAt(x, z),
      P = new Props();
    P.box([x, y + 0.2, z], [1.3, 0.8, 0.8], 'stone', 0xb08a5c, [0.03, 0.4, 0.02]);
    P.box([x, y + 0.63, z], [0.8, 0.03, 0.55], 'cloth', 0x6b5637, [0, 0.35, 0]);
    {
      // view point: a rope on posts where the ground falls away, and a mud bench
      const off = (X: number, Z: number) => {
          let d = 1e9;
          for (let i = 0; i < n; i++) d = Math.min(d, Math.hypot(L[i * 4] - X, L[i * 4 + 2] - Z));
          return d;
        },
        g2 = (X: number, Z: number) => w.heightAt(X, -Z);
      let run: [number, number][] = [];
      for (let i = 0; i <= 26; i++) {
        const a = 1.2 + i * 0.12,
          X = c.top[0] + Math.cos(a) * 7.4,
          Z = c.top[2] + Math.sin(a) * 7.4;
        if (off(X, Z) > 2.4) {
          if (i % 2 === 0) run.push([X, -Z]);
        } else {
          if (run.length > 1) rope(P, new THREE.Matrix4(), g2, run);
          run = [];
        }
      }
      if (run.length > 1) rope(P, new THREE.Matrix4(), g2, run);
      const bx = c.top[0] - 2.6,
        bz = c.top[2] - 3.4,
        by = w.heightAt(bx, bz);
      if (off(bx, bz) > 1.6) {
        P.box([bx, by + 0.18, bz], [2.2, 0.56, 0.5], 'mud', 0xa98a69, [0, 0.5, 0]);
        this.g.physics.staticBox(bx, by + 0.18, bz, 1.1, 0.28, 0.25, 0.5);
      }
    }
    this.put(P.mesh(this.prop, 'plinth'), x, z, 160);
    {
      const S = new Props(),
        R = rng(21);
      for (let i = 0; i < c.sherds.length; i += 5) {
        const [X, Y, Z, s, k] = c.sherds.subarray(i, i + 5);
        S.lathe(
          [X, Y + 0.012, Z],
          [
            [s * 0.5, 0],
            [s * 0.86, s * 0.1],
            [s, s * 0.3],
            [s * 0.8, s * 0.16],
          ],
          k > 0.86 ? 'plain' : 'mud',
          k > 0.93 ? 0x2f8f8a : k > 0.86 ? 0x6f8f5a : k > 0.4 ? 0x9a5638 : 0xb58a62,
          undefined,
          3,
          [R() * 0.5, R() * 6, R() * 0.5],
        );
      }
      this.put(S.mesh(this.prop, 'sherds'), 850, 630, 230);
    }
    this.g.physics.staticBox(x, y + 0.2, z, 0.65, 0.42, 0.4, 0.4);
    w.setAnchor('relic_spot', x, z, Math.PI, y + 0.65);
  }
  /** Scanned rocks along the path, whitewashed on top. Near ones only; small plain stones stand in beyond 70 m or when a model is missing. */
  private async markers(L: Float32Array, done: () => void) {
    const files = await Promise.all(['nature/rock_3.glb', 'nature/rock_4.glb'].map((f) => this.g.assets.model(f))),
      kinds: THREE.Mesh[] = [];
    for (const f of files)
      f?.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) kinds.push(o as THREE.Mesh);
      });
    if (!kinds.length) return;
    const mats = kinds.map((k) => {
      const m = (k.material as THREE.MeshStandardMaterial).clone();
      m.customProgramCacheKey = () => 'heritage-marker';
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vS;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvL=position; vS=0.;\n#ifdef USE_INSTANCING\nvS=fract(instanceMatrix[3].x*7.3);\n#endif',
          );
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vS;')
          .replace(
            '#include <map_fragment>',
            '#include <map_fragment>\nfloat rag=sin(vL.x*17.+vS*40.)*.035+sin(vL.z*23.+vS*90.)*.03; float wl=dot(diffuseColor.rgb,vec3(.333)); float wash=smoothstep(.13,.2,vL.y+rag-vS*.05)*(.72+.28*smoothstep(.05,.3,wl)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.72,.66)*(.72+.6*min(wl,.5)),wash);',
          );
      };
      this.g.engine.adoptMaterial(m);
      return m;
    });
    const by = new Map<string, number[]>();
    for (let i = 0; i < L.length; i += 5) {
      const k = `${Math.floor(L[i] / 40)},${Math.floor(L[i + 2] / 40)},${(i / 5) % kinds.length}`;
      let a = by.get(k);
      if (!a) by.set(k, (a = []));
      a.push(i);
    }
    const R = rng(8),
      m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler(),
      p = new THREE.Vector3(),
      s = new THREE.Vector3();
    for (const [key, a] of by) {
      const n = +key.split(',')[2],
        o = new THREE.InstancedMesh(kinds[n].geometry, mats[n], a.length);
      a.forEach((i, j) => {
        const z = L[i + 3] * 0.95;
        q.setFromEuler(e.set((R() - 0.5) * 0.35, L[i + 4], (R() - 0.5) * 0.35));
        s.set(z * (0.8 + R() * 0.4), z * (0.85 + R() * 0.5), z * (0.8 + R() * 0.5));
        o.setMatrixAt(j, m.compose(p.set(L[i], L[i + 1] - z * 0.1, L[i + 2]), q, s));
      });
      o.castShadow = o.receiveShadow = true;
      o.name = 'marker';
      o.computeBoundingSphere();
      const c = o.boundingSphere!.center;
      this.put(o, c.x, c.z, 70);
    }
    done();
    this.t = 1;
  }
  private finale() {
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xffa85a, 0, 13, 2);
      l.castShadow = false;
      this.lights.push(l);
      this.g.scene.add(l);
    }
    const p = this.g.world.anchor('projector');
    this.proj = new Projection(this.big, this.g.engine.uniforms.gTime, new THREE.Vector3(p.x, p.y + 1.45, p.z));
    const P = new Props();
    projector(P, basis(this.big, p.x, p.y, p.z));
    this.proj.group.add(P.mesh(this.prop, 'projector'));
    this.g.scene.add(this.proj.group);
  }
  /** One of the two lamps near the camera, carried around. Set `pos` and `k` (0 out .. 1 burning) as it moves; null gives it back. */ private lit: {
    pos: THREE.Vector3;
    k: number;
    tone: THREE.Color;
  } | null = null;
  lantern(on: boolean, tone = FLAME) {
    return (this.lit = on ? { pos: new THREE.Vector3(), k: 1, tone } : null);
  }
  setProjection(v: number) {
    v = clamp(v);
    /* the first call builds the figure, which takes a while */ this.fig ??= this.figure().then((a) => a.forEach((o) => this.proj.figure(o)));
    this.proj.v.value = v;
    this.sh.proj.value = v * v * (3 - 2 * v);
    this.proj.group.visible = v > 0.001;
  }

  private shape: Promise<THREE.BufferGeometry[]> | null = null;
  private figure() {
    return (this.shape ??= Promise.all([false, true].map((head) => this.pool.run<MeshData>({ t: 'figure', head }, 9))).then((a) => a.map((d) => geometry(d))));
  }
  /** Both figures as they stood, in the rock of the cliff, and nothing that was built since. For old pictures only; resolves when they are there. */
  private stood: THREE.Group | null = null;
  private past = false;
  async old(on: boolean) {
    this.past = on;
    this.t = 1;
    for (const o of this.group.children) if (/^board/.test(o.name)) o.visible = !on;
    if (!on) {
      if (this.stood) this.stood.visible = false;
      return;
    }
    if (!this.stood) {
      const G = await this.figure();
      if (!this.stood) {
        const o = (this.stood = new THREE.Group()),
          B = this.big,
          S = this.small,
          k = 38 / 55,
          m = basis(S, S.ox, S.y0, S.oz)
            .multiply(new THREE.Matrix4().makeScale(k, k, k))
            .multiply(basis(B, B.ox, B.y0, B.oz).invert());
        for (const g of G)
          for (const q of [g, g.clone().applyMatrix4(m)]) {
            const e = new THREE.Mesh(this.lined(q), this.rock);
            e.castShadow = e.receiveShadow = true;
            o.add(e);
          }
        this.g.scene.add(o);
      }
    }
    this.stood.visible = true;
  }

  sunk(x: number, y: number, z: number) {
    let near = this.chunks[0],
      l = 1e9;
    for (const k of this.chunks) {
      const d = Math.hypot(k.x - x, k.z - z);
      if (d < l) [near, l] = [k, d];
    }
    if (!near) return -9;
    const [u, out] = this.path.proj(x, z, (near.c + 0.5) * CW);
    return this.field.at(u, y - this.path.a('foot', u)) - out;
  }
  private lod() {
    const c = this.g.camera.position;
    let load = 0;
    for (const k of this.chunks) if (k.busy) load++;
    const L = this.chunks
      .map((k) => {
        const d = Math.max(0, Math.hypot(k.x - c.x, k.z - c.z) - CW / 2);
        return { k, d, l: d < 38 ? 0 : d < 190 ? 1 : d < 560 ? 2 : 3 };
      })
      .sort((a, b) => a.d - b.d);
    for (const { k, l, d } of L) {
      if (!k.geo[l] && !k.busy && load < 5) {
        k.busy = true;
        load++;
        void this.pool.run<MeshData & { faces?: Faces }>({ t: 'face', c: k.c, lod: l }, 3 - l).then(
          (m) => {
            if (m.faces) this.g.world.faces.add('cliff ' + k.c, m.faces);
            k.geo[l] = this.lined(geometry(m));
            k.busy = false;
            this.t = 1;
          },
          (e) => console.error('cliff chunk', e),
        );
      }
      let use = l;
      while (use < 3 && !k.geo[use]) use++;
      const g = k.geo[use]!;
      if (k.m.geometry !== g) k.m.geometry = g;
      k.m.castShadow = d < (this.inside > 0.5 ? 45 : 150);
      if (d > 400 && k.geo[0]) {
        k.geo[0].dispose();
        this.g.world.faces.drop('cliff ' + k.c);
        k.geo[0] = undefined;
      }
    }
    for (const n of this.near) {
      const d = Math.hypot(Math.max(0, Math.abs(n.x - c.x) - (n.hx ?? 0)), Math.max(0, Math.abs(n.z - c.z) - (n.hz ?? 0)));
      n.m.visible = d >= n.r0 && d < n.r && !(this.past && /^(scaffold|shelters|anchors|path-shelter)/.test(n.m.name ?? ''));
    }
  }
  warm() {
    const one = geometry({
      pos: new Float32Array(9),
      nor: new Float32Array(9),
      uv: new Float32Array(6),
      k: new Uint8Array(12),
      idx: new Uint32Array([0, 1, 2]),
      box: [0, 0, 0, 1, 1, 1],
    });
    return [...this.zohak.warm(), this.proj.figure(one, new THREE.Group()), ...this.kakrak.warm()];
  }
  update(dt: number) {
    this.zohak.update(dt);
    this.kakrak.update(dt);
    this.t += dt;
    const g = this.g,
      c = g.camera.position;
    if (this.t > 0.15) {
      this.t = 0;
      this.lod();
    }
    this.sh.sun.value.copy(g.sky.lightDir);
    const time = g.engine.uniforms.gTime.value,
      fl = (this.sh.lamp.value = 0.92 + 0.08 * Math.sin(time * 9.3) * Math.sin(time * 5.1));
    // less sky light on people and props while the camera is deep in the rock
    const l = toLocal(this.big, c.x, c.y, c.z);
    let inside =
      Math.abs(l[0]) < 34 &&
      l[2] > 2.6 &&
      l[2] < 25 &&
      l[1] < 62 &&
      (l[0] > 13.5 || l[0] < -11.5 || l[2] > 15.4) &&
      !(l[1] > TOP && l[2] < 17.5 && Math.abs(l[0]) < 6)
        ? 1
        : 0;
    for (const s of this.spots) if (Math.hypot(s.x - c.x, s.z - c.z) < 3 && Math.abs(c.y - s.y) < 4) inside = 0.8;
    {
      const q = toLocal(this.small, c.x, c.y, c.z);
      if (q[1] < 6 && q[2] > 1 && q[2] < 18 && (q[2] > 12 || Math.abs(q[0]) > 8.6) && Math.abs(q[0]) < 14.5) inside = 0.8;
    }
    this.inside = inside;
    this.fill += (inside - this.fill) * (1 - Math.exp(-dt * 3));
    this.env += (1 - inside * 0.15 - this.env) * (1 - Math.exp(-dt * 3));
    if (this.env > 0.999) this.env = 1;
    g.scene.environmentIntensity = this.env;
    this.sh.env.value = 1 / this.env;
    const v = this.proj.v.value,
      [a, b] = this.lights;
    if (v > 0) this.proj.view(c, inside > 0.5);
    if (v > 0.001 && !inside) {
      a.position.set(...toWorld(this.big, 0, 26, -16));
      a.intensity = 150 * v;
      a.distance = 150;
      b.position.set(...toWorld(this.big, 0, 7, -5));
      b.intensity = 45 * v;
      b.distance = 70;
      if (this.faceLamp) {
        b.position.copy(this.faceLamp);
        b.intensity = 5;
        b.distance = 12;
      }
      for (const q of this.lights) q.color.setRGB(1, 0.76, 0.45);
      return;
    }
    const near = this.lamps.map((p) => ({ p, d: p.distanceTo(c) })).sort((p, q) => p.d - q.d);
    this.lights.forEach((q, i) => {
      if (i && this.lit) {
        /* the lantern in somebody's hand */ q.position.copy(this.lit.pos);
        q.distance = 26;
        q.color.copy(this.lit.tone);
        q.intensity = LANTERN * this.lit.k * fl;
        return;
      }
      if (i && this.fill > 0.02) {
        /* lamp light thrown back by the walls, for people */ q.position.set(c.x, c.y + 0.5, c.z);
        q.distance = 7;
        q.color.setRGB(1, 0.8, 0.58);
        q.intensity = 1.5 * this.fill;
        return;
      }
      const { p, d } = near[i];
      q.position.copy(p);
      q.position.y -= 0.05;
      q.distance = 12;
      q.color.setRGB(1, 0.74, 0.48);
      q.intensity = 5 * smooth(24, 14, d) * fl;
    });
  }
}
export function create(g: Game): System {
  return new Heritage(g);
}
