/** What stands still on Kabul's roundabouts. Pure: runs in the worker. */
import { lathe } from '../../../brick/bits';
import { Mesh, type Built, type Lod, type P, type V } from '../../../brick/mesh';
import { clock } from './clock';
import { sokhta } from './sokhta';
import { GLOBE, MID as MIDDLE } from './plan';
export const BLOCKS = ['globe', 'clock', 'sokhta'] as const,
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
const DRAW: Record<(typeof BLOCKS)[number], (m: Mesh) => void> = { globe: foot, clock, sokhta };
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  DRAW[b](m);
  return m.data();
}
