/** One loaded tile of the valleys on the main thread: its ground in pieces, its roads and water, and what it answers about the ground. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import type { Parts } from '../../core/parts';
import { G, groups, RAPIER } from '../../core/physics';
import type { GroundMaps, Terrain } from '../terrain';
import { surfaces } from '../ground';
import { paving } from '../paving';
import { through } from './through';
import { edgeOf, middleOf, N, PAD, sample, STEP, TILE } from './format';
import { ROW } from '../amir/data';
import { relief } from '../amir/ground';
import { WOOD, type TileMsg } from './ground.worker';
/** Pieces of 256 m close by, of 512 m further out, as in terrain.ts. */
const CH = 256,
  SEG = [128, 64, 32, 16],
  REACH = [180, 520, 1200],
  FINE = { low: 0.55, medium: 0.75, high: 1, ultra: 1 };
type Piece = THREE.BufferGeometry;
/** Shapes are used again: all pieces of one detail share their index list and only get new heights. */
const free = new Map<string, Piece[]>(),
  lists = new Map<string, { ix: THREE.BufferAttribute; full: number; coarse: number; normal: THREE.BufferAttribute }>();
function shape(lod: number, span: number): Piece {
  const key = `${lod},${span}`,
    was = free.get(key)?.pop();
  if (was) return was;
  const s = SEG[lod] * span,
    v = s + 3,
    C = lod < 2 ? 33 : 0,
    count = v * v + C * C;
  let L = lists.get(key);
  if (!L) {
    const full = (v - 1) * (v - 1) * 6,
      ix = new Uint16Array(full + (C ? (C - 1) * (C - 1) * 6 : 0)),
      quad = (q: number, a: number, w: number) => {
        ix[q] = a;
        ix[q + 1] = a + w;
        ix[q + 2] = a + 1;
        ix[q + 3] = a + 1;
        ix[q + 4] = a + w;
        ix[q + 5] = a + w + 1;
      };
    let q = 0;
    const F = 8,
      M = v - 1,
      W = Math.ceil(M / F);
    for (let t = 0; t < W * W; t++)
      for (let k = cut((t / W) | 0, M, W); k < cut(((t / W) | 0) + 1, M, W); k++)
        for (let i = cut(t % W, M, W); i < cut((t % W) + 1, M, W); i++, q += 6) quad(q, k * v + i, v);
    for (let k = 0; k < C - 1; k++) for (let i = 0; i < C - 1; i++, q += 6) quad(q, v * v + k * C + i, C);
    const up = new Int8Array(count * 4);
    for (let i = 0; i < count; i++) up[i * 4 + 1] = 127;
    lists.set(key, (L = { ix: new THREE.BufferAttribute(ix, 1), full, coarse: ix.length - full, normal: new THREE.BufferAttribute(up, 4, true) }));
  }
  const g = new THREE.BufferGeometry(),
    M = v - 1,
    W = Math.ceil(M / 8),
    n = W * W,
    P: Parts = { start: new Uint32Array(n), count: new Uint32Array(n), box: new Float32Array(n * 6), key: new Uint16Array(n), group: new Uint8Array(n) };
  let q = 0;
  for (let t = 0; t < n; t++) {
    P.start[t] = q;
    q += P.count[t] = (cut(((t / W) | 0) + 1, M, W) - cut((t / W) | 0, M, W)) * (cut((t % W) + 1, M, W) - cut(t % W, M, W)) * 6;
  }
  g.setIndex(L.ix);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('normal', L.normal);
  g.userData = { key, full: L.full, coarse: L.coarse, parts: P };
  g.boundingBox = new THREE.Box3();
  g.boundingSphere = new THREE.Sphere();
  return g;
}
const cut = (a: number, M: number, W: number) => ((a * M) / W) | 0;
const giveBack = (g: Piece) => {
  const k = g.userData.key as string,
    a = free.get(k);
  if (a) a.push(g);
  else free.set(k, [g]);
};
/** Heights of one piece of a tile into a shape. x0, z0: its corner from the corner of the tile. Places are counted from the middle of the tile, boxes on the map. */
function drape(g: Piece, d: TileMsg, x0: number, z0: number, lod: number, span: number) {
  const s = SEG[lod] * span,
    st = (CH * span) / s,
    v = s + 3,
    h = d.draw,
    p = g.attributes.position.array as Float32Array,
    at = g.attributes.position as THREE.BufferAttribute,
    X = middleOf(d.i),
    Z = middleOf(d.k),
    H = TILE / 2;
  let lo = 1e9,
    hi = -1e9;
  for (let k = 0, o = 0; k < v; k++)
    for (let i = 0; i < v; i++, o += 3) {
      const a = Math.min(s, Math.max(0, i - 1)),
        b = Math.min(s, Math.max(0, k - 1)),
        x = x0 + a * st,
        z = z0 + b * st;
      let y = h[((z + PAD) / STEP) * N + (x + PAD) / STEP];
      if (y < lo) lo = y;
      if (y > hi) hi = y;
      if (!i || !k || i === v - 1 || k === v - 1) y -= 3 + st * 1.2;
      p[o] = x - H;
      p[o + 1] = y;
      p[o + 2] = z - H;
    }
  if (lod < 2)
    for (let k = 0, o = v * v * 3; k < 33; k++)
      for (let i = 0; i < 33; i++, o += 3) {
        const x = x0 + i * 8,
          z = z0 + k * 8;
        p[o] = x - H;
        p[o + 1] = d.h[((z + PAD) / STEP) * N + (x + PAD) / STEP] - 0.3;
        p[o + 2] = z - H;
      }
  const P = g.userData.parts as Parts,
    M = v - 1,
    W = Math.ceil(M / 8);
  for (let t = 0; t < W * W; t++) {
    const k0 = cut((t / W) | 0, M, W),
      k1 = cut(((t / W) | 0) + 1, M, W),
      i0 = cut(t % W, M, W),
      i1 = cut((t % W) + 1, M, W);
    let y0 = 1e9,
      y1 = -1e9;
    for (let k = k0; k <= k1; k++)
      for (let i = i0; i <= i1; i++) {
        const y = p[(k * v + i) * 3 + 1];
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    const b = P.box,
      o = t * 6;
    b[o] = X + p[i0 * 3];
    b[o + 1] = y0;
    b[o + 2] = Z + p[k0 * v * 3 + 2];
    b[o + 3] = X + p[i1 * 3];
    b[o + 4] = y1;
    b[o + 5] = Z + p[k1 * v * 3 + 2];
  }
  g.setDrawRange(0, g.userData.full as number);
  g.boundingBox!.min.set(x0 - H, lo - 20, z0 - H);
  g.boundingBox!.max.set(x0 - H + CH * span, hi, z0 - H + CH * span);
  g.boundingBox!.getBoundingSphere(g.boundingSphere!);
  at.needsUpdate = true;
  return g;
}
/** Pictures and material of one tile, about 10 MB on the graphics chip. They are filled again for the next tile, so nothing new is made while driving. */
class Look {
  /** its pictures lie on the graphics chip */ warm = false;
  maps: Record<'tN' | 'tA' | 'tE' | 'tP' | 'tM', THREE.DataTexture>;
  wood: THREE.DataTexture;
  out: THREE.WebGLRenderTarget;
  mat: THREE.MeshStandardMaterial;
  constructor(t: Terrain) {
    const pic = (near = false) => {
      const q = new THREE.DataTexture(null as unknown as Uint8Array<ArrayBuffer>, N, N);
      q.magFilter = near ? THREE.NearestFilter : THREE.LinearFilter;
      q.minFilter = near ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
      q.generateMipmaps = !near;
      return q;
    };
    this.maps = { tN: pic(), tA: pic(), tE: pic(), tP: pic(true), tM: pic() };
    this.maps.tN.anisotropy = 4;
    this.maps.tM.colorSpace = THREE.SRGBColorSpace;
    this.out = t.gullies.picture(576);
    this.wood = new THREE.DataTexture(null as unknown as Uint8Array<ArrayBuffer>, WOOD, WOOD, THREE.RedFormat);
    this.wood.minFilter = this.wood.magFilter = THREE.LinearFilter;
    this.mat = t.ground({ ...this.maps, tG: this.out.texture } as GroundMaps, [0, 0, 1152, N]);
  }
  /** The graphics chip forgets the pictures. The next tile hands over its own. */
  rest() {
    for (const q of [...Object.values(this.maps), this.wood]) {
      q.dispose();
      q.image = { data: null, width: q.image.width, height: q.image.height } as unknown as typeof q.image;
    }
    this.out.dispose();
    this.warm = false;
  }
}
/** Used ones wait at the end, forgotten ones at the front. */ const looks: Look[] = [];
let since = 0;
/** Seconds without a new tile until the graphics chip gets its memory back, and how many looks and shapes of a kind stay ready while tiles are here: about a row of them. */
const IDLE = 20,
  READY = 4;
/** Called a few times a second. Takes at most one look and one shape from the graphics chip. `out`: the player has left the valleys. */
export function tidy(dt: number, out: boolean) {
  since += dt;
  if (since < IDLE) return;
  const keep = out ? 1 : READY;
  if (looks.reduce((n, q) => n + +q.warm, 0) > keep) looks.find((q) => q.warm)!.rest();
  for (const a of free.values())
    if (a.length > keep) {
      const g = a.shift()!;
      /* others still use these two */ g.setIndex(null);
      g.deleteAttribute('normal');
      g.dispose();
      break;
    }
}
/** One piece of bare ground to prepare under the loading screen. `back`: the first tile gets its pictures and its shape. */
export function groundSample(t: Terrain) {
  const L = new Look(t),
    pic = new Uint8Array(N * N * 4);
  for (const q of Object.values(L.maps)) {
    q.image = { data: pic, width: N, height: N };
    q.needsUpdate = true;
  }
  L.wood.image = { data: new Uint8Array(WOOD * WOOD), width: WOOD, height: WOOD };
  L.wood.needsUpdate = true;
  const g = shape(3, 1),
    m = new THREE.Mesh(g, L.mat);
  m.name = 'terrain';
  m.castShadow = m.receiveShadow = true;
  return {
    m,
    back: () => {
      L.warm = true;
      looks.push(L);
      giveBack(g);
    },
  };
}
interface Chunk {
  m: THREE.Mesh | null;
  lod: number;
  want: number;
  x0: number;
  z0: number;
  steep: boolean;
}
export class Tile {
  readonly i: number;
  readonly k: number;
  readonly x0: number;
  readonly z0: number;
  d: TileMsg;
  group = new THREE.Group();
  /** ground, roads and water are ready to be shown */ ready = false;
  shown = false;
  /** some of its ground or roads in view still waits for the graphics chip */ get waits() {
    return this.group.children.some((m) => m.visible && (m as { gateAsked?: boolean }).gateAsked);
  }
  private look: Look | null = null;
  private step = 0;
  private chunks: Chunk[] = [];
  private blocks: Chunk[] = [];
  private cols: (RAPIER.Collider | null)[] = Array(16).fill(null) as null[];
  private strips: { m: THREE.Mesh; far: number }[] = [];
  constructor(
    private g: Game,
    private terrain: Terrain,
    d: TileMsg,
  ) {
    this.d = d;
    this.i = d.i;
    this.k = d.k;
    this.x0 = edgeOf(d.i);
    this.z0 = edgeOf(d.k);
    const q = this.group;
    q.name = `tile ${d.i} ${d.k}`;
    q.position.set(middleOf(d.i), 0, middleOf(d.k));
    q.updateMatrix();
    q.matrixAutoUpdate = false;
    q.updateMatrixWorld(true);
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 4; i++) this.chunks.push({ m: null, lod: -1, want: 3, x0: i * CH, z0: k * CH, steep: this.steep(i * CH, k * CH) });
    for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) this.blocks.push({ m: null, lod: -1, want: 3, x0: i * CH * 2, z0: k * CH * 2, steep: false });
  }
  heightAt(x: number, z: number) {
    return sample(this.d.h, x - this.x0 + PAD, z - this.z0 + PAD);
  }
  /** number of the nearest sample */ at(x: number, z: number) {
    return Math.min(N - 1, Math.max(0, Math.round((z - this.z0 + PAD) / STEP))) * N + Math.min(N - 1, Math.max(0, Math.round((x - this.x0 + PAD) / STEP)));
  }
  /** Only pieces with real relief cast shadows: flat fields never shade anything. */
  private steep(x0: number, z0: number) {
    const h = this.d.h;
    let lo = 1e9,
      hi = -1e9,
      s = 0;
    for (let a = 4; a < CH; a += 8)
      for (let b = 4; b < CH; b += 8) {
        const o = ((z0 + b + PAD) / STEP) * N + (x0 + a + PAD) / STEP,
          y = h[o];
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
        s = Math.max(s, Math.hypot(h[o + 1] - h[o - 1], h[o + N] - h[o - N]) / 4);
      }
    return hi - lo > 5 && s > 0.4;
  }
  /** Next small piece of getting ready; one picture, one layer of gullies or one mesh for each call. */
  prepare() {
    const s = this.step++,
      d = this.d,
      R = this.g.engine.renderer,
      E = this.terrain.gullies;
    if (this.ready) return true;
    if (!s) {
      this.look = looks.pop() ?? new Look(this.terrain);
      this.look.warm = true;
      since = 0;
      const u = this.look.mat.userData.maps as { uAt: { value: THREE.Vector4 }; tG: { value: THREE.Texture } };
      u.uAt.value.set(this.x0 - PAD, this.z0 - PAD, 1152, N);
      u.tG.value = d.k >= ROW ? relief : this.look.out.texture;
      return false;
    }
    const L = this.look!,
      fill = (t: THREE.DataTexture, data: Uint8Array<ArrayBuffer>, n = N) => {
        t.image = { data, width: n, height: n };
        t.needsUpdate = true;
        R.initTexture(t);
      };
    if (s === 1) fill(L.maps.tN, d.normal);
    else if (s === 2) fill(L.maps.tA, d.A);
    else if (s === 3) fill(L.maps.tE, d.E);
    else if (s === 4) fill(L.maps.tP, d.P);
    else if (s === 5) fill(L.maps.tM, d.mac);
    else if (s === 6 && d.k >= ROW)
      this.step = 11; /* no gullies at the lakes */
    else if (s === 6) {
      fill(L.wood, d.wood, WOOD);
      E.start({ normals: L.maps.tN, wood: L.wood, size: 1152, cell: 14, layers: 3, blur: 2, wild: d.rocks ? 1 : 0, at: [this.x0 - PAD + 2048, this.z0 - PAD + 2048], out: L.out });
    } else if (s < 11) E.step();
    else if (s === 11) {
      d.normal = d.mac = NONE;
      /* the graphics card has them */ const near = Math.hypot(...this.away(0, 0, TILE));
      for (const b of this.blocks) this.build(b, near < REACH[2] ? 2 : 3, 2);
      this.g.scene.add(this.group);
      this.group.visible = false;
    } else if (s - 12 < d.strips.length) {
      const q = d.strips[s - 12],
        g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(q.p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(q.n, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(q.uv, 2));
      g.setAttribute('aEdge', new THREE.BufferAttribute(q.a, 2));
      g.setIndex(new THREE.BufferAttribute(q.ix, 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(q.ball[0], q.ball[1], q.ball[2]), q.ball[3]);
      const mt = surfaces[q.kind],
        wet = q.kind === 'river' || q.kind === 'calm';
      if (mt) {
        const m = new THREE.Mesh(g, mt);
        m.name = wet ? 'river' : 'road';
        m.receiveShadow = true;
        m.renderOrder = wet ? 5 : q.kind === 'asphalt' ? 2 : 1;
        m.matrixAutoUpdate = false;
        m.visible = false;
        this.group.add(m);
        if (!wet && !q.deck) paving.add(g);
        m.updateMatrixWorld(true);
        this.strips.push({ m, far: wet ? 4000 : 435 });
      }
    } else {
      this.ready = true;
      d.strips = [];
    }
    return this.ready;
  }
  private away(x0: number, z0: number, w: number): [number, number, number] {
    const c = this.g.camera.position,
      x = c.x - this.x0 - x0,
      z = c.z - this.z0 - z0;
    return [Math.max(0, -x, x - w), Math.max(0, -z, z - w), Math.max(0, c.y - this.g.world.heightAt(c.x, c.z) - 60)];
  }
  private build(q: Chunk, lod: number, span: number) {
    const g = drape(shape(lod, span), this.d, q.x0, q.z0, lod, span);
    if (!q.m) {
      const m = (q.m = new THREE.Mesh(g, this.look!.mat));
      m.name = 'terrain';
      m.renderOrder = 2;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.visible = false;
      m.onBeforeShadow = () => {
        const u = m.geometry.userData;
        if (u.coarse) m.geometry.setDrawRange(u.full, u.coarse);
      };
      m.onAfterShadow = () => m.geometry.setDrawRange(0, m.geometry.userData.full);
      this.g.engine.view.divide(m, undefined, false);
      this.group.add(m);
      m.updateMatrixWorld(true);
    } else {
      giveBack(q.m.geometry);
      q.m.geometry = g;
    }
    q.lod = lod;
    q.m.castShadow = q.steep && lod < 2;
  }
  /** Chooses the detail of the ground; builds at most `room` pieces and returns how many it built. */
  detail(room: number) {
    const K = FINE[this.g.engine.level];
    let n = 0;
    for (const c of this.chunks) {
      const d = Math.hypot(...this.away(c.x0, c.z0, CH));
      c.want = d < REACH[0] * K ? 0 : d < REACH[1] * K ? 1 : d < REACH[2] * K ? 2 : 3;
    }
    for (let b = 0; b < 4; b++) {
      const B = this.blocks[b],
        q = [0, 1, 4, 5].map((o) => this.chunks[(b >> 1) * 8 + (b & 1) * 2 + o]),
        l = Math.min(q[0].want, q[1].want, q[2].want, q[3].want);
      if (l >= 2) {
        if (B.lod !== l && n < room) {
          this.build(B, l, 2);
          n++;
        }
        B.m!.visible = true;
        for (const c of q)
          if (c.m) {
            giveBack(c.m.geometry);
            this.group.remove(c.m);
            c.m = null;
            c.lod = -1;
          }
      } else {
        for (const c of q)
          if (c.lod !== c.want && n < room) {
            this.build(c, c.want, 1);
            n++;
          }
        const all = q.every((c) => c.m && (c.m.visible || through(this.g, c.m)));
        B.m!.visible = !all;
        for (const c of q) if (c.m) c.m.visible = all;
      }
    }
    (this.look!.mat.userData.maps as { uFine: { value: number } }).uFine.value = +this.chunks.every((c) => c.want > 0 || (c.lod === 0 && c.m!.visible));
    return n;
  }
  /** Roads fade out at 430 m, so those further off are not drawn. */
  cull() {
    const c = this.g.camera.position,
      p = this.group.position;
    for (const { m, far } of this.strips) {
      const s = m.geometry.boundingSphere!;
      m.visible = Math.hypot(s.center.x + p.x - c.x, s.center.y - c.y, s.center.z + p.z - c.z) - s.radius < far;
    }
  }
  /** How far the nearest missing piece of solid ground (256 m) within `r` metres of a spot is, `missing` names it; 1e9 when nothing is missing. */
  missing = 0;
  need(x: number, z: number, r: number) {
    let best = 1e9;
    for (let q = 0; q < 16; q++) {
      const a = (q & 3) * CH,
        b = (q >> 2) * CH,
        d = Math.hypot(Math.max(0, this.x0 + a - x, x - this.x0 - a - CH), Math.max(0, this.z0 + b - z, z - this.z0 - b - CH));
      if (this.cols[q]) {
        if (d > r + 200) {
          this.g.physics.world.removeCollider(this.cols[q]!, false);
          this.cols[q] = null;
        }
        continue;
      }
      if (d <= r && d < best) {
        best = d;
        this.missing = q;
      }
    }
    return best;
  }
  /** The piece of solid ground right under a point, at once. False when it had to be made. */
  under(x: number, z: number) {
    const q = Math.min(3, Math.floor((x - this.x0) / CH)) + 4 * Math.min(3, Math.floor((z - this.z0) / CH));
    if (this.cols[q]) return true;
    this.patch(q);
    return false;
  }
  patch(q: number) {
    const a = (q & 3) * CH,
      b = (q >> 2) * CH,
      n = 129,
      m = new Float32Array(n * n),
      h = this.d.h;
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) m[i * n + k] = h[(k + (b + PAD) / STEP) * N + i + (a + PAD) / STEP];
    this.cols[q] = this.g.physics.world.createCollider(
      RAPIER.ColliderDesc.heightfield(n - 1, n - 1, m, { x: CH, y: 1, z: CH })
        .setTranslation(this.x0 + a + CH / 2, 0, this.z0 + b + CH / 2)
        .setFriction(1)
        .setCollisionGroups(groups(G.TERRAIN, 0xffff)),
    );
  }
  /** Everything of the ground may be drawn now. */
  through() {
    return this.blocks.every((b) => !b.m || through(this.g, b.m)) && this.strips.every((s) => through(this.g, s.m));
  }
  show(on: boolean) {
    this.shown = this.group.visible = on;
  }
  drop() {
    for (const c of this.cols) if (c) this.g.physics.world.removeCollider(c, false);
    this.cols.fill(null);
    for (const c of [...this.chunks, ...this.blocks])
      if (c.m) {
        giveBack(c.m.geometry);
        c.m = null;
      }
    for (const { m } of this.strips) {
      paving.drop(m.geometry);
      m.geometry.dispose();
    }
    this.strips = [];
    this.g.scene.remove(this.group);
    if (this.look) {
      looks.push(this.look);
      this.look = null;
    }
    this.ready = this.shown = false;
  }
}
const NONE = new Uint8Array(0);
