/** The pictures on Id Gah mosque, painted by rule, in the order of ART. No letters: where the gate carried a banner in 2007, tendrils stand here. */
import type { Kit } from '../khishti/look';
import { dice, fill, rect, S, slabs, star, tendril, type Pen } from '../khishti/art';
/** STONE and PLASTER have the numbers that the kit in ../khishti/mesh.ts expects of its plain stone and its wall. */
export const ART = { PLASTER: 0, FRIEZE: 1, RELIEF: 2, SIGN: 3, SHEET: 4, SLABS: 5, RUBBLE: 6, TIN: 7, PATH: 8, STONE: 9, WINDOW: 10, LANTERN: 11 };
/** Metres of wall under each. */
export const METRES = [3, 0.62, 1.5, 3, 2, 3.2, 1.9, 6, 4, 2, 2.3, 1];
export const KIT: Kit = { name: 'idgah', rough: [0.88, 0.85, 0.88, 0.5, 0.55, 0.6, 0.9, 0.38, 0.9, 0.85, 0.5, 0.6], glass: [ART.WINDOW, ART.WINDOW], smooth: ART.TIN };
const specks = (g: Pen, seed: number, n: number, light: number, dark: number, a: number, big: number) => {
  const q = dice(seed);
  g.globalAlpha = a;
  for (let i = 0; i < n; i++) rect(g, q() < 0.5 ? light : dark, q() * S, q() * S, 1 + q() * big, 1 + q() * big * 0.7);
  g.globalAlpha = 1;
};
export const PAINT: ((g: Pen) => void)[] = [
  /* painted plaster */ (g) => {
    fill(g, 0xf0eeea);
    specks(g, 31, 900, 0xffffff, 0x9a8a70, 0.07, 26);
  },
  /* cornice: a row of leaves over a row of small blocks */ (g) => {
    fill(g, 0xd6d0c4);
    rect(g, 0x9c9282, 0, 210, S, 14);
    rect(g, 0xf6f3ec, 0, 224, S, 46);
    rect(g, 0xa89e8e, 0, 270, S, 12);
    for (let i = 0; i < 4; i++) {
      const x = i * 128;
      star(g, x + 64, 108, 74, 4, 0.5, 0xf6f3ec);
      star(g, x + 64, 108, 34, 4, 0.5, 0xb4aa98);
      for (const e of [0, 128]) star(g, x + e, 108, 40, 4, 0.45, 0xeae5da);
      for (const e of [0, 64]) {
        rect(g, 0x8d8372, x + e, 300, 64, 170);
        rect(g, 0xf4f0e8, x + e + 5, 300, 42, 150);
      }
    }
    rect(g, 0xf6f3ec, 0, 480, S, 32);
  },
  /* leaves in relief, one colour */ (g) => {
    fill(g, 0xcfc8ba);
    for (const [m, w] of [[128, 2], [384, 2], [256, 3]] as const) tendril(g, 0xa89d8a, 0xa89d8a, w, 100, m + 5, 12, 'x');
    for (const [m, w] of [[128, 2], [384, 2], [256, 3]] as const) tendril(g, 0xf4f0e6, 0xfbf8f0, w, 100, m, 9, 'x');
  },
  /* blue field of the gate */ (g) => {
    fill(g, 0x2c5a94);
    tendril(g, 0x47719f, 0x5a80a6, 4, 130, 256, 12, 'x');
    tendril(g, 0xa07f74, 0xb08e80, 2, 90, 256, 8, 'x');
    for (const y of [0, 482]) rect(g, 0xe2dccb, 0, y, S, 30);
    for (const y of [36, 468]) rect(g, 0x234a7c, 0, y, S, 8);
  },
  /* roof sheets */ (g) => {
    const q = dice(9);
    for (let i = 0; i < 4; i++) {
      rect(g, 0xc9ccca, i * 128, 0, 128, S, 0.94 + q() * 0.1);
      rect(g, 0xeef0ee, i * 128, 0, 6, S);
      rect(g, 0x8b9090, i * 128 + 6, 0, 5, S);
    }
    rect(g, 0x9a9e9c, 0, 250, S, 3);
  },
  /* pale slabs of the terrace */ (g) => slabs(g, 21, 8, 8, [0xd8d5cd, 0xcfccc3, 0xdedbd4, 0xc9c5bb], 0xaeaa9f, 2.5, 0),
  /* field stones in mortar */ (g) => {
    const q = dice(17);
    fill(g, 0x8d7d62);
    for (let j = 0; j < 11; j++)
      for (let i = 0; i < 9; i++) {
        const x = (i + 0.5 + (j % 2) / 2 + (q() - 0.5) * 0.5) * 56.9,
          y = (j + 0.5 + (q() - 0.5) * 0.4) * 46.5,
          c = [0xb7a683, 0x9c8a6c, 0xc6b594, 0x8d8069, 0xab946e][(q() * 5) | 0],
          a = q() * 3,
          rx = 17 + q() * 12,
          ry = 14 + q() * 8;
        for (const e of [-S, 0, S])
          for (const h of [-S, 0, S])
            for (const [k, o] of [[0x655741, 3], [c, 0]]) {
              g.fillStyle = `#${k.toString(16).padStart(6, '0')}`;
              g.beginPath();
              g.ellipse(x + e, y + h + o, rx, ry, a, 0, 7);
              g.fill();
            }
      }
    specks(g, 5, 700, 0xffffff, 0x2a251e, 0.1, 5);
  },
  /* bright tin on the dome, seams run up it */ (g) => {
    const q = dice(12);
    for (let i = 0; i < 4; i++) {
      rect(g, 0xc6d2da, i * 128, 0, 128, S, 0.95 + q() * 0.09);
      rect(g, 0xf2f7fa, i * 128, 0, 7, S);
      rect(g, 0x8397a4, i * 128 + 7, 0, 5, S);
    }
  },
  /* concrete paths */ (g) => {
    slabs(g, 7, 4, 4, [0xb4afa4, 0xaca79c, 0xbab5ab], 0x8b867b, 3, 0);
    specks(g, 8, 1500, 0xd8d4ca, 0x6d675c, 0.12, 5);
  },
  /* plain, for a colour */ (g) => {
    fill(g, 0xf1f1f1);
    specks(g, 4, 1400, 0xffffff, 0x4a4238, 0.09, 7);
  },
  /* door of green glass in white frames: a fan, three panes, four leaves, grey boards */ (g) => {
    const q = dice(12),
      high = 5.36,
      Y = (m: number) => S * (1 - m / high);
    fill(g, 0x1f4a40);
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.12;
      rect(g, q() < 0.5 ? 0x5d9a86 : 0x0c211c, q() * S - 60, q() * Y(1.05), 60 + q() * 150, 30 + q() * 90);
    }
    g.globalAlpha = 1;
    rect(g, 0xa9b0b4, 0, Y(1.05), S, S);
    g.strokeStyle = '#e4e7e6';
    const line = (w: number, ...p: number[]) => {
      g.lineWidth = w;
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    };
    for (const x of [64, 192, 320, 448]) rect(g, 0x858d92, x, Y(1.02), 3, S);
    for (const [y, w] of [[1.05, 11], [2.71, 11], [3.45, 12], [0.03, 12]]) line(w, 0, Y(y), S, Y(y));
    for (const x of [124, 256, 374]) line(x === 256 ? 13 : 11, x, S, x, Y(2.71));
    for (const x of [164, 350]) line(10, x, Y(2.71), x, Y(3.45));
    for (const [x, y] of [[256, 0], [118, 4.85], [394, 4.85], [22, 4.15], [490, 4.15]]) line(9, 256, Y(3.45), x, y ? Y(y) : 0);
    for (const x of [6, 506]) line(14, x, S, x, Y(3.4));
  },
  /* side of the small lantern on the dome: a pale arched panel with a small window between dark red posts */ (g) => {
    fill(g, 0x4e2a2a);
    const arch = (c: string, w: number, top: number, foot: number) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(256 - w, foot);
      g.lineTo(256 - w, top + w);
      g.arc(256, top + w, w, Math.PI, 0);
      g.lineTo(256 + w, foot);
      g.fill();
    };
    arch('#a9bccb', 165, 60, S);
    arch('#222c33', 48, 150, 290);
  },
];
