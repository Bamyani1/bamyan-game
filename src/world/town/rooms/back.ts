/** Rooms behind the shops of the bazaar: a doorway with a curtain in the back wall leads to the looms, the sewing machines, the tin workshop or the store with a corner to rest in. Here: which shops have one, what is solid and who is inside; back_draw.ts draws them. Frame of the shop: x along the front, z out to the street, y 0 is its floor. */
import type { Town, Unit } from '../layout';
import { hallOf } from './halls';
export type BackKind = 'loom' | 'sew' | 'tin' | 'store';
/** x0..x1: the doorway in the back wall of the shop. */
export interface Back {
  k: BackKind;
  x0: number;
  x1: number;
}
const KIND: Record<string, BackKind> = {
  carpet: 'loom',
  tailor: 'sew',
  cloth: 'sew',
  stoves: 'tin',
  grocer: 'store',
  spice: 'store',
  plastic: 'store',
  pots: 'store',
  hardware: 'store',
};
/** Depth of the shop itself, thickness of the wall behind it and of the outer wall, height of the doorway. */
export const SHOP = 4,
  WALL = 0.25,
  OUT = 0.35,
  DOOR = 2.02;
export const Z0 = -SHOP - WALL,
  rear = (u: Unit) => -u.d + OUT,
  high = (u: Unit) => u.h1 - 0.62;
