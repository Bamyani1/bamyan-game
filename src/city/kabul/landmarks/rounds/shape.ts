/** What stands still on Kabul's roundabouts. Pure: runs in the worker. */
import { lathe } from '../../../brick/bits';
import { Mesh, type Built, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { clock } from './clock';
import { sokhta } from './sokhta';
import { qazi } from './qazi';
import { buses } from './buses';
import { GLOBE, ISLES, MID as MIDDLE, type Isle } from './plan';
const isles = Object.fromEntries(ISLES.map((o) => ['isle ' + o.id, (m: Mesh) => isle(m, o)])),
  DRAW: Record<string, (m: Mesh) => void> = { globe: foot, clock, sokhta, qazi, buses, ...isles };
export const BLOCKS = Object.keys(DRAW),
  MID = MIDDLE,
  GROUND = GLOBE.y;
/** A round kerb in two colours. */
function striped(m: Mesh, [x, z]: P, y: number, r: number, h: number, n: number) {
  const q = (i: number, e: number): V => [x + Math.sin((i / n) * 2 * Math.PI) * r, y + e, z + Math.cos((i / n) * 2 * Math.PI) * r];
  for (let i = 0; i < n; i++) m.quad([q(i, -0.4), q(i + 1, -0.4), q(i + 1, h), q(i, h)], [0, 0, 1, 0, 1, h, 0, h], i % 2 ? 'gold' : 'dark');
}
function foot(m: Mesh) {
  const lod = m.lod,
    { at, y, r, deck } = GLOBE,
    n = [32, 20, 14, 10][lod];
  if (lod < 3) striped(m, at, y, r, deck, 60);
  else lathe(m, at, y, [[r, -0.4], [r, deck]], 'ochre', 20);
  lathe(m, at, y, [[r, deck], [0, deck]], 'white', [60, 30, 20, 20][lod]);
  /* the foot bulges like a bowl turned over */
  lathe(m, at, y, [[2.3, deck], [2.18, deck + 0.3], [1.95, deck + 0.62], [1.62, deck + 0.95], [0, deck + 0.95]], 'sand', n);
  const top = GLOBE.mid + GLOBE.ball;
  lathe(m, at, y, [[1.02, top - 0.17], [1.16, top - 0.08], [1.16, top + 0.06], [0.95, top + 0.16], [0, top + 0.16]], 'dark', n);
}
/** Kerb, lawns and paving of one island, on ground that slopes. */
function isle(m: Mesh, o: Isle) {
  const [x0, z0] = o.at,
    [g, e, s] = o.ground,
    y = (x: number, z: number, h: number): V => [x, g + e * (x - x0) + s * (z - z0) + h, z],
    at = (a: number, r: number, h: number) => y(x0 + Math.sin(a) * r, z0 + Math.cos(a) * r, h),
    T = 2 * Math.PI,
    R = o.rings[0][0],
    n = [64, 40, 24, 14][m.lod],
    k = o.kerb,
    w = 0.28,
    q = (a: number, b: number, r0: number, h0: number, r1: number, h1: number, skin: Skin, ao = 1) => m.quad([at(a, r0, h0), at(b, r0, h0), at(b, r1, h1), at(a, r1, h1)], [a * r0, r0 + h0, b * r0, r0 + h0, b * r0, r1 + h1, a * r0, r1 + h1], skin, ao);
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * T, ((i + 1) / n) * T];
    m.seed = i % 2 ? 40 : 90;
    q(a, b, R, -0.7, R, k, 'block', 0.9);
    q(a, b, R, k, R - w, k, 'block');
    q(a, b, R - w, k, R - w, k - 0.1, 'block', 0.7);
    m.seed = 7;
    o.rings.forEach(([r0, r1, what], j) => {
      const mid = ((i + 0.5) / n) % 1,
        r = (r0 + r1) / 2,
        cut = what === 'lawn' && o.ways?.at.some((t) => Math.abs(((mid - t + 1.5) % 1) - 0.5) * T * r < o.ways!.w / 2),
        skin: Skin = what === 'earth' ? 'dun' : what === 'pave' || cut ? 'slab' : 'lawn',
        out = j ? r0 : R - w,
        h = skin === 'lawn' ? k - 0.04 : skin === 'dun' ? k - 0.06 : k - 0.1;
      q(a, b, out, h, r1, h, skin);
      if (m.lod < 2 && skin === 'lawn') {
        q(a, b, out, k - 0.12, out, h, 'block', 0.8);
        if (r1) q(b, a, r1, k - 0.12, r1, h, 'block', 0.8);
      }
    });
  }
}
export function build(b: string, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  DRAW[b](m);
  return m.data();
}
