/** The pictures on the mausoleum and in the park, painted by rule, in the order of ART. No letters. */
import type { Kit } from '../khishti/look';
import { dice, fill, rect, rgb, S, slabs, star, type Pen } from '../khishti/art';
/** STONE and WINDOW have the numbers that the kit in ../khishti/mesh.ts expects. */
export const ART = { WHITE: 0, RED: 1, BRICK: 2, TIN: 3, DOOR: 4, SLABS: 5, GRILLE: 6, LEAF: 7, BLOOM: 8, STONE: 9, WINDOW: 10, PANES: 11, WATER: 12, PAVERS: 13 };
/** Metres of wall under each. */
export const METRES = [3, 3, 1.2, 2, 2.5, 4.8, 1.2, 1.6, 1.2, 2, 2.3, 1.2, 6, 2.4];
export const KIT: Kit = { name: 'zarnegar', rough: [0.9, 0.88, 0.85, 0.5, 0.6, 0.8, 0.6, 0.95, 0.9, 0.85, 0.4, 0.4, 0.12, 0.92], glass: [ART.WINDOW, ART.PANES], smooth: ART.WATER, grime: [ART.WHITE, ART.STONE] };
const specks = (g: Pen, seed: number, n: number, light: number, dark: number, a: number, big: number) => {
  const q = dice(seed);
  g.globalAlpha = a;
  for (let i = 0; i < n; i++) rect(g, q() < 0.5 ? light : dark, q() * S, q() * S, 1 + q() * big, 1 + q() * big * 0.7);
  g.globalAlpha = 1;
};
/** Rain marks under ledges and worn patches. */
const worn = (g: Pen, seed: number, c: number, a: number) => {
  const q = dice(seed);
  g.globalAlpha = a;
  for (let i = 0; i < 50; i++) rect(g, c, q() * S, q() * S, 2 + q() * 9, 30 + q() * 120);
  g.globalAlpha = 1;
};
/** Rows of bricks that show through paint. */
const courses = (g: Pen, seed: number, n: number, joint: number, a: number) => {
  const q = dice(seed),
    h = S / n;
  for (let j = 0; j < n; j++) {
    g.globalAlpha = a * (0.55 + q() * 0.45);
    rect(g, joint, 0, j * h, S, 2.4);
    g.globalAlpha = a * 0.45;
    for (let i = 0; i < 12; i++) if (q() < 0.8) rect(g, joint, (i + (j % 2) / 2) * (S / 12), j * h, 2, h);
  }
  g.globalAlpha = 1;
};
const line = (g: Pen, c: number, w: number, ...p: number[]) => {
  g.strokeStyle = rgb(c);
  g.lineWidth = w;
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
};
const glass = (g: Pen, seed: number, n: number) => {
  const q = dice(seed);
  fill(g, 0x23292c);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) rect(g, 0x39444a, (i * S) / n, (j * S) / n, S / n, S / n, 0.65 + q() * 0.7);
};
/** Two leaves with small panes under a fan of bars. */
const leaves = (g: Pen, seed: number, wood: number, dark: number, bars: number) => {
  glass(g, seed, 6);
  for (const x of [8, 504]) line(g, wood, 34, x, S, x, 160);
  line(g, wood, 30, 0, 208, S, 208);
  for (const x of [166, 256, 346]) line(g, x === 256 ? dark : wood, x === 256 ? 6 : 20, x, S, x, 208);
  for (const x of [232, 280]) line(g, wood, 34, x, S, x, 208);
  for (let i = 1; i < bars; i++) line(g, wood, 12, 0, 208 + (i * 250) / bars, S, 208 + (i * 250) / bars);
  rect(g, wood, 0, 440, S, 72, 0.92);
  for (const x of [30, 186, 290, 372]) rect(g, dark, x, 456, x === 186 || x === 290 ? 40 : 110, 40);
  for (let i = 1; i < 7; i++) {
    const a = (i / 7) * Math.PI;
    line(g, wood, 12, 256 - Math.cos(a) * 56, 208 - Math.sin(a) * 44, 256 - Math.cos(a) * 300, 208 - Math.sin(a) * 250);
  }
  g.fillStyle = rgb(wood);
  g.beginPath();
  g.ellipse(256, 208, 58, 46, 0, Math.PI, 0);
  g.fill();
  g.lineWidth = 30;
  g.strokeStyle = rgb(wood);
  g.beginPath();
  g.ellipse(256, 208, 250, 202, 0, Math.PI, 0);
  g.stroke();
};
export const PAINT: ((g: Pen) => void)[] = [
  /* white limewash, uneven */ (g) => {
    fill(g, 0xe2dfd3);
    courses(g, 41, 36, 0xc9c5b6, 0.32);
    specks(g, 3, 1200, 0xefeee8, 0xa9a597, 0.09, 22);
    worn(g, 4, 0x8d897b, 0.05);
  },
  /* brick-red paint on plaster */ (g) => {
    fill(g, 0x955853);
    courses(g, 42, 36, 0x66403b, 0.6);
    specks(g, 5, 1200, 0xab7069, 0x6e3e3a, 0.1, 20);
    worn(g, 6, 0x583431, 0.08);
  },
  /* small red bricks in thin rows */ (g) => {
    const q = dice(8),
      n = 20,
      h = S / n;
    fill(g, 0x6c3d39);
    for (let j = 0; j < n; j++) for (let i = -1; i < 6; i++) rect(g, 0x955a54, (i + (j % 2) / 2) * 85.3 + 1, j * h + 3, 83.3, h - 5, 0.88 + q() * 0.2);
    specks(g, 9, 600, 0xb08178, 0x563330, 0.1, 10);
  },
  /* sheet metal with standing seams */ (g) => {
    const q = dice(9);
    for (let i = 0; i < 4; i++) {
      rect(g, 0xe2dfdb, i * 128, 0, 128, S, 0.94 + q() * 0.08);
      rect(g, 0xffffff, i * 128, 0, 6, S);
      rect(g, 0x8f8b86, i * 128 + 6, 0, 6, S);
    }
    rect(g, 0xa9a5a0, 0, 250, S, 4);
    worn(g, 10, 0x6e5a4c, 0.08);
  },
  /* brown wooden doors with panes */ (g) => leaves(g, 12, 0x7d5334, 0x4e321f, 4),
  /* concrete slabs */ (g) => {
    slabs(g, 23, 6, 6, [0xb9b4aa, 0xb1aca2, 0xc0bbb1, 0xaba69c], 0x7f7a70, 4, 0);
    specks(g, 24, 1500, 0xd0cbc1, 0x5f5a50, 0.12, 7);
    worn(g, 25, 0x6a6356, 0.06);
  },
  /* iron bars before a dark room */ (g) => {
    fill(g, 0x1b1a19);
    specks(g, 26, 300, 0x33302d, 0x0c0b0b, 0.2, 40);
    for (let i = 0; i < 8; i++) {
      rect(g, 0x5d5f60, i * 64 + 26, 0, 12, S);
      rect(g, 0x8a8d8e, i * 64 + 28, 0, 3, S);
    }
    for (const y of [60, 250, 440]) rect(g, 0x5d5f60, 0, y, S, 16);
    for (let i = 0; i < 8; i++) star(g, i * 64 + 64, 160, 22, 4, 0.4, 0x5d5f60);
  },
  /* clipped leaves */ (g) => {
    const q = dice(31);
    fill(g, 0x28361f);
    for (let i = 0; i < 2600; i++) {
      const k = 0.6 + q() * 0.7;
      g.fillStyle = rgb(q() < 0.8 ? 0x4b6233 : 0x6d7f45, k);
      g.beginPath();
      g.ellipse(q() * S, q() * S, 5 + q() * 6, 3 + q() * 3, q() * 3.1, 0, 7);
      g.fill();
    }
  },
  /* a bed of flowers among leaves */ (g) => {
    const q = dice(33);
    fill(g, 0x2c3a22);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = rgb(0x4f6a38, 0.6 + q() * 0.7);
      g.beginPath();
      g.ellipse(q() * S, q() * S, 6 + q() * 6, 3 + q() * 3, q() * 3.1, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 330; i++) {
      const c = [0xb0353c, 0xc94a55, 0xd9d3c8, 0xc98a35][(q() * 4) | 0],
        x = q() * S,
        y = q() * S,
        r = 6 + q() * 8;
      star(g, x, y, r, 6, 0.6, c);
      star(g, x, y, r * 0.3, 5, 0.6, 0xc9a040);
    }
  },
  /* plain stone */ (g) => {
    fill(g, 0xf1f1f1);
    specks(g, 14, 1400, 0xffffff, 0x4a4238, 0.09, 7);
  },
  /* pale window with small panes and rays in its arch */ (g) => leaves(g, 16, 0xaeb0ac, 0x6d706d, 5),
  /* a small square window */ (g) => {
    glass(g, 18, 4);
    for (const p of [9, 256, 503]) {
      line(g, 0xb4b5b0, p === 256 ? 16 : 26, p, 0, p, S);
      line(g, 0xb4b5b0, p === 256 ? 16 : 26, 0, p, S, p);
    }
  },
  /* still water, green with depth */ (g) => {
    fill(g, 0x4d6058);
    specks(g, 36, 260, 0x6a7f76, 0x3a4a43, 0.12, 60);
    specks(g, 37, 60, 0x8a7a45, 0x6d6a3c, 0.6, 7);
  },
  /* small worn paving stones, dust in and over the joints */ (g) => {
    slabs(g, 51, 8, 12, [0xb3ab9b, 0xa9a192, 0xbab2a3, 0xa39a89], 0x857b69, 5, 0.5);
    specks(g, 52, 2200, 0xc9bfa9, 0x6f6554, 0.14, 9);
    const q = dice(53);
    for (let i = 0; i < 60; i++) {
      g.globalAlpha = 0.16;
      g.fillStyle = rgb(0xa8997c);
      g.beginPath();
      g.ellipse(q() * S, q() * S, 14 + q() * 46, 8 + q() * 26, q() * 3.1, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  },
];
