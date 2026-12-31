/** The picture behind the boards of a city of today: an alphabet in each pair of colours and in three faces, then a small picture for each kind of business. Below them stand the joined Dari letters. board.ts reads it. */
import { rng } from '../mb';
import { wares } from '../signs';
import { BLANK, EM, FACES, FA_TOP, GLYPHS, PAIRS, PIC, PICS, STRIP, WIDE } from './board';
import { FA_BASE, FA_EM, FA_LINE, FA_ROWS, FORMS, TIE } from './dari';
import { KINDS } from './kinds';
type X = CanvasRenderingContext2D;
/** Weight, families, and how far it leans. */
const FONTS: [string, string, number][] = [
  ['bold', 'Arial, Helvetica, "Liberation Sans", sans-serif', 0],
  ['900', 'Impact, "Arial Black", "Arial Narrow", "Liberation Sans Narrow", sans-serif', 0],
  ['bold', '"Trebuchet MS", Verdana, "DejaVu Sans", sans-serif', -0.18],
];
export function cityBoards(x: X) {
  x.save();
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  PAIRS.forEach(([bg, fg], p) => {
    for (let f = 0; f < FACES; f++) {
      const y = (p * FACES + f) * STRIP,
        [wt, fam, lean] = FONTS[f];
      x.fillStyle = bg;
      x.fillRect(0, y, WIDE, STRIP);
      if (f) {
        /* the empty stretch of the other faces is the band under a name, a little darker */ x.fillStyle = 'rgba(0,0,0,.16)';
        x.fillRect(0, y, BLANK - 2, STRIP);
      }
      x.fillStyle = fg;
      x.font = `${wt} ${EM}px ${fam}`;
      const cap = x.measureText('H').actualBoundingBoxAscent || EM * 0.716;
      for (const [c, [a, w]] of GLYPHS) {
        const n = x.measureText(c).width,
          k = Math.min(1.25, (w * (f === 1 ? 0.97 : 0.99)) / n);
        x.save();
        x.beginPath();
        x.rect(a - 2, y, w + 4, STRIP);
        x.clip();
        x.setTransform(k, 0, lean * 0.7, (EM * 0.7) / cap, a + w / 2, y + STRIP / 2 + EM * 0.35);
        x.fillText(c, 0, 0);
        x.restore();
      }
    }
  });
  Object.entries(KINDS).forEach(([k, K], i) => {
    x.save();
    x.translate((i % 16) * PIC, PICS * 128 + ((i / 16) | 0) * PIC);
    x.beginPath();
    x.rect(0, 0, PIC, PIC);
    x.clip();
    const r = rng(0.173 + i * 0.0137);
    if (!shown(x, k, r)) {
      x.fillStyle = '#8b98a0';
      x.fillRect(0, 0, PIC, PIC);
      wares(x, K.t, 64, r);
    }
    x.restore();
  });
  x.restore();
}
/** The Dari letters in each pair of colours, in Noto Naskh Arabic. Where a letter joins, its line runs on past the edge, so that no gap shows. */
export async function dariBoards(x: X) {
  const f = new FontFace('Board Naskh', `url(${import.meta.env.BASE_URL}assets/fonts/noto-naskh-arabic-arabic-700-normal.woff2)`);
  document.fonts.add(await f.load());
  x.save();
  x.direction = 'rtl';
  x.textAlign = 'right';
  x.textBaseline = 'alphabetic';
  x.font = `${FA_EM}px "Board Naskh", Arial, sans-serif`;
  const tie = x.measureText(TIE).width;
  PAIRS.forEach(([bg, fg], p) => {
    const y = FA_TOP + p * FA_ROWS * FA_LINE;
    x.fillStyle = bg;
    x.fillRect(0, y, WIDE, FA_ROWS * FA_LINE);
    x.fillStyle = fg;
    for (const [s, [row, a, w]] of FORMS) {
      x.save();
      x.beginPath();
      x.rect(a - 3, y + row * FA_LINE, w + 6, FA_LINE);
      x.clip();
      x.fillText(s, a + w + (s.length > 1 && s.startsWith(TIE) ? tie : 0), y + row * FA_LINE + FA_BASE);
      x.restore();
    }
  });
  x.restore();
}
/** Pictures that Bamyan's painted boards do not have. */
function shown(x: X, kind: string, r: () => number): boolean {
  const bg = (a: string, b: string) => {
      const g = x.createLinearGradient(0, 0, 0, PIC);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      x.fillStyle = g;
      x.fillRect(0, 0, PIC, PIC);
    },
    box = (c: string, a: number, b: number, w: number, h: number) => {
      x.fillStyle = c;
      x.fillRect(a, b, w, h);
    },
    dot = (c: string, a: number, b: number, w: number, h = w, t = 0) => {
      x.fillStyle = c;
      x.beginPath();
      x.ellipse(a, b, w, h, t, 0, 6.3);
      x.fill();
    },
    path = (c: string, w: number, ...p: number[]) => {
      x.beginPath();
      x.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
      if (w) {
        x.strokeStyle = c;
        x.lineWidth = w;
        x.stroke();
      } else {
        x.fillStyle = c;
        x.fill();
      }
    },
    town = (c: string) => {
      for (let i = 0; i < 5; i++) {
        const h = 34 + r() * 54;
        box(c, 6 + i * 24, 128 - h, 21, h);
        for (let y = 128 - h + 7; y < 122; y += 11) for (const q of [4, 12]) box('rgba(255,244,200,.7)', 6 + i * 24 + q, y, 5, 6);
      }
    };
  switch (kind) {
    case 'travel':
      bg('#3f8ccb', '#cfe6ef');
      dot('rgba(255,255,255,.7)', 34, 92, 34, 11);
      dot('rgba(255,255,255,.6)', 96, 104, 30, 9);
      x.translate(64, 56);
      x.rotate(-0.45);
      dot('#f7f8f8', 0, 0, 50, 8);
      path('#dfe4e8', 0, -8, 0, 14, 0, -16, 40, -26, 40);
      path('#eef1f3', 0, -4, 0, 16, 0, -4, -36, -14, -36);
      path('#c23a2e', 0, -48, 0, -34, 0, -44, -22, -54, -22);
      return true;
    case 'dentist':
      bg('#9fd3e2', '#e9f6f8');
      x.fillStyle = '#ffffff';
      x.beginPath();
      x.moveTo(34, 40);
      x.bezierCurveTo(38, 14, 58, 26, 64, 28);
      x.bezierCurveTo(70, 26, 92, 14, 95, 40);
      x.bezierCurveTo(98, 66, 88, 78, 85, 104);
      x.bezierCurveTo(80, 116, 74, 92, 65, 82);
      x.bezierCurveTo(56, 92, 50, 116, 44, 104);
      x.bezierCurveTo(41, 78, 30, 66, 34, 40);
      x.fill();
      dot('rgba(140,190,205,.5)', 48, 48, 5, 13, 0.2);
      return true;
    case 'clinic':
    case 'hospital':
    case 'lab':
      bg('#f2f6f5', '#cfe2e2');
      if (kind === 'lab') {
        path('#d8e8ee', 0, 52, 20, 76, 20, 76, 52, 100, 108, 28, 108, 52, 52);
        path('#c0392f', 0, 44, 74, 84, 74, 100, 108, 28, 108);
        path('#8b9aa2', 4, 52, 20, 52, 52, 28, 108, 100, 108, 76, 52, 76, 20);
      } else {
        dot('#fff', 64, 64, 52);
        box('#b8302a', 50, 24, 28, 80);
        box('#b8302a', 24, 50, 80, 28);
      }
      return true;
    case 'optician':
      bg('#d9e6ee', '#a9bccb');
      x.strokeStyle = '#1d2126';
      x.lineWidth = 7;
      for (const s of [34, 94]) {
        dot('rgba(80,150,190,.45)', s, 66, 25, 20);
        x.stroke();
      }
      path('#1d2126', 6, 58, 62, 64, 58, 70, 62);
      return true;
    case 'office':
    case 'bank':
    case 'atm':
    case 'hotel':
    case 'mall':
    case 'market':
      bg(kind === 'hotel' ? '#1c2f55' : '#6fa3c4', kind === 'hotel' ? '#54608a' : '#dbe7ea');
      town(kind === 'mall' ? '#3a4b5c' : kind === 'hotel' ? '#a88a5e' : '#456079');
      return true;
    case 'exchange':
      bg('#2d6b45', '#174a2c');
      for (let i = 0; i < 4; i++) {
        x.save();
        x.translate(64, 100);
        x.rotate(-0.7 + i * 0.42);
        box(['#c9d8b0', '#d7c79a', '#b6cfc0', '#dcc6b8'][i], -20, -84, 40, 76);
        dot('rgba(40,70,50,.5)', 0, -46, 11, 15);
        x.restore();
      }
      return true;
    case 'school':
    case 'university':
    case 'course':
      bg('#294f86', '#8fb2d0');
      path('#17191d', 0, 64, 26, 118, 48, 64, 70, 10, 48);
      path('#22262c', 0, 34, 60, 64, 73, 94, 60, 94, 86, 64, 98, 34, 86);
      path('#e0b23c', 4, 108, 50, 108, 84);
      dot('#e0b23c', 108, 88, 5, 8);
      return true;
    case 'gym':
      bg('#2b2d31', '#5a5e64');
      box('#c9cdd0', 14, 60, 100, 8);
      for (const s of [18, 32, 86, 100]) box('#b0302a', s, s === 18 || s === 100 ? 42 : 34, 10, s === 18 || s === 100 ? 44 : 60);
      return true;
    case 'weddinghall':
      bg('#5a1c3c', '#c98d9d');
      for (const s of [0, 1]) dot(['rgba(236,190,80,.95)', 'rgba(250,216,130,.95)'][s], 48 + s * 32, 68, 25);
      for (const s of [0, 1]) dot('#8e4460', 48 + s * 32, 68, 17);
      for (let i = 0; i < 16; i++) dot('rgba(255,240,200,.8)', r() * 128, r() * 128, 1.5 + r() * 2);
      return true;
    case 'fastfood':
      bg('#f0c33a', '#d8761f');
      dot('#c98434', 64, 48, 46, 28);
      for (let i = 0; i < 9; i++) dot('#f3e2b4', 34 + r() * 60, 32 + r() * 18, 2.4, 1.6);
      box('#4f8f35', 18, 62, 92, 9);
      box('#c03425', 22, 70, 84, 7);
      box('#5c321b', 18, 76, 92, 14);
      dot('#c98434', 64, 96, 46, 12);
      return true;
    case 'cafe':
      bg('#6b4228', '#c29a6c');
      dot('#efe9dd', 60, 98, 48, 9);
      path('#f7f3ea', 0, 28, 46, 92, 46, 82, 94, 38, 94);
      x.strokeStyle = '#f7f3ea';
      x.lineWidth = 8;
      x.beginPath();
      x.arc(94, 64, 13, -1.4, 1.6);
      x.stroke();
      dot('#3a2012', 60, 47, 29, 6);
      for (const s of [46, 62, 76]) path('rgba(255,255,255,.55)', 4, s, 36, s + 5, 26, s - 2, 14);
      return true;
    case 'sweets':
      bg('#e7a5b6', '#f6e4df');
      path('#d59a4e', 0, 44, 62, 84, 62, 64, 120);
      dot('#f7efe2', 50, 52, 17);
      dot('#a7552f', 78, 50, 17);
      dot('#e0607c', 64, 32, 17);
      return true;
    case 'clothes':
    case 'laundry':
    case 'sports': {
      bg('#dfe2e4', '#a7adb5');
      const c = kind === 'sports' ? '#1f6f45' : '#28456f';
      path(c, 0, 42, 24, 56, 30, 72, 30, 86, 24, 118, 46, 104, 66, 92, 58, 92, 112, 36, 112, 36, 58, 24, 66, 10, 46);
      path('#f4f2ec', 0, 54, 29, 64, 46, 74, 29);
      if (kind === 'sports') box('#f4f2ec', 36, 66, 56, 9);
      else path('#b3282a', 0, 64, 46, 71, 66, 64, 92, 57, 66);
      return true;
    }
    case 'cosmetics':
    case 'beauty':
    case 'gifts':
      bg('#f2cdd8', '#b86584');
      if (kind === 'gifts') {
        box('#a8242e', 26, 48, 76, 64);
        box('#eec25a', 57, 48, 14, 64);
        for (const s of [-1, 1]) dot('#eec25a', 64 + s * 15, 38, 16, 9, s * 0.4);
      } else {
        box('#e8d7a8', 22, 58, 34, 56);
        box('#7c5a28', 32, 42, 14, 16);
        box('#1f2024', 74, 70, 22, 44);
        path('#c22339', 0, 77, 70, 77, 44, 93, 32, 93, 70);
      }
      return true;
    case 'computer':
    case 'electronics':
      bg('#22456b', '#9fc0d4');
      box('#15181c', 12, 26, 104, 64);
      box(kind === 'computer' ? '#5aa3cf' : '#3f8f6c', 18, 32, 92, 52);
      path('rgba(255,255,255,.35)', 0, 18, 32, 58, 32, 32, 84, 18, 84);
      box('#2b3036', 54, 90, 20, 12);
      box('#2b3036', 36, 102, 56, 6);
      return true;
    case 'print':
      bg('#f1f1ec', '#c8cdd2');
      ['#1b9fd0', '#d02f7c', '#f0cf2a', '#22252a'].forEach((c, i) => dot(c, 44 + (i % 2) * 40, 44 + ((i / 2) | 0) * 40, 25));
      return true;
    case 'florist':
      bg('#cfe3c5', '#6d9a5e');
      for (let i = 0; i < 6; i++) path('#2f6a34', 4, 64, 124, 22 + i * 17, 44 + (i % 2) * 20);
      for (let i = 0; i < 6; i++) {
        const a = 22 + i * 17,
          b = 38 + (i % 2) * 20,
          c = ['#c9243b', '#f1d64a', '#f4f0ee', '#d4548c'][i % 4];
        for (let q = 0; q < 5; q++) dot(c, a + Math.cos(q * 1.26) * 8, b + Math.sin(q * 1.26) * 8, 7);
        dot('#e7b03a', a, b, 5);
      }
      return true;
    case 'furniture':
      bg('#d8c8ae', '#a88b66');
      box('#7a2c2a', 22, 42, 84, 40);
      box('#8f3a34', 14, 64, 100, 32);
      box('#6a2422', 10, 54, 16, 44);
      box('#6a2422', 102, 54, 16, 44);
      box('#3a2418', 20, 98, 6, 12);
      box('#3a2418', 102, 98, 6, 12);
      return true;
    case 'birds':
      bg('#bfe0ea', '#eaf3e0');
      path('#6b4a2c', 6, 4, 92, 124, 84);
      dot('#e6c22e', 60, 62, 25, 20, -0.5);
      dot('#e6c22e', 80, 42, 14);
      path('#d9822a', 0, 92, 38, 106, 44, 92, 48);
      dot('#1b1b1b', 84, 39, 2.6);
      path('#b8901c', 0, 48, 60, 18, 92, 34, 74);
      return true;
    case 'garage':
    case 'carparts':
    case 'cardealer':
      bg('#aeb9c2', '#5f6b75');
      path('#c5312a', 0, 8, 86, 14, 62, 36, 58, 50, 38, 88, 38, 104, 60, 120, 66, 120, 86);
      path('#bcd6e0', 0, 42, 58, 53, 43, 68, 43, 68, 58);
      path('#bcd6e0', 0, 73, 58, 73, 43, 86, 43, 96, 58);
      for (const s of [34, 96]) {
        dot('#17181a', s, 88, 14);
        dot('#a9afb3', s, 88, 6);
      }
      return true;
    case 'fuel':
      bg('#f0c62f', '#d77a1c');
      box('#b3241f', 30, 24, 52, 88);
      box('#e9eef0', 38, 34, 36, 24);
      path('#2a2a2c', 6, 82, 50, 100, 60, 100, 98, 88, 98);
      return true;
    case 'restaurant':
      return false;
  }
  return false;
}
