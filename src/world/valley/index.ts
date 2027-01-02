/** The valleys around the town: tiles of 1 x 1 km that are loaded ahead of the player and dropped behind (docs/BIGGER_MAP.md). */
import * as THREE from 'three';
import type { Game, System } from '../../core/types';
import { G, groups, RAPIER } from '../../core/physics';
import { solid } from '../harvest';
import { plots } from '../plots';
import { edgeOf, inCore, PAD, TILE, tileAt, tileKey } from './format';
import { here } from '../../city';
import { feet } from '../amir/flats';
import { WOOD, type GroundIn, type GroundOut } from './ground.worker';
import { partOf } from '../amir/data';
import { nameBoards } from './boards';
import { caveMouths } from './caves';
import { lightMeshes } from './light';
import { groundSample, Tile, tidy } from './tile';
import { Village } from './village';
import { CityNight } from './night';
import { redLights } from '../../city/cameras';
/** Full detail is wanted this near to the edge of a tile, and dropped again this far from it. */
const NEAR = 1400,
  DROP = 1800;
/** Seconds the loader looks ahead. */
const AHEAD = 12;
interface Spot {
  i: number;
  k: number;
  key: number;
  state: 'none' | 'asked' | 'here';
  tile: Tile | null;
  tries: number;
  at: number;
}
export function create(g: Game): System {
  const w = g.world,
    J = w.valley,
    cam = g.camera.position,
    spots = new Map<number, Spot>(),
    list: Spot[] = [];
  let W: Worker | null = null,
    village: Village | null = null,
    night: CityNight | null = null,
    eyes: ReturnType<typeof redLights> | null = null,
    caves: ReturnType<typeof caveMouths> | null = null,
    asked = 0,
    acc = 1,
    next: Spot | null = null,
    vx = 0,
    vz = 0,
    ox = 1e9,
    oz = 0,
    lowT = 1e9;
  const inbox: GroundOut[] = [];
  /** Tiles whose own ground or own houses are in the picture: the light layer leaves them out. */ const ground = new Set<number>(),
    houses = new Set<number>();
  const stats = { shown: 0, maxStep: 0 },
    send = (d: GroundIn, t: Transferable[] = []) => W?.postMessage(d, t);
  const away = (s: Spot, x: number, z: number) => {
    const x0 = edgeOf(s.i),
      z0 = edgeOf(s.k);
    return Math.hypot(Math.max(0, x0 - x, x - x0 - TILE), Math.max(0, z0 - z, z - z0 - TILE));
  };
  const tileOf = (x: number, z: number) => spots.get(tileKey(tileAt(x), tileAt(z)))?.tile ?? null;
  if (J) {
    for (const [i, k] of J.tiles) {
      const s: Spot = { i, k, key: tileKey(i, k), state: 'none', tile: null, tries: 0, at: 0 };
      spots.set(s.key, s);
      list.push(s);
    }
    w.beyond = {
      has: (x, z) => !!tileOf(x, z)?.shown,
      picture: (i, k) => spots.get(tileKey(i, k))?.tile?.d.map ?? null,
      harvest: (i, k) => spots.get(tileKey(i, k))?.tile?.d.harvest ?? null,
      heightAt: (x, z) => tileOf(x, z)?.heightAt(x, z) ?? null,
      cover: (set, x, z, c) => {
        const t = tileOf(x, z);
        return t ? (set ? t.d.E : t.d.A)[t.at(x, z) * 4 + c] : 0;
      },
    };
    w.built = () => list.every((s) => away(s, cam.x, cam.z) > 150 || (s.tile?.shown && !s.tile.waits)) && !!village?.stands() && village.solid(tileAt(cam.x), tileAt(cam.z));
    plots.beyond = (x, z, p) => {
      const t = tileOf(x, z);
      if (!t) return false;
      const o = t.at(x, z) * 4,
        P = t.d.P;
      p.kind = P[o] >> 4;
      p.dir = P[o + 1];
      p.rnd = P[o + 2];
      p.wood = t.d.wood[Math.floor((z - t.z0 + PAD) / 4) * WOOD + Math.floor((x - t.x0 + PAD) / 4)];
      return true;
    };
  }
  /** Trunks that nobody can walk through; low growth (kind 3) gives way. */
  const trunks = (s: Spot) => {
    const T = s.tile!.d.trees,
      L = w.core ? null : w.light!,
      from = L?.tiles.get(s.key)?.from ?? 0;
    for (let q = 0; q < T.length; q += 6) {
      if (T[q + 3] === 3 || (L && L.trees[from * 6 + q + 1] < -400 /* it is not drawn, see clearTrees; both lists have the same order */)) continue;
      const x = T[q],
        y = T[q + 1],
        z = T[q + 2],
        r = 0.22 * T[q + 4];
      g.physics.stream(
        x,
        z,
        1,
        () =>
          RAPIER.ColliderDesc.cylinder(2, r)
            .setTranslation(x, y + 1.9, z)
            .setCollisionGroups(groups(G.STATIC, 0xffff)),
        s,
      );
    }
  };
  /** Which ground heights the light code sees: the picture repeats every 4 km, so each of its 16 squares shows the tile nearest to the camera. */
  const core = g.engine.uniforms.tGroundH.value as THREE.DataTexture,
    low = J ? squares(core) : [],
    shown = Array.from({ length: 16 }, (_, q) => (w.core ? tileKey(q & 3, q >> 2) : -1)),
    one = new THREE.DataTexture(new Uint16Array(256 * 256), 256, 256, THREE.RedFormat, THREE.HalfFloatType),
    to = new THREE.Vector2();
  const heights = () => {
    const a = tileAt(cam.x),
      b = tileAt(cam.z),
      near = (v: number, m: number) => v + ((((m - v) % 4) + 6) % 4) - 2;
    for (let q = 0; q < 16; q++) {
      const i = near(a, q & 3),
        k = near(b, q >> 2),
        key = tileKey(i, k);
      if (shown[q] === key) continue;
      const d = inCore(i, k) ? low[k * 4 + i] : spots.get(key)?.tile?.d.low;
      if (!d) continue;
      one.image = { data: d as Uint16Array<ArrayBuffer>, width: 256, height: 256 };
      one.needsUpdate = true;
      g.engine.renderer.copyTextureToTexture(one, core, null, to.set((q & 3) * 256, (q >> 2) * 256));
      shown[q] = key;
      return;
    }
  };
  const leave = (s: Spot) => {
    if (s.tile!.shown) g.emit('valley:leave', { i: s.i, k: s.k });
    s.tile!.drop();
    s.tile!.d.map.close();
    g.physics.unstream(s);
    village?.leave(s.i, s.k);
    ground.delete(s.key);
    houses.delete(s.key);
    if (next === s) next = null;
    s.tile = null;
    s.state = 'none';
    shown.forEach((q, n) => {
      if (q === s.key) shown[n] = -1;
    });
  };
  /** Asks for tiles by where the camera will be, and lets go of those far behind. */
  const plan = (dt: number) => {
    const x = cam.x,
      z = cam.z;
    {
      const ux = (x - ox) / dt,
        uz = (z - oz) / dt,
        q = Math.hypot(ux, uz) > 60 ? 0 : 1;
      /* a jump is not a drive */ vx += (ux * q - vx) * 0.3;
      vz += (uz * q - vz) * 0.3;
      ox = x;
      oz = z;
    }
    let best: Spot | null = null,
      bd = NEAR;
    const now = performance.now();
    for (const s of list) {
      const far = away(s, x, z);
      if (s.state === 'here') {
        if (far > DROP) leave(s);
        else if (!houses.has(s.key) && village?.shown(s.i, s.k)) houses.add(s.key);
        continue;
      }
      if (s.state === 'asked' || now < s.at) continue;
      let d = far;
      for (let t = AHEAD / 3; t <= AHEAD; t += AHEAD / 3) d = Math.min(d, away(s, x + vx * t, z + vz * t) + 200);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    if (best && asked < 2) {
      best.state = 'asked';
      asked++;
      village?.enter(best.i, best.k);
      send({ t: 'load', i: best.i, k: best.k });
    }
  };
  const take = (d: GroundOut) => {
    asked--;
    const s = spots.get(tileKey(d.i, d.k))!;
    if (d.t === 'fail') {
      s.state = 'none';
      s.at = performance.now() + 2000 * 2 ** Math.min(6, s.tries++);
      village?.leave(d.i, d.k);
      console.warn('valley tile', d.i, d.k, d.why);
      return;
    }
    s.state = 'here';
    s.tries = 0;
    s.tile = new Tile(g, g.terrain, d);
  };
  /** One small step for the nearest tile that is not finished. */
  const work = () => {
    if (inbox.length) {
      take(inbox.shift()!);
      return;
    }
    if (!next) {
      let bd = 1e9;
      for (const s of list)
        if (s.tile && !s.tile.shown) {
          const d = away(s, cam.x, cam.z);
          if (d < bd) {
            bd = d;
            next = s;
          }
        }
    }
    const s = next;
    if (s?.tile?.prepare() && s.tile.through()) {
      s.tile.show(true);
      stats.shown++;
      ground.add(s.key);
      trunks(s);
      solid(g, s.tile.d.harvest, s);
      next = null;
      g.emit('valley:enter', { i: s.i, k: s.k });
    }
  };
  /** Ground from the light layer for a tile that is late (slow network): rough, but nobody falls through the world. */
  const rough = new Map<number, RAPIER.Collider>(),
    late = (s: Spot, x: number, z: number) => {
      const had = rough.get(s.key);
      if (!s.tile && !had && away(s, x, z) < 120) {
        const t = w.light!.tiles.get(s.key);
        if (!t) return;
        const n = 33,
          m = new Float32Array(n * n);
        for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) m[i * n + k] = t.h[k * n + i];
        rough.set(
          s.key,
          g.physics.world.createCollider(
            RAPIER.ColliderDesc.heightfield(n - 1, n - 1, m, { x: TILE, y: 1, z: TILE })
              .setTranslation(edgeOf(s.i) + TILE / 2, 0, edgeOf(s.k) + TILE / 2)
              .setFriction(1)
              .setCollisionGroups(groups(G.TERRAIN, 0xffff)),
          ),
        );
      } else if (had && s.tile) {
        if (away(s, x, z) < 450 && s.tile.need(x, z, 450) < 1e9) return;
        g.physics.world.removeCollider(had, false);
        rough.delete(s.key);
        if (away(s, x, z) === 0) fresh = 20;
      } else if (had && away(s, x, z) > 400) {
        g.physics.world.removeCollider(had, false);
        rough.delete(s.key);
      }
    };
  /** Frames left in which the ground under the player is new: whoever stood on the rough ground, or fell while there was none, is put on top. */
  let fresh = 0;
  const lift = (x: number, z: number) => {
    fresh--;
    const P = g.player,
      y = w.heightAt(x, z);
    if (!P.position) return;
    const c = P.vehicle as { place?(x: number, z: number, yaw: number): void; yaw: number } | null;
    if (P.position.y < y - (c ? 0.2 : 0.04)) {
      if (c?.place) c.place(x, z, c.yaw);
      else P.teleport(x, z);
    }
  };
  const p = () => (typeof g.player?.position?.x === 'number' ? g.player.position : cam);
  let bare: ReturnType<typeof groundSample> | null = null;
  return {
    name: 'valley',
    init() {
      if (!J || !w.light) return;
      W = new Worker(new URL('./ground.worker.ts', import.meta.url), { type: 'module' });
      W.onmessage = (e: MessageEvent<GroundOut>) => inbox.push(e.data);
      W.onerror = (e) => console.error('valley worker', e.message);
      village = new Village(g, J);
      send(
        {
          t: 'init',
          base: new URL(import.meta.env.BASE_URL, location.href).href,
          j: J,
          port: village.port,
          feet: w.amir ? feet(w.amir) : null,
          city: w.core ? null : here.tiles,
        },
        [village.port],
      );
      const root = lightMeshes(g, partOf(w.light, false), g.terrain.far, ground, houses);
      root.visible = !w.atLakes;
      g.scene.add(root);
      g.engine.adopt(root);
      g.engine.still(root);
      if (here.cameras) eyes = redLights(g);
      if (here.night) night = new CityNight(g, w.light, J, village);
      caves = w.core ? caveMouths(g) : null;
      const signs = nameBoards(g);
      if (signs) {
        g.scene.add(signs);
        g.engine.adopt(signs);
        g.engine.still(signs);
      }
      (window as unknown as { __valley?: unknown }).__valley = {
        stats,
        spots,
        village,
        night,
        ground,
        houses,
        get busy() {
          return asked + inbox.length + (next ? 1 : 0) + (village?.missing ?? 0);
        },
      };
    },
    warm() {
      if (!W) return [];
      bare = groundSample(g.terrain);
      return [bare.m, ...(caves ? [caves.warm()] : []), ...(g.world.core ? [] : village!.kit())];
    },
    warmed() {
      bare?.back();
      bare = null;
    },
    update(dt) {
      if (!W) return;
      const t0 = performance.now(),
        at = p();
      acc += g.still ? dt * 10 : dt;
      if (acc > 0.25) {
        plan(acc);
        tidy(
          acc,
          list.every((s) => s.state === 'none'),
        );
        acc = 0;
      }
      let ms = village!.update(dt);
      night?.update(dt);
      eyes?.();
      // solid ground first: it must be there before anybody can stand on it
      if (tileOf(at.x, at.z)?.under(at.x, at.z) === false) fresh = 20;
      for (const s of list) if (!s.tile || rough.size) late(s, at.x, at.z);
      if (fresh > 0) lift(at.x, at.z);
      let first: Tile | null = null,
        bd = 1e9;
      for (const s of list)
        if (s.tile && away(s, at.x, at.z) < 700) {
          const d = s.tile.need(at.x, at.z, 450);
          if (d < bd) {
            bd = d;
            first = s.tile;
          }
        }
      first?.patch(first.missing);
      let room = ms < 1 && !first ? 1 : 0;
      for (const s of list)
        if (s.tile?.shown) {
          room -= s.tile.detail(room);
          s.tile.cull();
        }
      if (room > 0 && !caves?.step()) work();
      lowT += dt;
      if (lowT > 0.1) {
        lowT = 0;
        heights();
      }
      ms = performance.now() - t0;
      if (ms > stats.maxStep) stats.maxStep = ms;
    },
  };
}
/** The ground heights of the town for the light code, cut into tiles. */
function squares(t: THREE.DataTexture) {
  const all = t.image.data as unknown as Uint16Array;
  return Array.from({ length: 16 }, (_, q) => {
    const o = new Uint16Array(256 * 256);
    for (let k = 0; k < 256; k++) o.set(all.subarray(((q >> 2) * 256 + k) * 1024 + (q & 3) * 256, ((q >> 2) * 256 + k) * 1024 + ((q & 3) + 1) * 256), k * 256);
    return o;
  });
}
