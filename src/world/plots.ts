import type { World } from './world';
/** What grows on one plot. The map gives 1 potato, 2 wheat, 3 clover, 4 ploughed, 5 orchard; the finer kinds are picked per plot. */
export const KIND = { potato: 1, wheat: 2, clover: 3, ploughed: 4, orchard: 5, alfalfa: 6, vegetables: 7, stubble: 8, sunflower: 9, beds: 10 } as const;
/** rnd: a steady random number of the plot; wood: how thick the trees stand (both 0 to 255). */
export interface Plot { kind: number; dir: number; rnd: number; wood: number }
/** Fields cut into plots: kind, row direction (half circle in 255 steps) and a steady random number for each 2 m cell. */
export const plots = { n: 0, half: 0, kind: new Uint8Array(0), dir: new Uint8Array(0), rnd: new Uint8Array(0), /** how thick the trees stand, one byte for each 4 m */ trees: new Uint8Array(1024 * 1024),
  /** what lies outside the town, from the loaded valley tiles */ beyond: null as ((x: number, z: number, p: Plot) => boolean) | null, here: { kind: 0, dir: 0, rnd: 0, wood: 0 } as Plot,
  /** The plot at a spot. The answer is used again by the next call. */
  at(x: number, z: number) {
    const p = this.here, H = this.half; if (x > H || x < -H || z > H || z < -H) { if (!this.beyond?.(x, z, p)) p.kind = p.dir = p.rnd = p.wood = 0; return p; }
    const n = this.n, i = Math.min(n - 1, Math.max(0, Math.round((x + H) / 2))), k = Math.min(n - 1, Math.max(0, Math.round((z + H) / 2))), o = k * n + i; p.kind = this.kind[o]; p.dir = this.dir[o]; p.rnd = this.rnd[o]; p.wood = this.trees[Math.min(1023, Math.floor((z + H) / 4)) * 1024 + Math.min(1023, Math.floor((x + H) / 4))]; return p;
  } };
/** Cuts the fields into plots. tx: the same for the shader of the ground. */
export function findPlots(w: World, channels: number[][]) {
  const n = w.splatA.width, A = w.splatA.data, B = w.splatB.data, N = n * n, id = new Uint16Array(N), q = new Int32Array(N); let ids = 0, tail = 0; const kind = [0], dir = [0], rnd = [0]; const hash = (a: number) => { const s = Math.sin(a * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
  for (let s = 0; s < N; s++) { if (id[s] || A[s * 4] < 90 || B[s * 4 + 1] < 45 || ids > 65000) continue; const c = B[s * 4], me = ++ids, from = tail; let head = tail; id[s] = me; q[tail++] = s; let X = 0, Z = 0, XX = 0, XZ = 0, ZZ = 0, town = 0;
    while (head < tail) { const o = q[head++], x = o % n, z = (o / n) | 0; X += x; Z += z; XX += x * x; XZ += x * z; ZZ += z * z; town += B[o * 4 + 2]; if (x && x < n - 1 && z && z < n - 1) for (const d of [-1, 1, -n, n]) { const t = o + d; if (!id[t] && A[t * 4] >= 90 && B[t * 4 + 1] >= 45 && B[t * 4] === c) { id[t] = me; q[tail++] = t; } } }
    const m = tail - from, area = m * 4, a = XX / m - (X / m) ** 2, b = XZ / m - (X / m) * (Z / m), d = ZZ / m - (Z / m) ** 2; let th = 0.5 * Math.atan2(2 * b, a - d); if (th < 0) th += Math.PI; const r = hash(X / m + (Z / m) * 1.7), k0 = Math.round(c / 40), near = town / m > 60; let k = k0;
    if (k0 === 1) k = area < 1500 && (r < 0.16 || (near && r < 0.4)) ? KIND.vegetables : area < 900 && r > 0.97 ? KIND.sunflower : k0; else if (k0 === 2) k = r < 0.36 ? KIND.stubble : k0; else if (k0 === 3) k = r < 0.45 ? KIND.alfalfa : k0; else if (k0 === 4) k = r < 0.34 ? KIND.beds : k0;
    kind.push(k); dir.push(Math.round((th / Math.PI) * 255) % 255); rnd.push(Math.floor(hash(r * 91.7 + 3) * 255)); }
  // Grow the plots over their banks, so every field cell knows its plot.
  for (let head = 0, end = tail; head < tail; head++) { if (head === end) end = tail; const o = q[head]; const x = o % n, z = (o / n) | 0; if (!x || x === n - 1 || !z || z === n - 1) continue; for (const d of [-1, 1, -n, n]) { const t = o + d; if (!id[t] && A[t * 4] > 12) { id[t] = id[o]; q[tail++] = t; } } }
  const P = { kind: new Uint8Array(N), dir: new Uint8Array(N), rnd: new Uint8Array(N) }, tx = new Uint8Array(N * 4); for (let o = 0; o < N; o++) { const i = id[o], k = i ? kind[i] : Math.round(B[o * 4] / 40); P.kind[o] = k; P.dir[o] = dir[i]; P.rnd[o] = rnd[i]; tx[o * 4] = k * 16; tx[o * 4 + 1] = dir[i]; tx[o * 4 + 2] = rnd[i]; tx[o * 4 + 3] = 255; }
  // Which borders carry water: the fourth channel is 0 along them, 255 elsewhere.
  const reach = 1.7; for (const p of channels) for (let i = 0; i + 3 < p.length; i += 2) { const ax = (p[i] + w.half) / 2, az = (p[i + 1] + w.half) / 2, dx = (p[i + 2] + w.half) / 2 - ax, dz = (p[i + 3] + w.half) / 2 - az, L = dx * dx + dz * dz || 1; for (let z = Math.max(0, Math.floor(Math.min(az, az + dz) - reach)); z <= Math.min(n - 1, Math.max(az, az + dz) + reach); z++) for (let x = Math.max(0, Math.floor(Math.min(ax, ax + dx) - reach)); x <= Math.min(n - 1, Math.max(ax, ax + dx) + reach); x++) { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < reach) tx[(z * n + x) * 4 + 3] = 0; } }
  const T = w.trees, W = new Uint8Array(1024 * 1024); for (let i = 0; i < T.length; i += 6) { const a = Math.floor((T[i] + w.half) / 4), b = Math.floor((T[i + 2] + w.half) / 4); for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) { const x = a + q, z = b + r; if (x < 0 || z < 0 || x > 1023 || z > 1023) continue; const o = z * 1024 + x; W[o] = Math.min(255, W[o] + (q || r ? 38 : 95)); } }
  return { ...P, trees: W, tx };
}
