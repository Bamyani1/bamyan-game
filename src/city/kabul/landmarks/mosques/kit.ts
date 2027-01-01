/** What the mosques of this folder share: outlines as walls and roofs, domes, minarets, arches, fences. Metres in a building's own axes, y over its ground. */
import { ShapeUtils, Vector2 } from 'three';
import { leaf } from '../khishti/leaf';
import { Mesh, Wall, type Hole, type Lod, type Look } from '../khishti/mesh';
import { hoop } from '../idgah/shape';
import { ART, METRES } from './art';
import { turned, type P } from './plan';
export const FOOT = -1.5;
export const WHITE = { tint: 0xf0ebe0 },
  CREAM = { tint: 0xe3d3b6 },
  GREY = { tint: 0xaaa69c },
  IRON = { tint: 0x4a4d4e },
  DARK = { tint: 0x30291f },
  GOLD = { tint: 0xc9a24a },
  TEAL = { tint: 0x58b3ac };
export const mesh = (lod: Lod) => new Mesh(lod, METRES, { [ART.BAND]: 1.6 });
export const seg = (m: Mesh, ...n: [number, number, number]) => n[m.lod];
export const walls = (m: Mesh, p: P[]) => turned(p).map((a, i, q) => new Wall(m, ...a, ...q[(i + 1) % q.length]));
/** A flat roof or floor of any outline. */
export function roof(m: Mesh, p: P[], y: number, art: number = ART.SHEET, o: Look = {}) {
  const q = turned(p).map(([x, z]) => new Vector2(x, z));
  for (const t of ShapeUtils.triangulateShape(q, [])) {
    const c = turned(t.map((i): P => [q[i].x, q[i].y]));
    m.lie(c.map(([x, z]) => [x, y, z]), art, o);
  }
}
/** Coping that stands out a little, and the inner side of the parapet. */
export function coping(w: Wall, y: number, high = 0.3, out = 0.14, o: Look = CREAM) {
  w.slab(-out * 0.99, w.len + out * 0.99, y - high, y, -0.3, out, ART.STONE, o);
}
/** A pointed window or niche on a wall, with a raised rim near by. */
export function window(w: Wall, c: number, half: number, y: number, top: number, o: { art?: number; rim?: Look; look?: Look; sharp?: number; d?: number } = {}) {
  const h: Hole = { c, w: half, y, spring: top - half * 1.15, top, sharp: o.sharp ?? 0.45 };
  w.fill(h, o.d ?? 0.03, o.art ?? ART.WINDOW, { ao: 0.9, ...o.look }, seg(w.m, 10, 6, 2));
  if (o.rim && w.m.lod < 2) hoop(w, h, Math.min(0.22, half * 0.25), 0.11, o.rim);
}
/** Dome: half width and height pairs from a profile of 0..1. */
export function dome(m: Mesh, x: number, z: number, r: number, y: number, h: number, o: { art?: number; look?: Look; tip?: Look; bulge?: number; n?: [number, number, number] } = {}) {
  const k = seg(m, 12, 7, 4),
    prof: number[] = [];
  for (let i = 0; i < k; i++) {
    const t = i / k,
      a = (t * Math.PI) / 2;
    prof.push(r * (Math.cos(a) * (1 - 0.12 * t) + (o.bulge ?? 0.05) * Math.sin(Math.min(1, t * 2) * Math.PI)), y + h * (Math.sin(a) * 0.94 + 0.06 * t));
  }
  prof.push(0, y + h);
  m.turned(x, z, prof, seg(m, ...(o.n ?? ([36, 22, 12] as [number, number, number]))), o.art ?? ART.DOME, o.look);
  const b = Math.max(0.12, r * 0.035);
  if (m.lod < 2) m.turned(x, z, [b, y + h - b, b * 0.6, y + h + b * 2, b * 1.5, y + h + b * 4, b * 0.5, y + h + b * 6, b * 0.9, y + h + b * 7.5, 0, y + h + b * 12], 8, ART.STONE, o.tip ?? GOLD);
}
/** A wall between posts, seen from both sides; `gate` closes a stretch with iron leaves. */
export function fence(m: Mesh, p: P[], gates: [number, number, number][] = [], high = 2.3, o: Look = WHITE) {
  for (let i = 0; i + 1 < p.length; i++) {
    const w = new Wall(m, ...p[i], ...p[i + 1]),
      back = new Wall(m, ...p[i + 1], ...p[i]),
      L = w.len,
      both = (a: number, b: number, y0: number, y1: number, t: number, art: number, q: Look) => {
        w.slab(a, b, y0, y1, -t, t, art, q);
        back.rect(L - b, L - a, y0, y1, t, art, q);
      },
      run = (a: number, b: number) => {
        const n = Math.max(1, Math.round((b - a) / 4.2)),
          s = (b - a) / n;
        both(a, b, FOOT, 0.5, 0.17, ART.STONE, GREY);
        both(a, b, 0.5, high - 0.12, 0.12, ART.STONE, o);
        both(a, b, high - 0.12, high, 0.2, ART.STONE, GREY);
        if (m.lod < 2)
          for (let j = 0; j <= n; j++) {
            const c = Math.min(b - 0.32, Math.max(a + 0.32, a + j * s));
            both(c - 0.32, c + 0.32, FOOT, high + 0.25, 0.3, ART.BRICK, {});
            both(c - 0.4, c + 0.4, high + 0.25, high + 0.4, 0.38, ART.STONE, WHITE);
            if (!m.lod) for (const [k, q] of [[w, c], [back, L - c]] as const) window(k, q, 0.17, 0.75, high - 0.1, { art: ART.STONE, look: WHITE, d: 0.31 });
          }
      };
    let from = 0;
    for (const [k, a, b] of gates) {
      if (k !== i) continue;
      run(from, a);
      leaf(m, w, a, (a + b) / 2 - 0.02, 0.05, high + 0.1, 0.02, IRON.tint);
      leaf(m, w, (a + b) / 2 + 0.02, b, 0.05, high + 0.1, 0.02, IRON.tint);
      from = b;
    }
    run(from, L);
  }
}