/** Chooses the shops with a room behind them: deep enough, level ground, spread along the street, every kind in turn. */
export function backRooms(T: Town, L0: Unit[]) {
  const ok = L0.filter((u) => {
      if (!u.open || u.lite || !KIND[u.trade] || u.d < 7.7) return false;
      let y = -1e9;
      for (let i = 0; i <= 4; i++)
        for (let j = 0; j <= 5; j++) {
          const a = (u.w * i) / 4,
            b = -SHOP - ((u.d - SHOP) * j) / 5;
          y = Math.max(y, T.height(u.x + u.ax * a - u.az * b, u.z + u.az * a + u.ax * b));
        }
      return y < u.fy - 0.04;
    }).sort((a, b) => a.s - b.s),
    got: Unit[] = [],
    n: Record<BackKind, number> = { loom: 0, sew: 0, tin: 0, store: 0 },
    most: Record<BackKind, number> = { loom: 3, sew: 4, tin: 3, store: 5 };
  for (const gap of [70, 40, 22])
    for (const u of ok) {
      const k = KIND[u.trade];
      if (u.back || n[k] >= most[k] || got.some((q) => Math.hypot(q.x - u.x, q.z - u.z) < gap * (KIND[q.trade] === k ? 1.6 : 1))) continue;
      const left = u.trade === 'grocer' || u.trade === 'spice';
      u.back = left ? { k, x0: 0.46, x1: 1.36 } : { k, x0: u.w - 1.36, x1: u.w - 0.46 };
      n[k]++;
      got.push(u);
    }
  T.out.stats.backs = got.length;
}
/** Solid walls, floor, furniture, lamps and the places of people. */
export function backSolids(T: Town, u: Unit) {
  const b = u.back!,
    w = u.w,
    y = u.fy,
    z1 = rear(u),
    top = u.fy + u.h1,
    B = (x0: number, z: number, x1: number, zz: number, lo = 0, hi = u.h1) => T.fbox(u, x0, y + lo, z, x1, y + hi, zz);
  B(0, Z0, b.x0, -SHOP);
  B(b.x1, Z0, w, -SHOP);
  B(b.x0, Z0, b.x1, -SHOP, DOOR);
  B(0, -u.d, 0.16, -SHOP);
  B(w - 0.16, -u.d, w, -SHOP);
  B(0, -u.d, w, z1);
  T.fbox(u, 0, top - 0.6, -u.d, w, u.top - 0.3, -SHOP);
  const at = (a: number, c: number): [number, number] => [u.x + u.ax * a - u.az * c, u.z + u.az * a + u.ax * c];
  {
    const [x, z] = at(w / 2, (-u.d - SHOP) / 2);
    T.floor(x, z, u.ax, u.az, w / 2, (u.d - SHOP) / 2, y);
  }
  const cz = (Z0 + z1) / 2,
    group = `back_${b.k}_${Math.round(u.x)}`,
    yaw = Math.atan2(-u.az, u.ax),
    S = (kind: string, a: number, c: number, turn: number, up: number) => {
      const [x, z] = at(a, c);
      T.out.seats.push([group, kind, x, y + up, z, yaw + turn]);
    };
  {
    const [x, z] = at(w / 2, cz);
    T.out.soft.push(T.out.rooms.length);
    T.out.rooms.push(x, y + high(u) - 0.6, z);
    T.out.lamps.push(x, y + high(u) - 0.6, z);
    const [px, pz] = at((b.x0 + b.x1) / 2, Z0 - 0.7);
    T.out.anchors.push([group, px, pz, yaw, y]);
  }
  hallOf(T, u, 'shop', group, y, high(u), 0.2, z1, w - 0.2, Z0, (b.x0 + b.x1) / 2, Z0, b.k === 'store' && deep(u) > 4 ? [w - 0.7, 0.45, z1 + 1.9] : null);
  if (b.k === 'loom') {
    const c = loomZ(u);
    B(0.42, c - 1.25, 0.8, c + 1.25, 0, 2.1);
    B(1.12, c - 0.95, 1.42, c + 0.95, 0, 0.42);
    S('weave', 1.27, c - 0.5, -Math.PI / 2, 0.42);
    S('weave', 1.27, c + 0.5, -Math.PI / 2, 0.42);
  } else if (b.k === 'sew') {
    const [a, c] = tableZ(u);
    B(0.2, a, 0.86, c, 0, 0.76);
    for (const z of machines(u)) {
      B(1.05, z - 0.18, 1.41, z + 0.18, 0, 0.45);
      S('sew', 1.23, z, -Math.PI / 2, 0.45);
    }
    if (deep(u) > 3.6) B(w - 1.2, z1 + 1.3, w - 0.2, z1 + 2.8, 0, 0.8);
  } else if (b.k === 'tin') {
    const x = w / 2 - 0.1,
      z = tinZ(u);
    B(x - 0.2, z + 0.4, x + 0.2, z + 0.7, 0, 0.72);
    B(0.2, z1, w - 0.2, z1 + 0.55, 0, 1.5);
    S('tin', x, z, 0, 0.23);
  } else {
    const a = piles(u) * 0.62 + 0.35;
    b.x0 < 1 ? B(w - 0.86, Z0 - a, w - 0.2, Z0 - 0.35, 0, 1.6) : B(0.2, Z0 - a, 0.86, Z0 - 0.35, 0, 1.6);
    B(0.2, z1 + 0.04, w - 0.2, z1 + 0.78, 0, 0.13);
    if (deep(u) > 4) B(w - 0.92, z1 + 1.68, w - 0.48, z1 + 2.1, 0, 1);
    S('guest', w * 0.3, z1 + 0.5, 0, 0.13);
    S('guest', w * 0.3 + 0.95, z1 + 0.5, 0, 0.13);
  }
}
/** How many piles of goods stand along the wall of a store. */
export const piles = (u: Unit) => Math.max(2, Math.floor((deep(u) - 2.6) / 0.62));
export const deep = (u: Unit) => Z0 - rear(u),
  loomZ = (u: Unit) => Math.max(rear(u) + 1.45, (Z0 + rear(u)) / 2 - 0.2),
  tinZ = (u: Unit) => Math.max(rear(u) + 1.15, (Z0 + rear(u)) / 2 - 0.45);
export const tableZ = (u: Unit): [number, number] => [rear(u) + 0.5, Math.min(rear(u) + 3.6, Z0 - 0.4)],
  machines = (u: Unit) => {
    const [a, c] = tableZ(u);
    return [a + 0.6, c - 0.7];
  };
