import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import type { Game } from '../core/types';

/** Finds ways round buildings. Close to the player it asks the real colliders, further out the building footprints. */
export class Nav {
  private cells = new Map<number, number[]>();
  private ball = new RAPIER.Capsule(0.35, 0.3);
  private o = new THREE.Vector3();
  private d = new THREE.Vector3();
  constructor(private g: Game) {
    g.world.buildings.forEach((b, i) => {
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let k = 0; k < b.p.length; k += 2) {
        x0 = Math.min(x0, b.p[k]);
        x1 = Math.max(x1, b.p[k]);
        z0 = Math.min(z0, b.p[k + 1]);
        z1 = Math.max(z1, b.p[k + 1]);
      }
      for (let a = Math.floor((x0 - 1) / 24); a <= Math.floor((x1 + 1) / 24); a++)
        for (let c = Math.floor((z0 - 1) / 24); c <= Math.floor((z1 + 1) / 24); c++) {
          const k = a * 4096 + c;
          let q = this.cells.get(k);
          if (!q) this.cells.set(k, (q = []));
          q.push(i);
        }
    });
  }
  buildingsAt(x: number, z: number) {
    return this.cells.get(Math.floor(x / 24) * 4096 + Math.floor(z / 24));
  }
  /** In a lane of a roofed market, which leads through a house. */
  private roofed(x: number, z: number, pad: number) {
    for (const h of this.g.world.halls ?? []) {
      if (h.group !== 'sarai') continue;
      const dx = x - h.x,
        dz = z - h.z,
        /* its pieces and crossings follow on each other */ u = Math.abs(dx * h.ax + dz * h.az) - h.w / 2,
        v = Math.abs(dz * h.ax - dx * h.az) - h.d / 2;
      if (h.w < h.d ? u < -pad && v < 0.4 : v < -pad && u < 0.4) return true;
    }
    return false;
  }
  /** Inside a footprint or closer than `pad` to one. */
  inBuilding(x: number, z: number, pad = 0.35) {
    const F = this.g.world.prints;
    if (F) return F.has(x, z, pad) && !this.roofed(x, z, pad);
    const q = this.buildingsAt(x, z);
    if (!q) return false;
    for (const i of q) {
      const p = this.g.world.buildings[i].p,
        n = p.length;
      let ins = false;
      for (let a = 0, b = n - 2; a < n; b = a, a += 2) {
        const ax = p[a],
          az = p[a + 1],
          bx = p[b],
          bz = p[b + 1];
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) ins = !ins;
        const ex = bx - ax,
          ez = bz - az,
          t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))),
          dx = ax + ex * t - x,
          dz = az + ez * t - z;
        if (dx * dx + dz * dz < pad * pad) return true;
      }
      if (ins) return true;
    }
    return false;
  }
  /** True where real colliders are loaded. */
  live(x: number, z: number) {
    const p = this.g.player.position;
    return typeof p?.x === 'number' && Math.hypot(p.x - x, p.z - z) < 85;
  }
  /** Lake water that whoever goes with the hero does not walk into. */
  private deep(x: number, z: number) {
    const w = this.g.world;
    if (!w.atLakes || w.frozen || !w.lakeDepth || w.lakeDepth(x, z) < 0.15) return false;
    return (w.lakeLevel?.(x, z) ?? -1e9) - w.heightAt(x, z) > 0.6;
  }
  solid(x: number, z: number, y: number) {
    if (this.deep(x, z)) return true;
    if (!this.live(x, z) && !this.g.world.under(x, z, y)) return this.inBuilding(x, z);
    return !!this.g.physics.world.intersectionWithShape({ x, y: y + 1.05, z }, { x: 0, y: 0, z: 0, w: 1 }, this.ball, undefined, groups(0xffff, G.STATIC));
  }
  /** Straight walk possible? */
  open(ax: number, az: number, bx: number, bz: number, y: number) {
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.1) return true;
    if (this.g.world.atLakes && !this.deep(ax, az)) for (let t = Math.min(l, 1); ; t = Math.min(l, t + 1.5)) {
      if (this.deep(ax + ((bx - ax) * t) / l, az + ((bz - az) * t) / l)) return false;
      if (t >= l) break;
    }
    if ((this.live(ax, az) && this.live(bx, bz)) || this.g.world.under(ax, az, y) /* the houses above do not matter down there */) {
      const nx = -(bz - az) / l,
        nz = (bx - ax) / l;
      for (const s of [-0.28, 0.28]) {
        this.o.set(ax + nx * s, y + 0.6, az + nz * s);
        const gy = this.g.world.floorAt(bx, bz, y + 1.5) + 0.6;
        this.d.set(bx - ax, gy - y - 0.6, bz - az);
        const L = this.d.length();
        const h = this.g.physics.raycast(this.o, this.d.divideScalar(L), L, SOLID);
        if (h && h.normal.y < 0.65) return false;
      }
      return true;
    }
    for (let t = 0; t <= l; t += 0.6) if (this.inBuilding(ax + ((bx - ax) * t) / l, az + ((bz - az) * t) / l, 0.3)) return false;
    return true;
  }
  /** What stands on one place of the grid, remembered: people ask about the same corners again and again. */
  private known = new Map<number, number>();
  private kx = 1e9;
  private kz = 1e9;
  private kt = 0;
  /** Floor of a place on the grid as seen from height y, or NaN where a body does not fit. */
  private cell(i: number, k: number, y: number) {
    const id = ((i + 8192) * 16384 + k + 8192) * 512 + (Math.round(y) & 511);
    let f = this.known.get(id);
    if (f !== undefined) return f;
    const x = i * S,
      z = k * S;
    f = this.g.world.floorAt(x, z, y + 0.2);
    if (Math.abs(f - y) < 2 && this.solid(x, z, f)) f = NaN;
    this.known.set(id, f);
    return f;
  }
  private queue: Search[] = [];
  /** A way in x,z points round everything solid, at most about 60 m; further goals are reached in stages. The straight way comes back at once. Any other is looked for in small pieces beside the game, up to a tenth of a second or so, and then put into the empty list that comes back now. A new question of the same person takes the place of the one before. */
  path(ax: number, az: number, bx: number, bz: number, y: number, who?: object): [number, number][] {
    const i = who ? this.queue.findIndex((q) => q.who === who) : -1,
      old = this.queue[i];
    if (this.open(ax, az, bx, bz, y)) {
      if (old) this.queue.splice(i, 1);
      return [[bx, bz]];
    }
    if (old && old === this.on && Math.hypot(old.bx - bx, old.bz - bz) < 12) return old.out;
    /* nearly found, and still good; from the start again each time it would never end behind somebody who runs */ const q: Search = {
      who,
      out: [],
      ax,
      az,
      bx,
      bz,
      y,
      n: 0,
      raw: null,
      at: 0,
    };
    if (old) this.queue[i] = q;
    else this.queue.push(q);
    return q.out;
  }
  /** Looks on for ways, at most this many milliseconds. */
  step(ms = 1.5) {
    if (!this.queue.length) return;
    const p = this.g.player.position,
      end = performance.now() + ms;
    if (this.g.time - this.kt > 15 || this.known.size > 80000 || Math.hypot(p.x - this.kx, p.z - this.kz) > 20) {
      this.known.clear();
      this.kt = this.g.time;
      this.kx = p.x;
      this.kz = p.z;
    }
    while (this.queue.length && performance.now() < end) if (this.look(this.queue[0], end)) this.queue.shift();
  }
  /** Which search the three tables below belong to. */ private on: Search | null = null;
  private cost = new Float32Array(N * N);
  private from = new Int32Array(N * N);
  private state = new Uint8Array(N * N);
  private ys = new Float32Array(N * N);
  private heap: number[] = [];
  private keys: number[] = [];
  private best = 0;
  private bh = 0;
  private push(k: number, c: number) {
    const H = this.heap,
      K = this.keys;
    let i = H.length;
    H.push(c);
    K.push(k);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] <= k) break;
      H[i] = H[p];
      K[i] = K[p];
      i = p;
    }
    H[i] = c;
    K[i] = k;
  }
  private pop() {
    const H = this.heap,
      K = this.keys,
      r = H[0],
      c = H.pop()!,
      k = K.pop()!,
      n = H.length;
    if (n) {
      let i = 0;
      for (;;) {
        let m = 2 * i + 1;
        if (m >= n) break;
        if (m + 1 < n && K[m + 1] < K[m]) m++;
        if (K[m] >= k) break;
        H[i] = H[m];
        K[i] = K[m];
        i = m;
      }
      H[i] = c;
      K[i] = k;
    }
    return r;
  }
  /** A* on a 0.7 m grid, then the string is pulled tight. True when it is done. */
  private look(q: Search, end: number): boolean {
    const { cost, from, state, ys } = this,
      ox = Math.round(q.ax / S),
      oz = Math.round(q.az / S),
      D = Math.hypot(q.bx - q.ax, q.bz - q.az),
      f = D > 50 ? 50 / D : 1,
      gx = Math.round((q.ax + (q.bx - q.ax) * f) / S) - ox,
      gz = Math.round((q.az + (q.bz - q.az) * f) / S) - oz;
    if (!q.raw) {
      if (this.on !== q) {
        this.on = q;
        q.n = 0;
        cost.fill(1e9);
        from.fill(-1);
        state.fill(0);
        this.heap.length = this.keys.length = 0;
        const s = H * N + H;
        cost[s] = 0;
        ys[s] = q.y;
        this.best = s;
        this.bh = Math.hypot(gx, gz);
        this.push(this.bh, s);
      }
      for (let done = false; !done && this.heap.length && q.n++ < 4500;) {
        if ((q.n & 15) === 0 && performance.now() > end) return false;
        const c = this.pop();
        if (state[c] === 2) continue;
        state[c] = 2;
        const ci = (c % N) - H,
          ck = ((c / N) | 0) - H,
          l = Math.hypot(ci - gx, ck - gz);
        if (l < this.bh) {
          this.bh = l;
          this.best = c;
        }
        if (l < 1.1) {
          this.best = c;
          done = true;
          break;
        }
        const away = !!(ci || ck);
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) {
            if (!a && !b) continue;
            const i = ci + a,
              k = ck + b;
            if (Math.abs(i) >= H - 1 || Math.abs(k) >= H - 1) continue;
            const e = (k + H) * N + i + H;
            if (state[e] >= 2) continue;
            if (!away && !this.open(q.ax, q.az, (ox + i) * S, (oz + k) * S, q.y))
              continue; /* he stands beside the grid, maybe with a thin wall between him and this place */
            if (state[e] === 0) {
              const y = this.cell(ox + i, oz + k, ys[c]);
              if (!(Math.abs(y - ys[c]) <= 0.85)) {
                state[e] = 3;
                continue;
              }
              ys[e] = y;
              state[e] = 1;
            }
            if (a && b && (state[(ck + H) * N + ci + a + H] === 3 || state[(ck + b + H) * N + ci + H] === 3)) continue;
            const w = cost[c] + (a && b ? 1.414 : 1) + Math.abs(ys[e] - ys[c]) * 1.5;
            if (w < cost[e]) {
              cost[e] = w;
              from[e] = c;
              this.push(w + Math.hypot(i - gx, k - gz) * 1.05, e);
            }
          }
      }
      q.raw = [];
      for (let c = this.best; c !== -1; c = from[c]) q.raw.push([(ox + (c % N) - H) * S, (oz + ((c / N) | 0) - H) * S]);
      q.raw.reverse();
      q.raw[0] = [q.ax, q.az];
      if (this.bh < 1.5 && f === 1) q.raw.push([q.bx, q.bz]);
    }
    const raw = q.raw,
      way = (q.way ??= []);
    while (q.at < raw.length - 1) {
      if (performance.now() > end) return false;
      let j = Math.min(raw.length - 1, q.at + 24);
      while (j > q.at + 1 && !this.open(raw[q.at][0], raw[q.at][1], raw[j][0], raw[j][1], q.y)) j--;
      way.push(raw[j]);
      q.at = j;
    }
    q.out.push(...way);
    return true;
  }
}
/** Spacing of the grid, places per side, and half of them. */
const S = 0.7,
  N = 170,
  H = N >> 1;
interface Search {
  who?: object;
  out: [number, number][];
  ax: number;
  az: number;
  bx: number;
  bz: number;
  y: number;
  n: number;
  raw: [number, number][] | null;
  at: number;
  way?: [number, number][];
}
