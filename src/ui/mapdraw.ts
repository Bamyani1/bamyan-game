/** The survey map: painted once from the real terrain, roads, rivers, fields and buildings, then drawn at any zoom. */
import type { World } from '../world/world';
export const M = { ground: [214, 190, 152], field: [[164, 171, 112], [142, 160, 96], [205, 180, 100], [128, 158, 92], [186, 152, 112], [146, 156, 98]], water: '#2c5f96', road: '#fbf4e4', casing: '#8a6f4e', paved: '#ffffff', house: '#94704c', civic: '#5a3c28', mosque: '#2f8f84', route: '#b8301f', you: '#1f4480', ink: '#2c1d14' };
export interface View { cx: number; cz: number; /** px per metre */ s: number; w: number; h: number; rot?: number }
const CELL = 256;
export class MapArt {
  base!: HTMLCanvasElement; private cells = new Map<number, Record<'house' | 'civic' | 'mosque', Path2D>>(); private roads: { p: Path2D; x0: number; x1: number; z0: number; z1: number; w: number; paved: boolean; foot: boolean }[] = []; private rivers: { p: Path2D; w: number }[] = []; private ghol = new Path2D(); private cliff = new Path2D();
  constructor(private w: World) { this.paint(); this.paths(); }
  private paint() {
    const w = this.w, n = 2048, st = (2 * w.half) / n, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), d = im.data; 
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const X = -w.half + (i + 0.5) * st, Z = -w.half + (k + 0.5) * st, dx = w.heightAt(X + st, Z) - w.heightAt(X - st, Z), dz = w.heightAt(X, Z + st) - w.heightAt(X, Z - st); let q = M.ground, sh = 1 - (dx * 0.55 + dz * 0.75) / (st * 2) * 0.62; const sl = Math.hypot(dx, dz) / (2 * st);
      if (w.fieldAt(X, Z) > 0.5) { q = M.field[w.cropAt(X, Z)] ?? M.field[0]; if (w.plotEdgeAt(X, Z) < 1.6) sh *= 0.9; } const t = Math.min(1, sl * 0.9); sh = Math.max(0.5, Math.min(1.14, sh)); const o = (k * n + i) * 4;
      d[o] = (q[0] * (1 - t) + 186 * t) * sh; d[o + 1] = (q[1] * (1 - t) + 138 * t) * sh; d[o + 2] = (q[2] * (1 - t) + 92 * t) * sh; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); this.base = c;
  }
  private paths() {
    const j = this.w.j; for (const r of j.rivers) { const p = new Path2D(); for (let i = 0; i < r.p.length; i += 2) p.lineTo(r.p[i], r.p[i + 1]); this.rivers.push({ p, w: r.w }); }
    for (const r of j.roads) { const p = new Path2D(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.p.length; i += 3) { const a = r.p[i], b = r.p[i + 2]; p.lineTo(a, b); x0 = Math.min(x0, a); x1 = Math.max(x1, a); z0 = Math.min(z0, b); z1 = Math.max(z1, b); } this.roads.push({ p, x0, x1, z0, z1, w: r.w, paved: r.paved, foot: r.w < 3 }); }
    this.roads.sort((a, b) => +a.paved - +b.paved || a.w - b.w);
    for (const b of this.w.buildings) { const k = Math.floor((b.p[0] + 4096) / CELL) * 100 + Math.floor((b.p[1] + 4096) / CELL); let c = this.cells.get(k); if (!c) this.cells.set(k, (c = { house: new Path2D(), civic: new Path2D(), mosque: new Path2D() })); const p = b.k === 'mosque' ? c.mosque : b.k === 'civic' || b.k === 'shop' || b.k === 'modern' ? c.civic : c.house; p.moveTo(b.p[0], b.p[1]); for (let i = 2; i < b.p.length; i += 2) p.lineTo(b.p[i], b.p[i + 1]); p.closePath(); }
    j.gholghola.forEach((_, i) => { if (!(i & 1)) this.ghol.lineTo(j.gholghola[i], j.gholghola[i + 1]); }); this.ghol.closePath();
    for (let i = 0; i < j.cliff.pts.length; i += 2) this.cliff.lineTo(j.cliff.pts[i], j.cliff.pts[i + 1]);
  }
  /** Draws the land. Leaves the transform in world metres so callers can add lines; call x.restore() afterwards. */
  draw(x: CanvasRenderingContext2D, v: View) {
    x.save(); x.fillStyle = '#c9b18c'; x.fillRect(0, 0, v.w, v.h); x.translate(v.w / 2, v.h / 2); if (v.rot) x.rotate(v.rot); x.scale(v.s, v.s); x.translate(-v.cx, -v.cz); x.lineCap = x.lineJoin = 'round'; const H = this.w.half, px = 1 / v.s;
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(this.base, -H, -H, 2 * H, 2 * H); const R = Math.hypot(v.w, v.h) / 2 / v.s, x0 = v.cx - R, x1 = v.cx + R, z0 = v.cz - R, z1 = v.cz + R;
    x.strokeStyle = M.water; for (const r of this.rivers) { x.lineWidth = Math.max(r.w, 3 * px); x.stroke(r.p); }
    x.strokeStyle = '#7a4a26'; x.lineWidth = Math.max(5, 2.5 * px); x.setLineDash([3 * px, 4 * px]); x.stroke(this.cliff); x.lineWidth = 2 * px; x.stroke(this.ghol); x.setLineDash([]);
    if (v.s > 0.32) { for (let i = Math.floor((x0 + 4096) / CELL) - 1; i <= (x1 + 4096) / CELL; i++) for (let k = Math.floor((z0 + 4096) / CELL) - 1; k <= (z1 + 4096) / CELL; k++) { const c = this.cells.get(i * 100 + k); if (!c) continue; x.fillStyle = M.house; x.fill(c.house); x.fillStyle = M.civic; x.fill(c.civic); x.fillStyle = M.mosque; x.fill(c.mosque); } }
    const vis = this.roads.filter((r) => r.x1 > x0 && r.x0 < x1 && r.z1 > z0 && r.z0 < z1 && (v.s > 0.3 || r.w > 4.4)); const W = (r: { w: number; foot: boolean }) => Math.max(r.w * (r.foot ? 0.8 : 1.05), (r.w > 7 ? 3.4 : r.foot ? 0.9 : 1.3) * px);
    x.strokeStyle = M.casing; for (const r of vis) if (!r.foot) { x.lineWidth = W(r) + 2 * px; x.stroke(r.p); } for (const r of vis) { x.strokeStyle = r.paved ? M.paved : M.road; x.lineWidth = W(r); x.stroke(r.p); }
  }
}
export function line(x: CanvasRenderingContext2D, pts: [number, number][], s: number, width: number) { if (pts.length < 2) return; x.beginPath(); for (const p of pts) x.lineTo(p[0], p[1]); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff8e8'; x.lineWidth = (width + 2.5) / s; x.stroke(); x.strokeStyle = M.route; x.lineWidth = width / s; x.stroke(); }
export const KIND: Record<string, string> = { objective: '#dc9a35', story: '#3fa396', enemy: '#a83427', vehicle: '#eadfc9', place: '#1f4480', waypoint: '#b8301f' };
/** Marker glyph centred on 0,0: a stepped kilim diamond, or a hooked triangle for enemies. */
export function glyph(x: CanvasRenderingContext2D, kind: string, r: number) {
  const u = r / 3; x.fillStyle = M.ink; const step = (g: number) => { x.beginPath(); for (let i = -3; i <= 3; i++) { const w = (3.5 - Math.abs(i)) * u + g; x.rect(-w, i * u - u / 2 - g, 2 * w, u + 2 * g); } x.fill(); };
  if (kind === 'enemy') { const t = (g: number) => { x.beginPath(); x.moveTo(0, -r - g * 1.5); x.lineTo(r + g * 1.4, r * 0.8 + g); x.lineTo(-r - g * 1.4, r * 0.8 + g); x.fill(); }; t(2); x.fillStyle = KIND.enemy; t(0); return; }
  if (kind === 'vehicle' || kind === 'place') { x.fillRect(-r * 0.8 - 2, -r * 0.8 - 2, r * 1.6 + 4, r * 1.6 + 4); x.fillStyle = KIND[kind]; x.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); return; }
  step(1.6); x.fillStyle = KIND[kind] ?? KIND.objective; step(0); x.fillStyle = M.ink; x.fillRect(-u / 2, -u / 2, u, u);
}
/** Small round sign with a white picture, for things to do. */
export function badge(x: CanvasRenderingContext2D, kind: string, r: number, dim = false) {
  x.save(); x.globalAlpha *= dim ? 0.55 : 1; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fillStyle = '#fff6e2'; x.fill(); x.beginPath(); x.arc(0, 0, r * 0.88, 0, 7); x.fillStyle = '#24528f'; x.fill(); const u = r / 10; x.scale(u, u); x.fillStyle = x.strokeStyle = '#fff6e2'; x.lineWidth = 1.5; x.lineCap = x.lineJoin = 'round';
  const L = (...p: number[]) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); }, F = (...p: number[]) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.fill(); }, O = (a: number, b: number, c: number, d = c, q = 0) => { x.beginPath(); x.ellipse(a, b, c, d, q, 0, 7); x.fill(); }, blue = () => { x.strokeStyle = '#24528f'; x.lineWidth = 1; };
  switch (kind) {
    case 'naan': O(0, 0, 3.4, 6.2, 0.6); blue(); L(-1.8, -3.6, 2.4, 3.9); L(0.2, -4, 3, 1.6); L(-3, -1.6, 0.2, 4); break;
    case 'bolani': x.beginPath(); x.arc(0, 2, 6, Math.PI, 0); x.fill(); L(-6, 3.4, 6, 3.4); break;
    case 'fruit': O(-2, 1.4, 3.6); O(3, 2.4, 2.8); L(-2, -2, -0.6, -5); break;
    case 'glass': case 'tea': F(-3.4, -5, 3.4, -5, 2.4, 5, -2.4, 5); if (kind === 'tea') { L(4.6, -3, 6, -3, 5.4, 2, 3.8, 2); } break;
    case 'water': F(-1.2, -6, 1.2, -6, 1.2, -3.6, 2.8, -2, 2.8, 6, -2.8, 6, -2.8, -2, -1.2, -3.6); break;
    case 'ball': O(0, 0, 5.4); x.fillStyle = '#24528f'; F(0, -2.2, 2.1, -0.7, 1.3, 1.8, -1.3, 1.8, -2.1, -0.7); blue(); L(0, -2.2, 0, -5); L(2.1, -0.7, 4.8, -1.6); L(1.3, 1.8, 3, 4.2); L(-1.3, 1.8, -3, 4.2); L(-2.1, -0.7, -4.8, -1.6); break;
    case 'oven': x.beginPath(); x.arc(0, 1, 5.6, Math.PI, 0); x.lineTo(5.6, 5); x.lineTo(-5.6, 5); x.fill(); x.fillStyle = '#24528f'; x.beginPath(); x.arc(0, 3, 2.6, Math.PI, 0); x.lineTo(2.6, 5); x.lineTo(-2.6, 5); x.fill(); break;
    case 'hoe': L(-4.5, 5.5, 3, -4); L(3, -4, 5.6, -1); L(3, -4, 0.6, -5.4); break;
    case 'wheat': L(0, 6, 0, -5); for (const y of [-4, -1.4, 1.2]) { L(0, y + 1.6, -3.2, y - 0.6); L(0, y + 1.6, 3.2, y - 0.6); } break;
    case 'donkey': F(-5, -1, 2.6, -1, 3.8, -5.6, 4.8, -3.4, 6.2, -1.6, 4.4, -0.4, 3.4, 2, -4.4, 2); L(-4, 2, -4, 5.6); L(2.4, 2, 2.4, 5.6); L(3.6, -5, 3, -6.4); break;
    case 'kite': F(0.8, -6, 4.8, -1.6, 0.4, 3.2, -3.4, -2); L(0.4, 3.2, -1.4, 4.6, -0.4, 6.4); break;
    case 'sack': x.beginPath(); x.moveTo(-1.8, -4.4); x.bezierCurveTo(-7, 1, -5, 5.6, 0, 5.6); x.bezierCurveTo(5, 5.6, 7, 1, 1.8, -4.4); x.fill(); L(-2.4, -5.8, 2.4, -5.8); break;
    case 'seat': O(-1, -4.4, 1.8); L(-1, -2, -1.4, 3, 3.6, 3, 3.6, 6); L(-4.6, 5.8, -4.6, -1); break;
    case 'dambura': O(-2.6, 3, 3, 2.4, -0.8); L(-1, 1.4, 5, -5.4); L(3.8, -5.8, 5.8, -4.2); break;
    case 'sheep': O(-0.6, 0, 4.4, 3.2); O(4.4, -1.6, 1.7); L(-2.6, 3, -2.6, 5.4); L(1.6, 3, 1.6, 5.4); break;
    case 'camera': F(-5.6, -2.8, -2, -2.8, -1.2, -4.6, 1.6, -4.6, 2.4, -2.8, 5.6, -2.8, 5.6, 4.4, -5.6, 4.4); x.fillStyle = '#24528f'; O(0, 0.8, 2.4); break;
    default: O(0, 0, 3);
  } x.restore();
}
export function arrow(x: CanvasRenderingContext2D, r: number) { x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.72, r * 0.8); x.lineTo(0, r * 0.42); x.lineTo(-r * 0.72, r * 0.8); x.closePath(); x.lineWidth = 4; x.strokeStyle = '#fffaf0'; x.stroke(); x.fillStyle = M.you; x.fill(); }
