/** Shapes of the roads and rivers, draped over the ground. Pure: the workers of the valley tiles use it too. */
import type { Road, WorldJson } from './world';
type Bridge = WorldJson['bridges'][0]; type River = WorldJson['rivers'][0]; type Ground = { heightAt(x: number, z: number): number };
/** Only pieces that start here are built: the rest belongs to the neighbour. */ type Own = (x: number, z: number) => boolean;
export class Strip { p: number[] = []; uv: number[] = []; a: number[] = []; ix: number[] = []; }
/** How far the ramp at one end of a bridge reaches (s: -1 or 1). `short`: no further than to where the ground lies level with the deck over its whole width, as at most bridges of the valleys, so it stays out of the road that passes there. */
export function rampLength(height: (x: number, z: number) => number, b: { x: number; z: number; y: number; yaw: number; w: number; len: number }, s: number, short: boolean): number {
  const n = Math.ceil(b.w / 1.2), sn = Math.sin(b.yaw), c = Math.cos(b.yaw), under = (i: number, d: number) => { const u = -b.w / 2 + (b.w * i) / n, l = s * (b.len / 2 + d); return b.y - height(b.x + c * u + sn * l, b.z - sn * u + c * l); };
  if (short) for (let l = 1.5; l <= 4.5; l += 0.5) { let level = true; for (let i = 0; i <= n && level; i++) for (const d of [l, l + 0.7, l + 1.4]) { const v = under(i, d); if (v > 0.13 || v < -0.03) level = false; } if (level) return l; }
  let drop = 0; for (let i = 0; i <= n; i++) drop = Math.max(drop, Math.abs(under(i, 6))); return Math.min(9, Math.max(5, drop * 12));
}
/** One strip for each 256 m square and kind of surface; the key ends with 1 for asphalt. from: metres of this road that lie before its first point. */
export function roadStrips(w: Ground, roads: (Road & { from?: number })[], bridges: Bridge[], own?: Own) {
  const cells = new Map<string, Strip>(); const near = (x: number, z: number) => { for (const b of bridges) { const d = Math.hypot(x - b.x, z - b.z); if (d < b.len / 2 + 14) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), u = (x - b.x) * c - (z - b.z) * s, v = (x - b.x) * s + (z - b.z) * c; if (Math.abs(u) < b.w / 2 && Math.abs(v) < b.len / 2 + ramp(b, v > 0 ? 1 : -1) - 0.3) return true; } } return false; };
  // The road stops under the outer end of the ramp (ramp() in town/layout.ts), so the two never cut through each other.
  const reach = new Map<Bridge, number[]>(), ramp = (b: Bridge, s: number) => { let r = reach.get(b); if (!r) reach.set(b, (r = [-1, 1].map((e) => rampLength((x, z) => w.heightAt(x, z), b, e, !!own)))); return r[s < 0 ? 0 : 1]; };
  for (const r of roads) {
    if (r.w < 3) continue; const n = r.p.length / 3, hw = r.w / 2, P: [number, number][] = []; for (let i = 0; i < n; i++) { P.push([r.p[i * 3], r.p[i * 3 + 2]]); if (i < n - 1) P.push([(r.p[i * 3] + r.p[i * 3 + 3]) / 2, (r.p[i * 3 + 2] + r.p[i * 3 + 5]) / 2]); }
    // Extra points where the road goes under a ramp, so it ends there and not half a piece further on.
    for (let i = P.length - 1; i > 0; i--) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.25); if (n < 2 || !bridges.some((q) => Math.hypot(q.x - a[0], q.z - a[1]) < q.len / 2 + 14 + l)) continue; const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], add: [number, number][] = []; let was = near(...a); for (let k = 1; k <= n; k++) { const now = near(...at(k / n)); if (now !== was) { const o = now ? -1 : 1; for (const e of o < 0 ? [k - 9, k - 1, k] : [k - 1, k, k + 8]) if (e > 0 && e < n) add.push(at(e / n)); } was = now; } P.splice(i, 0, ...add); }
    // Paved pieces overlap where they meet, so no gap shows, also at an angle.
    if (r.paved && P.length > 1) { const past = (a: [number, number], b: [number, number]): [number, number] => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / l) * hw * 0.7, a[1] + ((a[1] - b[1]) / l) * hw * 0.7]; }; P.unshift(past(P[0], P[1])); P.push(past(P[P.length - 1], P[P.length - 2])); }
    const off = [-hw - 0.9, -hw + 0.15, -hw * 0.45, 0, hw * 0.45, hw - 0.15, hw + 0.9]; let L = r.from ?? 0, key = '', s!: Strip, prev = -1;
    // Raise the road over bumps that lie between its points, by at most 30 cm.
    const side = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const at = (i: number, d: number) => [P[i][0] + side[i][0] * d, P[i][1] + side[i][1] * d]; const Y = P.map((_, i) => off.map((d) => { const q = at(i, d); return w.heightAt(q[0], q[1]); })), up = P.map(() => off.map(() => 0));
    for (let i = 0; i + 1 < P.length; i++) for (let c = 0; c < 7; c++) for (const f of [0, 0.5]) { if (f && c === 6) continue; const d = f ? (off[c] + off[c + 1]) / 2 : off[c], e = f ? c + 1 : c, A = at(i, d), B = at(i + 1, d), y0 = (Y[i][c] + Y[i][e]) / 2, y1 = (Y[i + 1][c] + Y[i + 1][e]) / 2;
      for (let t = 0; t < 1; t += 0.1) { const over = Math.min(0.3, 0.012 + w.heightAt(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t) - y0 - (y1 - y0) * t); if (over > 0.014) for (const j of [i, i + 1]) for (const k of [c, e]) up[j][k] = Math.max(up[j][k], over); } }
    const ends = P.map((p, i) => !near(...p) && [i - 1, i + 1].some((k) => P[k] && near(...P[k]))); ends.forEach((e, i) => { if (e) up[i] = up[i].map((v) => Math.min(v, 0.04)); }); // stay under the edge of the ramp
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const ring = (q: Strip) => { const o = q.p.length / 3; const hide = near(P[i][0], P[i][1]) ? 0 : 1; const end = Math.min(1, Math.min(i, P.length - 1 - i) / (r.paved ? 1 : 1.5) + (r.paved ? 0 : 0.4)); off.forEach((d, k) => { const x = P[i][0] + nx * d, z = P[i][1] + nz * d; q.p.push(x, Y[i][k] + up[i][k] + (r.paved ? 0.01 : 0.006), z); q.uv.push(d, L); q.a.push((k === 0 || k === 6 ? 0 : 1) * hide * end, Math.abs(d) / hw); }); return o; };
      const k = `${Math.floor(P[i][0] / 256)},${Math.floor(P[i][1] / 256)},${r.paved ? 1 : 0}`; const link = (q: Strip, u: number, v: number) => { for (let c = 0; c < 6; c++) q.ix.push(u + c, u + c + 1, v + c, u + c + 1, v + c + 1, v + c); };
      if (prev >= 0) { const o = ring(s); link(s, prev, o); prev = o; } if (own && !own(P[i][0], P[i][1])) { prev = -1; continue; } if (k !== key || prev < 0) { key = k; if (!cells.has(k)) cells.set(k, new Strip()); s = cells.get(k)!; prev = ring(s); }
    }
  }
  return cells;
}
/** Writes the tarred roads into the fourth channel of a cover picture (255 none, 0 tar), so that they still show from the cliff, where the road pieces themselves are no longer drawn. n: samples per side, st: metres between them, x0, z0: its corner. */
export function pave(d: Uint8Array | Uint8ClampedArray, n: number, st: number, x0: number, z0: number, roads: Road[]) {
  const a = (v: number) => Math.max(0, Math.min(n - 1, Math.round(v / st)));
  for (const r of roads) { if (!r.paved) continue; const h = r.w / 2; for (let i = 0; i + 5 < r.p.length; i += 3) { const ax = r.p[i] - x0, az = r.p[i + 2] - z0, dx = r.p[i + 3] - r.p[i], dz = r.p[i + 5] - r.p[i + 2], L = dx * dx + dz * dz || 1;
    for (let k = a(Math.min(az, az + dz) - h - 2); k <= a(Math.max(az, az + dz) + h + 2); k++) for (let q = a(Math.min(ax, ax + dx) - h - 2); q <= a(Math.max(ax, ax + dx) + h + 2); q++) { const x = q * st - ax, z = k * st - az, t = Math.max(0, Math.min(1, (x * dx + z * dz) / L)), e = Math.hypot(x - dx * t, z - dz * t) - h, o = (k * n + q) * 4 + 3; d[o] = Math.min(d[o], Math.max(0, Math.min(1, e / st + 0.5)) * 255); } } }
}
/** Mapped rivers stop a few metres short of the river they run into: carries each one on to it, at its water level and width. Wider gaps are culverts under a road. */
export function joinRivers(rivers: River[]) {
  return rivers.map((r) => { const p = r.p.slice(), y = r.y.slice(), n = y.length, ex = p[n * 2 - 2], ez = p[n * 2 - 1]; let d = 8, to: (typeof r) | null = null, at = 0; for (const q of rivers) if (q !== r) for (let k = 0; k < q.y.length; k++) { const l = Math.hypot(q.p[k * 2] - ex, q.p[k * 2 + 1] - ez); if (l < d) { d = l; to = q; at = k; } } const wide = y.map(() => r.w); if (to) { p.push(to.p[at * 2], to.p[at * 2 + 1]); y.push(to.y[at]); wide.push(at < 3 ? to.w : r.w); for (let i = 0; i < n; i++) { y[i] = Math.max(y[i], to.y[at]); if (at < 3) wide[i] = Math.max(r.w, to.w + ((r.w - to.w) * (n - i)) / 8); } } return { p, y, wide, jui: r.jui }; });
}
/** own: only the pieces that start there; the strip stays whole where it is cut. */
export function riverStrip(w: Ground, r: { p: number[]; y: number[]; wide: number[] }, own?: Own) {
  const n = r.y.length, s = new Strip(), off = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1], down = r.y[0] >= r.y[n - 1] ? 1 : -1; let L = 0, on = false;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, l = Math.hypot(r.p[b] - r.p[a], r.p[b + 1] - r.p[a + 1]) || 1, nx = -(r.p[b + 1] - r.p[a + 1]) / l, nz = (r.p[b] - r.p[a]) / l; if (i) L += Math.hypot(r.p[i * 2] - r.p[i * 2 - 2], r.p[i * 2 + 1] - r.p[i * 2 - 1]);
    const next = !own || own(r.p[i * 2], r.p[i * 2 + 1]); if (!on && !next) continue;
    for (const f of off) { const d = f * (r.wide[i] / 2 + 4), x = r.p[i * 2] + nx * d, z = r.p[i * 2 + 1] + nz * d; s.p.push(x, r.y[i], z); s.uv.push(d, L * down); s.a.push(r.y[i] - w.heightAt(x, z), Math.abs(f)); }
    if (on) { const o = s.p.length / 3 - 7, q = o - 7; for (let c = 0; c < 6; c++) s.ix.push(q + c, q + c + 1, o + c, q + c + 1, o + c + 1, o + c); } on = next;
  }
  return s;
}
