/** Heaps of round goods made of single pieces, for the batch of close props (props.ts). The mesh builder draws a plain heap further away. */
import * as THREE from 'three';
import { rng, type Rnd } from '../mb';
import { P } from './kinds';
export interface PileGeo {
  kind: number;
  lite: boolean;
  key: string;
  p: number[];
  n: number[];
  uv: number[];
  t: number[];
  ix: number[];
  rough: number;
}
type Pt = [number, number, number];
const N = 128;
function paint(f: (x: CanvasRenderingContext2D, r: Rnd) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d')!;
  f(x, rng(0.43));
  return c;
}
const spots = (x: CanvasRenderingContext2D, r: Rnd, n: number, c: string[], a: number, b: number) => {
  for (let i = 0; i < n; i++) {
    x.fillStyle = c[(r() * c.length) | 0];
    const px = r() * N,
      py = r() * N,
      w = a + r() * b,
      h = a + r() * b * 0.7;
    for (const o of [0, N, -N]) {
      x.beginPath();
      x.ellipse(px + o, py, w, h, r() * 3, 0, 6.3);
      x.fill();
    }
  }
};
const flat = (c: string) => (x: CanvasRenderingContext2D) => {
  x.fillStyle = c;
  x.fillRect(0, 0, N, N);
};
/** Skins: u runs round the piece, v from the bottom to the stalk. */
const SKIN: Record<string, (x: CanvasRenderingContext2D, r: Rnd) => void> = {
  potato: (x, r) => {
    flat('#b08a58')(x);
    spots(x, r, 60, ['rgba(120,86,48,.28)', 'rgba(206,172,120,.3)', 'rgba(94,66,38,.25)'], 3, 14);
    spots(x, r, 26, ['rgba(70,46,26,.7)'], 0.8, 1.6);
  },
  onion: (x, r) => {
    const g = x.createLinearGradient(0, 0, 0, N);
    g.addColorStop(0, '#d8b27a');
    g.addColorStop(0.3, '#a8503c');
    g.addColorStop(1, '#7a2e34');
    x.fillStyle = g;
    x.fillRect(0, 0, N, N);
    for (let i = 0; i < 40; i++) {
      x.fillStyle = r() < 0.5 ? 'rgba(60,16,20,.28)' : 'rgba(238,190,150,.25)';
      x.fillRect(r() * N, 0, 1 + r() * 2, N);
    }
  },
  apple: (x, r) => {
    flat('#96352a')(x);
    for (let i = 0; i < 70; i++) {
      x.fillStyle = r() < 0.6 ? 'rgba(206,150,60,.2)' : 'rgba(90,14,14,.25)';
      x.fillRect(r() * N, r() * 30, 1.5, 60 + r() * 60);
    }
    spots(x, r, 50, ['rgba(236,206,140,.5)'], 0.4, 0.8);
    x.fillStyle = 'rgba(176,170,70,.6)';
    x.fillRect(0, 0, N, 14);
    x.fillStyle = '#3c2a18';
    x.fillRect(0, 0, N, 4);
  },
  tomato: (x, r) => {
    flat('#a5341f')(x);
    spots(x, r, 14, ['rgba(214,110,50,.3)', 'rgba(130,20,14,.3)'], 6, 18);
    x.fillStyle = '#44592a';
    x.fillRect(0, 0, N, 10);
  },
  apricot: (x, r) => {
    flat('#cf8a35')(x);
    spots(x, r, 24, ['rgba(178,80,30,.35)', 'rgba(226,170,80,.4)'], 5, 18);
    x.fillStyle = 'rgba(110,56,20,.5)';
    x.fillRect(60, 0, 3, N);
  },
  walnut: (x, r) => {
    flat('#9a744a')(x);
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = r() < 0.6 ? 'rgba(72,46,24,.7)' : 'rgba(206,170,120,.5)';
      x.lineWidth = 1.6;
      const a = r() * N,
        b = r() * N;
      x.beginPath();
      x.moveTo(a, b);
      x.quadraticCurveTo(a + 8, b + 6, a + r() * 14 - 7, b + 16);
      x.stroke();
    }
  },
  water: (x, r) => {
    flat('#5f7f43')(x);
    for (let i = 0; i < 10; i++) {
      x.strokeStyle = '#1d3a1c';
      x.lineWidth = 7;
      x.beginPath();
      const a = (i + 0.5) * 12.8;
      x.moveTo(a, 0);
      for (let y = 0; y <= N; y += 7) x.lineTo(a + (r() - 0.5) * 7, y);
      x.stroke();
    }
    spots(x, r, 60, ['rgba(140,164,96,.3)', 'rgba(20,40,20,.25)'], 1, 4);
  },
  melon: (x, r) => {
    flat('#c49a3a')(x);
    for (let i = 0; i < 9; i++) {
      x.fillStyle = 'rgba(98,110,44,.38)';
      x.fillRect(i * 14.2, 0, 3.5, N);
    }
    x.strokeStyle = 'rgba(226,206,150,.6)';
    x.lineWidth = 0.9;
    for (let i = 0; i < 190; i++) {
      const a = r() * N,
        b = r() * N;
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(a + r() * 16 - 8, b + r() * 16 - 8);
      x.stroke();
    }
  },
  grape: (x, r) => {
    flat('#93a24a')(x);
    spots(x, r, 14, ['rgba(200,206,130,.35)', 'rgba(90,96,40,.3)'], 5, 16);
  },
  cabbage: (x, r) => {
    flat('#8fa765')(x);
    x.strokeStyle = 'rgba(206,220,170,.75)';
    for (let i = 0; i < 16; i++) {
      x.lineWidth = 1 + r() * 2;
      const a = r() * N;
      x.beginPath();
      x.moveTo(a, N);
      x.quadraticCurveTo(a + r() * 30 - 15, 60, a + r() * 60 - 30, 0);
      x.stroke();
    }
    spots(x, r, 12, ['rgba(60,86,40,.35)'], 6, 18);
  },
  carrot: (x, r) => {
    flat('#c4642a')(x);
    for (let i = 0; i < 30; i++) {
      x.fillStyle = 'rgba(120,50,16,.3)';
      x.fillRect(r() * N, r() * N, 14, 1.4);
    }
    x.fillStyle = '#5a6b34';
    x.fillRect(0, 0, N, 8);
  },
  egg: (x, r) => {
    flat('#e2cfb4')(x);
    spots(x, r, 30, ['rgba(180,140,100,.12)'], 1, 4);
  },
  pom: (x, r) => {
    flat('#a8372f')(x);
    spots(x, r, 26, ['rgba(206,140,80,.35)', 'rgba(110,20,26,.35)'], 5, 18);
    x.fillStyle = '#7a4a2c';
    x.fillRect(0, 0, N, 9);
  },
};
interface Spec {
  skin: string;
  r: number;
  asp: number;
  at: (r: Rnd) => Pt[];
  flat?: number;
  rough: number;
  under?: [number, number, number, number];
  lie?: boolean;
  seg?: number;
}
const dome =
  (rx: number, rz: number, h: number, s: number, sq = 2) =>
  (r: Rnd) => {
    const o: Pt[] = [],
      n = Math.ceil(rx / s) + 1,
      m = Math.ceil(rz / (s * 0.87)) + 1;
    for (let j = -m; j <= m; j++)
      for (let i = -n; i <= n; i++) {
        const x = (i + (j & 1) * 0.5) * s + (r() - 0.5) * s * 0.3,
          z = j * s * 0.87 + (r() - 0.5) * s * 0.3,
          q = Math.abs(x / rx) ** sq + Math.abs(z / rz) ** sq;
        if (q <= 1) o.push([x, h * (1 - q ** 1.15) + (r() - 0.35) * s * 0.28, z]);
      }
    return o;
  };
