/** The town of Bamyan: houses, bazaar, street furniture and story places. Geometry comes from a worker, cell by cell. */
import * as THREE from 'three';
import { TOWN } from '../live';
import type { Game, System } from '../../core/types';
import { G, RAPIER, groups } from '../../core/physics';
import type { Cut } from './order';
import type { Faces } from './faces';
import { CS, HALF, NC, Town, type Ramp } from './layout';
import { arrayTex, nightPoints, feed, toGeometry, townDepth, townMaterial, wireMaterial, wireMesh, type TownTex } from './material';
import { BULB, LED, TUBE, closes, cool, evening, lampShine, lampSpills } from './lamps';
import { airfield, nets } from './airfield';
import { Parked } from './parked';
import type { Streamed } from '../../core/physics';
import { Props, readItems, type Item } from './props';
import { signAtlas } from './signs';
import type { Hall, Seat } from './rooms/halls';
import { Leaves } from './leaves';
import { get } from '../../core/get';
import { both } from '../../core/blob';
import { breath, inTurns } from '../../core/steps';
export const SPAN = [1, 4, 16],
  DROP0 = 170,
  DROP1 = 900;
/** How far full and middle detail reach, metres. */ export const REACH = { low: [14, 380], medium: [22, 500], high: [32, 640], ultra: [32, 640] };
interface Slot {
  lod: number;
  cx: number;
  cz: number;
  state: 0 | 1 | 2;
  mesh: THREE.Mesh | null;
  parked: number[];
  items: Item[];
}
interface LayoutMsg {
  t: 'layout';
  /** see street/goes.ts */ stalls: number[];
  solid: number[];
  flaps: number[];
  /** front doors: x, y, z, yaw outwards */ doors: Float32Array;
  /** their width and height */ doorSize: Float32Array;
  /** front doors that open, see leaves.ts */ leaves: Float32Array;
  poles: Float32Array;
  flues: number[];
  fires: number[];
  boxes: Float32Array;
  hulls: number[][];
  covers: Float32Array;
  ramps: Ramp[];
  floors: Float32Array;
  wires: Float32Array;
  night: Float32Array;
  lamps: Float32Array;
  shops: Float32Array;
  rooms: Float32Array;
  soft: number[];
  halls: Hall[];
  seats: Seat[];
  street: Float32Array;
  anchors: [string, number, number, number, number][];
  stats: Record<string, number>;
  occ: Uint8Array;
}
let give: (t: TownTex) => void;
/** The pictures of the town, for the villages too: they are big. */ export const townTex = new Promise<TownTex>((ok) => (give = ok));
/** For a city without this town (bare.ts). */ export const giveTex = (t: TownTex) => give(t);
export function create(g: Game): System {
  const w = g.world,
    root = new THREE.Group();
  root.name = 'town';
  g.scene.add(root);
  // kept free of trees and parked cars; the story places are fixed in layout.ts
  for (const c of [
    [-642, -569.5, 15],
    [-647, -583, 4],
    [-37, -194, 12],
    [421, -266, 13],
    [421, -257, 7],
    [752, -276, 9],
    [256, -243, 11],
    [612, 518, 11],
    [618, 516, 6],
  ] as [number, number, number][])
    w.clear.push(c);
  const early = new Town({
    h: w.h,
    res: w.res,
    half: w.half,
    cell: w.cell,
    j: { roads: w.j.roads, rivers: w.j.rivers, bridges: w.j.bridges, points: w.j.points },
    buildings: [],
    field: new Uint8Array(0),
    cliff: [],
  });
  w.clear.push(...early.clearings());
  const W = new Worker(new URL('./cells.worker.ts', import.meta.url), { type: 'module' }),
    X = new Worker(new URL('./textures.worker.ts', import.meta.url), { type: 'module' });
  const roads = w.j.roads.filter((r) => r.name === 'خیابان بازار');
  for (const r of roads)
    for (let k = 0; k < r.p.length - 3; k += 6) {
      const dx = r.p[k + 3] - r.p[k],
        dz = r.p[k + 5] - r.p[k + 2],
        l = Math.hypot(dx, dz) || 1;
      for (const s of [-1, 1]) {
        const o = s * (dx > 0 ? 1 : -1) > 0 ? 12.5 : 16;
        w.clear.push([r.p[k] - (dz / l) * s * o, r.p[k + 2] + (dx / l) * s * o, 7.5]);
      }
    }
  const field = new Uint8Array(w.res * w.res);
  for (let i = 0; i < field.length; i++) field[i] = w.splatA.data[i * 4];
  const layout = new Promise<LayoutMsg>((ok, no) => {
    W.onmessage = (e) => ok(e.data);
    W.onerror = (e) => no(new Error('town worker: ' + e.message));
  });
  W.postMessage({
    t: 'init',
    m: {
      h: w.h,
      res: w.res,
      half: w.half,
      cell: w.cell,
      j: { roads: w.j.roads, rivers: w.j.rivers, bridges: w.j.bridges, points: w.j.points },
      buildings: w.buildings,
      field,
      cliff: w.j.cliff.pts,
      walls: w.j.walls,
    },
  });
  // no field green where people walk and nothing grows (the layout above still sees the old map); the potato field of the story stays
  for (const [cx, cz, cr] of w.clear) {
    if (Math.hypot(cx - 612, cz - 518) < 7) continue;
    const A = w.splatA.data,
      r = cr + 4,
      at = (v: number) => Math.round((v + w.half) / w.cell);
    for (let k = at(cz - r); k <= at(cz + r); k++)
      for (let i = at(cx - r); i <= at(cx + r); i++) {
        const q = (k * w.res + i) * 4;
        if (i < 0 || k < 0 || i >= w.res || k >= w.res || !A[q]) continue;
        const d = Math.hypot(i * w.cell - w.half - cx, k * w.cell - w.half - cz) - cr + Math.sin(i * 1.7 + k * 0.9) * 1.1;
        A[q] *= Math.min(1, Math.max(0, d / 3.5));
      }
  }
  const tex = new Promise<{ col: Uint8Array; nor: Uint8Array; S: number; NL: number; ms: number; got: string[] }>((ok, no) => {
    X.onmessage = (e) => {
      ok(e.data);
      X.terminate();
    };
    X.onerror = (e) => no(new Error('texture worker: ' + e.message));
  });
  get(g.assets.base + 'manifest_props.json')
    .then((r) => r.text())
    .catch(() => '')
    .then((t) => {
      const names: Record<string, string> = { mud_plaster: 'webp', mudbrick: 'webp' };
      for (const [, n, e] of t.matchAll(/textures\/([\w-]+)_col\.(\w+)/g)) names[n] = e;
      const base = new URL(g.assets.base, location.href).href;
      X.postMessage({ base, names });
      void both(['mud_plaster', 'mudbrick'].flatMap((n) => ['col', 'nor', 'arm'].map((k) => `${base}textures/${n}_${k}.${names[n]}`))).then((had) => X.postMessage({ had }));
    });
  const mask = new Uint8Array(NC * NC),
    slots: Map<number, Slot>[] = [new Map(), new Map(), new Map()];
  let T!: TownTex,
    mats: THREE.MeshStandardMaterial[] = [],
    deps: THREE.MeshDepthMaterial[] = [],
    L!: LayoutMsg;
  let busy = 0;
  const pending = new Map<string, (d: { g: Cut | null; parked: number[]; covers?: number[]; faces?: Faces | null; ms: number }) => void>();
  /** each is asked once a picture until it says that it is done */ const ready: ((room: number) => boolean)[] = [];
  const stats = { cells: 0, maxAdd: 0, tex: 0 };
  let leaves: Leaves | null = null;
  let soft = new Set<number>();
  /** lamps that hang in rooms */ const inside = new Set<number>();
  /** those where people sleep: turned down at night */ const homes = new Set<number>();
  let lights: THREE.PointLight[] = [],
    lightAt: number[] = [],
    pts: THREE.Points,
    spills: THREE.Mesh,
    lamps: Float32Array,
    wires: THREE.Group,
    wireMat: THREE.MeshBasicMaterial;
  const parkedKinds: Parked[] = [],
    props = new Props();
  let propT = 0;
  let parkedDirty = false,
    parkT = 0;
  /** Shapes that only the camera notices, see rooms/covers.ts. */ const covered = new Set<string>(),
    shutNow = new Set<number>(),
    walk = new Map<number, Streamed[]>(),
    cover = (c: ArrayLike<number>) => {
      for (let i = 0; i < c.length; i += 25) {
        const v = Float32Array.from({ length: 24 }, (_, k) => c[i + 1 + k]),
          kind = c[i] ? G.SHELF : G.COVER;
        const s = g.physics.stream((v[0] + v[21]) / 2, (v[2] + v[23]) / 2, 5, () =>
          (RAPIER.ColliderDesc.convexHull(v) ?? RAPIER.ColliderDesc.ball(0.01)).setCollisionGroups(groups(kind, kind)),
        );
        const no = c[i] - 2;
        if (no < 0) continue;
        const l = walk.get(no);
        l ? l.push(s) : walk.set(no, [s]);
        if (shutNow.has(no)) g.physics.away(s, true);
      }
    };
  const request = (s: Slot) => {
    s.state = 1;
    busy++;
    const key = `${s.lod},${s.cx},${s.cz}`;
    return new Promise<void>((ok) => {
      pending.set(key, (d) => {
        busy--;
        const q = d.g && toGeometry(d.g),
          more = q && feed(q, g.engine.renderer.getContext() as WebGL2RenderingContext);
        ready.push((room) => {
          if (more && !more(room)) return false;
          if (d.g && q) {
            const m = new THREE.Mesh(q, mats[s.lod]);
            m.name = `town${s.lod}`;
            m.castShadow = s.lod < 2;
            m.receiveShadow = true;
            m.matrixAutoUpdate = false;
            {
              /* parts in view, without those that a finer mesh shows already; small things cast only close by */ q.userData.parts = d.g.parts;
              const over = s.lod ? 2.5 - s.lod : 9,
                V = g.engine.view;
              V.divide(m, (cell, group, pass) => (pass < 0 || group === 0 || (group === 1 && dist(s, cam.x, cam.z) < 25)) && (V.all || mask[cell] < over));
            }
            m.customDepthMaterial = deps[s.lod];
            root.add(m);
            s.mesh = m;
            s.items = readItems(d.g.sw, q);
            if (d.g.cloth?.length) w.cloth.set(key, d.g.cloth);
            if (d.g.made) w.made.set(key, d.g.made);
          }
          if (d.covers?.length && !covered.has(key)) {
            covered.add(key);
            cover(d.covers);
          }
          if (d.faces) w.faces.add(`town ${key}`, d.faces);
          s.parked = d.parked;
          s.state = 2;
          stats.cells++;
          if (d.parked.length) parkedDirty = true;
          refresh();
          ok();
          return true;
        });
      });
      W.postMessage({ t: 'cell', key, lod: s.lod, cx: s.cx, cz: s.cz, span: SPAN[s.lod] });
    });
  };
  const dist = (s: Slot, x: number, z: number) => {
    const n = SPAN[s.lod] * CS,
      x0 = s.cx * CS - HALF,
      z0 = s.cz * CS - HALF;
    return Math.hypot(Math.max(0, x0 - x, x - x0 - n), Math.max(0, z0 - z, z - z0 - n));
  };
  /** Houses that the graphics chip still prepares: until they are drawn, the rougher ones stay in their place, or the street has a hole for seconds. */
  let coming: THREE.Mesh[] = [];
  const stands = (m: THREE.Mesh) => m.visible && (g.engine.gate.has(m) || !coming.push(m));
  /** Mask: which detail level each 64 m cell shows. */
  const refresh = () => {
    mask.fill(0);
    coming = [];
    for (const s of slots[1].values()) if (s.mesh && stands(s.mesh)) for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) mask[(s.cz + k) * NC + s.cx + i] = 1;
    for (const s of slots[0].values()) if (s.state === 2 && (!s.mesh || stands(s.mesh))) mask[s.cz * NC + s.cx] = 2;
    T.mask.needsUpdate = true;
  };
  const drop = (s: Slot) => {
    w.cloth.delete(`${s.lod},${s.cx},${s.cz}`);
    w.made.delete(`${s.lod},${s.cx},${s.cz}`);
    w.faces.drop(`town ${s.lod},${s.cx},${s.cz}`);
    if (s.mesh) {
      root.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mesh = null;
    }
    if (s.parked.length) parkedDirty = true;
    s.parked = [];
    s.items = [];
    s.state = 0;
  };
  let acc = 1;
  const cam = g.camera.position;
  /** where the camera is going, metres per second */ let vx = 0,
    vz = 0,
    /** seconds in which the street he was set down in has to stand soon */ jumped = 0,
    ox = 1e9,
    oz = 0,
    rx = 1e9,
    rz = 0;
  const plan = (max: number, dt = 0) => {
    const x = cam.x,
      z = cam.z,
      [NEAR, MID] = REACH[g.engine.level];
    {
      const ux = dt ? (x - ox) / dt : 0,
        uz = dt ? (z - oz) / dt : 0,
        k = Math.hypot(ux, uz) > 45 ? 0 : 1;
      /* a jump is not a drive */ if (!k) jumped = 3;
      vx += (ux * k - vx) * 0.4;
      vz += (uz * k - vz) * 0.4;
      ox = x;
      oz = z;
    }
    const ahead = (s: Slot, t: number) => {
        let d = 1e9;
        for (let i = 0; i <= 4; i++) d = Math.min(d, dist(s, x + (vx * t * i) / 4, z + (vz * t * i) / 4));
        return d;
      },
      fast = vx * vx + vz * vz > 16;
    const hy = Math.max(0, cam.y - w.heightAt(x, z) - 40);
    let ch = false;
    const want: { s: Slot; p: number }[] = [];
    for (const s of slots[0].values()) {
      const d = Math.hypot(dist(s, x, z), hy);
      if (s.state === 0) {
        if ((fast ? Math.hypot(ahead(s, 5), hy) : d) < NEAR) want.push({ s, p: d * 0.1 }); /* before any far cell */
      } else if (s.state === 2) {
        if (d > DROP0) {
          drop(s);
          ch = true;
        } else {
          const v = (fast ? Math.hypot(ahead(s, 1), hy) : d) < NEAR + 4;
          if (s.mesh && s.mesh.visible !== v) {
            s.mesh.visible = v;
            ch = true;
          }
        }
      }
    }
    for (const s of slots[1].values()) {
      const d = dist(s, x, z);
      if (s.state === 0 && d < MID) want.push({ s, p: d * 0.4 + 15 });
      else if (s.state === 2) {
        if (d > DROP1) {
          drop(s);
          ch = true;
        } else {
          const v = d < MID + 40;
          if (s.mesh && s.mesh.visible !== v) {
            s.mesh.visible = v;
            ch = true;
          }
        }
      }
    }
    if (ch) refresh();
    want.sort((a, b) => a.p - b.p);
    const out: Promise<void>[] = [];
    for (const q of want) {
      if (busy >= max) break;
      out.push(request(q.s));
    }
    return out;
  };
  w.housed = (far = 100) => {
    const by = (l: number, r: number) => [...slots[l].values()].every((s) => s.state === 2 || dist(s, cam.x, cam.z) > r);
    return by(0, REACH[g.engine.level][0]) && by(1, far);
  };
  const PIECE = 7e5,
    flush = (room = PIECE) => {
      const f = ready[0];
      if (f) {
        const t = performance.now();
        if (f(room)) ready.shift();
        stats.maxAdd = Math.max(stats.maxAdd, performance.now() - t);
      }
    };
  /** The four lamps nearest to the way from (x, z) to (x + ax, z + az) get the four lights from k0 on. A light in use keeps a small lead, so two lamps do not take turns. */
  /** see World.glow */ const GLOW = 13;
  let glow = 0,
    glowAt: object | null = null;
  const picks = [[], []] as number[][];
  const assign = (A: Float32Array, k0: number, x: number, z: number, ax: number, az: number, max: number) => {
    const best: [number, number][] = [],
      ll = ax * ax + az * az || 1;
    for (let i = 0; i < A.length; i += 3) {
      const px = A[i] - x,
        pz = A[i + 2] - z,
        t = Math.max(0, Math.min(1, (px * ax + pz * az) / ll));
      let d = (px - ax * t) ** 2 + (pz - az * t) ** 2;
      if (d > max * max || (!k0 && w.shopDark?.(A[i], A[i + 2]))) continue;
      for (let k = k0; k < k0 + 4; k++) if (lightAt[k] === i) d *= 0.75;
      if (best.length < 4 || d < best[3][0]) {
        best.push([d, i]);
        best.sort((a, b) => a[0] - b[0]);
        best.length = Math.min(4, best.length);
      }
    }
    const ids = (picks[k0 >> 2] = best.map((b) => b[1]));
    for (let k = k0; k < k0 + 4; k++) if (!ids.includes(lightAt[k])) lightAt[k] = -1;
  };
  /** A light goes out where it is, then moves to the next lamp and comes up there. */
  const move = (A: Float32Array, k: number) => {
    if (lightAt[k] >= 0 || lights[k].intensity > 0) return;
    for (const i of picks[k >> 2]) {
      if (lightAt.indexOf(i, k & 4) >= 0 && lightAt.indexOf(i, k & 4) < (k & 4) + 4) continue;
      lightAt[k] = i;
      lights[k].position.set(A[i], A[i + 1], A[i + 2]);
      const q = k < 4 ? (i - L.lamps.length) / 3 : -1;
      lights[k].color.setHex(k > 3 ? LED : q >= 0 && cool(L.shops[q * 7 + 6]) ? TUBE : BULB);
      return;
    }
  };
  return {
    name: 'town',
    async init() {
      const [lay, tx] = await Promise.all([layout, tex]);
      L = lay;
      w.poles = lay.poles;
      w.flues.set(-1, lay.flues);
      w.fires.set(-1, lay.fires);
      Object.assign(w, { doors: lay.doors, doorSize: lay.doorSize });
      stats.tex = tx.ms;
      const mt = new THREE.DataTexture(mask, NC, NC, THREE.RedFormat);
      mt.minFilter = mt.magFilter = THREE.NearestFilter;
      mt.needsUpdate = true;
      /* the menu is up while the town is built: `breath()` lets the page draw and answer between the pieces */ await breath();
      T = { col: arrayTex(tx.col, tx.S, tx.NL, true), nor: arrayTex(tx.nor, tx.S, tx.NL, false), sign: await inTurns(signAtlas()), mask: mt };
      give(T);
      await breath();
      mats = [0, 1, 2].map((l) => townMaterial(T, l));
      deps = [0, 1, 2].map((l) => townDepth(T, l, g.engine.uniforms.gSeason));
      mats.forEach((m) => g.engine.adoptMaterial(m));
      await breath();
      leaves = new Leaves(g, root, lay.leaves, mats[0], deps[0]);
      w.leaves = leaves;
      await breath();
      soft = new Set(lay.soft);
      {
        const at = new Set<string>();
        for (const i of lay.soft) at.add(lay.rooms[i].toFixed(1) + lay.rooms[i + 2].toFixed(1));
        for (let i = 0; i < lay.lamps.length; i += 3) if (at.has(lay.lamps[i].toFixed(1) + lay.lamps[i + 2].toFixed(1))) inside.add(i);
      }
      for (const i of inside)
        if (
          lay.halls.some(
            (h) => h.kind === 'home' && !h.group.startsWith('walk4') && Math.hypot(h.x - lay.lamps[i], h.z - lay.lamps[i + 2]) < Math.max(h.w, h.d) / 2,
          )
        )
          homes.add(i);
      w.halls = lay.halls;
      w.seats = lay.seats;
      w.live.add(TOWN, { doors: lay.doors, doorSize: lay.doorSize, halls: lay.halls, seats: lay.seats });
      W.onmessage = (e) => {
        const d = e.data;
        if (d.t === 'cell') {
          const f = pending.get(d.key);
          pending.delete(d.key);
          f?.(d);
        }
      };
      await breath();
      for (let l = 0; l < 3; l++)
        for (let k = 0; k < NC; k += SPAN[l])
          for (let i = 0; i < NC; i += SPAN[l]) {
            let any = false;
            for (let a = 0; a < SPAN[l] && !any; a++)
              for (let b = 0; b < SPAN[l]; b++)
                if (L.occ[(k + a) * NC + i + b]) {
                  any = true;
                  break;
                }
            if (any) slots[l].set(k * NC + i, { lod: l, cx: i, cz: k, state: 0, mesh: null, parked: [], items: [] });
          }
      // colliders and floors
      await breath();
      const B = L.boxes,
        solid: Streamed[] = [];
      for (let i = 0; i < B.length; i += 7) {
        if (!(i % 3584)) await breath();
        const [x, y, z, a, b, c, q] = B.subarray(i, i + 7);
        solid[i / 7] = g.physics.stream(x, z, Math.hypot(a, c), () => g.physics.boxDesc(x, y, z, a, b, c, q));
      }
      {
        // what comes and goes with the hours: stalls, and the open door leaves of shops
        const S = L.stalls,
          of = new Map<number, number[]>(),
          out = new Set<number>(),
          by = new Map<number, number[]>();
        for (let i = 0; i < L.flaps.length; i += 3)
          for (const no of [L.flaps[i + 1], L.flaps[i + 2]])
            if (no >= 0) {
              const l = by.get(no);
              l ? l.push(i) : by.set(no, [i]);
            }
        for (let i = 0; i < L.solid.length; i += 2) {
          const l = of.get(L.solid[i + 1]);
          l ? l.push(L.solid[i]) : of.set(L.solid[i + 1], [L.solid[i]]);
        }
        w.stalls = {
          list: S,
          show: (no, on) => {
            on ? out.delete(no) : out.add(no);
            w.faces.show(no, on);
            for (const b of of.get(no) ?? []) g.physics.away(solid[b], !on);
          },
          away: (x, z) => {
            for (const no of out) {
              const o = (no - 1) * 5;
              if (Math.hypot(S[o] - x, S[o + 2] - z) < 1.35) return true;
            }
            return false;
          },
        };
        w.leaf = (no, shut) => {
          if (shut) shutNow.add(no);
          else shutNow.delete(no);
          for (const s of walk.get(no) ?? []) g.physics.away(s, shut);
          for (const i of by.get(no) ?? [])
            g.physics.away(
              solid[L.flaps[i]],
              [L.flaps[i + 1], L.flaps[i + 2]].every((q) => q < 0 || shutNow.has(q)),
            );
        };
      }
      const pris = (p: number[], y0: number, y1: number) => {
        const v = new Float32Array(p.length * 3);
        for (let i = 0; i < p.length / 2; i++) v.set([p[i * 2], y0, p[i * 2 + 1], p[i * 2], y1, p[i * 2 + 1]], i * 6);
        return v;
      };
      const add = (v: Float32Array, x: number, z: number, r: number) =>
        g.physics.stream(x, z, r, () =>
          (RAPIER.ColliderDesc.convexHull(v) ?? RAPIER.ColliderDesc.ball(0.1)).setFriction(0.8).setCollisionGroups(groups(G.STATIC, 0xffff)),
        );
      await breath();
      for (const [i, h] of L.hulls.entries()) {
        if (!(i & 127)) await breath();
        if (h.length === 25) {
          add(new Float32Array(h.slice(0, 24)), h[0], h[2], 14);
          continue;
        }
        const [y0, y1, ...p] = h;
        const sh: THREE.Vector2[] = [];
        for (let i = 0; i < p.length; i += 2) sh.push(new THREE.Vector2(p[i], p[i + 1]));
        for (const t of THREE.ShapeUtils.triangulateShape(sh, [])) {
          const q = t.flatMap((i) => [p[i * 2], p[i * 2 + 1]]),
            cx = (q[0] + q[2] + q[4]) / 3,
            cz = (q[1] + q[3] + q[5]) / 3;
          add(pris(q, y0, y1), cx, cz, Math.max(...[0, 2, 4].map((i) => Math.hypot(q[i] - cx, q[i + 1] - cz))));
        }
      }
      await breath();
      cover(L.covers);
      await breath();
      for (const R of L.ramps) {
        const n = R.p.length / 3,
          W = R.nu + 1,
          v = new Float32Array(n * 3),
          ix: number[] = [];
        for (let i = 0; i < n; i++) v.set([R.p[i * 3], R.p[i * 3 + 2], R.p[i * 3 + 1]], i * 3);
        for (let k = 0; k <= R.nv; k++)
          for (let i = 0; i < R.nu; i++) {
            const a = k * W + i;
            ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
          }
        const c = (R.nv >> 1) * W + (R.nu >> 1);
        g.physics.stream(v[c * 3], v[c * 3 + 2], 14, () =>
          RAPIER.ColliderDesc.trimesh(v, new Uint32Array(ix), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
            .setFriction(0.9)
            .setCollisionGroups(groups(G.STATIC, 0xffff)),
        );
        const ox = R.p[0],
          oz = R.p[1],
          e = R.nu * 3,
          f = R.nv * W * 3,
          ux = R.p[e] - ox,
          uz = R.p[e + 1] - oz,
          vx = R.p[f] - ox,
          vz = R.p[f + 1] - oz,
          uu = ux * ux + uz * uz,
          vv = vx * vx + vz * vz;
        w.floors.push((x, z) => {
          const a = ((x - ox) * ux + (z - oz) * uz) / uu,
            b = ((x - ox) * vx + (z - oz) * vz) / vv;
          if (a < 0 || a > 1 || b < 0 || b > 1) return null;
          const p = a * R.nu,
            q = b * R.nv,
            i = Math.min(R.nu - 1, p | 0),
            k = Math.min(R.nv - 1, q | 0),
            s = p - i,
            t = q - k,
            y = (c: number) => R.p[c * 3 + 2],
            o = k * W + i;
          return (y(o) * (1 - s) + y(o + 1) * s) * (1 - t) + (y(o + W) * (1 - s) + y(o + W + 1) * s) * t;
        });
      }
      await breath();
      const F = L.floors,
        fg = new Map<number, number[]>();
      const fk = (x: number, z: number) => Math.floor((x + 4096) / 16) * 1024 + Math.floor((z + 4096) / 16);
      for (let i = 0; i < F.length; i += 7) {
        const e = Math.hypot(F[i + 4], F[i + 5]);
        for (let a = Math.floor((F[i] - e + 4096) / 16); a <= Math.floor((F[i] + e + 4096) / 16); a++)
          for (let b = Math.floor((F[i + 1] - e + 4096) / 16); b <= Math.floor((F[i + 1] + e + 4096) / 16); b++) {
            const k = a * 1024 + b,
              q = fg.get(k);
            q ? q.push(i) : fg.set(k, [i]);
          }
      }
      w.floors.push((x, z, y) => {
        const c = fg.get(fk(x, z));
        let r: number | null = null;
        if (c)
          for (const i of c) {
            const dx = x - F[i],
              dz = z - F[i + 1];
            if (
              Math.abs(dx * F[i + 2] + dz * F[i + 3]) <= F[i + 4] &&
              Math.abs(-dx * F[i + 3] + dz * F[i + 2]) <= F[i + 5] &&
              F[i + 6] <= y + 1 &&
              (r === null || F[i + 6] > r)
            )
              r = F[i + 6];
          }
        return r;
      });
      for (const [n, x, z, yaw, y] of L.anchors) w.setAnchor(n, x, z, yaw, y);
      // wires by 512 m chunk
      await breath();
      wires = new THREE.Group();
      wireMat = wireMaterial();
      g.engine.adoptMaterial(wireMat);
      const wc = new Map<number, number[]>();
      for (let i = 0; i < L.wires.length; i += 7) {
        const k = Math.floor((L.wires[i] + HALF) / 512) * 16 + Math.floor((L.wires[i + 2] + HALF) / 512);
        let q = wc.get(k);
        if (!q) wc.set(k, (q = []));
        q.push(...L.wires.subarray(i, i + 7));
      }
      for (const q of wc.values()) {
        await breath();
        const m = new THREE.Mesh(wireMesh(q), wireMat);
        m.renderOrder = 2;
        m.matrixAutoUpdate = false;
        wires.add(m);
      }
      root.add(wires);
      await breath();
      lamps = new Float32Array(L.lamps.length + (L.shops.length / 7) * 3);
      spills = lampSpills(L.shops, L.street, w.heightAt.bind(w));
      g.engine.adoptMaterial(spills.material as THREE.Material);
      root.add(spills);
      await breath();
      pts = nightPoints(L.night);
      pts.renderOrder = 3;
      g.engine.adoptMaterial(pts.material as THREE.Material);
      root.add(pts);
      for (let i = 0; i < 8; i++) {
        const l = new THREE.PointLight(0xffc68a, 0, i < 4 ? 13 : 26, i < 4 ? 1.7 : 1.6);
        l.position.set(0, -500, 0);
        lights.push(l);
        lightAt.push(-1);
        root.add(l);
      }
      /* the lamps of the street and of open shops show whoever walks under them */ w.shines.add((p, from) => {
        const nt = w.blackout ? 0 : g.engine.uniforms.gNight.value;
        return nt > 0.05 ? nt * lampShine(lamps, p, from, 9, lampShine(L.street, p, from, 17), inside) : 0;
      });
      await breath();
      nets(g, early.sites, root);
      await breath();
      const strip = airfield(g, early.sites, root).catch((e) => console.warn('airfield', e));
      const park = (async () => {
        for (const [i, f] of ['vehicles/zarang.glb', 'vehicles/motorbike.glb'].entries()) {
          const s = await g.assets.model(f);
          await breath();
          if (s?.scene) parkedKinds[i] = new Parked(s.scene, root, i ? 0.045 : 0.085, (m) => g.engine.adoptMaterial(m));
        }
        parkedDirty = true;
      })().catch((e) => console.warn('parked vehicles', e));
      // far town first, then the cells around the start
      const far = [...slots[2].values()].map((s) => request(s));
      const near = plan(40);
      const all = Promise.all([...far, ...near]);
      let done = false;
      void all.then(() => (done = true));
      while (!done) {
        while (ready.length) {
          await breath();
          flush(Infinity);
        }
        await new Promise((r) => setTimeout(r, 4));
      }
      const goods = props.load(g, root).catch((e) => console.warn('town props', e));
      await Promise.race([Promise.all([park, goods, strip]), new Promise((r) => setTimeout(r, 1500))]);
      (root.userData as Record<string, unknown>).stats = { ...L.stats, ...stats, textures: tx.got };
      if (g.q.has('qa')) console.info('init town detail ' + JSON.stringify(root.userData.stats));
    },
    update(dt) {
      if (!T) return;
      acc += g.still ? dt * 10 : dt;
      jumped -= dt;
      flush(jumped > 0 ? 4e6 : PIECE);
      if (coming.some((m) => g.engine.gate.has(m))) refresh();
      leaves?.update(dt, cam, g.player?.position);
      if (acc > 0.15) {
        plan(3, acc);
        acc = 0;
      }
      parkT += dt;
      if (parkedDirty) {
        parkedDirty = false;
        parkT = 1;
        parkedKinds.forEach((k, i) => {
          k.spots = [];
          for (const s of slots[0].values())
            for (let q = 0; q < s.parked.length; q += 6)
              if (s.parked[q] === i) k.spots.push({ x: s.parked[q + 1], y: s.parked[q + 2], z: s.parked[q + 3], yaw: s.parked[q + 4] });
        });
      }
      if (parkT > 0.25) {
        parkT = 0;
        for (const k of parkedKinds) k?.update(cam.x, cam.z);
      }
      propT += dt;
      if (propT > 0.2) {
        propT = 0;
        const near: Item[] = [];
        for (const s of slots[0].values())
          if (s.items.length && dist(s, cam.x, cam.z) < 60)
            for (const it of s.items)
              if (!w.stalls?.away(it.x, it.z)) near.push(it);
              else if (it.on) props.off(it);
        props.update(near, cam.x, cam.y, cam.z);
      }
      if (acc === 0)
        for (const m of wires.children) {
          const b = (m as THREE.Mesh).geometry.boundingBox!;
          m.visible = b.distanceToPoint(cam) < 425;
        } // the shader has faded them out by then
      const px = wireMat.userData.px as { value: number } | undefined;
      if (px) px.value = (2 * Math.tan((g.camera.fov * Math.PI) / 360)) / Math.max(1, g.engine.rows);
      // real lights at the nearest lamps, only after dusk
      // 0-3: shop lamps around the player, 4-7: street lamps, biased along the view so the road ahead can be read
      const nt = g.engine.uniforms.gNight.value;
      pts.visible = spills.visible = nt > 0.05;
      if (nt > 0.05) {
        lt += dt;
        if (lt > 0.25 || dark !== !!w.blackout) {
          lt = 0;
          dark = !!w.blackout;
          const f = typeof g.player?.position?.x === 'number' ? g.player.position : cam;
          g.camera.getWorldDirection(_d);
          const S = L.shops,
            H = (g.engine.uniforms.gShop.value = w.blackout ? 200 : w.shopsFree ? evening(g.sky.time) : 0);
          g.engine.uniforms.gHour.value = w.blackout ? 200 : evening(g.sky.time);
          lamps.set(L.lamps);
          for (let i = 0, o = L.lamps.length; i < S.length; i += 7, o += 3) {
            const on = H < closes(S[i + 6]);
            lamps[o] = on ? S[i] + S[i + 3] * S[i + 5] * 0.5 - S[i + 4] * 1.1 : 1e6;
            lamps[o + 1] = S[i + 1] + 2.45;
            lamps[o + 2] = S[i + 2] + S[i + 4] * S[i + 5] * 0.5 + S[i + 3] * 1.1;
          }
          assign(lamps, 0, f.x, f.z, 0, 0, 45);
          assign(L.street, 4, f.x - _d.x * 6, f.z - _d.z * 6, _d.x * 38, _d.z * 38, 95);
        }
      }
      // inside a walk-in room its lamps burn by day too
      const f = cam,
        cut = Math.hypot(cam.x - rx, cam.z - rz) > 4 ? 1 : 0;
      rx = cam.x;
      rz = cam.z;
      /* on a cut the lamps burn already */ let room = 0;
      if (nt <= 0.05) {
        let i0 = -1,
          i1 = -1,
          d0 = 1e9,
          d1 = 1e9;
        const R = L.rooms,
          mild = soft;
        for (let i = 0; i < R.length; i += 3) {
          if (Math.abs(R[i + 1] - f.y) > 4) continue;
          const d = (R[i] - f.x) ** 2 + (R[i + 2] - f.z) ** 2;
          if (d > (mild.has(i) ? 196 : 49)) continue;
          /* a home is seen through its open door */ if (d < d0) {
            d1 = d0;
            i1 = i0;
            d0 = d;
            i0 = i;
          } else if (d < d1) {
            d1 = d;
            i1 = i;
          }
        }
        /* a light stays with its lamp when the two change places */ const at = (k: number, i: number) =>
          i >= 0 && Math.abs(lights[k].position.x - R[i]) + Math.abs(lights[k].position.z - R[i + 2]) <= 0.01;
        if (at(0, i1) || at(1, i0)) [i0, i1] = [i1, i0];
        room = 2;
        for (let k = 0; k < 2; k++) {
          const i = k ? i1 : i0,
            l = lights[k];
          lightAt[k] = -1;
          if (i < 0) {
            l.intensity -= l.intensity * Math.min(1, dt * 3);
            continue;
          }
          if (Math.abs(l.position.x - R[i]) + Math.abs(l.position.z - R[i + 2]) > 0.01) {
            l.position.set(R[i], R[i + 1] - (mild.has(i) ? 0.8 : 0.25), R[i + 2]);
            l.intensity = 0;
          }
          /* by day a bulb adds next to nothing; with the sun low it is switched on */ const low = mild.has(i)
            ? Math.max(0, Math.min(1, (0.17 - g.sky.sunDir.y) / 0.13))
            : 1;
          l.color.setHex(low < 0.3 ? 0xdfe6f0 : 0xffc68a);
          l.intensity += (1.1 + 7.9 * low - l.intensity) * Math.max(cut, Math.min(1, dt * 3));
        }
      }
      const late = g.sky.time > 22.2 || g.sky.time < 5;
      for (let k = room; k < 8; k++) {
        const full = k < 4 ? 30 : 26,
          l = lights[k];
        if (nt > 0.05) {
          move(k < 4 ? lamps : L.street, k);
          if (k < 2) l.color.setHex(0xffc68a); /* by day these two were the pale light of a room */
        }
        const want = w.blackout
          ? 0
          : lightAt[k] >= 0 && nt > 0.05
            ? k < 4 && inside.has(lightAt[k])
              ? late && homes.has(lightAt[k])
                ? 2.6
                : 12
              : full * nt
            : 0;
        /* bulbs in rooms burn fully as soon as it gets dark */ l.intensity = want
          ? l.intensity + (want - l.intensity) * Math.min(1, dt * 3)
          : Math.max(0, l.intensity - full * dt * 1.6);
      }
      if (w.glow) {
        const l = lights[1];
        if (glowAt !== w.glow) {
          glowAt = w.glow;
          glow = 0;
        }
        glow += (GLOW - glow) * Math.min(1, dt * 3);
        l.position.set(w.glow.x, w.glow.y, w.glow.z);
        l.color.setHex(0xfff0dc);
        l.intensity = glow;
      } else glowAt = null;
    },
  };
}
let lt = 1,
  dark = false;
const _d = new THREE.Vector3();
