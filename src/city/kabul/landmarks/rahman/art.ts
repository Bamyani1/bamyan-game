/** The pictures on Abdul Rahman mosque, painted by rule, in the order of ART. No letters: where the real walls carry words, stars stand here. */
import type { Kit } from '../khishti/look';
import { dice, fill, rect, S, slabs, star, type Pen } from '../khishti/art';
/** TILE, STONE and WINDOW have the numbers that the kit in ../khishti/mesh.ts expects. */
export const ART = { TILE: 0, FRIEZE: 1, DOME: 2, ROSE: 3, MARBLE: 4, SLABS: 5, LANE: 6, LEAF: 7, SHEET: 8, STONE: 9, WINDOW: 10, PANES: 11, STARS: 12 };
/** Metres of wall under each. */
export const METRES = [3.6, 1.68, 6, 3.2, 1.6, 4.8, 4, 1.6, 4, 2, 2.3, 1.4, 1];
export const KIT: Kit = { name: 'rahman', rough: [0.66, 0.75, 0.5, 0.66, 0.4, 0.72, 0.9, 0.95, 0.75, 0.85, 0.4, 0.4, 0.7], glass: [ART.WINDOW, ART.PANES], smooth: ART.DOME };
const specks = (g: Pen, seed: number, n: number, light: number, dark: number, a: number, big: number) => {
  const q = dice(seed);
  g.globalAlpha = a;
  for (let i = 0; i < n; i++) rect(g, q() < 0.5 ? light : dark, q() * S, q() * S, 1 + q() * big, 1 + q() * big * 0.7);
  g.globalAlpha = 1;
};
/** Takes half of the difference out of the stones: here they are cut alike. */
const even = (g: Pen, c: number) => {
  g.globalAlpha = 0.5;
  rect(g, c, 0, 0, S, S);
  g.globalAlpha = 1;
};
const bars = (g: Pen, c: string, l: [number, ...number[]][]) => {
  g.strokeStyle = c;
  for (const [w, ...p] of l) {
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  }
};
const glass = (g: Pen, seed: number, n: number) => {
  const q = dice(seed);
  fill(g, 0x20262a);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) rect(g, 0x2f3a40, (i * S) / n, (j * S) / n, S / n, S / n, 0.65 + q() * 0.7);
};
export const PAINT: ((g: Pen) => void)[] = [
  /* peach stone in squares */ (g) => {
    slabs(g, 5, 6, 6, [0xceab8e, 0xcba88b, 0xd0ae91, 0xc9a688], 0xab8970, 3, 0);
    even(g, 0xceab8e);
    specks(g, 6, 900, 0xe5cdb4, 0x826551, 0.08, 12);
  },
  /* squares cut into rose stone, four to a row */ (g) => {
    fill(g, 0xb38970);
    specks(g, 7, 800, 0xd2ae96, 0x815f51, 0.09, 12);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const x = i * 128,
          y = j * 128;
        rect(g, 0xcfa98f, x + 26, y + 26, 76, 76);
        rect(g, 0x916c5a, x + 34, y + 30, 64, 64);
        rect(g, 0x4e392e, x + 40, y + 36, 50, 50);
        rect(g, 0x9b7764, x + 52, y + 100, 24, 4);
        for (const [a, b] of [[0, 0], [128, 0], [0, 128], [128, 128]]) star(g, x + a, y + b, 17, 4, 0.45, 0x9d7765);
      }
  },
  /* glazed tiles of the dome, row over row */ (g) => {
    const q = dice(15),
      n = 24,
      w = S / n;
    fill(g, 0x825c4b);
    for (let j = 0; j < n; j++)
      for (let i = 0; i <= n; i++) {
        const k = 0.9 + 0.16 * dice(j * 57 + (i % n) * 13 + 3)();
        rect(g, 0xae7655, (i - (j % 2) / 2) * w + 0.8, j * w + 0.8, w - 1.6, w - 1.6, k);
      }
    g.globalAlpha = 0.06;
    for (let i = 0; i < 60; i++) rect(g, q() < 0.5 ? 0xf7f7f7 : 0x48352d, q() * 470, q() * 440, 4 + q() * 30, 10 + q() * 60);
    g.globalAlpha = 1;
  },
  /* rose stone in large slabs */ (g) => {
    slabs(g, 11, 4, 5, [0xb78c73, 0xb38970, 0xba9077, 0xb2866e], 0x95715d, 3, 0);
    even(g, 0xb78c73);
    specks(g, 12, 900, 0xd4b198, 0x765848, 0.08, 10);
  },
  /* white marble with grey veins */ (g) => {
    const q = dice(19);
    fill(g, 0xe0d8c8);
    specks(g, 20, 400, 0xf4f2ec, 0xb4b0a8, 0.12, 60);
    g.globalAlpha = 0.35;
    for (let i = 0; i < 26; i++) {
      let x = q() * S,
        y = q() * S;
      const l: [number, ...number[]] = [1 + q() * 3, x, y];
      for (let k = 0; k < 7; k++) l.push((x += (q() - 0.35) * 60), (y += (q() - 0.2) * 70));
      bars(g, q() < 0.7 ? '#8f8c86' : '#b59a80', [l]);
    }
    g.globalAlpha = 1;
  },
  /* pale paving */ (g) => {
    slabs(g, 23, 8, 8, [0xd6d1ca, 0xcec8c1, 0xdcd7d1, 0xc9c3bb], 0x9d968e, 3, 0.5);
    specks(g, 24, 1300, 0xdcd2c8, 0x6d6158, 0.11, 6);
  },
  /* concrete */ (g) => {
    slabs(g, 7, 4, 4, [0xb4afa4, 0xaca79c, 0xbab5ab], 0x8b867b, 3, 0);
    specks(g, 8, 1500, 0xd8d4ca, 0x6d675c, 0.12, 5);
  },
  /* leaves of a clipped bush */ (g) => {
    const q = dice(27);
    fill(g, 0x26331a);
    for (let i = 0; i < 2600; i++) {
      const a = q() * 3.2,
        x = q() * S,
        y = q() * S,
        c = [0x4a5f2c, 0x3b5024, 0x5d7234, 0x6f8240, 0x33451f][(q() * 5) | 0];
      g.fillStyle = `#${c.toString(16).padStart(6, '0')}`;
      for (const [e, f] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
        if (x + e < -14 || x + e > S + 14 || y + f < -14 || y + f > S + 14) continue;
        g.beginPath();
        g.ellipse(x + e, y + f, 9, 4, a, 0, 7);
        g.fill();
      }
    }
  },
  /* grey roof, sheets of felt */ (g) => {
    const q = dice(9);
    for (let i = 0; i < 4; i++) {
      rect(g, 0xa3abab, i * 128, 0, 128, S, 0.94 + q() * 0.1);
      rect(g, 0x858d8e, i * 128, 0, 5, S);
    }
    specks(g, 10, 700, 0xc9cfcf, 0x6a6f6e, 0.1, 40);
  },
  /* plain, for a colour */ (g) => {
    fill(g, 0xf1f1f1);
    specks(g, 4, 1400, 0xffffff, 0x4a4238, 0.09, 7);
  },
  /* tall pointed window, bronze frames */ (g) => {
    glass(g, 12, 4);
    bars(g, '#8a6a48', [
      [26, 10, S, 10, 0],
      [26, 502, S, 502, 0],
      [24, 0, 500, S, 500],
      [18, 0, 330, S, 330],
      [18, 0, 180, S, 180],
      [16, 172, S, 172, 60],
      [16, 340, S, 340, 60],
      [9, 256, 500, 256, 0],
    ]);
  },
  /* window with straight head: four panes over two */ (g) => {
    glass(g, 14, 3);
    bars(g, '#8a6a48', [
      [30, 0, 8, S, 8],
      [30, 0, 504, S, 504],
      [30, 8, 0, 8, S],
      [30, 504, 0, 504, S],
      [18, 0, 160, S, 160],
      [18, 256, 0, 256, S],
      [9, 128, 160, 128, S],
      [9, 384, 160, 384, S],
    ]);
  },
  /* a star cut into the stone */ (g) => {
    fill(g, 0xbf977e);
    star(g, 256, 256, 236, 8, 0.72, 0x8f6a58);
    star(g, 256, 256, 210, 8, 0.72, 0xc69f87);
    star(g, 256, 256, 150, 8, 0.6, 0x8f6a58);
    star(g, 256, 256, 122, 8, 0.6, 0xcda890);
    star(g, 256, 256, 60, 8, 0.6, 0x805c4c);
  },
];
