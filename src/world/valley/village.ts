/** Houses, yard walls, poles and bridges of the valley tiles near the camera. A worker plans and builds them with the code of the town; here finished arrays go to the graphics card, one mesh in a frame. */
import * as THREE from 'three';
import { here } from '../../city';
import { TOWN, type Lists } from '../live';
import { Evening, rebase } from './evening';
import { solidDecks } from '../decks_solid';
import type { Game } from '../../core/types';
import { G, RAPIER, groups } from '../../core/physics';
import { DROP0, DROP1, REACH, SPAN, townTex } from '../town';
import { nightPoints, toGeometry, townDepth, townMaterial, wireMaterial, wireMesh } from '../town/material';
import type { Ramp } from '../town/layout';
import { GOODS } from '../town/faces';
import { lampShine, spillMesh } from '../town/lamps';
import { through } from './through';
import { sparse } from '../town/yards/hotel';
import { topAt, type Tops } from './walk';
import { TILE, edgeOf, middleOf, tileAt, tileKey, type ValleyJson } from './format';
import { CELLS, WRAP, wrap, type CellOut, type In, type LayoutOut } from './village.types';
const CS = 64,
  ROW = WRAP * CELLS,
  /** colliders for one frame */ SOLIDS = 160;
/** state: 0 not here, 1 asked for, 2 here. d: metres away, p: order in the queue */
interface Slot {
  t: Tile;
  lod: number;
  cx: number;
  cz: number;
  x0: number;
  z0: number;
  state: 0 | 1 | 2;
  /** the look of the streets it was asked for with */ look?: number;
  mesh: THREE.Mesh | null;
  /** kind, x, y, z, yaw, tint of parked bikes, in the world */ parked: number[];
  p: number;
}
type Floor = (x: number, z: number, y: number) => number | null;
/** Also the tag of its colliders. */
interface Tile {
  i: number;
  k: number;
  L: LayoutOut | null;
  slots: Slot[][];
  /** colliders handed over so far */ solid: number;
  /** any near or middle mesh here or on its way */ live: boolean;
  wires: THREE.Mesh | null;
  lights: THREE.Points | null;
  /** light on the ground under its street lamps */ spill: THREE.Mesh | null;
  /** where the numbers of its shops begin (evening.ts) */ base?: number;
}
const first = (a: Slot, b: Slot) => a.p - b.p;
export class Village {
  /** The other end goes to the ground worker: it sends each unpacked tile here itself (TileIn in village.types.ts). */ readonly port: MessagePort;
  /** The materials are there. Tiles may be entered before. */ ready: Promise<void>;
  private W = new Worker(new URL('./village.worker.ts', import.meta.url), { type: 'module' });
  private root = new THREE.Group();
  private tiles = new Map<number, Tile>();
  private floors = new Map<number, { t: Tile; f: Floor }[]>();
  private mask = new Uint8Array(ROW * ROW);
  private maskTex = new THREE.DataTexture(this.mask, ROW, ROW, THREE.RedFormat);
  private mats: THREE.MeshStandardMaterial[] = [];
  private deps: THREE.MeshDepthMaterial[] = [];
  private wireMat = wireMaterial();
  private lightMat: THREE.PointsMaterial | null = null;
  private spillMat: THREE.MeshBasicMaterial | null = null;
  private evening: Evening;
  private pending = new Map<number, Slot>();
  private inbox: { s: Slot; d: CellOut }[] = [];
  private solids: Tile[] = [];
  /** their lights are still to come */ private unlit: Tile[] = [];
  private want: Slot[] = [];
  private busy = 0;
  /** the streets are built clean; look counts the changes, so that cells of the other look are built again */ private clean = false;
  private look = 0;
  private n = 0;
  private broken = false;
  private acc = 1;
  private lack = 0;
  /** where the camera is going, metres per second */ private vx = 0;
  private vz = 0;
  private ox = 1e9;
  private oz = 0;
  private fast = false;
  /** metres of the camera above the houses */ private hy = 0;
  constructor(
    private g: Game,
    j: ValleyJson,
  ) {
    const c = new MessageChannel(),
      w = g.world,
      M = this.maskTex;
    this.port = c.port1;
    this.evening = w.evening = new Evening(g);
    M.minFilter = M.magFilter = THREE.NearestFilter;
    M.needsUpdate = true;
    this.root.name = 'villages';
    g.scene.add(this.root);
    /* its street lamps show whoever walks under them */ w.shines.add((p, from) => {
      const nt = w.blackout ? 0 : g.engine.uniforms.gNight.value;
      let k = 0;
      if (nt > 0.05) for (const t of this.tiles.values()) if (t.spill?.visible) k = lampShine(t.L!.street, p, from, 17, k);
      return k * nt;
    });
    g.engine.adoptMaterial(this.wireMat);
    const rim = (p: number[], n: number) => p.some((v, q) => (q % n === 0 || q % n === n - 1) && Math.abs(v) > 2048 - 130),
      hello: In = {
        t: 'init',
        j,
        edge: { roads: w.j.roads.filter((r) => rim(r.p, 3)), rivers: w.j.rivers.filter((r) => rim(r.p, 2)) },
        port: c.port2,
        city: here,
      };
    this.W.postMessage(hello, [c.port2]);
    this.W.onerror = (e) => {
      this.broken = true;
      console.error('village worker: ' + e.message);
    };
    this.W.onmessage = (e: MessageEvent<LayoutOut | CellOut>) => {
      const d = e.data;
      if (d.t === 'layout') this.plan(d);
      else {
        const s = this.pending.get(d.key);
        this.pending.delete(d.key);
        this.busy--;
        if (s) this.inbox.push({ s, d });
      }
    };
    if (w.decks) solidDecks(g, w.decks);
    w.live.on('halls', (l, key, on) => {
      if (key !== TOWN) w.halls = on ? [...(w.halls ?? []), ...l] : w.halls?.filter((h) => !l.includes(h));
    });
    w.floors.push((x, z, y) => {
      const L = this.floors.get(tileKey(tileAt(x), tileAt(z)));
      if (!L) return null;
      let r: number | null = null;
      for (const q of L) {
        const v = q.f(x, z, y);
        if (v !== null && v <= y + 1 && (r === null || v > r)) r = v;
      }
      return r;
    });
    this.ready = townTex.then((t) => {
      const T = { ...t, mask: M };
      this.mats = [0, 1, 2].map((l) => townMaterial(T, l));
      this.deps = [0, 1, 1.5 /* stays where the middle form stands, see show() */].map((l) => townDepth(T, l, g.engine.uniforms.gSeason));
      this.mats.forEach((m) => g.engine.adoptMaterial(m));
    });
  }
  /** The tile is loaded or being loaded: its houses come as soon as the ground worker has sent it. */
  enter(i: number, k: number) {
    const q = tileKey(i, k);
    if (this.tiles.has(q)) return;
    this.tiles.set(q, { i, k, L: null, slots: [[], [], []], solid: 0, live: false, wires: null, lights: null, spill: null });
    this.acc = 1;
  }
  leave(i: number, k: number) {
    const q = tileKey(i, k),
      t = this.tiles.get(q);
    if (!t) return;
    this.tiles.delete(q);
    const bye: In = { t: 'drop', i, k };
    this.W.postMessage(bye);
    if (!t.L) return;
    for (const L of t.slots) for (const s of L) this.drop(s);
    for (const [key, s] of this.pending) if (s.t === t) this.pending.delete(key);
    this.inbox = this.inbox.filter((d) => d.s.t !== t);
    this.solids = this.solids.filter((d) => d !== t);
    this.unlit = this.unlit.filter((d) => d !== t);
    for (const [key, L] of this.floors) {
      const r = L.filter((f) => f.t !== t);
      if (r.length) this.floors.set(key, r);
      else this.floors.delete(key);
    }
    for (const o of [t.wires, t.lights, t.spill])
      if (o) {
        this.root.remove(o);
        o.geometry.dispose();
      }
    this.g.physics.unstream(t);
    this.g.world.flues.delete(-2 - q);
    this.g.world.fires.delete(-2 - q);
    this.g.world.live.drop(-2 - q);
    this.refresh();
  }
  /** The far houses of the tile are in the scene: the light layer may go. True as well for a tile without houses. */
  shown(i: number, k: number) {
    const t = this.tiles.get(tileKey(i, k));
    return !!t?.L && t.slots[2].every((s) => s.state === 2 && (!s.mesh || s.mesh.visible));
  }
  /** Its colliders are all known to the physics. */
  solid(i: number, k: number) {
    const t = this.tiles.get(tileKey(i, k));
    return !!t?.L && t.solid >= t.L.boxes.length / 7 + t.L.hulls.length + t.L.ramps.length;
  }
  /** Heads of the street lamps of every tile that is here. */
  *street() {
    for (const t of this.tiles.values()) if (t.L) yield t.L.street;
  }
  /** Its own street lamps are in the scene. */
  litAt(i: number, k: number) {
    return !!this.tiles.get(tileKey(i, k))?.lights;
  }
  /** Doors, lamps and what else the plan of a tile holds: for people, lights and props to come. */
  layout(i: number, k: number) {
    return this.tiles.get(tileKey(i, k))?.L ?? null;
  }
  /** Meshes near the camera, and plans of tiles near it, that are still missing. */
  get missing() {
    return this.broken ? 0 : this.lack;
  }
  /** The full houses round the camera and the simple ones as far as `far` metres can be seen. */
  stands(far = 150) {
    const { x, z } = this.g.camera.position,
      there = (s: Slot, r: number) => this.dist(s, x, z) > r || (s.state === 2 && (!s.mesh || s.mesh.visible));
    if (this.broken) return true;
    for (const t of this.tiles.values()) {
      const dx = Math.max(0, edgeOf(t.i) - x, x - edgeOf(t.i) - TILE),
        dz = Math.max(0, edgeOf(t.k) - z, z - edgeOf(t.k) - TILE);
      if (Math.hypot(dx, dz) > far) continue;
      if (!t.L || !t.slots[0].every((s) => there(s, this.hy ? -1 : this.reach[0] - 2)) || !t.slots[1].every((s) => there(s, far))) return false;
    }
    return true;
  }
  /** At most one mesh goes to the scene. Returns the milliseconds spent. */
  /** What the shops of tiles are closed with, to be drawn once while loading. */
  kit() {
    return this.evening.kit();
  }
  update(dt: number): number {
    if (!this.tiles.size) return 0;
    this.evening.update(dt);
    const t0 = performance.now();
    if (this.mats.length) {
      const d = this.inbox.shift();
      if (d) this.show(d.s, d.d);
    }
    const t = this.solids[0];
    if (t && this.harden(t)) this.solids.shift();
    const dark = this.unlit.findIndex((q) => this.g.world.beyond?.has(middleOf(q.i), middleOf(q.k)));
    if (dark >= 0) this.lamps(this.unlit.splice(dark, 1)[0]);
    const e = this.g.engine;
    this.acc += this.g.still ? dt * 10 : dt;
    if (this.acc > 0.15) {
      this.choose(this.acc);
      this.acc = 0;
      for (const q of this.tiles.values()) if (q.wires) q.wires.visible = q.wires.geometry.boundingBox!.distanceToPoint(this.g.camera.position) < 425;
    }
    const px = this.wireMat.userData.px as { value: number } | undefined;
    if (px) px.value = (2 * Math.tan((this.g.camera.fov * Math.PI) / 360)) / Math.max(1, e.renderer.domElement.height);
    const night = e.uniforms.gNight.value > 0.05;
    for (const q of this.tiles.values()) {
      if (q.lights) q.lights.visible = night;
      if (q.spill) q.spill.visible = night && q.spill.geometry.boundingSphere!.distanceToPoint(this.g.camera.position) < 420;
    }
    return performance.now() - t0;
  }
  private plan(L: LayoutOut) {
    const q = tileKey(L.i, L.k),
      t = this.tiles.get(q);
    if (!t) {
      const bye: In = { t: 'drop', i: L.i, k: L.k };
      this.W.postMessage(bye);
      return;
    }
    if (t.L) return;
    t.L = L;
    this.solids.push(t);
    this.unlit.push(t);
    this.acc = 1;
    if (L.flues.length) this.g.world.flues.set(-2 - q, L.flues);
    if (L.fires.length) this.g.world.fires.set(-2 - q, L.fires);
    {
      const { doors, doorSize, shops, halls, seats, tables, cams } = L,
        l: Partial<Lists> = {};
      if (doors.length) l.doors = doors;
      if (doorSize) l.doorSize = doorSize;
      if (shops) {
        t.base = this.evening.take(-2 - q, shops.length);
        l.shops = shops;
      }
      if (halls) l.halls = halls;
      if (tables) l.tables = tables;
      if (cams) l.cams = cams;
      if (seats) l.seats = seats;
      this.g.world.live.add(-2 - q, l);
    }
    for (let l = 0; l < 3; l++) {
      const n = SPAN[l];
      for (let k = 0; k < CELLS; k += n)
        for (let i = 0; i < CELLS; i += n) {
          let any = false;
          for (let a = 0; a < n && !any; a++)
            for (let b = 0; b < n; b++)
              if (L.occ[(k + a) * CELLS + i + b]) {
                any = true;
                break;
              }
          if (any) t.slots[l].push({ t, lod: l, cx: i, cz: k, x0: edgeOf(L.i) + i * CS, z0: edgeOf(L.k) + k * CS, state: 0, mesh: null, parked: [], p: 0 });
        }
    }
    for (const s of t.slots[2]) this.request(s);
    const F = L.floors;
    for (let o = 0; o < F.length; o += 7) {
      const [x, z, ax, az, hw, hd, y] = F.subarray(o, o + 7),
        e = Math.hypot(hw, hd);
      this.addFloor(t, x - e, z - e, x + e, z + e, (a, b) => {
        const dx = a - x,
          dz = b - z;
        return Math.abs(dx * ax + dz * az) <= hw && Math.abs(dz * ax - dx * az) <= hd ? y : null;
      });
    }
    for (const R of L.ramps) this.addRamp(t, R);
    if (L.tops) {
      const T = L.tops,
        X = middleOf(L.i),
        Z = middleOf(L.k),
        h = TILE / 2 - 0.01;
      this.addFloor(t, X - h, Z - h, X + h, Z + h, (x, z) => topAt(T, x - X, z - Z));
      this.pavements(t, T, X, Z);
    }
  }
  private addFloor(t: Tile, x0: number, z0: number, x1: number, z1: number, f: Floor) {
    for (let k = tileAt(z0); k <= tileAt(z1); k++)
      for (let i = tileAt(x0); i <= tileAt(x1); i++) {
        const q = tileKey(i, k),
          L = this.floors.get(q);
        if (L) L.push({ t, f });
        else this.floors.set(q, [{ t, f }]);
      }
  }
  /** Pavements carry whoever walks and drives: one shape for each cell of 64 m. */
  private pavements(t: Tile, { v, ix, start }: Tops, X: number, Z: number) {
    for (let c = 0; c < 256; c++) {
      const a = start[c << 8],
        b = start[(c + 1) << 8];
      if (a === b) continue;
      this.g.physics.stream(
        X + ((c & 15) - 7.5) * CS,
        Z + ((c >> 4) - 7.5) * CS,
        CS * 0.71,
        () => {
          const no = new Map<number, number>(),
            p: number[] = [],
            I = ix.slice(a, b).map((q) => {
              let e = no.get(q);
              if (e === undefined) {
                no.set(q, (e = no.size));
                p.push(v[q * 3], v[q * 3 + 1], v[q * 3 + 2]);
              }
              return e;
            });
          return RAPIER.ColliderDesc.trimesh(new Float32Array(p), I, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
            .setTranslation(X, 0, Z)
            .setFriction(0.9)
            .setCollisionGroups(groups(G.STATIC, 0xffff));
        },
        t,
      );
    }
  }
  /** As in town/index.ts: the height is read from the grid of the ramp. */
  private addRamp(t: Tile, R: Ramp) {
    const P = R.p,
      W = R.nu + 1,
      e = R.nu * 3,
      f = R.nv * W * 3,
      ox = P[0],
      oz = P[1],
      ux = P[e] - ox,
      uz = P[e + 1] - oz,
      vx = P[f] - ox,
      vz = P[f + 1] - oz,
      uu = ux * ux + uz * uz,
      vv = vx * vx + vz * vz,
      xs = [ox, ox + ux, ox + vx, ox + ux + vx],
      zs = [oz, oz + uz, oz + vz, oz + uz + vz];
    this.addFloor(t, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (x, z) => {
      const a = ((x - ox) * ux + (z - oz) * uz) / uu,
        b = ((x - ox) * vx + (z - oz) * vz) / vv;
      if (a < 0 || a > 1 || b < 0 || b > 1) return null;
      const p = a * R.nu,
        q = b * R.nv,
        i = Math.min(R.nu - 1, p | 0),
        k = Math.min(R.nv - 1, q | 0),
        s = p - i,
        u = q - k,
        o = (k * W + i) * 3 + 2,
        w = W * 3;
      return (P[o] * (1 - s) + P[o + 3] * s) * (1 - u) + (P[o + w] * (1 - s) + P[o + w + 3] * s) * u;
    });
  }
  /** Its lights and wires, which do not wait for the thousands of colliders of the tiles before it. */
  private lamps(t: Tile) {
    const L = t.L!;
    /* there the houses' lights are in night.ts, for the whole city at once */ const night = here.night ? L.night.filter((_, q, a) => a[q | 3] > 0.9) : L.night;
    if (night.length) {
      const o = nightPoints(night);
      if (this.lightMat) {
        (o.material as THREE.Material).dispose();
        o.material = this.lightMat;
      } else {
        this.lightMat = o.material as THREE.PointsMaterial;
        this.g.engine.adoptMaterial(this.lightMat);
      }
      o.renderOrder = 3;
      o.matrixAutoUpdate = false;
      o.geometry.computeBoundingSphere();
      o.frustumCulled = true;
      this.root.add(o);
      t.lights = o;
    }
    if (L.spill) {
      const o = spillMesh(L.spill, !!here.night);
      if (this.spillMat) {
        (o.material as THREE.Material).dispose();
        o.material = this.spillMat;
      } else this.g.engine.adoptMaterial((this.spillMat = o.material));
      o.visible = false;
      this.root.add(o);
      t.spill = o;
    }
    if (L.wires.length) {
      const m = new THREE.Mesh(wireMesh(Array.from(L.wires)), this.wireMat);
      m.renderOrder = 2;
      m.matrixAutoUpdate = false;
      m.visible = false;
      this.root.add(m);
      t.wires = m;
    }
  }
  /** Hands some of the colliders to the physics. True when all is done. */
  private harden(t: Tile) {
    const L = t.L!,
      B = L.boxes,
      P = this.g.physics,
      nb = B.length / 7,
      nh = L.hulls.length,
      all = nb + nh + L.ramps.length;
    for (let left = SOLIDS; left > 0 && t.solid < all; t.solid++) {
      const q = t.solid;
      if (q < nb) {
        const o = q * 7;
        left--;
        P.stream(B[o], B[o + 2], Math.hypot(B[o + 3], B[o + 5]), () => P.boxDesc(B[o], B[o + 1], B[o + 2], B[o + 3], B[o + 4], B[o + 5], B[o + 6]), t);
      } else if (q < nb + nh) {
        left -= 4;
        this.hull(t, L.hulls[q - nb]);
      } else {
        left -= 40;
        const R = L.ramps[q - nb - nh],
          n = R.p.length / 3,
          W = R.nu + 1,
          v = new Float32Array(n * 3),
          ix: number[] = [];
        for (let i = 0; i < n; i++) {
          v[i * 3] = R.p[i * 3];
          v[i * 3 + 1] = R.p[i * 3 + 2];
          v[i * 3 + 2] = R.p[i * 3 + 1];
        }
        for (let k = 0; k <= R.nv; k++)
          for (let i = 0; i < R.nu; i++) {
            const a = k * W + i;
            ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
          }
        const c = ((R.nv >> 1) * W + (R.nu >> 1)) * 3,
          I = new Uint32Array(ix);
        P.stream(
          v[c],
          v[c + 2],
          14,
          () => RAPIER.ColliderDesc.trimesh(v, I, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0.9).setCollisionGroups(groups(G.STATIC, 0xffff)),
          t,
        );
      }
    }
    return t.solid >= all;
  }
  /** Eight corners, or a footprint between two heights, cut into triangles. */
  private hull(t: Tile, h: number[]) {
    const add = (v: Float32Array, x: number, z: number, r: number) =>
      this.g.physics.stream(
        x,
        z,
        r,
        () =>
          (RAPIER.ColliderDesc.convexHull(v) ?? RAPIER.ColliderDesc.ball(0.1).setTranslation(x, v[1], z))
            .setFriction(0.8)
            .setCollisionGroups(groups(G.STATIC, 0xffff)),
        t,
      );
    if (h.length === 25) {
      add(new Float32Array(h.slice(0, 24)), h[0], h[2], 14);
      return;
    }
    const [y0, y1, ...p] = h,
      sh: THREE.Vector2[] = [];
    for (let i = 0; i < p.length; i += 2) sh.push(new THREE.Vector2(p[i], p[i + 1]));
    for (const f of THREE.ShapeUtils.triangulateShape(sh, [])) {
      const v = new Float32Array(18),
        x = (p[f[0] * 2] + p[f[1] * 2] + p[f[2] * 2]) / 3,
        z = (p[f[0] * 2 + 1] + p[f[1] * 2 + 1] + p[f[2] * 2 + 1]) / 3;
      let r = 0;
      f.forEach((c, i) => {
        const a = p[c * 2],
          b = p[c * 2 + 1];
        v.set([a, y0, b, a, y1, b], i * 6);
        r = Math.max(r, Math.hypot(a - x, b - z));
      });
      add(v, x, z, r);
    }
  }
  /** How far full and middle detail reach. In a big city the far form begins sooner: its houses stand close and hide each other. */
  private get reach() {
    const [near, mid] = REACH[this.g.engine.level];
    return [near, sparse() ? mid * 0.75 : mid];
  }
  private dist(s: Slot, x: number, z: number) {
    const n = SPAN[s.lod] * CS,
      a = Math.max(0, s.x0 - x, x - s.x0 - n),
      b = Math.max(0, s.z0 - z, z - s.z0 - n);
    return Math.sqrt(a * a + b * b);
  }
  /** Nearest that the camera comes to it within t seconds. */
  private ahead(s: Slot, x: number, z: number, t: number) {
    let d = 1e9;
    for (let i = 0; i <= 4; i++) d = Math.min(d, this.dist(s, x + (this.vx * t * i) / 4, z + (this.vz * t * i) / 4));
    return d;
  }
  /** Is this detail close enough to be shown? Full detail comes ahead of time and waits unseen. */
  private due(s: Slot, x: number, z: number) {
    const [NEAR, MID] = this.reach;
    return s.lod > 1 || (s.lod ? this.dist(s, x, z) < MID + 40 : Math.hypot(this.fast ? this.ahead(s, x, z, 1) : this.dist(s, x, z), this.hy) < NEAR + 4);
  }
  /** What should be here, by where the camera is and goes. Same distances as in the town. */
  private choose(dt: number) {
    const c = this.g.camera.position,
      x = c.x,
      z = c.z,
      [NEAR, MID] = this.reach,
      W = this.want;
    {
      const ux = (x - this.ox) / dt,
        uz = (z - this.oz) / dt,
        k = Math.hypot(ux, uz) > 45 ? 0 : 1;
      /* a jump is not a drive */ this.vx += (ux * k - this.vx) * 0.4;
      this.vz += (uz * k - this.vz) * 0.4;
      this.ox = x;
      this.oz = z;
    }
    const fast = (this.fast = this.vx * this.vx + this.vz * this.vz > 16),
      hy = (this.hy = Math.max(0, c.y - this.g.world.heightAt(x, z) - 40)),
      clean = this.g.engine.uniforms.gTidy.value > 0.5;
    if (clean !== this.clean) {
      const q: In = { t: 'look', clean: (this.clean = clean) };
      this.W.postMessage(q);
      this.look++;
    }
    let ch = false,
      lack = 0;
    W.length = 0;
    for (const t of this.tiles.values()) {
      const x0 = edgeOf(t.i),
        z0 = edgeOf(t.k),
        far = Math.hypot(Math.max(0, x0 - x, x - x0 - TILE), Math.max(0, z0 - z, z - z0 - TILE));
      if (!t.L) {
        if (far < MID) lack++;
        continue;
      }
      for (const s of t.slots[2])
        if (s.state !== 2) {
          lack++;
          if (!s.state) {
            s.p = 0;
            W.push(s);
          }
        } else if (s.mesh && !s.mesh.visible && through(this.g, s.mesh)) s.mesh.visible = true; /* it came during play and waited for its shaders */
      if (far > DROP1) {
        if (t.live) {
          t.live = false;
          for (let l = 0; l < 2; l++)
            for (const s of t.slots[l])
              if (s.state === 2) {
                this.drop(s);
                ch = true;
              } else if (s.state) t.live = true;
        }
        continue;
      }
      for (const s of t.slots[0]) {
        if (!s.state) {
          const d = this.dist(s, x, z);
          if (d > 400) continue;
          if (Math.hypot(fast ? this.ahead(s, x, z, 5) : d, hy) < NEAR) {
            s.p = d * 0.1;
            /* before any far cell */ W.push(s);
            if (d < NEAR) lack++;
          }
        } else if (s.state === 2) {
          const d = Math.hypot(this.dist(s, x, z), hy);
          if (d > DROP0 && !(fast && Math.hypot(this.ahead(s, x, z, 5), hy) < NEAR + 16)) {
            this.drop(s);
            ch = true;
          } else {
            const v = this.due(s, x, z) && (!s.mesh || s.mesh.visible || through(this.g, s.mesh));
            if (s.mesh && s.mesh.visible !== v) {
              s.mesh.visible = v;
              ch = true;
            }
          }
        } else lack++;
      }
      for (const s of t.slots[1]) {
        const d = this.dist(s, x, z);
        if (!s.state) {
          if (d < MID) {
            s.p = d * 0.4 + 15;
            W.push(s);
            lack++;
          }
        } else if (s.state === 2) {
          if (d > DROP1) {
            this.drop(s);
            ch = true;
          } else {
            const v = this.due(s, x, z) && (!s.mesh || s.mesh.visible || through(this.g, s.mesh));
            if (s.mesh && s.mesh.visible !== v) {
              s.mesh.visible = v;
              ch = true;
            }
          }
        } else lack++;
      }
      /* built for the other look: asked for again, and shown until the new one is there */ for (let l = 0; l < 2; l++)
        for (const s of t.slots[l])
          if (s.state === 2 && s.look !== this.look) {
            s.p = 20 + this.dist(s, x, z) * 0.1;
            W.push(s);
          }
    }
    this.lack = lack;
    if (ch) this.refresh();
    if (W.length > 1) W.sort(first);
    for (const s of W) {
      if (this.busy >= 3) break;
      this.request(s);
    }
    W.length = 0;
  }
  private request(s: Slot) {
    s.state = 1;
    s.look = this.look;
    if (s.lod < 2) s.t.live = true;
    this.busy++;
    const key = ++this.n,
      q: In = { t: 'cell', key, i: s.t.i, k: s.t.k, lod: s.lod, cx: s.cx, cz: s.cz, span: SPAN[s.lod] };
    this.pending.set(key, s);
    this.W.postMessage(q);
  }
  private show(s: Slot, d: CellOut) {
    if (d.gone) {
      this.drop(s);
      return;
    }
    const c = d.g,
      /* built again for another look: the shaders are the same, so it need not wait at the gate */ was = s.mesh,
      seen = !!was && (was as { gateOk?: unknown }).gateOk === was.material;
    if (was) {
      this.root.remove(was);
      was.geometry.dispose();
      s.mesh = null;
    }
    s.state = 2;
    s.parked = d.parked;
    if (d.faces) {
      /* its stalls stay, its shops have the numbers of this tile */ const n = s.t.base ?? 0;
      for (const l of [d.faces.at, d.faces.tops?.at ?? []]) for (let q = 3; q < l.length; q += 6) l[q] = l[q] < GOODS || n < 0 ? 0 : l[q] + n;
      this.g.world.faces.add(`village ${s.x0},${s.z0}`, d.faces, middleOf(s.t.i), middleOf(s.t.k));
    }
    if (c) {
      if (s.t.base) rebase(c.e, s.t.base);
      const q = toGeometry(c),
        m = new THREE.Mesh(q, this.mats[s.lod]),
        V = this.g.engine.view,
        cam = this.g.camera.position,
        M = this.mask,
        over = s.lod ? 2.5 - s.lod : 9,
        /** In a city the widest shadow map, read from 100 m on, takes the far form of a house for the middle one: a third of the triangles, and its dots are 30 cm wide. */ plain = sparse();
      m.name = `village${s.lod}`;
      m.castShadow = s.lod < 2 || plain;
      m.receiveShadow = true;
      m.position.set(middleOf(s.t.i), 0, middleOf(s.t.k));
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      q.userData.parts = c.parts;
      /* parts in view, without those that a finer mesh shows already; small things cast only close by */ V.divide(
        m,
        (cell, group, pass) => {
          if (plain && pass > 0 && s.lod > 1) return pass === 2 && M[cell] < 1.5;
          if (plain && pass === 2 && s.lod) return false;
          return (pass < 0 || group === 0 || (group === 1 && this.dist(s, cam.x, cam.z) < 25)) && (V.all || M[cell] < over);
        },
      );
      m.customDepthMaterial = this.deps[s.lod];
      if (seen) (m as { gateOk?: unknown }).gateOk = m.material;
      m.visible = this.due(s, cam.x, cam.z) && through(this.g, m);
      this.root.add(m);
      m.updateMatrixWorld(true);
      s.mesh = m;
    }
    if (s.lod < 2) this.refresh();
  }
  private drop(s: Slot) {
    if (s.mesh) {
      this.root.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mesh = null;
    }
    if (!s.lod) this.g.world.faces.drop(`village ${s.x0},${s.z0}`);
    s.parked = [];
    s.state = 0;
  }
  /** Which detail each 64 m cell shows: 2 full, 1 middle, 0 far. */
  private refresh() {
    const M = this.mask;
    M.fill(0);
    for (const t of this.tiles.values()) {
      if (!t.live) continue;
      const ox = wrap(t.i),
        oz = wrap(t.k);
      for (const s of t.slots[1]) if (s.mesh?.visible) for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) M[(oz + s.cz + k) * ROW + ox + s.cx + i] = 1;
      for (const s of t.slots[0]) if (s.state === 2 && (s.mesh?.visible ?? true)) M[(oz + s.cz) * ROW + ox + s.cx] = 2;
    }
    this.maskTex.needsUpdate = true;
  }
}
