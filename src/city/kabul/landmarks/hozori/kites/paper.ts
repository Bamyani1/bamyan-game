/** What the kites look like: thin coloured paper on two sticks, square, standing on its corner, without a tail. Patterns are made up; they are plain shapes and mean nothing. */
import * as THREE from 'three';
type C = CanvasRenderingContext2D;
const S = 256,
  COLS = 4,
  ROWS = 2;
/** ground, then shapes: w wings left and right, d diamond, e eyes, s stripes, c chevron, t top, b bottom corner, o ring */
const PAPERS: [string, [string, string][]][] = [
  /* lent: brown paper with a patch */ ['#c9ab7c', [['b', '#7f93a6'], ['p', '#e4d9bf']]],
  ['#2f74b8', [['w', '#f3ecd9'], ['d', '#e9a23a']]],
  ['#d8502c', [['c', '#f4c84a'], ['b', '#f7ead0']]],
  ['#7a4fa3', [['t', '#ef9ac0'], ['e', '#f6e8d2']]],
  ['#2a9d93', [['s', '#f5efdc'], ['d', '#d9552f']]],
  ['#f0c02e', [['w', '#2f4f93'], ['o', '#fdf3d6']]],
  /* the prize: silk paper, many small cuts */ ['#f7efe0', [['t', '#b5283c'], ['s', '#d99a2b'], ['d', '#b5283c'], ['o', '#f7e3a8'], ['b', '#b5283c']]],
  /* the old master's */ ['#27305c', [['w', '#e8e2d2'], ['c', '#e08a2c'], ['e', '#e8e2d2']]],
];
export const PAPER_COUNT = PAPERS.length;
/** The colour one sees from far. */
export const hue = (i: number) => PAPERS[i][0];
/** In here the kite stands on its corner: middle 0, top at y -1, right at x 1. */
function shape(x: C, k: string, col: string) {
  const P = (...p: number[]) => {
    x.beginPath();
    for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
    x.closePath();
    x.fill();
  };
  const ring = (a: number, b: number, r: number, hole = 0) => {
    x.beginPath();
    x.arc(a, b, r, 0, 2 * Math.PI);
    if (hole) x.arc(a, b, hole, 2 * Math.PI, 0, true);
    x.fill();
  };
  x.fillStyle = col;
  if (k === 'w') for (const s of [-1, 1]) P(s, 0, s * 0.42, -0.58, s * 0.42, 0.58);
  if (k === 'd') P(0, -0.34, 0.34, 0, 0, 0.34, -0.34, 0);
  if (k === 't') P(0, -1, 0.45, -0.55, 0, -0.35, -0.45, -0.55);
  if (k === 'b') P(0, 1, 0.34, 0.66, -0.34, 0.66);
  if (k === 'c') P(-1, 0, 0, -0.62, 1, 0, 0.84, 0.16, 0, -0.3, -0.84, 0.16);
  if (k === 's') for (const y of [0.3, 0.52]) P(-1 + y, y, 1 - y, y, 0.88 - y, y + 0.12, -0.88 + y, y + 0.12);
  if (k === 'e') for (const s of [-1, 1]) ring(s * 0.34, -0.06, 0.17, 0.08);
  if (k === 'o') ring(0, 0, 0.24, 0.15);
  if (k === 'p') {
    x.rotate(0.3);
    x.fillRect(0.12, -0.42, 0.4, 0.34);
    x.rotate(-0.3);
  }
}
let mat: THREE.MeshStandardMaterial | null = null;
/** One picture with all papers, and one material: the light comes through it. */
export function paper() {
  if (mat) return mat;
  const k = document.createElement('canvas');
  k.width = S * COLS;
  k.height = S * ROWS;
  const x = k.getContext('2d')!;
  PAPERS.forEach(([ground, parts], i) => {
    x.save();
    x.translate((i % COLS) * S, Math.floor(i / COLS) * S);
    x.beginPath();
    x.rect(0, 0, S, S);
    x.clip();
    x.fillStyle = ground;
    x.fillRect(0, 0, S, S);
    /* fibres and folds of thin paper */ for (let n = 0; n < 260; n++) {
      const r = (q: number) => Math.abs(Math.sin(n * 12.9 + q * 78.2 + i) * 43758.5) % 1;
      x.fillStyle = `rgba(${n % 2 ? '255,250,235' : '70,50,30'},${0.02 + 0.05 * r(3)})`;
      x.fillRect(r(1) * S, r(2) * S, 2 + r(4) * 40, 1 + r(5) * 2);
    }
    x.save();
    /* canvas corner to corner: its top right corner is the top of the kite */ x.translate(S / 2, S / 2);
    x.rotate(Math.PI / 4);
    x.scale(S * Math.SQRT1_2, S * Math.SQRT1_2);
    for (const [s, c] of parts) shape(x, s, c);
    x.strokeStyle = 'rgba(66,44,22,.8)';
    x.lineCap = 'round';
    x.lineWidth = 0.035;
    x.beginPath();
    x.moveTo(0, -1);
    x.lineTo(0, 1);
    x.stroke();
    x.lineWidth = 0.028;
    x.beginPath();
    x.moveTo(-0.97, 0);
    x.quadraticCurveTo(0, -0.62, 0.97, 0);
    x.stroke();
    x.restore();
    /* the hem, glued over a thread */ x.strokeStyle = 'rgba(40,26,14,.28)';
    x.lineWidth = 7;
    x.strokeRect(1, 1, S - 2, S - 2);
    x.restore();
  });
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, map: t, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }));
}
/** Squares along one side of a kite. */ export const CELLS = 6;
const N = CELLS + 1;
export const CORNERS = N * N;
/** Corner i of a kite one metre from tip to tip: x left, y up, z to the hand; and its place in the picture. */
export function corner(i: number, cell: number, o: { x: number; y: number; z: number; u: number; v: number }) {
  const a = (i % N) / CELLS,
    b = Math.floor(i / N) / CELLS;
  o.x = (a - b) / 2;
  o.y = (a + b - 1) / 2;
  o.z = -o.x * o.x * 0.5;
  o.u = ((cell % COLS) + 0.012 + a * 0.976) / COLS;
  o.v = 1 - (Math.floor(cell / COLS) + 0.012 + (1 - b) * 0.976) / ROWS;
  return o;
}
/** The triangles of n kites. */
export function weave(n: number) {
  const ix: number[] = [];
  for (let k = 0; k < n; k++)
    for (let j = 0; j < CELLS; j++)
      for (let i = 0; i < CELLS; i++) {
        const a = k * CORNERS + j * N + i;
        ix.push(a, a + 1, a + N, a + 1, a + N + 1, a + N);
      }
  return ix;
}
/** A kite that hangs or lies somewhere. */
export function still(cell: number, size: number) {
  const P: number[] = [],
    U: number[] = [],
    o = { x: 0, y: 0, z: 0, u: 0, v: 0 };
  for (let i = 0; i < CORNERS; i++) {
    corner(i, cell, o);
    P.push(o.x * size, o.y * size, o.z * size);
    U.push(o.u, o.v);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(weave(1));
  g.computeVertexNormals();
  return g;
}
