/** Number plates: Dari and English one above the other, white for private cars and yellow for taxis, with the province's letters as on real ones (BMN, KBL). The numbers are invented. */
import * as THREE from 'three';
import { here } from '../city';
/** Where the plates sit: height, distance from the middle and shift to the side, at the front and at the back; s is the size against a car's plate. */
const AT: Record<string, { f?: [number, number, number?]; r?: [number, number, number?]; s?: number }> = {
  canter: { f: [0.505, 3.479], r: [0.8, 3.412] },
  hatch: { f: [0.5, 1.824], r: [0.808, 1.779] },
  corolla: { f: [0.47, 2.102], r: [0.72, 2.021] },
  wagon: { f: [0.43, 2.15], r: [0.79, 2.1] },
  hilux: { f: [0.52, 2.406], r: [0.78, 2.338] },
  jeep: { f: [0.6, 2.496], r: [0.6, 2.51] },
  surf: { f: [0.64, 2.277], r: [0.64, 2.264, -0.53] },
  urus: { r: [0.93, 2.47] },
  cruiser: { f: [0.62, 2.5], r: [0.82, 2.55] },
  patrol: { r: [0.7, 2.5, 0.53] },
  utopia: { r: [0.466, 2.236] },
  van: { f: [0.65, 2.203], r: [0.6, 2.188] },
  hiace: { f: [0.508, 2.345], r: [0.86, 2.305] },
  minibus: { f: [0.5, 3.286], r: [0.72, 3.105] },
  truck: { f: [0.8, 3.652] },
  jingle: { f: [0.8, 3.652] },
  tanker: { f: [0.8, 3.652] },
  zarang: { r: [0.47, 1.291], s: 0.62 },
  motorbike: { r: [0.6, 1.0], s: 0.5 },
};
/** The painted three-wheeled carts have their plate in the model. */
const COLS = 4,
  ROWS = 12,
  W = 256,
  H = 107,
  made = new Map<string, THREE.BufferGeometry>();
let mat: THREE.MeshStandardMaterial | null = null;
/** 32 white plates, then 16 yellow ones. */
function sheet() {
  const c = document.createElement('canvas');
  c.width = W * COLS;
  c.height = H * ROWS;
  const x = c.getContext('2d')!;
  x.textBaseline = 'middle';
  /* another province: its letters, and the city's name as the record has it */ const own = here.plate ? here.name : null;
  for (let i = 0; i < COLS * ROWS; i++) {
    const taxi = i >= 32,
      X = (i % COLS) * W,
      Y = Math.floor(i / COLS) * H,
      no = String(10000 + ((i * 7919 + 4127) % 89999)),
      fa = [...no].map((d) => '۰۱۲۳۴۵۶۷۸۹'[+d]).join('');
    x.save();
    x.translate(X, Y);
    x.fillStyle = taxi ? '#c99a1e' : '#c9c7bd';
    x.fillRect(0, 0, W, H);
    x.strokeStyle = x.fillStyle = '#17171a';
    x.lineWidth = 4;
    x.strokeRect(5, 5, W - 10, H - 10);
    x.beginPath();
    x.moveTo(84, 7);
    x.lineTo(84, H - 7);
    x.lineWidth = 2;
    x.stroke();
    x.textAlign = 'center';
    x.font = '500 27px Kufi, Tahoma, "Noto Sans Arabic", sans-serif';
    x.fillText(own ? (own[1] ?? '') : 'بامیان', 45, 35);
    x.font = 'bold 27px Arial, sans-serif';
    x.fillText(own ? here.plate! : 'BMN', 45, 76);
    x.font = '600 40px Kufi, Tahoma, "Noto Sans Arabic", sans-serif';
    x.fillText(fa, 168, 33);
    x.font = 'bold 40px Arial, sans-serif';
    x.fillText(no, 168, 77);
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Plates of one vehicle in one mesh, or null for vehicles that carry none. r (0 to 1) picks the number. */
export function plates(file: string, taxi: boolean, r = Math.random()): THREE.Mesh | null {
  const a = AT[file];
  if (!a) return null;
  const n = taxi ? 32 + Math.floor(r * 16) : Math.floor(r * 32),
    k = `${file}:${n}`;
  let g = made.get(k);
  if (!g) {
    const s = a.s ?? 1,
      hw = 0.21 * s,
      hh = 0.0875 * s,
      u = (n % COLS) / COLS,
      v = 1 - (Math.floor(n / COLS) + 1) / ROWS,
      P: number[] = [],
      N: number[] = [],
      U: number[] = [],
      I: number[] = [];
    for (const [q, d] of [
      [a.f, 1],
      [a.r, -1],
    ] as const) {
      if (!q) continue;
      const b = P.length / 3,
        z = d * (q[1] + 0.012);
      for (const [i, j] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        P.push(d * i * hw + (q[2] ?? 0), q[0] + j * hh, z);
        N.push(0, 0, d);
        U.push(u + (i + 1) / 2 / COLS, v + (j + 1) / 2 / ROWS);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    g.computeBoundingSphere();
    made.set(k, g);
  }
  const m = new THREE.Mesh(g, (mat ??= new THREE.MeshStandardMaterial({ map: sheet(), roughness: 0.55 })));
  m.receiveShadow = true;
  return m;
}
