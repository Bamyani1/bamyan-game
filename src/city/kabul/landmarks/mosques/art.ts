/** Pictures shared by Khatam-un-Nabiyyin, Abul Fazl, Haji Yaqub and Wazir Akbar Khan mosques and the houses of Murad Khani, painted by rule in the order of ART. No letters: where real walls carry words, tendrils and stars stand here. */
import type { Kit } from '../khishti/look';
import { arch, dice, fill, rect, rgb, S, slabs, star, tendril, type Pen } from '../khishti/art';
/** STONE and WINDOW have the numbers that the kit in ../khishti/mesh.ts expects. */
export const ART = { BRICK: 0, BAND: 1, DOME: 2, TILES: 3, LOZENGE: 4, SLABS: 5, MUD: 6, CARVED: 7, SHEET: 8, STONE: 9, WINDOW: 10, PANES: 11, WOOD: 12, TRAVERTINE: 13, CHECK: 14, RIBS: 15, LEAF: 16 };
/** Metres of wall under each. */
export const METRES = [1.9, 1.6, 6, 3, 1.5, 4.8, 3.4, 1.15, 4, 2, 2.3, 1.4, 1.3, 3.2, 1.5, 4, 1.6];
export const KIT: Kit = { name: 'mosques', rough: [0.85, 0.32, 0.3, 0.35, 0.35, 0.75, 0.97, 0.75, 0.6, 0.85, 0.4, 0.4, 0.78, 0.62, 0.3, 0.6, 0.95], glass: [ART.WINDOW, ART.PANES], smooth: ART.DOME };
const specks = (g: Pen, seed: number, n: number, light: number, dark: number, a: number, big: number) => {
  const q = dice(seed);
  g.globalAlpha = a;
  for (let i = 0; i < n; i++) rect(g, q() < 0.5 ? light : dark, q() * S, q() * S, 1 + q() * big, 1 + q() * big * 0.6);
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
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) rect(g, 0x2a363d, (i * S) / n, (j * S) / n, S / n + 1, S / n + 1, 0.65 + q() * 0.6);
};
const diamond = (g: Pen, c: number, x: number, y: number, a: number, b = a) => {
  g.fillStyle = rgb(c);
  g.beginPath();
  for (const [u, v] of [[0, -b], [a, 0], [0, b], [-a, 0]]) g.lineTo(x + u, y + v);
  g.fill();
};
export const PAINT: ((g: Pen) => void)[] = [
  /* buff brick */ (g) => {
    slabs(g, 31, 8, 24, [0xc9a981, 0xc4a37a, 0xceaf88, 0xbf9d76], 0xb49a7c, 3, 0.5);
    specks(g, 32, 700, 0xe2cba9, 0x7d6346, 0.08, 9);
  },
  /* blue band with white tendrils */ (g) => {
    fill(g, 0x2c3f8c);
    tendril(g, 0xdfe3ec, 0x58b3c4, 3, 110, 256, 12, 'x');
    for (const y of [0, 462]) {
      rect(g, 0x3c9bab, 0, y, S, 50);
      for (let i = 0; i < 12; i++) star(g, i * 42.66 + 21, y + 25, 15, 4, 0.5, 0xe6dcb6);
    }
  },
  /* turquoise glaze of the domes */ (g) => {
    const n = 26,
      w = S / n,
      q = dice(15);
    fill(g, 0x3f9a98);
    for (let j = 0; j < n; j++) for (let i = 0; i <= n; i++) rect(g, 0x45aaa6, (i - (j % 2) / 2) * w + 0.6, j * w + 0.6, w - 1.2, w - 1.2, 0.93 + 0.13 * dice(j * 57 + (i % n) * 13 + 3)());
    g.globalAlpha = 0.07;
    for (let i = 0; i < 70; i++) rect(g, q() < 0.55 ? 0xffffff : 0x205558, q() * 470, q() * 440, 4 + q() * 26, 10 + q() * 60);
    g.globalAlpha = 1;
  },
  /* a tall field of flowers in tiles */ (g) => {
    fill(g, 0xd9d6c6);
    rect(g, 0x2b4a94, 22, 22, 468, 468);
    g.lineWidth = 12;
    g.strokeStyle = rgb(0xe2d08a);
    arch(g, 52, 460, 486, 230, 50);
    g.stroke();
    g.fillStyle = rgb(0x3aa0a8);
    g.fill();
    tendril(g, 0xf0ecdc, 0xd8a83e, 2, 105, 256, 11, 'y');
    star(g, 256, 250, 66, 8, 0.6, 0x8f2f45);
    star(g, 256, 250, 34, 8, 0.6, 0xf0ecdc);
  },
  /* lozenges on the minarets */ (g) => {
    fill(g, 0xd9cfb2);
    for (let j = 0; j <= 4; j++)
      for (let i = 0; i <= 4; i++)
        for (const o of [0, 64]) {
          const x = i * 128 + o,
            y = j * 128 + o;
          diamond(g, 0x2c5f97, x, y, 52, 58);
          diamond(g, 0x4fb0b0, x, y, 36, 41);
          diamond(g, 0xe9e2cb, x, y, 20, 24);
          diamond(g, 0xc08a35, x, y, 9, 11);
        }
  },
  /* grey paving */ (g) => {
    slabs(g, 23, 8, 8, [0xc9c5bb, 0xc0bcb2, 0xd0ccc3, 0xbab5aa], 0x8f8a80, 3, 0.5);
    specks(g, 24, 1200, 0xdcd8ce, 0x6d675c, 0.1, 6);
  },
  /* mud and straw */ (g) => {
    const q = dice(41);
    fill(g, 0xb99b79);
    specks(g, 42, 500, 0xcfb594, 0x8d7153, 0.1, 70);
    specks(g, 43, 2200, 0xe0c9a5, 0x7d6347, 0.22, 7);
    g.globalAlpha = 0.5;
    for (let i = 0; i < 420; i++) {
      const x = q() * S,
        y = q() * S,
        a = q() * 6.3;
      line(g, q() < 0.7 ? 0xd9bf95 : 0x8a6c4c, 1.2, x, y, x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    }
    g.globalAlpha = 0.3;
    for (let i = 0; i < 7; i++) {
      let x = q() * S,
        y = q() * S;
      const p = [x, y];
      for (let k = 0; k < 8; k++) p.push((x += (q() - 0.5) * 50), (y += q() * 34));
      line(g, 0x6f563d, 1.6, ...p);
    }
    g.globalAlpha = 1;
  },
  /* one bay of carved sash screens: panels below, an arched opening above */ (g) => {
    const W = 0x8a5730,
      D = 0x5a351b,
      L = 0xa66f42;
    fill(g, W);
    specks(g, 51, 600, 0xa87348, 0x5f3a1e, 0.16, 40);
    /* frieze */ rect(g, D, 0, 0, S, 10);
    for (let i = 0; i < 4; i++) {
      rect(g, D, i * 128 + 10, 22, 108, 50);
      star(g, i * 128 + 64, 47, 21, 8, 0.5, L);
    }
    rect(g, D, 0, 84, S, 8);
    /* opening */ rect(g, L, 46, 96, 420, 214);
    arch(g, 66, 446, 300, 190, 106);
    g.fillStyle = rgb(0x1d1712);
    g.fill();
    g.lineWidth = 10;
    g.strokeStyle = rgb(D);
    g.stroke();
    line(g, W, 16, 256, 112, 256, 300);
    line(g, W, 12, 70, 226, 442, 226);
    /* carved panels */ for (const [y, h] of [[322, 104], [438, 62]])
      for (const x of [50, 264]) {
        rect(g, D, x, y, 198, h);
        rect(g, L, x + 10, y + 10, 178, h - 20);
        for (let i = 0; i < 4; i++) star(g, x + 32 + i * 45, y + h / 2, h * 0.27, 8, 0.45, i % 2 ? D : 0x74481f);
      }
    for (const x of [0, 480]) {
      rect(g, W, x, 0, 32, S, 1.08);
      rect(g, D, x ? 480 : 29, 0, 4, S);
    }
  },
  /* roof, sheets of felt */ (g) => {
    const q = dice(9);
    for (let i = 0; i < 4; i++) {
      rect(g, 0xc4c3bd, i * 128, 0, 128, S, 0.95 + q() * 0.08);
      rect(g, 0xa2a19b, i * 128, 0, 5, S);
    }
    specks(g, 10, 700, 0xdcdbd5, 0x7d7b74, 0.1, 40);
  },
  /* plain, for a colour */ (g) => {
    fill(g, 0xf1f1f1);
    specks(g, 4, 1400, 0xffffff, 0x4a4238, 0.09, 7);
  },
  /* pointed window, white frames */ (g) => {
    glass(g, 12, 4);
    for (const [w, ...p] of [[26, 10, S, 10, 0], [26, 502, S, 502, 0], [24, 0, 500, S, 500], [18, 0, 210, S, 210], [18, 256, 500, 256, 0], [9, 128, 500, 128, 210], [9, 384, 500, 384, 210]]) line(g, 0xded9cc, w, ...p);
  },
  /* window with straight head */ (g) => {
    glass(g, 14, 3);
    for (const [w, ...p] of [[30, 0, 8, S, 8], [30, 0, 504, S, 504], [30, 8, 0, 8, S], [30, 504, 0, 504, S], [18, 0, 160, S, 160], [18, 256, 0, 256, S]]) line(g, 0xded9cc, w, ...p);
  },
  /* old timber */ (g) => {
    const q = dice(61);
    for (let i = 0; i < 4; i++) {
      rect(g, 0x87552f, i * 128, 0, 128, S, 0.9 + q() * 0.2);
      rect(g, 0x4b2c16, i * 128, 0, 4, S);
      g.globalAlpha = 0.3;
      for (let k = 0; k < 26; k++) rect(g, q() < 0.5 ? 0xa97a4e : 0x54331b, i * 128 + 6 + q() * 116, q() * S, 1.5, 40 + q() * 200);
      g.globalAlpha = 1;
    }
  },
  /* pale stone slabs */ (g) => {
    slabs(g, 5, 4, 7, [0xd9c6a8, 0xd5c0a1, 0xddcbaf, 0xd1bc9c], 0xb6a083, 2.5, 0);
    specks(g, 6, 900, 0xeadcc4, 0x92795c, 0.08, 12);
  },
  /* dark blue tiles set with gold and sky blue ones */ (g) => {
    const n = 12,
      w = S / n,
      q = dice(71);
    fill(g, 0x101c4d);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const gold = j % 2 === 0 && i % 2 === 0;
        rect(g, gold ? 0xc3a866 : j % 4 === 1 && i % 2 ? 0x2f78ad : 0x1c3187, i * w + 1.5, j * w + 1.5, w - 3, w - 3, 0.8 + q() * 0.4);
      }
  },
  /* crossing ribs on the white drum */ (g) => {
    fill(g, 0xe6e1d4);
    for (const [c, w] of [[0x9d9076, 30], [0xcdbf9f, 20]] as const)
      for (const o of [-S, -256, 0, 256, S]) {
        g.strokeStyle = rgb(c);
        g.lineWidth = w;
        arch(g, o + 8, o + 504, 540, 330, 34);
        g.stroke();
      }
    for (const y of [0, 486]) rect(g, 0xd3c6a8, 0, y, S, 26);
  },
  /* clipped leaves */ (g) => {
    const q = dice(27);
    fill(g, 0x26331a);
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = rgb([0x4a5f2c, 0x3b5024, 0x5d7234, 0x6f8240, 0x33451f][(q() * 5) | 0]);
      const x = q() * S,
        y = q() * S,
        a = q() * 3.2;
      for (const e of [-S, 0, S]) {
        g.beginPath();
        g.ellipse(x + e, y, 9, 4, a, 0, 7);
        g.fill();
      }
    }
  },
];
