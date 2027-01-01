/** The column on its steps, the wheel of beds, the white squares and the terrace: plan.ts. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { HUE, Mesh, prism, type Built, type Lod, type P } from '../../../brick/mesh';
import { Frame, lamp, rim, ring } from '../kit';
import { AT, EAST, HEIGHT, R, SIZE, TERRACE, WEST, Y } from './plan';
export const BLOCKS = ['column', 'place', 'terrace'] as const;
export const MID: P = [5010, 280];
export const GROUND = Y.lawn;
const q = Math.PI / 2,
  y = Y.paved;
function column(m: Mesh) {
  const n = [48, 28, 18, 10][m.lod],
    F = new Frame(AT, Math.PI / 4);
  /* three round steps, a square foot with sunk panels, the shaft in drums, a belt of leaves, a gilded ball */
  lathe(m, AT, y, [[3.9, -0.3], [3.9, 0.17], [3.4, 0.17], [3.4, 0.34], [2.9, 0.34], [2.9, 0.51], [0, 0.51]], 'marble', n);
  const box = (h: number, y0: number, y1: number, s: 'marble' | 'block' | 'white' = 'marble', holes = false) =>
    prism(m, F.box(-h, h, -h, h), { y0: y + y0, roof: y + y1, skin: s, roofSkin: s, foot: y, holes: (_, l) => (holes ? [{ a: l / 2, y: y + 1.25, w: l / 2 - 0.3, h: 1.05, deep: 0.06, back: 'block', shade: 1 }] : []) });
  box(1.55, 0.5, 0.78, 'block');
  box(1.4, 0.78, 0.95);
  box(1.25, 0.95, 2.55, 'marble', true);
  box(1.42, 2.55, 2.72);
  box(1.3, 2.72, 2.86, 'block');
  const k = [28, 18, 10, 6][m.lod],
    top = HEIGHT - 1.7,
    at = (h: number) => 0.68 - ((h - 3.3) / (top - 3.3)) * 0.14;
  lathe(m, AT, y, [[1, 2.86], [1, 3], [0.9, 3.08], [0.8, 3.2], [0.72, 3.3]], 'white', k);
  const cuts = m.lod > 1 ? [3.3, top] : [3.3, 4.7, 6.1, 7.5, 8.9, top];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]];
    lathe(m, AT, y, [[at(a), a], [at(b) - 0, b - 0.05], [at(b) - 0.025, b - 0.04], [at(b) - 0.025, b]], 'marble', k);
  }
  /* rings of light, so that it is seen at night */ const keep = m.seed;
  m.seed = HUE.white;
  for (const h of [3.42, 4.95, 9.15]) lathe(m, AT, y, [[at(h), h - 0.05], [at(h) + 0.07, h], [at(h) + 0.07, h + 0.05], [at(h), h + 0.1]], 'glow', k);
  m.seed = keep;
  if (m.lod < 2) for (const h of [4.7, 8.9]) lathe(m, AT, y, [[at(h), h - 0.1], [at(h) + 0.05, h - 0.06], [at(h) + 0.05, h + 0.06], [at(h), h + 0.1]], 'gold', k);
  lathe(m, AT, y, [[0.54, top], [0.62, top + 0.06], [0.62, top + 0.16], [0.56, top + 0.2], [0.7, top + 0.62], [0.86, top + 0.72]], 'white', k);
  box(0.84, top + 0.72, top + 0.9, 'white');
  m.flat(F.box(-0.84, 0.84, -0.84, 0.84), y + top + 0.72, 'white', 0.6, 0, true);
  lathe(m, AT, y, [[0.4, top + 0.9], [0.3, top + 1.05], [0.2, top + 1.12], [0.34, top + 1.26], [0.38, top + 1.4], [0.3, top + 1.55], [0.08, top + 1.66], [0.03, top + 2.1]], 'gold', k);
  /* lights that look up at it */ if (m.lod < 2)
    for (let i = 0; i < 4; i++) {
      const c = new Frame(AT, i * q).p(2.5, 0);
      lathe(m, c, y + 0.5, [[0.14, 0], [0.16, 0.2], [0, 0.22]], 'glow', 8);
    }
}
function place(m: Mesh) {
  const w = 1.55 / R.beds,
    o = Math.asin(w);
  ring(m, AT, R.beds + 0.3, 12.7, y, 'block');
  ring(m, AT, 12.7, 14.9, y, 'marble');
  ring(m, AT, 14.9, 15.2, y, 'block');
  ring(m, AT, 15.2, R.place, y, 'marble');
  rim(m, AT, R.place - 0.05, R.place, y - 0.5, y + 0.001, 'marble');
  /* the ways between the beds, and the middle */
  ring(m, AT, 3.8, 5, y, 'marble');
  const c = [5, 7, 9, R.beds + 0.3];
  for (let i = 0; i < 4; i++) {
    const F = new Frame(AT, i * q);
    for (let k = 0; k < 3; k++) m.flat(F.box(c[k] - (k ? 0 : 0.15), c[k + 1], -1.55, 1.55), y, k % 2 ? 'block' : 'marble');
    /* a bed: kerb, earth, clipped hedge round red flowers */
    const a = i * q + o * 1.35,
      b = (i + 1) * q - o * 1.35;
    ring(m, AT, 5, R.beds + 0.3, y - 0.004, 'marble', i * q, (i + 1) * q);
    rim(m, AT, R.beds - 0.05, R.beds + 0.25, y, y + 0.28, 'white', a, b);
    rim(m, AT, 5.05, 5.3, y, y + 0.28, 'white', a + 0.09, b - 0.09);
    for (const [e, s] of [[a, 1], [b, -1]] as const) {
      const d = new Frame(AT, 0),
        p = (r: number, t: number): P => {
          const g = e + (s * t) / r;
          return [d.at[0] + Math.sin(g) * r, d.at[1] + Math.cos(g) * r];
        };
      prism(m, [p(5.2, 0.25), p(5.2, 0), p(R.beds, 0), p(R.beds, 0.25)], { y0: y - 0.1, roof: y + 0.28, skin: 'white', roofSkin: 'white' });
    }
    ring(m, AT, 5.3, R.beds, y + 0.16, 'earth', a + 0.03, b - 0.03);
    /* near by the flowers are plants (index.ts) */ for (const [r0, r1, h, s] of [[R.beds - 0.75, R.beds - 0.2, 0.55, 'hedge'], [7.4, 8.2, 0.34, 'hedge'], [8.6, R.beds - 1, 0.3, 'maroon'], [5.6, 7, 0.3, 'maroon']] as const) if (s === 'hedge' || m.lod > 1) rim(m, AT, r0, r1, y + 0.1, y + h, s, a + 0.06 + (r0 < 6 ? 0.06 : 0), b - 0.06 - (r0 < 6 ? 0.06 : 0));
  }
  /* squares in the west and the east with bands of grey, and white parapets that swing out at their ends */
  for (const l of [WEST, EAST]) {
    m.flat(l, y - 0.008, 'marble');
    prism(m, l, { y0: y - 0.6, roof: y - 0.012, skin: 'marble', roofSkin: 'marble' });
  }
  for (const x of [4984, 4991, 4998, 5005]) m.flat([[x, 233], [x, 249.5], [x + 0.5, 249.5], [x + 0.5, 233]], y, 'block');
  for (const x of [5048, 5054]) m.flat([[x, 243], [x, 253], [x + 0.5, 253], [x + 0.5, 243]], y, 'block');
  const bow = (c: P, r: number, a0: number, a1: number) => {
    rim(m, c, r, r + 0.3, y - 0.3, y + 0.75, 'white', a0, a1);
    rim(m, c, r - 0.06, r + 0.36, y + 0.75, y + 0.87, 'marble', a0, a1);
    for (const a of [a0, a1]) {
      const p: P = [c[0] + Math.sin(a) * (r + 0.15), c[1] + Math.cos(a) * (r + 0.15)];
      prism(m, new Frame(p, 0).box(-0.32, 0.32, -0.32, 0.32), { y0: y - 0.3, roof: y + 1.1, skin: 'white', roofSkin: 'marble' });
      lathe(m, p, y + 1.1, [[0.12, 0], [0.24, 0.16], [0.24, 0.3], [0, 0.46]], 'gold', m.lod > 1 ? 5 : 12);
    }
  };
  bow([4990, 228], 5, -2.6 + q, -1.2 + q * 0.6);
  bow([4990.5, 258.5], 7.5, -q * 1.9, -q * 1.1);
  bow([5060, 232], 8, -0.9, 0.35);
  bow([5053, 262.5], 5.2, q * 1.2, q * 2.4);
  /* posts with gilded balls all round; the chains between them are wires (index.ts) */
  for (const p of POSTS()) {
    lathe(m, p, y, [[0.16, 0], [0.16, 0.12], [0.1, 0.18], [0.1, 0.72], [0.15, 0.78], [0.15, 0.84]], 'white', m.lod ? 6 : 12);
    if (m.lod < 2) lathe(m, p, y + 0.84, [[0.05, 0], [0.12, 0.07], [0.12, 0.17], [0, 0.25]], 'gold', m.lod ? 6 : 12);
  }
  for (const a of [0.45, 1.1, 2.04, 2.69, -0.45, -1.1, -2.04, -2.69]) lamp(m, [AT[0] + Math.sin(a) * 17.2, AT[1] + Math.cos(a) * 17.2], y - 0.1, 3.8);
}
/** Where posts stand: not where one walks in from the squares or the way south. */
export const POSTS = (): P[] => {
  const l: P[] = [];
  for (let i = 0; i < 48; i++) {
    const a = ((i + 0.5) / 48) * Math.PI * 2;
    if (Math.abs(Math.cos(a)) < 0.42 || Math.abs(a - 5.72) < 0.2) continue;
    l.push([AT[0] + Math.sin(a) * 15.55, AT[1] + Math.cos(a) * 15.55]);
  }
  return l;
};
function terrace(m: Mesh) {
  const f = TERRACE,
    { long: L, half: h, mid } = SIZE,
    t = Y.terrace,
    low = Y.lawn - 0.5;
  /* warm paving in the middle with white bands, two broad white steps down on all sides */
  const body = (u0: number, u1: number, v: number, top: number, skin: 'marble' | 'sand') => prism(m, f.box(u0, u1, -v, v), { y0: low, roof: top, skin: 'marble', roofSkin: skin, foot: 0 });
  body(-0.4, L, h, t - 0.36, 'marble');
  body(0.8, L - 1.6, h - 2, t - 0.18, 'marble');
  body(2, L - 3.2, mid, t, 'sand');
  m.flat(f.box(-7.5, 0, -6.2, 6.2), t - 0.36, 'marble');
  prism(m, f.box(-7.5, 0, -6.2, 6.2), { y0: low, roof: t - 0.37, skin: 'marble', roofSkin: 'marble', foot: 0 });
  for (let u = 2; u < L - 3.3 && m.lod < 3; u += 10.45) m.flat(f.box(u, u + 0.45, -mid, mid), t + 0.006, 'marble');
  if (m.lod < 3) for (const v of [-mid, mid - 0.45]) m.flat(f.box(2, L - 3.2, v, v + 0.45), t + 0.008, 'marble');
  for (let u = 7; u < L - 4; u += 10.45) for (const v of [-9.9, 9.9]) lamp(m, f.p(u, v), t - 0.36, 3.8);
  /* marble benches along both sides */ for (let u = 12.2; u < L - 6; u += 10.45)
    for (const v of [-mid - 1, mid + 1]) {
      const F = f.face(u - 1, v, u + 1, v);
      slab(m, F, 0, 2, t - 0.18 + 0.38, t - 0.18 + 0.47, -0.24, 0.24, 'white');
      for (const a of [0.25, 1.55]) slab(m, F, a, a + 0.2, t - 0.25, t + 0.2, -0.18, 0.18, 'block');
    }
  /* two bowls of flowers where the steps begin */ for (const v of [-5.2, 5.2]) {
    const p = f.p(-5.5, v);
    lathe(m, p, t - 0.36, [[0.4, 0], [0.4, 0.12], [0.2, 0.2], [0.2, 0.45], [0.75, 0.8], [0.8, 0.92], [0.7, 0.92], [0.5, 0.8]], 'white', [20, 12, 8, 5][m.lod]);
    if (m.lod < 3) lathe(m, p, t + 0.4, [[0.66, 0], [0.5, 0.28], [0, 0.4]], 'maroon', 9);
  }
}
const PARTS = { column, place, terrace };
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = 'white';
  PARTS[b](m);
  return m.data();
}
