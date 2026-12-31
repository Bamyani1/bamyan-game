/** The tiles, stones and doors of the Sakhi shrine, painted by rule after the photographs. Where the real bands and domes carry words, tendrils stand here. */
import { S, dice, fill, paint, rect, rgb, slabs, star, tendril, type Pen } from '../khishti/art';
import { Mesh, type Lod } from '../khishti/mesh';
/** Dome, windows and panes have the numbers that the shared material knows. */
export const ART = {
  FRIEZE: 0,
  LATTICE: 1,
  PANEL: 2,
  SCROLL: 3,
  CREAM: 4,
  TURQ: 5,
  MARBLE: 6,
  DOME: 7,
  EARTH: 8,
  STONE: 9,
  WINDOW: 10,
  PANE: 11,
  PAVE: 12,
  RUBBLE: 13,
  VAULT: 14,
  VASE: 15,
  BLUE: 16,
  GREY: 17,
  DOOR: 18,
  CLOCK: 19,
  MEDAL: 20,
};
const METRES = [1.9, 1.5, 1, 1.3, 1.5, 1.3, 2.4, 6, 5, 2, 1, 1, 3, 2.2, 1, 1, 1.7, 1.6, 1, 1, 2];
export const ROUGH = [0.58, 0.58, 0.55, 0.58, 0.58, 0.55, 0.6, 0.36, 0.97, 0.75, 0.5, 0.4, 0.82, 0.95, 0.55, 0.45, 0.5, 0.55, 0.55, 0.7, 0.58];
export const mesh = (lod: Lod) => new Mesh(lod, METRES, { [ART.FRIEZE]: 1.9, [ART.MEDAL]: 1 });
const WHITE = 0xdedbd6,
  NAVY = 0x2b3372,
  VIOLET = 0x54497f,
  TURQ = 0x3d7f8e,
  GREEN = 0x1d6059,
  RED = 0x9c4450,
  YELLOW = 0xd6ad3c,
  CREAM = 0xd9cdb8;
