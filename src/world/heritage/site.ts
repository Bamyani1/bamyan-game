/** What a visitor finds at the monuments today: shelters with the sorted fragments, information boards, steel anchors and crack gauges. */
import * as THREE from 'three';
import { rng, toWorld, type Frame } from './lib';
import type { Props } from './props';
import { voidBig, voidSmall } from './sdf';
type GY = (x: number, z: number) => number;
type Solid = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => void;
type Rock = (points: Float32Array) => void;
const MUD = 0xb08a68,
  STONE = [0xb4906a, 0xa07c55, 0xbf9e78, 0x9c6e50];
/** Mud-brick shelter on a stone footing, open towards the niche, with a light roof. x0..x1 along the cliff, z0 back wall, z1 open front. */
export function shed(P: Props, m: THREE.Matrix4, gy: GY, solid: Solid, rock: Rock, x0: number, x1: number, z0: number, z1: number, seed: number) {
  const R = rng(seed),
    n = Math.max(2, Math.round((x1 - x0) / 5.8)),
    bay = (x1 - x0) / n;
  let top = -1e9;
  for (let i = 0; i <= n * 2; i++) for (const z of [z0, (z0 + z1) / 2, z1]) top = Math.max(top, gy(x0 + (i * bay) / 2, z));
  const roof = top + 3.45;
  const wall = (ax: number, az: number, bx: number, bz: number, cut = 0) => {
    const L = Math.hypot(bx - ax, bz - az),
      k = Math.ceil(L / 3),
      yaw = Math.abs(bx - ax) > Math.abs(bz - az) ? 0 : Math.PI / 2;
    for (let i = 0; i < k; i++) {
      const t = (i + 0.5) / k,
        x = ax + (bx - ax) * t,
        z = az + (bz - az) * t,
        g = Math.min(gy(x - (bx - ax) / k / 2, z - (bz - az) / k / 2), gy(x + (bx - ax) / k / 2, z + (bz - az) / k / 2)) - 0.25,
        h = roof - cut - g;
      P.box([x, g + 0.35, -z], [L / k + 0.02, 0.9, 0.56], 'stone', 0x9a8468, [0, yaw, 0], m);
      P.box([x, g + h / 2 + 0.2, -z], [L / k + 0.02, h - 0.4, 0.42], 'mud', MUD, [0, yaw, 0], m);
      solid(x, g + h / 2, z, yaw ? 0.25 : L / k / 2, h / 2, yaw ? L / k / 2 : 0.25);
    }
  };
  wall(x0, z0, x1, z0);
  wall(x0, z0, x0, z1);
  wall(x1, z0, x1, z1);
  for (let i = 1; i < n; i++) {
    const x = x0 + i * bay,
      g = gy(x, z1);
    P.rod([x, g - 0.3, -z1], [x, roof, -z1], 0.09, 'wood', 0x7d654b, 8, m);
    solid(x, g + 1.5, z1, 0.09, 1.6, 0.09);
  }
  P.rod([x0, roof + 0.02, -z1], [x1, roof + 0.02, -z1], 0.1, 'wood', 0x6f583f, 8, m);
  for (let x = x0 + 0.5; x < x1; x += 1.15) P.rod([x, roof + 0.16, -(z0 - 0.5)], [x, roof + 0.16, -(z1 + 0.6)], 0.065, 'wood', 0x7a6249, 6, m); // beams
  // pale sheet roof, and towards the road a plain front: stone footing, windows with red-brown frames, a trim under the eaves
  P.box([(x0 + x1) / 2, roof + 0.3, -(z0 + z1) / 2], [x1 - x0 + 0.9, 0.1, z1 - z0 + 1.3], 'plain', 0x93a9aa, [0, 0, 0], m);
  for (let x = x0 - 0.2; x < x1 + 0.3; x += 0.76) P.box([x, roof + 0.37, -(z0 + z1) / 2], [0.07, 0.05, z1 - z0 + 1.3], 'plain', 0x86999b, [0, 0, 0], m);
  P.box([(x0 + x1) / 2, roof + 0.1, -(z0 - 0.3)], [x1 - x0 + 0.5, 0.26, 0.1], 'wood', 0x7c4436, [0, 0, 0], m);
  {
    const k = Math.round((x1 - x0) / 2.9);
    for (let i = 0; i < k; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / k,
        y = roof - 1.45,
        q = -(z0 - 0.235);
      P.box([x, y, q], [1.36, 1.2, 0.07], 'wood', 0x7c4436, [0, 0, 0], m);
      for (const s of [-1, 1]) P.box([x + s * 0.31, y, q + 0.03], [0.54, 1.0, 0.03], 'plain', 0x2b3136, [0, 0, 0], m);
      P.box([x, y - 0.68, q + 0.05], [1.56, 0.1, 0.2], 'stone', 0xb09a7c, [0, 0, 0], m);
    }
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * bay,
        g = gy(x, z0) - 0.2;
      P.box([x, (g + roof) / 2, -(z0 - 0.26)], [0.34, roof - g, 0.12], 'mud', 0xa5805f, [0, 0, 0], m);
    }
  }
  // racks along the back wall with small numbered pieces, blocks on timbers in front
  for (let i = 0; i < n; i++) {
    const a = x0 + i * bay + 0.45,
      b = a + bay - 0.9,
      z = z0 + 0.72,
      g = Math.max(gy(a, z), gy(b, z));
    for (const x of [a, (a + b) / 2, b])
      for (const d of [-0.3, 0.3]) P.rod([x, gy(x, z) - 0.05, -(z + d)], [x, g + 2.05, -(z + d)], 0.028, 'metal', 0x6d7376, 5, m);
    for (let s = 0; s < 4; s++) {
      const y = g + 0.28 + s * 0.56;
      P.box([(a + b) / 2, y, -z], [b - a + 0.1, 0.04, 0.66], 'wood', 0x927553, [0, 0, 0], m);
      for (let x = a + 0.22; x < b - 0.1; x += 0.36 + R() * 0.16) {
        const k = 0.1 + R() * 0.07,
          top2 = STONE[(R() * 4) | 0];
        P.blob([x, y + k * 0.62, -(z + (R() - 0.5) * 0.2)], [k * 1.2, k * 0.72, k], 'stone', top2, 0.5, m, [0, R() * 6, 0], 1);
        if (R() < 0.45) P.box([x, y + 0.045, -(z + 0.335)], [0.09, 0.055, 0.008], 'plain', 0xe6e1d3, [0, 0, 0], m);
      }
    }
    solid((a + b) / 2, g + 1, z, (b - a) / 2, 1, 0.34);
    for (let k = 0; k < 3; k++) {
      const x = a + ((k + 0.5) * (b - a)) / 3,
        zz = z0 + 3.9 + (R() - 0.5) * 0.3,
        y = gy(x, zz),
        h = 0.45 + R() * 0.55;
      for (const d of [-0.3, 0.3]) P.box([x + d, y + 0.06, -zz], [0.14, 0.14, 1.3], 'wood', 0x7b6144, [0, 0, 0], m);
      const n = P.p.length;
      P.blob([x, y + 0.12 + h * 0.44, -zz], [0.5 + R() * 0.16, h * 0.52, 0.45 + R() * 0.16], 'stone', STONE[(R() * 4) | 0], 0.6, m, [R() * 0.2, R() * 6, 0], 3);
      rock(P.since(n));
      P.box([x, y + 0.2, -(zz + 0.67)], [0.2, 0.13, 0.012], 'plain', 0xe6e1d3, [0.1, 0, 0], m);
    }
  }
}
/** Heap of broken rock from the statue that was never sorted, half under white sheets held down with stones. Calls `rock` for the loose blocks. */
export function heap(P: Props, m: THREE.Matrix4, gy: GY, solid: Solid, rock: Rock, cx: number, cz: number, r: number, h: number, seed: number) {
  const R = rng(seed),
    top = (x: number, z: number) => {
      const q = Math.min(1, Math.hypot((x - cx) / r, (z - cz) / (r * 0.7)));
      return gy(x, z) + h * Math.pow(1 - q, 0.8);
    };
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.28,
      q = Math.sqrt(R()) * 1.02,
      x = cx + Math.cos(a) * r * q,
      z = cz + Math.sin(a) * r * 0.7 * q,
      s = 0.24 + R() * R() * 0.75,
      n = P.p.length;
    P.blob([x, top(x, z) - s * 0.12, -z], [s, s * 0.72, s * 0.85], 'stone', STONE[(R() * 4) | 0], 0.7, m, [R(), R() * 6, R()], 1);
    if (s > 0.4) rock(P.since(n));
  }
  // a sheet draped over the south half: a grid that hangs a little above the stones
  const n = 14,
    g = new THREE.PlaneGeometry(1, 1, n, n),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2,
      v = p.getY(i) * 2,
      x = cx - r * 0.12 + u * r * 0.72,
      z = cz + v * r * 0.5;
    p.setXYZ(i, x, top(x, z) + 0.34 + Math.sin(u * 9 + v * 3) * 0.05 + Math.sin(v * 13) * 0.04 - 0.3 * Math.max(0, Math.hypot(u, v) - 0.95), -z);
  }
  g.computeVertexNormals();
  P.add(g, 'cloth', 0xe4e0d6, m);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28,
      x = cx - r * 0.12 + Math.cos(a) * r * 0.62,
      z = cz + Math.sin(a) * r * 0.43;
    P.blob([x, top(x, z) + 0.45, -z], [0.2, 0.14, 0.17], 'stone', STONE[i % 4], 0.5, m, [0, i, 0], 1);
  }
  solid(cx, gy(cx, cz) + h * 0.3, cz, r * 0.72, h * 0.32, r * 0.46);
  solid(cx, gy(cx, cz) + h * 0.6, cz, r * 0.38, h * 0.3, r * 0.25);
}
/** Open shelter on the cliff path: place and size from OpenStreetMap (building=roof), height and materials are a guess. x along the long side, z across, middle at 0. */
export function canopy(P: Props, m: THREE.Matrix4, gy: GY, solid: Solid) {
  const xs = [-5.9, -1.97, 1.97, 5.9],
    Z = 2.7;
  let top = -1e9;
  for (const x of [-6, -3, 0, 3, 6]) for (const z of [-Z, 0, Z]) top = Math.max(top, gy(x, z));
  const H = [top + 2.95, top + 2.5],
    at = (z: number) => H[0] + ((H[1] - H[0]) * (z + Z)) / (2 * Z),
    tilt = Math.atan2(H[0] - H[1], 2 * Z);
  for (const z of [-Z, Z]) {
    for (const x of xs) {
      const g = gy(x, z),
        h = at(z) - g;
      P.box([x, g + 0.02, z], [0.42, 0.36, 0.42], 'stone', 0x9a8468, [0, 0, 0], m);
      P.box([x, g + h / 2 - 0.1, z], [0.17, h + 0.2, 0.17], 'wood', 0x7d654b, [0, 0, 0], m);
      solid(x, g + h / 2, z, 0.1, h / 2, 0.1);
      for (const s of [-1, 1]) if (Math.abs(x + s) < 6) P.rod([x, at(z) - 0.62, z], [x + s * 0.6, at(z) - 0.02, z], 0.045, 'wood', 0x76603f, 6, m);
    }
    P.box([0, at(z) + 0.09, z], [12.5, 0.2, 0.15], 'wood', 0x6f583f, [0, 0, 0], m);
  }
  for (let i = 0; i < 12; i++) P.box([-6.05 + i * 1.1, (H[0] + H[1]) / 2 + 0.26, 0], [0.09, 0.14, 6.05 / Math.cos(tilt)], 'wood', 0x7a6249, [tilt, 0, 0], m);
  for (let i = 0; i < 26; i++) {
    const z = -2.92 + i * 0.2336;
    P.box([0, at(z) + 0.35, z], [12.5 + ((i * 7) % 5) * 0.012, 0.032, 0.222], 'wood', [0x9a8262, 0x8d7657, 0xa48b69][(i * 5) % 3], [tilt, 0, 0], m);
  }
  P.box([0, at(-3.05) + 0.33, -3.05], [12.5, 0.17, 0.03], 'wood', 0x6f583f, [0, 0, 0], m);
  P.box([0, at(3.05) + 0.33, 3.05], [12.5, 0.17, 0.03], 'wood', 0x6f583f, [0, 0, 0], m);
  // two benches along the back posts, between them the way stays open
  for (const x of [-3.93, 3.93]) {
    const z = -2.2,
      a = gy(x - 1.1, z),
      b = gy(x + 1.1, z),
      y = Math.max(a, b) + 0.46;
    for (const d of [-0.15, 0, 0.15]) P.box([x, y, z + d], [2.6, 0.05, 0.135], 'wood', 0x927553, [0, 0, 0], m);
    for (const s of [-1, 1]) {
      const g = gy(x + s * 1.05, z);
      P.box([x + s * 1.05, (g - 0.1 + y) / 2, z], [0.12, y - g + 0.08, 0.38], 'wood', 0x76603f, [0, 0, 0], m);
    }
    const g = Math.min(a, b);
    solid(x, (g + y) / 2, z, 1.3, (y - g) / 2 + 0.02, 0.23);
  }
}
/** Posts with a rope. */
export function rope(P: Props, m: THREE.Matrix4, gy: GY, pts: [number, number][]) {
  let p: [number, number, number] | null = null;
  for (const [x, z] of pts) {
    const y = gy(x, z);
    P.rod([x, y - 0.2, -z], [x, y + 0.95, -z], 0.035, 'metal', 0x8b8f8e, 6, m);
    if (p) {
      const c: [number, number, number] = [(p[0] + x) / 2, (p[1] + y + 0.86) / 2 - 0.16, -(p[2] + z) / 2];
      P.rod([p[0], p[1], -p[2]], c, 0.012, 'cloth', 0xc9bda0, 4, m);
      P.rod(c, [x, y + 0.86, -z], 0.012, 'cloth', 0xc9bda0, 4, m);
    }
    p = [x, y + 0.86, z];
  }
}
/** Anchor heads under tinted mortar with their steel plates, and gauges across the cracks. */
export function anchors(P: Props, m: THREE.Matrix4, small: boolean) {
  const f = small ? voidSmall : voidBig,
    R = rng(small ? 5 : 6),
    hit = (y: number, z: number, s: number) => {
      let x = 0;
      while (Math.abs(x) < 16 && f(x, y, z) < 0) x += s * 0.08;
      return Math.abs(x) < 16 ? x : null;
    };
  const rows = small
    ? [
        [1, 17, 35, 26],
        [-1, 26, 35, 7],
      ]
    : [
        [-1, 27, 47, 16],
        [1, 24, 47, 18],
      ];
  for (const [s, y0, y1, n] of rows)
    for (let i = 0; i < n; i++) {
      const y = y0 + ((y1 - y0) * (i + 0.5)) / n,
        z = 1.6 + ((i * 2.7) % (small ? 5 : 8)) + R() * 0.5,
        x = hit(y, z, s);
      if (x === null) continue;
      P.lathe(
        [x - s * 0.02, y, -z],
        [
          [0.001, 0.05],
          [0.16, 0.045],
          [0.24, 0],
        ],
        'stone',
        0xc2a684,
        m,
        10,
        [0, 0, (s * Math.PI) / 2],
      );
      if (i % 3 === 0) {
        P.box([x - s * 0.06, y, -z], [0.03, 0.26, 0.26], 'metal', 0x9aa0a2, [0, 0, 0], m);
        P.rod([x - s * 0.04, y, -z], [x - s * 0.17, y, -z], 0.022, 'metal', 0xaab0b2, 6, m);
      }
    }
  const at: [number, number, number][] = small
    ? [
        [1, 1.55, 2.2],
        [-1, 1.6, 2.4],
        [1, 1.7, 7.2],
      ]
    : [
        [-1, 1.6, 1.7],
        [1, 1.55, 9.2],
        [-1, 1.65, 8],
      ];
  for (const [s, y, z] of at) {
    const x = hit(y, z, s);
    if (x === null) continue;
    const X = x - s * 0.05;
    for (const d of [-0.17, 0.17]) P.box([X, y, -(z + d)], [0.05, 0.07, 0.05], 'metal', 0xaeb4b5, [0, 0, 0], m);
    P.rod([X, y, -(z - 0.17)], [X, y, -(z + 0.06)], 0.018, 'metal', 0xc3c8c9, 8, m);
    P.rod([X, y, -(z + 0.05)], [X, y, -(z + 0.17)], 0.008, 'metal', 0xdadddd, 6, m);
    P.rod([X, y - 0.02, -(z - 0.17)], [X + s * 0.02, 0.1, -(z - 0.3)], 0.004, 'plain', 0x4a4038, 4, m);
    P.box([X, y + 0.13, -z], [0.012, 0.055, 0.1], 'plain', 0xe9e4d6, [0, 0, 0], m);
  }
}
/** Text of the boards: Dari title, Dari lines, English title, English lines. */
const TEXT: [string, string[], string, string[]][] = [
  [
    'طاق غربی، بودای بزرگ (صلصال)',
    ['بلندی مجسمه حدود ۵۵ متر، قرن ششم میلادی', 'در مارچ ۲۰۰۱ ویران شد', 'از سال ۲۰۰۳ میراث جهانی'],
    'Western niche, the great Buddha (Salsal)',
    ['Statue about 55 m high, 6th century', 'Destroyed in March 2001', 'World Heritage since 2003'],
  ],
  [
    'طاق شرقی، بودای خرد (شهمامه)',
    ['بلندی مجسمه حدود ۳۸ متر، قرن ششم میلادی', 'در مارچ ۲۰۰۱ ویران شد', 'دیوار بالا با سیخ‌های فولادی محکم شده'],
    'Eastern niche, the smaller Buddha (Shahmama)',
    ['Statue about 38 m high, 6th century', 'Destroyed in March 2001', 'Steel anchors hold the upper wall'],
  ],
  [
    'مغاره‌های بامیان',
    ['راهبان بودایی این مغاره‌ها را در سنگ کنده‌اند', 'بعدها مردم اینجا زندگی کردند، سیاهی از دود است', 'لطفاً روی دیوارها ننویسید'],
    'The caves of Bamyan',
    ['Cut into the rock by Buddhist monks', 'People lived here later. The black is soot', 'Please do not write on the walls'],
  ],
  [
    'توته‌های مجسمه‌ها',
    ['از سال ۲۰۰۲ جمع و شماره‌گذاری شده', 'لطفاً دست نزنید'],
    'Fragments of the statues',
    ['Sorted and numbered since 2002', 'Please do not touch'],
  ],
  [
    'شهر غلغله',
    ['شهر و قلعه، در سال ۱۲۲۱ میلادی ویران شد', 'لطفاً از راه نشانی‌شده بیرون نروید'],
    'Shahr-e Gholghola',
    ['Fortified town, destroyed in 1221', 'Please stay on the marked path'],
  ],
];
/** All boards in one mesh. Each: which text, x, y, z, yaw it faces. */
export function boards(P: Props, list: [number, number, number, number, number][]) {
  const W = 1024,
    H = 640,
    cv = document.createElement('canvas');
  cv.width = W * 2;
  cv.height = H * 3;
  const g = cv.getContext('2d')!,
    tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 8;
  const draw = () => {
    TEXT.forEach(([da, dl, en, el], i) => {
      const x = (i % 2) * W,
        y = Math.floor(i / 2) * H;
      g.fillStyle = '#d9cfb8';
      g.fillRect(x, y, W, H);
      g.fillStyle = '#6d3f2a';
      g.fillRect(x, y, W, 122);
      g.fillStyle = '#6d3f2a';
      g.fillRect(x + 48, y + 366, W - 96, 3);
      g.textBaseline = 'middle';
      g.direction = 'rtl';
      g.textAlign = 'right';
      g.fillStyle = '#f3ead6';
      g.font = '700 62px Vazirmatn, Tahoma, sans-serif';
      g.fillText(da, x + W - 48, y + 64);
      g.fillStyle = '#2b2420';
      g.font = '500 43px Vazirmatn, Tahoma, sans-serif';
      dl.forEach((s, k) => g.fillText(s, x + W - 48, y + 172 + k * 66));
      g.direction = 'ltr';
      g.textAlign = 'left';
      g.font = '700 48px "Alegreya Sans", Verdana, sans-serif';
      g.fillText(en, x + 48, y + 416);
      g.font = '400 38px "Alegreya Sans", Verdana, sans-serif';
      el.forEach((s, k) => g.fillText(s, x + 48, y + 478 + k * 50));
      g.fillStyle = 'rgba(120,96,66,.16)';
      for (let k = 0; k < 260; k++) {
        const q = (k * 7919) % W,
          r = (k * 5381) % H;
        g.fillRect(x + q, y + r, 2 + (k % 5), 2 + (k % 3));
      }
    });
    tx.needsUpdate = true;
  };
  draw();
  void Promise.all(
    ['700 62px Vazirmatn', '700 48px "Alegreya Sans"', '400 38px "Alegreya Sans"'].map((f) => document.fonts.load(f, f.includes('Vaz') ? 'بامیان' : 'Bamyan')),
  ).then(draw, () => {});
  const p: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (const [i, x, y, z, yaw] of list) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      o = p.length / 3,
      u = (i % 2) / 2,
      v = 1 - (Math.floor(i / 2) + 1) / 3;
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      const d = 0.036 - b * 0.12;
      p.push(x + c * a * 0.8 + s * d, y + 0.85 + b * 1, z - s * a * 0.8 + c * d);
      uv.push(u + (a + 1) / 4, v + b / 3);
    }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    P.box([0, 1.35, -0.06], [1.72, 1.1, 0.04], 'metal', 0x5d5047, [-0.12, 0, 0], m);
    for (const k of [-0.7, 0.7]) P.rod([k, -0.3, -0.07], [k, 1.85, -0.13], 0.035, 'metal', 0x5d5047, 8, m);
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  q.setIndex(ix);
  q.computeVertexNormals();
  const o = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 }));
  o.name = 'boards';
  o.receiveShadow = true;
  return o;
}
export const place = (f: Frame, x: number, z: number, yaw: number, w: { heightAt(x: number, z: number): number }): [number, number, number, number] => {
  const q = toWorld(f, x, 0, z);
  return [q[0], w.heightAt(q[0], q[2]), q[2], yaw];
};
