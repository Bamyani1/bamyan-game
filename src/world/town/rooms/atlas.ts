/** Pictures of goods for shelves, counters and walls. They share the canvas of the shop signs, below the last sign row. */
import { rng, type Rnd } from '../mb';
import type { Steps } from '../../../core/steps';
export const T0 = 52,
  TW = 512,
  TH = 384;
/** Tile numbers, four to a row. */
export const G = {
  DRY: 0,
  TINS: 1,
  BOTTLES: 2,
  MEDS: 3,
  BOOKS: 4,
  SHOES: 5,
  CLOTH: 6,
  PHONES: 7,
  CASES: 8,
  TOOLS: 9,
  PARTS: 10,
  JEWEL: 11,
  TOYS: 12,
  CHINA: 13,
  PAPERS: 14,
  SMALL: 15,
} as const;
type X = CanvasRenderingContext2D;
const C = (r: Rnd, a: string[]) => a[(r() * a.length) | 0];
const PK = [
  '#7d2a22',
  '#9c3b26',
  '#b98a34',
  '#c9b27a',
  '#2f5a3c',
  '#476f4d',
  '#23466b',
  '#4c7391',
  '#cfc7b4',
  '#ddd6c6',
  '#8a6a48',
  '#5c3a4e',
  '#b5653a',
  '#e0d9cb',
  '#33383c',
];
const WD = ['چای', 'بوره', 'صابون', 'روغن', 'برنج', 'نمک', 'هیل', 'بسکیت', 'پودر', 'شیر'];
/** Soft light from the front and a dark gap to the neighbour. */
function shade(x: X, a: number, b: number, w: number, h: number, round = 0) {
  const g = x.createLinearGradient(a, 0, a + w, 0);
  if (round) {
    g.addColorStop(0, 'rgba(0,0,0,.55)');
    g.addColorStop(0.3, 'rgba(255,255,255,.14)');
    g.addColorStop(0.5, 'rgba(0,0,0,.02)');
    g.addColorStop(1, 'rgba(0,0,0,.6)');
  } else {
    g.addColorStop(0, 'rgba(0,0,0,.3)');
    g.addColorStop(0.06, 'rgba(255,255,255,.1)');
    g.addColorStop(0.9, 'rgba(0,0,0,.05)');
    g.addColorStop(1, 'rgba(0,0,0,.4)');
  }
  x.fillStyle = g;
  x.fillRect(a, b, w, h);
  const v = x.createLinearGradient(0, b, 0, b + h);
  v.addColorStop(0, 'rgba(0,0,0,.34)');
  v.addColorStop(0.35, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,.18)');
  x.fillStyle = v;
  x.fillRect(a, b, w, h);
}
function label(x: X, r: Rnd, a: number, b: number, w: number, h: number, words = WD) {
  const c = C(r, ['#e9e2d0', '#e9e2d0', '#d8b34a', '#f0ece0', '#7a1f1a', '#1f3d5c']);
  x.fillStyle = c;
  const lw = w * (0.6 + r() * 0.3),
    lh = h * (0.28 + r() * 0.22),
    lx = a + (w - lw) / 2,
    ly = b + h * (0.18 + r() * 0.25);
  r() < 0.4 ? (x.beginPath(), x.ellipse(a + w / 2, ly + lh / 2, lw / 2, lh / 2, 0, 0, 6.3), x.fill()) : x.fillRect(lx, ly, lw, lh);
  x.fillStyle = c[1] > '9' || c[1] > '6' ? '#2a2320' : '#f2ead8';
  x.font = `bold ${Math.max(7, Math.min(lh * 0.75, w * 0.4)) | 0}px "Geeza Pro", Tahoma`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(C(r, words), a + w / 2, ly + lh / 2, lw * 0.92);
  x.fillStyle = 'rgba(240,232,214,.6)';
  for (let i = 0; i < 2; i++) x.fillRect(a + w * 0.2, b + h * 0.78 + i * 4, w * (0.3 + r() * 0.3), 1.2);
}
/** Rows of goods standing on boards. f draws one thing at (left, floor) and gives back its width; same things stand together. */
function shelves(x: X, r: Rnd, rows: number, f: (x: X, r: Rnd, a: number, y: number, hm: number, s: number) => number, back = '#17120d') {
  x.fillStyle = back;
  x.fillRect(0, 0, TW, TH);
  const h = TH / rows;
  for (let k = 0; k < rows; k++) {
    const y = (k + 1) * h - 9;
    for (let deep = 0; deep < 2; deep++) {
      let a = deep ? -r() * 14 : -r() * 30;
      while (a < TW) {
        const n = 2 + ((r() * 5) | 0),
          s = r();
        for (let i = 0; i < n && a < TW; i++) {
          if (r() < 0.05) {
            a += 12 + r() * 16;
            continue;
          }
          x.save();
          if (!deep) {
            x.globalAlpha = 0.45;
          }
          a += f(x, r, a, deep ? y : y - 9, h - 14, s) + r() * 2;
          x.restore();
        }
      }
      if (!deep) {
        x.fillStyle = 'rgba(10,7,4,.45)';
        x.fillRect(0, k * h, TW, h);
      }
    }
    const g = x.createLinearGradient(0, k * h, 0, k * h + h * 0.45);
    g.addColorStop(0, 'rgba(8,5,3,.75)');
    g.addColorStop(1, 'rgba(8,5,3,0)');
    x.fillStyle = g;
    x.fillRect(0, k * h, TW, h * 0.45);
    x.fillStyle = '#8d7350';
    x.fillRect(0, y, TW, 9);
    x.fillStyle = 'rgba(255,236,200,.3)';
    x.fillRect(0, y, TW, 1.5);
    x.fillStyle = 'rgba(40,24,10,.5)';
    x.fillRect(0, y + 7, TW, 2);
    for (let i = 0; i < 9; i++) {
      x.fillStyle = `rgba(60,38,18,${r() * 0.4})`;
      x.fillRect(r() * TW, y + 1 + r() * 5, 20 + r() * 60, 1);
    }
  }
}
const seeded = (s: number) => rng((s * 7.31 + 0.137) % 1);
const packet =
  (words = WD, pal = PK) =>
  (x: X, r: Rnd, a: number, y: number, hm: number, s: number) => {
    const q = seeded(s),
      w = 20 + q() * 26,
      h = hm * (0.5 + q() * 0.42),
      c = C(q, pal);
    x.fillStyle = c;
    x.fillRect(a, y - h, w, h);
    if (q() < 0.4) {
      x.fillStyle = C(q, pal);
      x.fillRect(a, y - h * 0.3, w, h * 0.3);
    }
    label(x, seeded(s + 0.3), a, y - h, w, h, words);
    shade(x, a, y - h, w, h);
    void r;
    return w + 0.6;
  };