function curl(g: Pen, x: number, y: number, r: number, c: number, w: number, a = 0) {
  g.strokeStyle = rgb(c);
  g.lineWidth = w;
  g.beginPath();
  for (let i = 0; i <= 26; i++) {
    const t = i / 26,
      q = a + t * 8.2,
      R = r * (1 - t * 0.86);
    g.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R);
  }
  g.stroke();
}
/** Close scrollwork that repeats on all sides. */
function scrolls(g: Pen, seed: number, base: number, lines: number[], dots: number[], n: number, w: number) {
  const q = dice(seed);
  fill(g, base);
  const s = S / n;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * s,
        y = (j + 0.5) * s,
        c = lines[(i + j) % lines.length],
        a = q() * 6.28;
      for (const [u, v] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) curl(g, x + u, y + v, s * 0.56, c, w, a);
      star(g, x, y, s * 0.17, 6, 0.55, dots[(i * 3 + j) % dots.length]);
      star(g, i * s, j * s, s * 0.13, 5, 0.6, dots[(i + j * 2 + 1) % dots.length]);
    }
}
function medallion(g: Pen, x: number, y: number, w: number, h: number, c: number, edge: number, inner: number) {
  for (const [k, q] of [[1, edge], [0.86, c]] as const) {
    g.fillStyle = rgb(q);
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2,
        lobe = 1 + 0.07 * Math.cos(a * 8);
      g.lineTo(x + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 1.35 * w * k * lobe, y + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 1.35 * h * k * lobe);
    }
    g.fill();
  }
  for (let i = 0; i < 6; i++) curl(g, x + Math.cos(i * 1.05) * w * 0.42, y + Math.sin(i * 1.05) * h * 0.42, Math.min(w, h) * 0.26, inner, 5, i);
  star(g, x, y, Math.min(w, h) * 0.24, 8, 0.6, inner);
}
const shade = (g: Pen, seed: number, n: number, dark: number, a: number) => {
  const q = dice(seed);
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a * q();
    rect(g, q() < 0.5 ? 0xffffff : dark, q() * S, q() * S, 1 + q() * 9, 1 + q() * 7);
  }
  g.globalAlpha = 1;
};
const LIST: ((g: Pen) => void)[] = [
  /* band under the edge of the roof */ (g) => {
    scrolls(g, 3, 0xa3a3b3, [NAVY, VIOLET], [0x9fc0c4, RED], 7, 11);
    for (const y of [0, 452]) {
      rect(g, NAVY, 0, y, S, 60);
      for (let i = 0; i < 16; i++) star(g, i * 32 + 16, y + 30, 14, 4, 0.5, WHITE);
    }
  },
  /* minaret: white net on slate and violet */ (g) => {
    fill(g, 0x6d7589);
    const n = 4,
      w = S / n;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        star(g, i * w, j * w, w * 0.36, 4, 0.72, (i + j) % 2 ? NAVY : 0x553f5e);
        star(g, (i + 0.5) * w, (j + 0.5) * w, w * 0.36, 4, 0.72, (i + j) % 2 ? 0x40627a : NAVY);
        for (const [a, b] of [[0, 0], [0.5, 0.5]]) star(g, (i + a) * w, (j + b) * w, w * 0.11, 4, 0.5, 0xb9bcc0);
      }
    g.strokeStyle = rgb(WHITE);
    g.lineWidth = 9;
    for (let i = -n; i <= 2 * n; i++)
      for (const s of [1, -1]) {
        g.beginPath();
        g.moveTo((i + 0.5) * w, -4);
        g.lineTo((i + 0.5) * w + s * (S + 8), S + 4);
        g.stroke();
      }
  },
  /* tall blue panel: medallions one over the other */ (g) => {
    scrolls(g, 9, TURQ, [0x9fb4b4, 0x27506e], [WHITE, 0xb98d5e], 9, 9);
    for (const [y, big] of [[80, 0], [180, 1], [290, 0], [395, 1]]) medallion(g, 256, y, big ? 150 : 105, big ? 50 : 24, big ? 0x443a72 : 0xc4b8a4, big ? NAVY : 0xc7bda4, big ? 0xb9a4cf : RED);
    medallion(g, 256, 474, 170, 30, 0xb98d5e, WHITE, 0x7a3e33);
    medallion(g, 256, 20, 120, 16, YELLOW, CREAM, RED);
    for (const x of [0, 482]) {
      rect(g, NAVY, x, 0, 30, S);
      rect(g, WHITE, x + 11, 0, 7, S);
    }
  },
  /* close white and violet scrolls */ (g) => scrolls(g, 5, 0xa2a4b4, [NAVY, VIOLET], [WHITE, 0x9fc0c4], 9, 12),
  /* cream field with red flowers */ (g) => {
    scrolls(g, 6, CREAM, [0xb9ac93, 0xa7a48f], [RED, 0x7d8f8a], 5, 6);
  },
  /* light turquoise scrolls */ (g) => scrolls(g, 7, 0x4a8794, [0xa9bfc0, 0x2a5a74], [WHITE, YELLOW, 0x6f4a72], 8, 9),
  /* cream marble in blocks */ (g) => slabs(g, 21, 4, 8, [0xcfc6b4, 0xc7bda9, 0xd5cdbd, 0xbfb49e], 0x978b76, 2.5, 0.5),
  /* green glaze, a white band of palmettes, a toothed white edge at the foot */ (g) => {
    const q = dice(5);
    fill(g, GREEN);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) rect(g, GREEN, i * 32, j * 32, 31.4, 31.4, 0.94 + q() * 0.13);
    /* standing palmettes, so that nothing here can be taken for writing */ for (let i = 0; i < 6; i++) {
      const x = (i + 0.5) * (S / 6),
        big = i % 2 ? 1 : 0.8,
        leaf = (cx: number, y0: number, y1: number, w: number, lean: number, c: number) => {
          g.fillStyle = rgb(c);
          g.beginPath();
          g.moveTo(cx, y0);
          g.quadraticCurveTo(cx - w + lean * 0.3, (y0 + y1) / 2, cx + lean, y1);
          g.quadraticCurveTo(cx + w + lean * 0.6, (y0 + y1) / 2, cx, y0);
          g.fill();
        };
      leaf(x, 398, 398 - 150 * big, 24, 0, WHITE);
      leaf(x, 372, 398 - 118 * big, 13, 0, GREEN);
      leaf(x, 362, 398 - 90 * big, 6, 0, YELLOW);
      for (const e of [-1, 1]) for (const [k, l] of [[96, 34], [58, 38]]) leaf(x + e * 5, 398, 398 - k * big, 8, e * l, WHITE);
      star(g, x + S / 12, 410, 8, 4, 0.5, YELLOW);
    }
    rect(g, WHITE, 0, 420, S, 6);
    rect(g, 0x174f45, 0, 470, S, 42);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = rgb(WHITE);
      g.beginPath();
      g.moveTo(i * 21.33 + 2, 508);
      g.lineTo(i * 21.33 + 12, 474);
      g.lineTo(i * 21.33 + 19, 474);
      g.lineTo(i * 21.33 + 9, 508);
      g.fill();
    }
  },
  /* dry earth with stones and thin grass */ (g) => {
    fill(g, 0x8f7c62);
    const q = dice(33);
    for (let i = 0; i < 2600; i++) {
      g.globalAlpha = 0.25 * q();
      rect(g, [0x6d5b45, 0xa8967b, 0x7c7a52, 0xb9a88d][(q() * 4) | 0], q() * S, q() * S, 2 + q() * 14, 2 + q() * 8);
    }
    g.globalAlpha = 1;
  },
  /* plain */ (g) => {
    fill(g, 0xefefef);
    shade(g, 4, 1500, 0x4a4238, 0.18);
  },
  /* narrow window: dark, a thin frame */ (g) => {
    fill(g, 0x2a2623);
    for (const x of [0, 236, 472]) rect(g, 0x6d4f38, x, 0, 40, S);
    for (const y of [0, 170, 340, 476]) rect(g, 0x6d4f38, 0, y, S, 26);
    shade(g, 14, 300, 0x000000, 0.12);
  },
  /* window of the hall: white frame, curtains behind */ (g) => {
    fill(g, 0xe4e2db);
    for (const [x, y, w, h] of [[24, 24, 464, 110], [24, 160, 106, 328], [156, 160, 200, 328], [382, 160, 106, 328]]) {
      rect(g, 0x6f7472, x, y, w, h);
      rect(g, x === 156 || h === 110 ? 0xaeaaa0 : 0x5a5f5e, x + 6, y + 6, w - 12, h - 12);
      g.globalAlpha = 0.25;
      for (let i = 0; i < w - 20; i += 16) rect(g, 0x6b675e, x + 10 + i, y + 8, 5, h - 16);
      g.globalAlpha = 1;
    }
  },
  /* the yard: pressed tiles in small squares, dusty */ (g) => {
    const q = dice(41);
    fill(g, 0x6b6359);
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        const k = 0.88 + q() * 0.2,
          c = q() < 0.12 ? 0x9a9184 : 0x877e71;
        for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) rect(g, c, i * 64 + a * 15.5 + 2, j * 64 + b * 15.5 + 2, 13, 13, k * (0.96 + q() * 0.08));
      }
    shade(g, 42, 900, 0x55493a, 0.22);
  },
  /* walls of field stones in broad joints */ (g) => {
    const q = dice(51);
    fill(g, 0x7d705b);
    for (let j = 0; j < 7; j++) {
      let x = -((q() * 50) | 0);
      const first = x;
      while (x < S + first) {
        const w = 40 + q() * 74,
          h = 42 + q() * 25,
          y = j * 73 + 4 + q() * (66 - h),
          c = [0x8a785c, 0x968363, 0x74664f, 0x9d8a6b, 0x7f7362][(q() * 5) | 0],
          k = 0.8 + q() * 0.3,
          r = [q() * 26, q() * 26, q() * 26, q() * 26];
        for (const o of [0, S]) {
          g.fillStyle = rgb(c, k);
          g.beginPath();
          g.roundRect(x + o, y, Math.min(w, S + first - x) - 7, h, r);
          g.fill();
        }
        x += w;
      }
    }
    shade(g, 52, 900, 0x4a3b28, 0.2);
  },
  /* the vault over a door: ribs that meet, scrolls between, a dark violet field */ (g) => {
    scrolls(g, 61, 0x7d8391, [0xb9bfc6, 0x4a5c7d], [0x9c4450, 0xc8b98d], 8, 6);
    g.strokeStyle = rgb(0x3f7466);
    for (let i = 0; i < 6; i++) {
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(26 + i * 8, S);
      g.quadraticCurveTo(60 + i * 34, 130, 256, 12 + i * 26);
      g.quadraticCurveTo(452 - i * 34, 130, 486 - i * 8, S);
      g.stroke();
      g.strokeStyle = rgb(i % 2 ? 0x3f7466 : 0xb8ac93);
    }
    g.fillStyle = rgb(0x3b2a52);
    g.beginPath();
    g.moveTo(150, 420);
    g.quadraticCurveTo(170, 250, 256, 190);
    g.quadraticCurveTo(342, 250, 362, 420);
    g.fill();
    for (let i = 0; i < 3; i++) curl(g, 196 + i * 60, 350, 32, 0x95425a, 7, i);
    rect(g, 0xc9bfa9, 0, 436, S, 22);
  },
  /* foot of a minaret: a vase in grey and green */ (g) => {
    scrolls(g, 71, 0x9d967c, [0x6b705c, 0x82795a], [0x5a7f86, CREAM], 6, 7);
    for (const y of [0, 482]) rect(g, 0x7d7862, 0, y, S, 30);
  },
  /* the blue wall of the yard */ (g) => {
    fill(g, 0x3f9dbd);
    const q = dice(81);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) rect(g, 0x3f9dbd, i * 64 + 1, j * 64 + 1, 62, 62, 0.92 + q() * 0.14);
    medallion(g, 256, 270, 120, 170, 0x4ea9c4, 0xcfc4a4, 0xd2c7a8);
    for (const x of [20, 492]) for (const y of [60, 270, 470]) curl(g, x, y, 60, 0xcfc4a4, 8, x + y);
  },
  /* the long sides: grey-blue scrolls */ (g) => scrolls(g, 91, 0x7f8799, [0x444f72, 0xa3aab4], [0xb4b8be, 0x5a5478], 8, 9),
  /* carved door with two leaves */ (g) => {
    fill(g, 0x7a4f30);
    for (const x of [20, 266])
      for (const [y, h] of [[20, 120], [160, 190], [370, 122]]) {
        rect(g, 0x5c3820, x, y, 226, h);
        rect(g, 0x9a6b43, x + 10, y + 10, 206, h - 20);
        for (let i = 0; i < 5; i++) for (let k = 0; k * 40 < h - 50; k++) curl(g, x + 34 + i * 40, y + 32 + k * 40, 19, 0x6a4227, 4, i + k);
      }
    rect(g, 0x3d2413, 253, 0, 7, S);
    for (const x of [236, 270]) rect(g, 0xc8a864, x, 230, 6, 60);
  },
  /* the clock: half past four, as the photographs have it by day; it stands still */ (g) => {
    fill(g, 0xe2e1dc);
    g.strokeStyle = rgb(0x77777a);
    g.lineWidth = 14;
    g.strokeRect(20, 20, 472, 472);
    for (let i = 0; i < 12; i++) {
      g.save();
      g.translate(256, 256);
      g.rotate((i / 12) * Math.PI * 2);
      rect(g, 0x24262a, i % 3 ? -7 : -14, -204, i % 3 ? 14 : 28, i % 3 ? 36 : 56);
      g.restore();
    }
    for (const [a, l, w] of [[134, 110, 26], [174, 176, 18]]) {
      g.save();
      g.translate(256, 256);
      g.rotate((a / 180) * Math.PI);
      rect(g, 0x24262a, -w / 2, -l, w, l + 20);
      g.restore();
    }
  },
  /* band with a long white field */ (g) => {
    scrolls(g, 95, TURQ, [NAVY, 0xa9cdd3], [WHITE, RED], 6, 7);
    medallion(g, 256, 256, 236, 176, 0xd8d3cb, NAVY, 0x77709f);
    for (const y of [0, 480]) rect(g, NAVY, 0, y, S, 32);
  },
];
export const pictures = () => paint(LIST);
