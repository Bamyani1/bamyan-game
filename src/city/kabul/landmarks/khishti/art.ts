/** The pictures on the mosque, painted by rule: one square each, stacked. Order: ART in mesh.ts. No letters anywhere. */
import { arrayTex } from '../../../../world/town/material';
export const S = 512;
export type Pen = OffscreenCanvasRenderingContext2D;
export function dice(n: number) {
  let s = n * 7919 + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
export const rgb = (c: number, k = 1) => `rgb(${[16, 8, 0].map((b) => Math.min(255, ((c >> b) & 255) * k) | 0).join()})`;
export const fill = (g: Pen, c: number) => {
  g.fillStyle = rgb(c);
  g.fillRect(0, 0, S, S);
};
export function rect(g: Pen, c: number, x: number, y: number, w: number, h: number, k = 1) {
  g.fillStyle = rgb(c, k);
  g.fillRect(x, y, w, h);
}
export function star(g: Pen, x: number, y: number, r: number, n: number, inner: number, c: number) {
  g.fillStyle = rgb(c);
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / n) * Math.PI,
      q = i & 1 ? r * inner : r;
    g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q);
  }
  g.fill();
}
/** Slabs in rows, each with its own shade, joints between. */
export function slabs(g: Pen, seed: number, cols: number, rows: number, base: number[], joint: number, gap: number, shift: number) {
  const r = dice(seed),
    w = S / cols,
    h = S / rows;
  fill(g, joint);
  for (let j = 0; j < rows; j++)
    for (let i = -1; i <= cols; i++) {
      const at = ((i + cols) % cols) + j * cols,
        q = dice(seed + at * 31),
        c = base[(q() * base.length) | 0],
        k = 0.93 + 0.12 * q(),
        x = (i + (j % 2 ? shift : 0)) * w;
      rect(g, c, x + gap / 2, j * h + gap / 2, w - gap, h - gap, k);
      g.globalAlpha = 0.1;
      for (let n = 0; n < 5; n++) rect(g, q() < 0.5 ? 0xffffff : 0x8a7150, x + gap + q() * w * 0.7, j * h + gap + q() * (h - 8), q() * w * 0.3, 2 + q() * 5);
      g.globalAlpha = 1;
    }
  void r;
}
/** A tendril that swings along a band, with leaves and flowers. */
export function tendril(g: Pen, line: number, flower: number, waves: number, amp: number, mid: number, width: number, along: 'x' | 'y') {
  const p = (t: number, o = 0): [number, number] => {
    const q = mid + Math.sin(t * waves * Math.PI * 2 + o) * amp;
    return along === 'x' ? [t * S, q] : [q, t * S];
  };
  g.strokeStyle = rgb(line);
  g.lineWidth = width;
  for (const o of [0, Math.PI]) {
    g.beginPath();
    for (let i = -2; i <= 130; i++) g.lineTo(...p(i / 128, o));
    g.stroke();
  }
  for (let i = 0; i < waves * 2; i++)
    for (const [d, r] of [[0.25, 3.4], [0, 2.3]]) {
      const [x, y] = p((i + d * 2) / (waves * 2), 0);
      for (const e of along === 'x' ? [-S, 0, S] : [0]) star(g, x + e, d ? (along === 'x' ? mid : y) : y, width * r, 8, 0.55, d ? flower : line);
    }
  for (let i = 0; i < waves * 8; i++) {
    const t = i / (waves * 8),
      [x, y] = p(t),
      a = i * 2.4;
    g.fillStyle = rgb(line);
    g.beginPath();
    g.ellipse(x + Math.cos(a) * width * 2.6, y + Math.sin(a) * width * 2.6, width * 1.9, width * 0.8, a, 0, 7);
    g.fill();
  }
}
/** Pointed arch as a path; y down. */
export function arch(g: Pen, x0: number, x1: number, foot: number, spring: number, top: number) {
  const c = (x0 + x1) / 2;
  g.beginPath();
  g.moveTo(x0, foot);
  g.lineTo(x0, spring);
  g.quadraticCurveTo(x0 + (c - x0) * 0.12, top + (spring - top) * 0.22, c, top);
  g.quadraticCurveTo(x1 - (x1 - c) * 0.12, top + (spring - top) * 0.22, x1, spring);
  g.lineTo(x1, foot);
  g.closePath();
}
const PAINT: ((g: Pen) => void)[] = [
  /* slabs of pale stone */ (g) => slabs(g, 3, 4, 8, [0xd5ccb8, 0xcdc3ad, 0xdad2c1, 0xc6bba4, 0xd2c7b1], 0xa99a7e, 3, 0.5),
  /* turquoise squares, yellow crossings on olive */ (g) => {
    fill(g, 0x7e8d52);
    const n = 3,
      w = S / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = i * w,
          y = j * w;
        rect(g, 0x2f7f86, x + w * 0.16, y + w * 0.16, w * 0.68, w * 0.68);
        rect(g, 0x55b0b4, x + w * 0.21, y + w * 0.21, w * 0.58, w * 0.58);
        star(g, x + w / 2, y + w / 2, w * 0.2, 4, 0.5, 0x2b6f86);
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) star(g, x + a * w, y + b * w, w * 0.2, 4, 0.55, 0xd9bb4a);
      }
  },
  /* the blue band */ (g) => {
    fill(g, 0x34457f);
    tendril(g, 0xd8dbe4, 0x6db7c4, 3, 120, 256, 11, 'x');
    for (const y of [0, 472]) {
      rect(g, 0x24305c, 0, y, S, 40);
      for (let i = 0; i < 16; i++) star(g, i * 32 + 16, y + 20, 13, 4, 0.5, 0x7fb6c2);
    }
  },
  /* dark green rows */ (g) => {
    const q = dice(8);
    fill(g, 0x2f4433);
    for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) rect(g, j % 3 === 1 ? 0x5f7f56 : 0x4b6a4c, i * 51.2 + 2, j * 51.2 + 2, 47.2, 47.2, 0.88 + q() * 0.24);
  },
  /* upright strip */ (g) => {
    fill(g, 0x2d7277);
    g.save();
    g.scale(1, 1 / 3);
    g.restore();
    tendril(g, 0xe4dcbb, 0xd9bb4a, 2, 90, 256, 17, 'y');
    for (const x of [0, 462]) {
      rect(g, 0xe6dcc4, x, 0, 50, S);
      rect(g, 0x1f5358, x + 15, 0, 20, S);
    }
  },
  /* round star, also the field over the arches of the minaret */ (g) => {
    fill(g, 0x2f7f8c);
    for (const [r, c] of [[250, 0xe4dcbb], [226, 0x27407a], [150, 0x4fa9b0]] as const) {
      g.fillStyle = rgb(c);
      g.beginPath();
      g.arc(256, 256, r, 0, 7);
      g.fill();
    }
    star(g, 256, 256, 210, 8, 0.62, 0x4fa9b0);
    star(g, 256, 256, 150, 8, 0.6, 0x27407a);
    star(g, 256, 256, 80, 8, 0.6, 0xe4dcbb);
  },
  /* white marble under foot */ (g) => slabs(g, 21, 8, 8, [0xd2cec4, 0xcac5ba, 0xd8d4cb, 0xc3beb1], 0xaaa598, 2.5, 0),
  /* sky-blue paint in plates */ (g) => {
    const q = dice(5);
    fill(g, 0x5fa9d6);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) rect(g, 0x68b2dd, i * 64 + 1, j * 64 + 1, 62, 62, 0.96 + q() * 0.08);
    g.globalAlpha = 0.07;
    for (let i = 0; i < 90; i++) rect(g, q() < 0.6 ? 0xffffff : 0x4a6a80, q() * 480, q() * 440, 3 + q() * 14, 12 + q() * 60);
    g.globalAlpha = 1;
  },
  /* metal sheet with standing seams */ (g) => {
    const q = dice(9);
    for (let i = 0; i < 4; i++) {
      rect(g, 0xd2cfc6, i * 128, 0, 128, S, 0.95 + q() * 0.07);
      rect(g, 0xf2efe6, i * 128, 0, 6, S);
      rect(g, 0x8e8a80, i * 128 + 6, 0, 5, S);
    }
    rect(g, 0xa29e94, 0, 250, S, 3);
  },
  /* plain stone */ (g) => {
    const q = dice(4);
    fill(g, 0xf1f1f1);
    g.globalAlpha = 0.09;
    for (let i = 0; i < 1400; i++) rect(g, q() < 0.5 ? 0xffffff : 0x4a4238, q() * S, q() * S, 1 + q() * 7, 1 + q() * 5);
    g.globalAlpha = 1;
  },
  /* white window with small panes and rays in its arch */ (g) => {
    fill(g, 0x1d2529);
    const q = dice(12);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) rect(g, 0x2b373d, i * 128, j * 128, 128, 128, 0.7 + q() * 0.6);
    g.strokeStyle = rgb(0xe6e2d6);
    const line = (w: number, ...p: number[]) => {
      g.lineWidth = w;
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    };
    line(30, 0, 505, S, 505);
    line(26, 8, S, 8, 200);
    line(26, 504, S, 504, 200);
    line(20, 0, 235, S, 235);
    for (const x of [130, 256, 382]) line(x === 256 ? 26 : 16, x, S, x, 235);
    line(13, 0, 370, S, 370);
    for (let i = 1; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      line(12, 256 - Math.cos(a) * 90, 235 - Math.sin(a) * 80, 256 - Math.cos(a) * 330, 235 - Math.sin(a) * 300);
    }
    g.lineWidth = 12;
    g.beginPath();
    g.ellipse(256, 235, 90, 80, 0, Math.PI, 0);
    g.stroke();
    g.lineWidth = 34;
    g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const s = -Math.cos((i / 24) * Math.PI);
      g.lineTo(256 + s * 256, 236 - 236 * (0.86 * Math.sqrt(Math.max(0, 1 - s * s)) + 0.14 * (1 - Math.abs(s))));
    }
    g.stroke();
  },
  /* one tall blue pane */ (g) => {
    const l = g.createLinearGradient(0, 0, 0, S);
    l.addColorStop(0, '#3d8794');
    l.addColorStop(1, '#22606f');
    g.fillStyle = l;
    g.fillRect(0, 0, S, S);
    rect(g, 0x9fc6c8, 0, 246, S, 14);
    for (const x of [0, 486]) rect(g, 0x9aa39c, x, 0, 26, S);
  },
  /* the inside of a niche in the wall: tiles, a lamp of flowers */ (g) => {
    fill(g, 0x2f7f80);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) rect(g, (i + j) % 2 ? 0x3c8f8c : 0x357f86, i * 85.3 + 2, j * 64 + 2, 81, 60);
    g.lineWidth = 16;
    g.strokeStyle = rgb(0xd9cf9f);
    arch(g, 40, 472, 540, 230, 40);
    g.stroke();
    tendril(g, 0xd9d3b4, 0xc9a040, 1, 70, 256, 12, 'y');
    star(g, 256, 260, 74, 8, 0.6, 0x28406f);
    star(g, 256, 260, 40, 8, 0.6, 0xe0c766);
  },
];
/** All pictures as one stack; between two of them the page gets a turn. */
export async function paint(PICTURES = PAINT) {
  const d = new Uint8Array(S * S * 4 * PICTURES.length),
    c = new OffscreenCanvas(S, S),
    g = c.getContext('2d', { willReadFrequently: true })!;
  for (const [i, f] of PICTURES.entries()) {
    g.clearRect(0, 0, S, S);
    f(g);
    const row = S * 4,
      px = g.getImageData(0, 0, S, S).data;
    /* v runs up the wall */ for (let y = 0; y < S; y++) d.set(px.subarray(y * row, y * row + row), i * S * row + (S - 1 - y) * row);
    await new Promise((r) => setTimeout(r));
  }
  return arrayTex(d, S, PICTURES.length, true);
}