const can = (x: X, r: Rnd, a: number, y: number, hm: number, s: number, words = ['روغن', 'رب', 'شیر', 'لوبیا', 'نخود']) => {
  const q = seeded(s),
    big = q() < 0.35,
    w = big ? 46 + q() * 12 : 24 + q() * 10,
    h = big ? hm * (0.72 + q() * 0.2) : hm * (0.36 + q() * 0.2),
    st = big || q() < 0.4 ? 1 : 2;
  for (let k = 0; k < st; k++) {
    const b = y - h * (k + 1) - k;
    x.fillStyle = C(seeded(s), ['#b99a3a', '#8f2a20', '#2f5f46', '#29496e', '#c8c0ad', '#a8602c']);
    x.fillRect(a, b, w, h);
    label(x, seeded(s + 0.3), a, b, w, h, words);
    x.fillStyle = '#a9a69c';
    x.fillRect(a, b, w, 3);
    x.fillRect(a, b + h - 3, w, 3);
    shade(x, a, b, w, h, 1);
  }
  void r;
  return w + 1;
};
const bottle = (x: X, r: Rnd, a: number, y: number, hm: number, s: number) => {
  const q = seeded(s),
    w = 15 + q() * 13,
    h = hm * (0.55 + q() * 0.38),
    c = C(q, ['#5e2f16', '#7c4a1c', '#a4521f', '#34603a', '#a9b6b4', '#c7ccc6', '#7b8f9c', '#8d2f27', '#d2cbb8']),
    cap = C(q, ['#a02c22', '#1f4d7a', '#d8d4c8', '#2f6b42']);
  x.fillStyle = c;
  x.beginPath();
  x.moveTo(a, y);
  x.lineTo(a, y - h * 0.62);
  x.quadraticCurveTo(a, y - h * 0.78, a + w * 0.36, y - h * 0.86);
  x.lineTo(a + w * 0.36, y - h);
  x.lineTo(a + w * 0.64, y - h);
  x.lineTo(a + w * 0.64, y - h * 0.86);
  x.quadraticCurveTo(a + w, y - h * 0.78, a + w, y - h * 0.62);
  x.lineTo(a + w, y);
  x.fill();
  x.save();
  x.clip();
  label(x, seeded(s + 0.3), a - 2, y - h * 0.66, w + 4, h * 0.6, ['آب', 'شربت', 'شامپو', 'سرکه']);
  shade(x, a, y - h, w, h, 1);
  x.fillStyle = 'rgba(255,255,255,.28)';
  x.fillRect(a + w * 0.24, y - h * 0.8, 1.6, h * 0.7);
  x.restore();
  x.fillStyle = cap;
  x.fillRect(a + w * 0.3, y - h - 4, w * 0.4, 7);
  void r;
  return w + 1;
};
const book = (x: X, r: Rnd, a: number, y: number, hm: number, s: number) => {
  if (seeded(s)() < 0.16) return packet(['ادبیات', 'فزیک', 'تاریخ', 'ریاضی'], ['#7d2a22', '#23466b', '#2f5a3c', '#c9b27a', '#ddd6c6'])(x, r, a, y, hm, s) + 2;
  const w = 5 + r() * 13,
    h = hm * (0.62 + r() * 0.3),
    t = (r() - 0.5) * 0.08;
  x.save();
  x.translate(a + w / 2, y);
  x.rotate(r() < 0.12 ? 0.16 : t * 0.4);
  x.fillStyle = C(r, ['#5a2420', '#7a3a2a', '#2c4664', '#2f5240', '#a08a54', '#4a3a52', '#b9b09c', '#d2c9b4', '#33363a', '#7d6a4a', '#3f6e7a']);
  x.fillRect(-w / 2, -h, w, h);
  x.fillStyle = 'rgba(222,196,120,.75)';
  x.fillRect(-w / 2, -h * 0.86, w, 1.4);
  x.fillRect(-w / 2, -h * 0.14, w, 1.4);
  if (w > 8) {
    x.fillStyle = 'rgba(238,226,190,.75)';
    for (let i = 0; i < 5; i++) x.fillRect(-1.4, -h * (0.74 - i * 0.09), 2.8, h * 0.06);
  }
  shade(x, -w / 2, -h, w, h, 1);
  x.restore();
  return w;
};
const shoebox = (x: X, r: Rnd, a: number, y: number, hm: number, s: number) => {
  const q = seeded(s),
    w = 52 + q() * 12,
    h = 25 + q() * 5,
    n = Math.max(2, Math.floor((hm * (0.7 + r() * 0.3)) / h)),
    c = C(q, ['#b08a5e', '#c9c2b2', '#3a3d42', '#8f3a2c', '#d8d2c4', '#5a7488']);
  for (let k = 0; k < n; k++) {
    const b = y - h * (k + 1),
      o = (r() - 0.5) * 5;
    x.fillStyle = c;
    x.fillRect(a + o, b, w, h - 0.8);
    x.fillStyle = 'rgba(0,0,0,.28)';
    x.fillRect(a + o, b + h * 0.3, w, 1.4);
    x.fillStyle = '#e6e0d2';
    x.fillRect(a + o + w * 0.58, b + h * 0.42, w * 0.33, h * 0.42);
    x.fillStyle = '#333';
    x.font = 'bold 8px Arial';
    x.fillText(String(38 + ((r() * 7) | 0)), a + o + w * 0.74, b + h * 0.66);
    shade(x, a + o, b, w, h - 0.8);
  }
  return w + 2;
};
const folded = (x: X, r: Rnd, a: number, y: number, hm: number, s: number) => {
  const w = 62 + seeded(s)() * 16;
  let b = y;
  while (b > y - hm * 0.94) {
    const h = 7 + r() * 8,
      c = C(r, ['#7a2426', '#a3382c', '#234a72', '#3f7a72', '#c99a35', '#d9d0bc', '#4b3a5c', '#2f3338', '#7a8a52', '#b5607a', '#8f7b5c', '#e2dccd', '#376a48']);
    x.fillStyle = c;
    x.beginPath();
    x.roundRect(a + r() * 3, b - h, w - r() * 5, h, 3);
    x.fill();
    if (r() < 0.45) {
      x.fillStyle = C(r, ['rgba(240,220,160,.6)', 'rgba(255,255,255,.4)', 'rgba(20,10,10,.35)']);
      for (let i = 3; i < w - 6; i += 5 + ((r() * 2) | 0)) x.fillRect(a + i, b - h * 0.6, 2, h * 0.3);
    }
    const g = x.createLinearGradient(0, b - h, 0, b);
    g.addColorStop(0, 'rgba(255,255,255,.16)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.6)');
    x.fillStyle = g;
    x.fillRect(a, b - h, w, h);
    b -= h;
  }
  return w + 3;
};
const china = (x: X, r: Rnd, a: number, y: number, hm: number, s: number) => {
  const q = seeded(s),
    k = (q() * 5) | 0,
    c = C(q, ['#d8d4c8', '#cfd6d8', '#3d7a86', '#8f2f28', '#c08a3a', '#2f5a8a', '#b7babc']);
  const w = [40, 26, 34, 24, 44][k];
  x.fillStyle = c;
  if (k === 0) {
    x.beginPath();
    x.ellipse(a + 19, y - 21, 19, 21, 0, 0, 6.3);
    x.fill();
    x.strokeStyle = 'rgba(40,70,120,.55)';
    x.lineWidth = 2;
    x.beginPath();
    x.ellipse(a + 19, y - 21, 14, 16, 0, 0, 6.3);
    x.stroke();
    x.fillStyle = 'rgba(150,50,40,.6)';
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      x.arc(a + 19 + Math.cos(i * 1.05) * 8, y - 21 + Math.sin(i * 1.05) * 9, 2, 0, 6.3);
      x.fill();
    }
  } else if (k === 1) {
    const h = hm * 0.8;
    x.beginPath();
    x.roundRect(a, y - h * 0.82, 24, h * 0.82, 4);
    x.fill();
    x.fillStyle = '#c9c4b8';
    x.fillRect(a + 4, y - h, 16, h * 0.2);
    shade(x, a, y - h * 0.82, 24, h * 0.82, 1);
  } else if (k === 2) {
    for (let i = 0; i < 5; i++) {
      x.fillStyle = c;
      x.beginPath();
      x.ellipse(a + 16, y - 4 - i * 6, 16, 6, 0, 0, 3.15);
      x.fill();
      x.fillStyle = 'rgba(0,0,0,.35)';
      x.fillRect(a, y - 4 - i * 6, 32, 1);
    }
  } else if (k === 3) {
    for (let j = 0; j < 2; j++) {
      x.fillStyle = 'rgba(190,206,200,.75)';
      x.fillRect(a + 2, y - 20 - j * 21, 18, 20);
      shade(x, a + 2, y - 20 - j * 21, 18, 20, 1);
    }
  } else {
    x.beginPath();
    x.ellipse(a + 20, y - 17, 17, 17, 0, 0, 6.3);
    x.fill();
    x.fillRect(a + 14, y - 40, 12, 8);
    x.lineWidth = 5;
    x.strokeStyle = c;
    x.beginPath();
    x.moveTo(a + 34, y - 16);
    x.lineTo(a + 44, y - 32);
    x.stroke();
    x.fillStyle = 'rgba(255,255,255,.3)';
    x.beginPath();
    x.ellipse(a + 14, y - 23, 4, 7, 0.4, 0, 6.3);
    x.fill();
  }
  void r;
  return w;
};
/** Things on hooks in front of a board. */
function pegs(x: X, r: Rnd, nx: number, ny: number, bg: string, f: (x: X, r: Rnd, w: number, h: number) => void) {
  x.fillStyle = bg;
  x.fillRect(0, 0, TW, TH);
  const w = TW / nx,
    h = TH / ny;
  for (let k = 0; k < ny; k++) {
    const s = r();
    for (let i = 0; i < nx; i++) {
      x.save();
      x.translate(i * w + w / 2 + (r() - 0.5) * 4, k * h + 4 + r() * 4);
      x.rotate((r() - 0.5) * 0.06);
      x.shadowColor = 'rgba(0,0,0,.6)';
      x.shadowBlur = 6;
      x.shadowOffsetX = 4;
      x.shadowOffsetY = 5;
      f(x, seeded(s + ((i / 3) | 0) * 0.17), w, h);
      x.restore();
    }
  }
}
const phone = (x: X, r: Rnd, a: number, b: number, w: number, h: number) => {
  x.fillStyle = C(r, ['#1a1c1f', '#24272b', '#c9ccce', '#2b3a52', '#b08f5c']);
  x.beginPath();
  x.roundRect(a, b, w, h, 3);
  x.fill();
  const g = x.createLinearGradient(a, b, a + w, b + h);
  const [p, q] = C(r, ['#16324f,#4d7da0', '#3a2140,#9a5a6a', '#0f1114,#33383e', '#254a3a,#8aa870', '#0c0d0f,#24272b']).split(',');
  g.addColorStop(0, p);
  g.addColorStop(1, q);
  x.fillStyle = g;
  x.fillRect(a + 1.5, b + 4, w - 3, h - 9);
  x.fillStyle = 'rgba(255,255,255,.12)';
  x.beginPath();
  x.moveTo(a + 2, b + 4);
  x.lineTo(a + w - 2, b + 4);
  x.lineTo(a + 2, b + h * 0.7);
  x.fill();
};
/** Paints all tiles; H is the height of one sign row. */
export function* goodsAtlas(c: X, H: number): Steps<void> {
  /* painted one after the other at the end, with a stop after each: the menu is up meanwhile */ const all: (() => void)[] = [],
    tile = (t: number, f: (x: X, r: Rnd) => void) =>
      all.push(() => {
        c.save();
        c.translate((t % 4) * TW, T0 * H + ((t / 4) | 0) * TH);
        c.beginPath();
        c.rect(0, 0, TW, TH);
        c.clip();
        c.direction = 'rtl';
        f(c, rng(0.311 + t * 0.047));
        c.restore();
      });
  tile(G.DRY, (x, r) => shelves(x, r, 4, packet()));
  tile(G.TINS, (x, r) => shelves(x, r, 4, (...a) => (seeded(a[5] + 0.7)() < 0.7 ? can(...a) : packet()(...a))));
  tile(G.BOTTLES, (x, r) => shelves(x, r, 4, bottle));
  tile(G.MEDS, (x, r) =>
    shelves(
      x,
      r,
      6,
      packet(['ادویه', 'شربت', 'تابلیت', 'مرهم'], ['#dcdcd2', '#e4e2d8', '#d3dbd8', '#c9d6da', '#e2dccb', '#7fa3ae', '#b7564a', '#5c8f7c']),
      '#3a3f3e',
    ),
  );
  tile(G.BOOKS, (x, r) => shelves(x, r, 4, book));
  tile(G.SHOES, (x, r) => shelves(x, r, 3, shoebox));
  tile(G.CLOTH, (x, r) => shelves(x, r, 3, folded));
  tile(G.CHINA, (x, r) => shelves(x, r, 5, china));
  tile(G.PARTS, (x, r) =>
    shelves(x, r, 4, (y, q, a, b, h, s) => {
      const k = seeded(s + 0.4)();
      if (k < 0.55)
        return packet(['پرزه', 'فلتر', 'بیرینگ', 'بریک'], ['#9a7a52', '#a88a60', '#7a6040', '#2f5a86', '#8f2f28', '#c9bfa8', '#c08a2f'])(y, q, a, b, h, s);
      if (k < 0.8) return can(y, q, a, b, h, s, ['روغن', 'مبلایل', 'رنگ', 'گریس']);
      const R = 16 + k * 8;
      y.strokeStyle = '#2a2624';
      y.lineWidth = 6;
      y.beginPath();
      y.arc(a + R, b - R, R - 4, 0, 6.3);
      y.stroke();
      y.strokeStyle = 'rgba(200,190,170,.25)';
      y.lineWidth = 1.4;
      y.stroke();
      return R * 2;
    }),
  );
  tile(G.PHONES, (x, r) => {
    x.fillStyle = '#8f9a9c';
    x.fillRect(0, 0, TW, TH);
    for (let k = 0; k < 4; k++) {
      x.fillStyle = 'rgba(20,24,26,.35)';
      x.fillRect(0, k * 96 + 84, TW, 12);
      for (let i = 0; i < 12; i++)
        if (r() > 0.08) {
          const a = i * 42 + 8 + r() * 4,
            b = k * 96 + 10;
          x.fillStyle = 'rgba(0,0,0,.3)';
          x.fillRect(a + 3, b + 4, 30, 66);
          phone(x, r, a, b, 29, 62);
          x.fillStyle = '#eee6cf';
          x.fillRect(a + 4, b + 65, 20, 9);
          x.fillStyle = '#7a1f1a';
          x.fillRect(a + 7, b + 68, 13, 2);
        }
    }
  });
  tile(G.CASES, (x, r) =>
    pegs(x, r, 11, 4, '#b9b7ac', (y, q, w, h) => {
      const c1 = C(q, ['#22262b', '#8f2f3a', '#2c4a74', '#b7a98a', '#3f6b5a', '#c06a44', '#6a5a86']);
      y.fillStyle = '#ddd8ca';
      y.fillRect(-w * 0.4, 0, w * 0.8, h * 0.9);
      y.shadowColor = 'transparent';
      y.fillStyle = c1;
      y.beginPath();
      y.roundRect(-w * 0.27, h * 0.2, w * 0.54, h * 0.62, 5);
      y.fill();
      y.fillStyle = 'rgba(255,255,255,.18)';
      y.fillRect(-w * 0.2, h * 0.24, 3, h * 0.5);
      y.fillStyle = c1;
      y.fillRect(-w * 0.4, 0, w * 0.8, h * 0.12);
    }),
  );
  tile(G.TOOLS, (x, r) =>
    pegs(x, r, 9, 3, '#6d5a42', (y, q, w, h) => {
      const k = (q() * 6) | 0,
        wood = '#a8794a',
        iron = '#8d9092',
        red = C(q, ['#a02c22', '#c08a2f', '#2f5a86']);
      y.lineCap = 'round';
      const line = (a: number, b: number, c1: number, d: number, lw: number, st: string) => {
        y.strokeStyle = st;
        y.lineWidth = lw;
        y.beginPath();
        y.moveTo(a, b);
        y.lineTo(c1, d);
        y.stroke();
      };
      if (k === 0) {
        line(0, 14, 0, h * 0.82, 6, wood);
        y.fillStyle = iron;
        y.fillRect(-15, 6, 30, 13);
      } else if (k === 1) {
        line(-3, 6, -7, h * 0.4, 5, iron);
        line(3, 6, 7, h * 0.4, 5, iron);
        line(-6, h * 0.42, 10, h * 0.85, 7, red);
        line(6, h * 0.42, -10, h * 0.85, 7, red);
      } else if (k === 2) {
        y.fillStyle = iron;
        y.beginPath();
        y.moveTo(-10, 28);
        y.lineTo(13, 28);
        y.lineTo(5, h * 0.88);
        y.lineTo(-4, h * 0.88);
        y.fill();
        y.fillStyle = wood;
        y.fillRect(-13, 4, 27, 25);
      } else if (k === 3) {
        line(0, 22, 0, h * 0.8, 8, iron);
        y.strokeStyle = iron;
        y.lineWidth = 8;
        y.beginPath();
        y.arc(0, 16, 9, 0.9, 5.4);
        y.stroke();
      } else if (k === 4) {
        y.strokeStyle = red;
        y.lineWidth = 9;
        y.beginPath();
        y.arc(0, h * 0.42, w * 0.32, 0, 6.3);
        y.stroke();
        y.strokeStyle = 'rgba(0,0,0,.4)';
        y.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          y.beginPath();
          y.arc(0, h * 0.42, w * 0.32 - 3 + i * 3, 0, 6.3);
          y.stroke();
        }
      } else {
        y.fillStyle = '#d8d2c2';
        y.fillRect(-15, 4, 30, h * 0.72);
        y.shadowColor = 'transparent';
        y.fillStyle = red;
        y.fillRect(-15, 4, 30, 14);
        y.fillStyle = iron;
        for (let i = 0; i < 6; i++) y.fillRect(-10 + (i % 3) * 8, 30 + ((i / 3) | 0) * 26, 4, 20);
      }
    }),
  );
  tile(G.JEWEL, (x, r) => {
    x.fillStyle = '#231a2c';
    x.fillRect(0, 0, TW, TH);
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 8; i++) {
        const a = i * 64 + 32,
          b = k * 96 + 46,
          t = r();
        x.fillStyle = C(r, ['#3a1420', '#1c2440', '#d6cdbb', '#2a1c36']);
        x.beginPath();
        x.roundRect(a - 27, b - 40, 54, 80, 5);
        x.fill();
        const metal = r() < 0.55 ? '#c9ccd0' : '#c9a04a',
          stone = C(r, ['#1f3f9a', '#1f3f9a', '#2fa39a', '#8f1f2a', '#3f8f5a']);
        x.strokeStyle = metal;
        if (t < 0.4) {
          x.lineWidth = 2.6;
          x.beginPath();
          x.arc(a, b - 22, 21, 0.25, 2.9);
          x.stroke();
          for (let q = 0; q < 7; q++) {
            const u = 0.35 + q * 0.4;
            x.fillStyle = q === 3 ? stone : metal;
            x.beginPath();
            x.arc(a + Math.cos(u) * 21, b - 18 + Math.sin(u) * 23, q === 3 ? 6 : 3, 0, 6.3);
            x.fill();
          }
        } else if (t < 0.75)
          for (let q = 0; q < 6; q++) {
            const c1 = a - 15 + (q % 3) * 15,
              d = b - 18 + ((q / 3) | 0) * 32;
            x.lineWidth = 2.4;
            x.beginPath();
            x.arc(c1, d + 5, 5, 0, 6.3);
            x.stroke();
            x.fillStyle = q % 2 ? stone : metal;
            x.beginPath();
            x.ellipse(c1, d - 2, 4, 3.4, 0, 0, 6.3);
            x.fill();
          }
        else {
          x.lineWidth = 5;
          for (let q = 0; q < 3; q++) {
            x.beginPath();
            x.ellipse(a, b - 20 + q * 19, 17, 8, 0, 0, 6.3);
            x.stroke();
          }
        }
        x.fillStyle = 'rgba(255,255,255,.85)';
        for (let q = 0; q < 4; q++) x.fillRect(a - 18 + r() * 36, b - 26 + r() * 50, 1.6, 1.6);
      }
  });
  tile(G.TOYS, (x, r) =>
    shelves(x, r, 3, (y, q, a, b, h, s) => {
      const k = seeded(s + 0.2)(),
        c1 = C(seeded(s), ['#b83a30', '#d09a2c', '#2f6aa0', '#4a9060', '#c8649a']);
      y.fillStyle = c1;
      if (k < 0.3) {
        const R = h * 0.26;
        y.beginPath();
        y.arc(a + R, b - R, R, 0, 6.3);
        y.fill();
        y.fillStyle = '#e8e0cc';
        y.beginPath();
        y.ellipse(a + R, b - R, R * 0.35, R, 0.4, 0, 6.3);
        y.fill();
        y.fillStyle = 'rgba(0,0,0,.25)';
        y.beginPath();
        y.arc(a + R, b - R * 0.8, R, 0.3, 2.9);
        y.fill();
        return R * 2 + 4;
      }
      if (k < 0.6) {
        const w = 56;
        y.beginPath();
        y.roundRect(a, b - 26, w, 18, 5);
        y.fill();
        y.fillStyle = '#9fb6c0';
        y.fillRect(a + 14, b - 38, 26, 13);
        y.fillStyle = '#1e1c1b';
        for (const q1 of [13, 43]) {
          y.beginPath();
          y.arc(a + q1, b - 7, 7, 0, 6.3);
          y.fill();
        }
        return w + 6;
      }
      return packet(['بازیچه', 'توپ', 'رنگ'], ['#b83a30', '#d09a2c', '#2f6aa0', '#4a9060', '#c8649a', '#e6dfcc'])(y, q, a, b, h, s) + 8;
    }),
  );
  // paper things: a calendar with the valley, a map-like landscape print, an old photograph, receipts on a nail
  tile(G.PAPERS, (x, r) => {
    x.fillStyle = '#d8ccb0';
    x.fillRect(0, 0, TW, TH);
    const land = (a: number, b: number, w: number, h: number) => {
      const g = x.createLinearGradient(0, b, 0, b + h * 0.5);
      g.addColorStop(0, '#5f93bd');
      g.addColorStop(1, '#cfdcdc');
      x.fillStyle = g;
      x.fillRect(a, b, w, h);
      for (const [q, c1, o] of [
        [0.42, '#8d8f98', 0.1],
        [0.55, '#b58d68', 0.08],
        [0.72, '#6f8a48', 0.03],
      ] as [number, string, number][]) {
        x.fillStyle = c1;
        x.beginPath();
        x.moveTo(a, b + h);
        for (let i = 0; i <= 16; i++) x.lineTo(a + (w * i) / 16, b + h * (q + (r() - 0.5) * o * 2));
        x.lineTo(a + w, b + h);
        x.fill();
      }
      x.fillStyle = '#33502c';
      for (let i = 0; i < 26; i++) x.fillRect(a + r() * w, b + h * (0.68 + r() * 0.14), 2.6, h * 0.13);
    };
    x.fillStyle = '#efe9da';
    x.fillRect(6, 6, 244, 372);
    land(14, 14, 228, 186);
    x.fillStyle = '#7a1f1a';
    x.font = 'bold 26px "Geeza Pro", Tahoma';
    x.textAlign = 'center';
    x.fillText('جنتری ۱۴۰۵', 128, 226);
    x.fillStyle = '#2c2c2c';
    x.font = '15px "Geeza Pro", Tahoma';
    for (let d = 1; d <= 31; d++) {
      x.fillStyle = d % 7 === 0 ? '#a02c22' : '#2c2c2c';
      x.fillText(d.toLocaleString('fa-IR'), 226 - ((d - 1) % 7) * 33, 258 + (((d - 1) / 7) | 0) * 25);
    }
    x.fillStyle = '#4a3420';
    x.fillRect(262, 8, 244, 170);
    land(272, 18, 224, 150);
    x.fillStyle = '#e8e0ca';
    x.fillRect(262, 192, 118, 184);
    x.fillStyle = '#23466b';
    x.font = 'bold 21px "Geeza Pro", Tahoma';
    ['نرخ امروز', 'کچالو ۲۵', 'پیاز ۳۰', 'سیب ۶۰', 'انگور ۷۰'].forEach((t, i) => x.fillText(t, 321, 222 + i * 34));
    x.fillStyle = '#efe9da';
    x.fillRect(392, 192, 114, 184);
    x.strokeStyle = '#8f2f28';
    x.lineWidth = 3;
    x.strokeRect(398, 198, 102, 172);
    x.fillStyle = '#8f2f28';
    x.font = 'bold 22px "Geeza Pro", Tahoma';
    ['لطفاً', 'قرض', 'نخواهید'].forEach((t, i) => x.fillText(t, 449, 238 + i * 44));
  });
  tile(G.SMALL, (x, r) =>
    pegs(x, r, 10, 4, '#c4b79c', (y, q, w, h) => {
      const c1 = C(q, ['#a83a5a', '#d8b04a', '#3a6f9a', '#dcd2ba', '#5a8a5a', '#7a4a86']);
      y.fillStyle = '#e6dfce';
      y.fillRect(-w * 0.36, 0, w * 0.72, h * 0.84);
      y.shadowColor = 'transparent';
      y.fillStyle = c1;
      for (let i = 0; i < 6; i++) {
        y.beginPath();
        y.arc(-w * 0.2 + (i % 3) * w * 0.2, h * (0.3 + ((i / 3) | 0) * 0.26), w * 0.075, 0, 6.3);
        y.fill();
      }
      y.fillRect(-w * 0.36, 0, w * 0.72, h * 0.12);
    }),
  );
  for (const paint of all) {
    paint();
    yield;
  }
}