const stack = (nx: number, nz: number, s: number) => (r: Rnd) => {
  const o: Pt[] = [];
  for (let a = nx, b = nz, l = 0; a > 0 && b > 0; a--, b--, l++)
    for (let i = 0; i < a; i++)
      for (let j = 0; j < b; j++) o.push([(i - (a - 1) / 2) * s + (r() - 0.5) * 0.02, s * 0.45 + l * s * 0.72, (j - (b - 1) / 2) * s + (r() - 0.5) * 0.02]);
  return o;
};

const SPEC: [number, Spec][] = [
  [P.POTATO, { skin: 'potato', r: 0.037, asp: 1.35, at: dome(0.23, 0.23, 0.13, 0.07), rough: 0.9, under: [0.22, 0.22, 0.12, 0] }],
  [P.ONION, { skin: 'onion', r: 0.036, asp: 0.95, at: dome(0.25, 0.2, 0.11, 0.07, 3), rough: 0.5, under: [0.24, 0.19, 0.1, 0] }],
  [P.APPLE, { skin: 'apple', r: 0.037, asp: 0.9, at: dome(0.25, 0.2, 0.11, 0.072, 3), rough: 0.4, under: [0.24, 0.19, 0.1, 0] }],
  [P.TOMATO, { skin: 'tomato', r: 0.034, asp: 0.85, at: dome(0.25, 0.2, 0.1, 0.067, 3), rough: 0.35, under: [0.24, 0.19, 0.09, 0] }],
  [P.APRICOT, { skin: 'apricot', r: 0.021, asp: 0.95, at: dome(0.2, 0.2, 0.1, 0.043), rough: 0.7, under: [0.2, 0.2, 0.1, 0], seg: 6 }],
  [P.WALNUT, { skin: 'walnut', r: 0.02, asp: 1.1, at: dome(0.21, 0.21, 0.11, 0.043), rough: 0.85, under: [0.21, 0.21, 0.11, 0], seg: 6 }],
  [P.WATER, { skin: 'water', r: 0.125, asp: 1.2, at: stack(4, 3, 0.26), rough: 0.35, lie: true, seg: 12 }],
  [P.MELON, { skin: 'melon', r: 0.09, asp: 1.45, at: stack(5, 2, 0.19), rough: 0.6, lie: true, seg: 10 }],
  [P.CABBAGE, { skin: 'cabbage', r: 0.095, asp: 0.92, at: stack(4, 3, 0.19), rough: 0.6, seg: 10 }],
  [P.POM, { skin: 'pom', r: 0.046, asp: 0.92, at: dome(0.25, 0.2, 0.11, 0.09, 3), rough: 0.45, under: [0.24, 0.19, 0.09, 0] }],
  [
    P.CARROT,
    {
      skin: 'carrot',
      r: 0.02,
      asp: 4,
      at: (r) => Array.from({ length: 34 }, (_, i) => [(r() - 0.5) * 0.34, 0.03 + ((i / 9) | 0) * 0.032, (r() - 0.5) * 0.2] as Pt),
      rough: 0.7,
      lie: true,
      flat: 1,
      seg: 6,
    },
  ],
  [
    P.EGGS,
    {
      skin: 'egg',
      r: 0.022,
      asp: 1.3,
      at: () => Array.from({ length: 30 }, (_, i) => [((i % 6) - 2.5) * 0.048, 0.03, (((i / 6) | 0) - 2) * 0.048] as Pt),
      rough: 0.6,
      seg: 7,
    },
  ],
  [
    P.GRAPE,
    {
      skin: 'grape',
      r: 0.0115,
      asp: 1.25,
      at: (r) => {
        const o: Pt[] = [];
        for (let b = 0; b < 8; b++) {
          const cx = ((b % 4) - 1.5) * 0.115,
            cz = (((b / 4) | 0) - 0.5) * 0.17,
            a = (r() - 0.5) * 0.9;
          for (let i = 0; i < 26; i++) {
            const t = i / 26,
              w = 0.046 * (1 - t * 0.65),
              d = (t - 0.5) * 0.15,
              e = (r() * 2 - 1) * w;
            o.push([cx + e * Math.cos(a) - d * Math.sin(a), 0.012 + 0.045 * (1 - (e / w) ** 2) * r(), cz + d * Math.cos(a) + e * Math.sin(a)]);
          }
        }
        return o;
      },
      rough: 0.35,
      under: [0.23, 0.17, 0.02, 0],
      seg: 5,
    },
  ],
];
function build(kind: number, s: Spec, lite: boolean): PileGeo {
  const r = rng(kind * 0.0371),
    g: PileGeo = { kind, lite, key: 'pile_' + s.skin, p: [], n: [], uv: [], t: [], ix: [], rough: s.rough },
    e = new THREE.Euler(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    w = new THREE.Vector3();
  const S = lite ? Math.max(4, Math.round((s.seg ?? 8) * 0.55)) : (s.seg ?? 8),
    R = lite ? 3 : Math.max(3, Math.round(S * 0.6));
  if (s.under) {
    const [a, b, h] = s.under,
      o = g.p.length / 3;
    for (let j = 0; j <= 2; j++)
      for (let i = 0; i <= 10; i++) {
        const t = (i / 10) * Math.PI * 2,
          k = [1, 0.7, 0][j];
        g.p.push(Math.cos(t) * a * k, h * (1 - k * k) - 0.02, Math.sin(t) * b * k);
        g.n.push(0, 1, 0);
        g.uv.push(0.3 + i * 0.02, 0.5);
        g.t.push(58, 52, 46, 0);
      }
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 10; i++) {
        const c = o + j * 11 + i;
        g.ix.push(c, c + 11, c + 1, c + 1, c + 11, c + 12);
      }
  }
  for (const [x, y, z] of s.at(r)) {
    const o = g.p.length / 3,
      k = s.r * (0.86 + r() * 0.26),
      tn = 0.82 + r() * 0.2;
    e.set(
      s.lie ? Math.PI / 2 + (r() - 0.5) * 0.3 : (r() - 0.5) * (kind === P.EGGS ? 0 : 2.4),
      s.lie && !s.flat ? (r() - 0.5) * 0.4 : r() * 6.28,
      s.lie ? (r() - 0.5) * (s.flat ? 6 : 0.5) : (r() - 0.5) * (kind === P.EGGS ? 0 : 1.6),
    );
    q.setFromEuler(e);
    const wob = r() * 6;
    for (let j = 0; j <= R; j++)
      for (let i = 0; i <= S; i++) {
        const a = (i / S) * Math.PI * 2,
          b = (j / R) * Math.PI,
          rr = Math.sin(b) * (1 + (s.skin === 'potato' ? 0.12 * Math.sin(a * 2 + wob + b) : 0)) * (s.flat ? 0.45 + 0.55 * (j / R) : 1);
        v.set(Math.cos(a) * rr * k, -Math.cos(b) * k * s.asp, Math.sin(a) * rr * k).applyQuaternion(q);
        w.set(Math.cos(a) * Math.sin(b), -Math.cos(b) / s.asp, Math.sin(a) * Math.sin(b))
          .normalize()
          .applyQuaternion(q);
        g.p.push(x + v.x, y + v.y + (s.under ? k * 0.35 : 0), z + v.z);
        g.n.push(w.x, w.y, w.z);
        g.uv.push(i / S, 1 - j / R);
        const sh = tn * (0.62 + 0.38 * Math.min(1, Math.max(0, w.y * 0.7 + 0.6)));
        g.t.push(Math.min(255, Math.sqrt(sh) * 255), Math.min(255, Math.sqrt(sh) * 253), Math.min(255, Math.sqrt(sh) * 250), 0);
      }
    for (let j = 0; j < R; j++)
      for (let i = 0; i < S; i++) {
        const c = o + j * (S + 1) + i;
        if (j) g.ix.push(c, c + S + 1, c + 1);
        if (j < R - 1) g.ix.push(c + 1, c + S + 1, c + S + 2);
      }
  }
  return g;
}
export function piles() {
  const tex: { key: string; img: HTMLCanvasElement }[] = Object.entries(SKIN).map(([k, f]) => ({ key: 'pile_' + k, img: paint(f) }));
  return { tex, geo: SPEC.flatMap(([k, s]) => [build(k, s, false), build(k, s, true)]) };
}
