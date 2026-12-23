import * as THREE from 'three';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import type { Game } from '../core/types';

/** Finds ways round buildings. Close to the player it asks the real colliders, further out the building footprints. */
export class Nav {
  private cells = new Map<number, number[]>(); private ball = new RAPIER.Capsule(0.35, 0.3); private o = new THREE.Vector3(); private d = new THREE.Vector3();
  constructor(private g: Game) {
    g.world.buildings.forEach((b, i) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < b.p.length; k += 2) { x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); z0 = Math.min(z0, b.p[k + 1]); z1 = Math.max(z1, b.p[k + 1]); } for (let a = Math.floor((x0 - 1) / 24); a <= Math.floor((x1 + 1) / 24); a++) for (let c = Math.floor((z0 - 1) / 24); c <= Math.floor((z1 + 1) / 24); c++) { const k = a * 4096 + c; let q = this.cells.get(k); if (!q) this.cells.set(k, (q = [])); q.push(i); } });
  }
  buildingsAt(x: number, z: number) { return this.cells.get(Math.floor(x / 24) * 4096 + Math.floor(z / 24)); }
  /** Inside a footprint or closer than `pad` to one. */
  inBuilding(x: number, z: number, pad = 0.35) {
    const q = this.buildingsAt(x, z); if (!q) return false;
    for (const i of q) { const p = this.g.world.buildings[i].p, n = p.length; let ins = false; for (let a = 0, b = n - 2; a < n; b = a, a += 2) { const ax = p[a], az = p[a + 1], bx = p[b], bz = p[b + 1]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) ins = !ins; const ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), dx = ax + ex * t - x, dz = az + ez * t - z; if (dx * dx + dz * dz < pad * pad) return true; } if (ins) return true; }
    return false;
  }
  /** True where real colliders are loaded. */
  live(x: number, z: number) { const p = this.g.player.position; return typeof p?.x === 'number' && Math.hypot(p.x - x, p.z - z) < 85; }
  solid(x: number, z: number, y: number) { if (!this.live(x, z)) return this.inBuilding(x, z); return !!this.g.physics.world.intersectionWithShape({ x, y: y + 1.05, z }, { x: 0, y: 0, z: 0, w: 1 }, this.ball, undefined, groups(0xffff, G.STATIC)); }
  /** Straight walk possible? */
  open(ax: number, az: number, bx: number, bz: number, y: number) {
    const l = Math.hypot(bx - ax, bz - az); if (l < 0.1) return true; if (this.live(ax, az) && this.live(bx, bz)) { const nx = -(bz - az) / l, nz = (bx - ax) / l; for (const s of [-0.28, 0.28]) { this.o.set(ax + nx * s, y + 0.7, az + nz * s); const gy = this.g.world.floorAt(bx, bz, y + 1.5) + 0.7; this.d.set(bx - ax, gy - y - 0.7, bz - az); const L = this.d.length(); const h = this.g.physics.raycast(this.o, this.d.divideScalar(L), L, SOLID); if (h && h.normal.y < 0.65) return false; } return true; }
    for (let t = 0; t <= l; t += 0.6) if (this.inBuilding(ax + ((bx - ax) * t) / l, az + ((bz - az) * t) / l, 0.3)) return false; return true;
  }
  /** A* on a 0.7 m grid, at most about 60 m; further goals are reached in stages. Returns x,z points. */
  path(ax: number, az: number, bx: number, bz: number, y: number): [number, number][] {
    if (this.open(ax, az, bx, bz, y)) return [[bx, bz]]; const S = 0.7, N = 170, H = N >> 1; const D = Math.hypot(bx - ax, bz - az), f = D > 50 ? 50 / D : 1, gx = Math.round(((bx - ax) * f) / S), gz = Math.round(((bz - az) * f) / S);
    const cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), state = new Int8Array(N * N), ys = new Float32Array(N * N); const id = (i: number, k: number) => (k + H) * N + i + H; const heap: [number, number][] = []; const push = (e: [number, number]) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }; const pop = () => { const r = heap[0], e = heap.pop()!; if (heap.length) { heap[0] = e; let i = 0; for (;;) { let m = i; const l = 2 * i + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
    const h = (i: number, k: number) => Math.hypot(i - gx, k - gz); const s = id(0, 0); cost[s] = 0; ys[s] = y; push([h(0, 0), s]); let best = s, bh = h(0, 0), n = 0;
    while (heap.length && n++ < 4500) {
      const [, c] = pop(); if (state[c] === 2) continue; state[c] = 2; const ci = (c % N) - H, ck = ((c / N) | 0) - H, q = h(ci, ck); if (q < bh) { bh = q; best = c; } if (q < 1.1) { best = c; break; }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const i = ci + a, k = ck + b; if (Math.abs(i) >= H - 1 || Math.abs(k) >= H - 1) continue; const e = id(i, k); if (state[e] === 2 || state[e] === 3) continue; const x = ax + i * S, z = az + k * S; if (state[e] === 0) { ys[e] = this.g.world.floorAt(x, z, ys[c] + 0.2); if (Math.abs(ys[e] - ys[c]) > 0.85 || this.solid(x, z, ys[e])) { state[e] = 3; continue; } state[e] = 1; } if (a && b && (state[id(ci + a, ck)] === 3 || state[id(ci, ck + b)] === 3)) continue; const w = cost[c] + (a && b ? 1.414 : 1) + Math.abs(ys[e] - ys[c]) * 1.5; if (w < cost[e]) { cost[e] = w; from[e] = c; push([w + h(i, k) * 1.05, e]); } }
    }
    const raw: [number, number][] = []; for (let c = best; c !== -1; c = from[c]) raw.push([ax + ((c % N) - H) * S, az + (((c / N) | 0) - H) * S]); raw.reverse(); if (bh < 1.5 && f === 1) raw.push([bx, bz]);
    // pull the string tight
    const out: [number, number][] = []; let i = 0; while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 24); while (j > i + 1 && !this.open(raw[i][0], raw[i][1], raw[j][0], raw[j][1], y)) j--; out.push(raw[j]); i = j; } return out;
  }
}
