import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fine, type Cut } from './fine';
import type { Model } from './models';
import type { GunId } from './types';
/** The sights as the eye behind them sees them. The gun itself is made for some steps away: from 7 cm its ring is a thick block with corners. So in this view its own sights are left out and these stand there, in the space of the gun, metres: +z muzzle, +y up, +x left. */
type G = THREE.BufferGeometry;
type P3 = [number, number, number];
/** colours, one point of the picture each */ const STEEL = 0,
  WORN = 1,
  WHITE = 2,
  INSIDE = 3;
const paint = (g: G, c: number) => {
  const q = g.index ? g.toNonIndexed() : g,
    n = q.attributes.position.count;
  q.setAttribute(
    'uv',
    new THREE.BufferAttribute(
      new Float32Array(n * 2).fill(0.5).map((v, i) => (i & 1 ? v : (c + 0.5) / 4)),
      2,
    ),
  );
  return q;
};
const box = (w: number, h: number, d: number, at: P3, c = STEEL, r = 0.0006, tilt = 0) =>
  paint(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * 0.45, h * 0.45, d * 0.45)).rotateX(tilt).translate(...at), c);
/** Turned about the line of sight: a wall from r to r + t, d deep, with round edges; from..: part of a circle, 0 = to his right, a quarter = up. */
const ring = (r: number, t: number, d: number, at: P3, c = STEEL, from = 0, long = Math.PI * 2, n = 72) => {
  const e = Math.min(t, d) * 0.42,
    p: THREE.Vector2[] = [];
  for (const [x, y, a] of [
    [r + t - e, d / 2 - e, 0],
    [r + e, d / 2 - e, 1],
    [r + e, e - d / 2, 2],
    [r + t - e, e - d / 2, 3],
  ])
    for (let i = 0; i <= 4; i++) {
      const w = ((a + i / 4) * Math.PI) / 2;
      p.push(new THREE.Vector2(x + Math.cos(w) * e, y + Math.sin(w) * e));
    }
  p.push(p[0].clone());
  const g = new THREE.LatheGeometry(p, n, Math.PI / 2 + from, long);
  g.rotateX(-Math.PI / 2);
  return paint(g.translate(...at), c);
};
/** A knob or an axle across the gun. */
const knob = (r: number, w: number, at: P3, teeth = 0) => {
  const g = ring(0, r, w, [0, 0, 0], STEEL, 0, Math.PI * 2, teeth ? teeth * 4 : 40);
  if (teeth) {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        l = Math.hypot(x, y);
      if (l < r * 0.8) continue;
      const k = 1 - 0.045 * (1 + Math.sign(Math.sin(Math.atan2(y, x) * teeth)));
      p.setXY(i, x * k, y * k);
    }
    g.computeVertexNormals();
  }
  return g.rotateY(Math.PI / 2).translate(...at);
};
/** A leaf across the line of sight, its upper edge at y, with a round or square notch in the middle. */
const leaf = (w: number, h: number, d: number, at: P3, notch: number, deep: number, round = true) => {
  const s = new THREE.Shape(),
    a = w / 2,
    r = 0.0008;
  s.moveTo(-a, -h);
  s.lineTo(a, -h);
  s.lineTo(a, -r);
  s.quadraticCurveTo(a, 0, a - r, 0);
  s.lineTo(notch, 0);
  if (round) {
    s.lineTo(notch, notch - deep);
    s.absarc(0, notch - deep, notch, 0, Math.PI, true);
  } else {
    s.lineTo(notch, -deep);
    s.lineTo(-notch, -deep);
  }
  s.lineTo(-notch, 0);
  s.lineTo(r - a, 0);
  s.quadraticCurveTo(-a, 0, -a, -r);
  s.closePath();
  return paint(
    new THREE.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: 0.0003,
      bevelSize: 0.0003,
      bevelOffset: -0.0003,
      bevelSegments: 2,
      curveSegments: 10,
    }).translate(at[0], at[1], at[2] - d / 2),
    STEEL,
  );
};
/** The front post, its tip at y, worn bright where the holster and hands rub it. */
const post = (w: number, h: number, [x, y, z]: P3, dot = 0) => [
  box(w, h, w, [x, y - h / 2, z], STEEL, 0.0002),
  ...(dot ? [ring(0, dot, 0.0004, [x, y - dot * 1.5, z - w / 2], WHITE, 0, Math.PI * 2, 20)] : []),
];
const wings = (x: number, h: number, up: number, [cx, y, z]: P3, lean = 0.12) =>
  [-1, 1].map((s) =>
    box(0.0024, h, 0.011, [0, 0, 0], STEEL, 0.0009)
      .rotateZ(-s * lean)
      .translate(cx + s * x, y + up - h / 2, z),
  );

