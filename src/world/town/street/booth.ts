/** A market booth on open ground: four poles, a roof of cloth or tin, cloth on three sides, a table of goods and more on a line behind the seller. Drawn from afar too: a row of them is what one sees of the market across the field. */
import type { Misc } from '../layout';
import { hex, L, pick, rng, type MB, type RGB } from '../mb';
import { bulb } from '../shop';
import { counterful, onHooks } from './sarai_ware';
/** More than half of them pale on the satellite picture of 2022, the others red, blue, yellow and green. */
const ROOFS: RGB[] = [0xd4cfc0, 0xc6c1b2, 0xb8b4a8, 0xdcd6c6, 0xbfc4c4, 0xa83c34, 0xb5483c, 0x3f6797, 0x5b86ad, 0xc9a13c, 0x4c7a5c].map(hex),
  SIDES: RGB[] = [0xb9b2a0, 0xa39a86, 0xc9c1ae, 0x8c3a34, 0x46608c, 0x5d7f6c, 0x8f8a7c].map(hex),
  GOODS = ['cloth', 'cloth', 'socks', 'cloth', 'hats', 'house', 'house', 'tools', 'cosmetics', 'yarn'];
type V3 = [number, number, number];
/** x runs along the row, customers stand at +z. */
export function booth(m: MB, o: Misc, lod: number) {
  const r = rng((o.s * 9.1 + 0.37) % 1),
    a = 1.62 + r() * 0.16,
    front = 1.15 + r() * 0.4,
    back = -1.7,
    hi = 2.3 + r() * 0.35,
    lo = hi - 0.25 - r() * 0.2,
    tin = r() < 0.22,
    roof = tin ? ([178, 176, 170] as RGB) : pick(r, ROOFS),
    side = pick(r, SIDES),
    h = (z: number) => lo + ((z - back) / (front - back)) * (hi - lo),
    quad = (A: V3, B: V3, C: V3, D: V3) => m.tq(...A, ...B, ...C, ...D),
    both = (A: V3, B: V3, C: V3, D: V3) => (quad(A, B, C, D), quad(B, A, D, C));
  m.yawFrame(o.x, o.y, o.z, o.yaw);
  m.cast = 2;
  const layer = tin ? L.CORR : L.CLOTH,
    n = lod || tin ? 1 : 4,
    k = lod || tin ? 1 : 3,
    at = (i: number, j: number, under = 0): V3 => {
      const u = i / n,
        v = j / k,
        z = back - 0.12 + (front + 0.3 - back) * v;
      return [-a - 0.12 + (2 * a + 0.24) * u, h(z) + 0.04 - under - (n > 1 ? 0.15 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2) : 0), z];
    };
  m.mat(layer, roof);
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) quad(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j));
  if (lod < 2) {
    m.mat(layer, roof, 0.6);
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) quad(at(i, j, 0.02), at(i + 1, j, 0.02), at(i + 1, j + 1, 0.02), at(i, j + 1, 0.02));
    m.mat(L.WOOD, [196, 178, 150]);
    for (const x of [-a, a]) for (const z of [back, front]) m.rod(x, -0.2, z, x, h(z) + 0.05, z, 0.032, lod ? 3 : 5);
    if (!lod) for (const z of [back, front]) m.rod(-a, h(z), z, a, h(z), z, 0.022, 4);
  }
  /* cloth behind, on most of them at the sides too; a hanging edge over the customers */ m.mat(L.CLOTH, side, 0.92);
  const wall = lod > 1 ? quad : both;
  wall([a, 0.05, back], [-a, 0.05, back], [-a, h(back), back], [a, h(back), back]);
  for (const s of [-1, 1])
    if (r() < 0.72) {
      const low = 0.05 + (r() < 0.3 ? 0.8 : 0),
        q: [V3, V3, V3, V3] = [[s * a, low, back], [s * a, low, 0.35], [s * a, h(0.35), 0.35], [s * a, h(back), back]];
      wall(...(s < 0 ? q : ([q[1], q[0], q[3], q[2]] as typeof q)));
    }
  if (!tin) {
    m.mat(L.CLOTH, r() < 0.5 ? roof : side, 0.95);
    const z = front + 0.18;
    wall([-a - 0.1, h(z) - 0.24, z], [a + 0.1, h(z) - 0.24, z], [a + 0.1, h(z) + 0.02, z], [-a - 0.1, h(z) + 0.02, z]);
  }
  const w = 1.32,
    d = 0.42,
    y = 0.8;
  m.cast = lod ? 0 : 1;
  m.mat(L.CLOTH, pick(r, SIDES), 0.85).box(-w, 0.03, -d, w, y, d, 1 | 2 | 16 | 32);
  m.mat(L.PLANKS, [186, 164, 134]).box(-w - 0.03, y - 0.02, -d - 0.03, w + 0.03, y + 0.01, d + 0.03, 4);
  const from = m.vn,
    goods = pick(r, GOODS);
  if (lod) {
    m.mat(L.CLOTH, pick(r, ROOFS), 0.85).box(-w + 0.07, y, -d + 0.06, w - 0.07, y + 0.14 + r() * 0.12, d - 0.06, 1 | 2 | 4 | 16 | 32);
  } else {
    m.push().move(0, 0, d + 0.02);
    counterful(m, goods, -w + 0.05, w - 0.05, y + 0.012, 0.8, r);
    m.pop();
    onHooks(m, goods === 'house' || goods === 'tools' ? goods : 'cloth', -a + 0.15, a - 0.15, 1.95, back + 0.06, r);
    m.mat(L.BOXES, [220, 200, 170]);
    for (const x of [-a + 0.1, a - 0.6]) if (r() < 0.6) m.ubox(x, 0, -1.5, x + 0.5, 0.36, -1.1, 63);
    bulb(m, 0, 1.72, 0.1, h(0.1) - 1.76);
  }
  if (o.pack) m.owned(from, o.pack);
}