const ball = (r: number, at: P3, c = WHITE) => paint(new THREE.SphereGeometry(r, 20, 14).translate(...at), c);
/** a hood round the front post: closed, or open above */ const hood = (r: number, [x, y, z]: P3, open = 0, d = 0.011) =>
  ring(r, 0.0015, d, [x, y - 0.0015, z], STEEL, Math.PI / 2 + open, Math.PI * 2 - open * 2);

interface Sight {
  /** middle of the hole, or of the upper edge of the notch */ at: P3;
  /** tip of the front post */ tip: P3;
  /** from the eye to the hole, m */ eye: number;
  /** how far a kick may push the gun back, m: its nearest metal has to stay more than 5 cm from the eye, there the picture begins. None: it is far enough */ room?: number;
  /** the parts that carry them, when that is not the body */ on?: string;
  nose?: string;
  /** boxes of the gun that are left out, [corner, corner] in the space of the gun */ cut?: [P3, P3][];
  rear?: G[];
  front?: G[];
  /** half the width of the glass in which the red dot is seen, m */ dot?: number;
}
const LOW = 0.0008,
  sq = (x: number, y: number, z: number, Y: number, Z: number): [P3, P3] => [
    [-x, y, z],
    [x, Y, Z],
  ];
/** A ring on a foot between two low walls. */
const aperture = (y: number, z: number, down: number, wide = 0.0105, side = -1) => [
  ring(0.0052, 0.0011, 0.003, [0, y, z]),
  box(0.005, down - 0.004, 0.0026, [0, y - 0.0058 - (down - 0.004) / 2, z]),
  box(wide * 2, 0.004, 0.026, [0, y - down, z + 0.004], STEEL, 0.0012),
  ...[-1, 1].map((s) => box(0.0032, 0.008, 0.02, [s * wide, y - down + 0.0025, z + 0.004], STEEL, 0.0012)),
  knob(0.0058, 0.008, [side * (wide + 0.006), y - down, z + 0.004], 14),
];
const MADE: Partial<Record<GunId, () => Sight>> = {
  m16: () => {
    const y = 0.1492,
      t: P3 = [0, y - LOW, 0.531];
    return {
      at: [0, y, 0.016],
      tip: [0, y, 0.531],
      eye: 0.1,
      room: 0.015,
      cut: [sq(0.05, 0.1385, -0.06, 0.19, 0.2), sq(0.02, 0.1395, 0.5, 0.17, 0.56)],
      rear: [...aperture(y, 0.016, 0.011), box(0.02, 0.0036, 0.115, [0, 0.1375, 0.09], STEEL, 0.0014)],
      front: [...post(0.0024, 0.013, t), ...wings(0.0088, 0.0165, 0.0035, t), box(0.016, 0.004, 0.012, [0, y - 0.0125, 0.531])],
    };
  },
  m4: () => {
    const y = 0.1595,
      z = 0.108;
    return {
      at: [0, y, 0.084],
      tip: [0, y, 0.7],
      eye: 0.105,
      dot: 0.0122,
      cut: [sq(0.05, 0.1325, 0.035, 0.2, 0.19), sq(0.02, 0.1395, 0.36, 0.17, 0.415)],
      rear: [
        ring(0.0125, 0.0014, 0.048, [0, y, z], INSIDE),
        ring(0.0128, 0.0021, 0.005, [0, y, 0.0855]),
        ring(0.0128, 0.0021, 0.006, [0, y, 0.131]),
        box(0.018, 0.016, 0.034, [0, 0.139, z], STEEL, 0.002),
        box(0.03, 0.006, 0.04, [0, 0.1335, z], STEEL, 0.0015),
        knob(0.0065, 0.009, [-0.0175, y - 0.002, z + 0.004], 12),
        knob(0.0045, 0.007, [0.0165, y - 0.004, z + 0.008]),
      ],
      front: [...post(0.0024, 0.013, [0, 0.1484, 0.387]), ...wings(0.0088, 0.0155, 0.0025, [0, 0.1484, 0.387]), box(0.016, 0.004, 0.012, [0, 0.1367, 0.387])],
    };
  },
  scar: () => {
    const y = 0.2027,
      t: P3 = [0, 0.202 - LOW, 0.422];
    return {
      at: [0, y, -0.04],
      tip: [0, 0.202, 0.422],
      eye: 0.09,
      room: 0.024,
      cut: [sq(0.04, 0.157, -0.075, 0.23, -0.005), sq(0.02, 0.187, 0.4, 0.23, 0.445)],
      rear: [
        ...aperture(y, -0.04, 0.012, 0.0085),
        box(0.0085, 0.022, 0.012, [0, 0.18, -0.037], STEEL, 0.0025),
        box(0.021, 0.013, 0.03, [0, 0.1655, -0.035], STEEL, 0.004),
        box(0.03, 0.005, 0.034, [0, 0.159, -0.035], STEEL, 0.0015),
      ],
      front: [...post(0.0024, 0.011, t), hood(0.0085, t), box(0.012, 0.008, 0.01, [0, 0.188, 0.422])],
    };
  },
  mp5: () => {
    const y = 0.1408,
      t: P3 = [0, 0.1402 - LOW, 0.2992];
    return {
      at: [0, y, -0.004],
      tip: [0, 0.1402, 0.2992],
      eye: 0.13,
      cut: [sq(0.03, 0.127, -0.045, 0.17, 0.035), sq(0.02, 0.1285, 0.28, 0.17, 0.32)],
      rear: [...aperture(y, -0.004, 0.0125, 0.0095)],
      front: [...post(0.0019, 0.0115, t), hood(0.0088, t, 0, 0.01), box(0.012, 0.004, 0.009, [0, 0.1285, 0.2992])],
    };
  },
  m249: () => {
    const y = 0.1983,
      t: P3 = [0, 0.197 - LOW, 0.5475];
    return {
      at: [0, y, -0.066],
      tip: [0, 0.197, 0.5475],
      eye: 0.12,
      on: 'cover',
      cut: [
        sq(0.05, 0.183, -0.12, 0.24, 0.006),
        sq(0.02, 0.1845, 0.53, 0.24, 0.57),
        sq(0.08, 0.192, 0.0, 0.3, 0.46),
        [
          [-0.2, 0.15, -0.12],
          [-0.0255, 0.3, 0.05],
        ],
      ],
      rear: aperture(y, -0.066, 0.0145, 0.0115),
      front: [...post(0.0024, 0.011, t), hood(0.0085, t), box(0.012, 0.006, 0.01, [0, 0.1845, 0.5475])],
    };
  },
  ak: () => {
    const t: P3 = [0, 0.1298 - LOW, 0.552];
    return {
      at: [0, 0.129, 0.186],
      tip: [0, 0.1298, 0.552],
      eye: 0.295,
      room: 0.016,
      cut: [sq(0.03, 0.1205, 0.165, 0.16, 0.2), sq(0.02, 0.1195, 0.535, 0.16, 0.57)],
      rear: [leaf(0.0185, 0.0095, 0.0035, [0, 0.129, 0.184], 0.0028, 0.0048)],
      front: [...post(0.0022, 0.011, t), hood(0.0078, t, 0.72), box(0.011, 0.004, 0.011, [0, 0.1192, 0.552])],
    };
  },
  enfield: () => {
    const t: P3 = [0, 0.0943 - LOW, 0.794];
    return {
      at: [0, 0.0975, 0.374],
      tip: [0, 0.0943, 0.794],
      eye: 0.21,
      room: 0.012,
      cut: [sq(0.0125, 0.0815, 0.355, 0.12, 0.395), sq(0.03, 0.0765, 0.77, 0.12, 0.825)],
      rear: [leaf(0.02, 0.0185, 0.003, [0, 0.0975, 0.373], 0.0026, 0.0046)],
      front: [...post(0.0024, 0.02, t), ...wings(0.0095, 0.0245, 0.004, t, 0.1), box(0.02, 0.005, 0.014, [0, 0.0745, 0.794], STEEL, 0.0015)],
    };
  },
  pkm: () => {
    const t: P3 = [0.0016, 0.161 - LOW, 0.743];
    return {
      at: [0.0016, 0.158, 0.106],
      tip: [0.0016, 0.161, 0.743],
      eye: 0.2,
      room: 0.016,
      on: 'cover',
      cut: [sq(0.035, 0.149, 0.085, 0.19, 0.135), sq(0.025, 0.149, 0.72, 0.19, 0.77)],
      rear: [
        leaf(0.026, 0.0115, 0.0035, [0.0016, 0.158, 0.106], 0.0026, 0.0046),
        ...[-1, 1].map((s) => box(0.0032, 0.0135, 0.024, [0.0016 + s * 0.0155, 0.1525, 0.111], STEEL, 0.0012)),
      ],
      front: [...post(0.0026, 0.011, t), hood(0.0085, t, 0.72), box(0.012, 0.004, 0.011, [0.0016, 0.1495, 0.743])],
    };
  },
  makarov: () => ({
    at: [0, 0.1235, -0.018],
    tip: [0, 0.1235, 0.173],
    eye: 0.3,
    on: 'slide',
    nose: 'slide',
    cut: [sq(0.02, 0.1178, -0.04, 0.14, 0.0), sq(0.01, 0.1182, 0.155, 0.14, 0.19)],
    rear: [
      leaf(0.017, 0.0065, 0.005, [0, 0.1235, -0.018], 0.0021, 0.0034, false),
      ...[-1, 1].map((s) => ring(0, 0.0009, 0.0004, [s * 0.0048, 0.1212, -0.0207], WHITE, 0, Math.PI * 2, 20)),
    ],
    front: post(0.0029, 0.0065, [0, 0.1235 - LOW / 2, 0.173], 0.001),
  }),
  m1911: () => ({
    at: [0, 0.0828, 0.003],
    tip: [0, 0.0818, 0.163],
    eye: 0.3,
    on: 'slide',
    nose: 'slide',
    cut: [sq(0.02, 0.0772, -0.014, 0.1, 0.018), sq(0.01, 0.0772, 0.145, 0.1, 0.175)],
    rear: [
      leaf(0.016, 0.0065, 0.005, [0, 0.0828, 0.003], 0.002, 0.0034, false),
      ...[-1, 1].map((s) => ring(0, 0.0009, 0.0004, [s * 0.0046, 0.0805, 0.0003], WHITE, 0, Math.PI * 2, 20)),
    ],
    front: post(0.0028, 0.0065, [0, 0.0818 - LOW / 2, 0.163], 0.001),
  }),
  pump: () => ({
    at: [0, 0.1262, 0.08],
    tip: [0, 0.1262, 0.69],
    eye: 0.2,
    cut: [sq(0.012, 0.1185, 0.66, 0.15, 0.71)],
    front: [box(0.0034, 0.006, 0.014, [0, 0.1196, 0.692], STEEL, 0.001), ball(0.0021, [0, 0.1236, 0.689])],
  }),
  double: () => ({ at: [0, 0.091, 0.15], tip: [0, 0.0785, 0.755], eye: 0.24, nose: 'barrels', front: [ball(0.0022, [0, 0.076, 0.75])] }),
};
/** Laid out in memory like the guns of the files: to the graphics chip another layout is a new kind of thing, and the first one of a kind halts the game. */
const pack = (g: G) => {
  const n = g.attributes.normal,
    u = g.attributes.uv,
    c = n.count,
    N = new Int8Array(c * 4),
    U = new Uint16Array(c * 2);
  for (let i = 0; i < c; i++) {
    N[i * 4] = n.getX(i) * 127;
    N[i * 4 + 1] = n.getY(i) * 127;
    N[i * 4 + 2] = n.getZ(i) * 127;
    U[i * 2] = u.getX(i) * 65535;
    U[i * 2 + 1] = u.getY(i) * 65535;
  }
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N, 4), 3, 0, true));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true));
  return g;
};
/** Moves the eye line into the gun and builds the pieces. Null: this gun is looked through as it is. */
export function sights(id: GunId, m: Model): { s: Sight; show(on: boolean): void } | null {
  const s = MADE[id]?.();
  if (!s) return null;
  const mesh = [...m.parts.values()].map((p) => p.o as THREE.Mesh),
    old = mesh[0].material as THREE.MeshStandardMaterial,
    cuts: [THREE.Mesh, THREE.Material, THREE.Material][] = [];
  const made = (
    [
      [s.rear, s.on],
      [s.front, s.nose],
    ] as const
  ).flatMap(([l, n]) => {
    if (!l?.length) return [];
    const p = m.parts.get(n ?? 'body')!,
      q = new THREE.Mesh(pack(mergeGeometries(l)!.translate(-p.home.x, -p.home.y, -p.home.z)), steel(old));
    q.name = 'sights';
    q.visible = false;
    q.receiveShadow = true;
    p.o.add(q);
    return [q];
  });
  for (const n of new Set(['body', s.on ?? 'body', s.nose ?? 'body'])) {
    const p = m.parts.get(n),
      q = p?.o as THREE.Mesh | undefined;
    if (!q || !p || !s.cut) continue;
    const c = old.clone(),
      u: Cut = fine(c);
    u.uCuts.value = s.cut.length;
    s.cut.forEach((b, i) => b.forEach((v, j) => u.uCut.value[i * 2 + j].fromArray(v).sub(p.home)));
    cuts.push([q, old, c]);
  }
  return {
    s,
    show(on) {
      for (const q of made) q.visible = on;
      for (const [q, a, b] of cuts) q.material = on ? b : a;
    },
  };
}
/** The same surface as the gun has, so that nothing new has to be prepared for it, but with four plain colours in place of the pictures. */
let plain: THREE.MeshStandardMaterial | null = null;
function steel(of: THREE.MeshStandardMaterial) {
  if (plain) return plain;
  const t = (d: number[], srgb = false) => {
    const q = new THREE.DataTexture(new Uint8Array(d), d.length / 4, 1);
    if (srgb) q.colorSpace = THREE.SRGBColorSpace;
    q.needsUpdate = true;
    return q;
  };
  plain = of.clone();
  plain.map = t([62, 62, 64, 255, 104, 102, 99, 255, 226, 224, 214, 255, 14, 14, 15, 255], true);
  plain.normalMap = t([128, 128, 255, 255]);
  plain.roughnessMap = plain.metalnessMap = plain.aoMap = t([255, 118, 200, 255, 255, 90, 230, 255, 255, 150, 0, 255, 160, 215, 60, 255]);
  fine(plain);
  return plain;
}
