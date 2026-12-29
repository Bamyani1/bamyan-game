import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../core/types';
import { canvasTex, once, std } from '../life/things';
/** A gate of a race: two small mud-brick towers on dry stone, their heads washed with lime like the window frames of the valley and set with the stepped lozenges of Shahr-e Zohak, and a poplar beam between them, hung with the wool tassels and brass bells of a horse's harness. */
export interface Gate {
  root: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  half: number;
  wave(t: number): void;
  remove(): void;
}
/** From the inner side of a tower to its middle, metres. */
export const SIDE = 0.46;
/** Half the width of a tower at its foot, and how far below the beam it is built: the ground beside a slope lies lower. */
const R = SIDE,
  DEEP = 9,
  TILE = 1.6;
const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** The brick picture laid on from the side each face looks to, in metres. */
function lay(g: THREE.BufferGeometry, tile = TILE) {
  g.computeVertexNormals();
  const p = g.attributes.position,
    n = g.attributes.normal,
    u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = Math.abs(n.getX(i)),
      b = Math.abs(n.getY(i)),
      c = Math.abs(n.getZ(i));
    u.setXY(i, (a > c && a > b ? p.getZ(i) : p.getX(i)) / tile, (b > a && b > c ? p.getZ(i) : p.getY(i)) / tile);
  }
  return g;
}
const block = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A tower down from the beam at y 0. It narrows upwards, and rain has worn its edges. */
const tower = once(() => {
  const at = (y: number) => R * (0.74 - Math.max(-3.4, y) * 0.076),
    body = new THREE.BoxGeometry(2, DEEP + 0.3, 2, 4, 46, 4).translate(0, 0.3 - (DEEP + 0.3) / 2, 0),
    p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      worn = Math.abs(x) > 0.9 && Math.abs(z) > 0.9 ? 0.93 - hash(x, Math.round(y * 5), z) * 0.05 : 1 - hash(x * 3, Math.round(y * 5), z * 3) * 0.025;
    p.setXYZ(i, x * at(y) * worn, y, z * at(y) * worn);
  }
  const all = [body];
  /* two courses that stand out, and a stepped cap */ for (const [y, w, h] of [
    [-1.42, 0.05, 0.09],
    [0.26, 0.07, 0.1],
    [0.36, 0.02, 0.1],
    [0.46, -0.08, 0.1],
    [0.56, -0.17, 0.09],
  ])
    all.push(block((at(y) + w) * 2, h, (at(y) + w) * 2, 0, y, 0));
  /* lozenges of brick on the two faces that he drives towards */ for (const s of [-1, 1])
    for (const c of [-0.47, -1.02])
      for (let k = -3; k <= 3; k++) {
        const y = c + k * 0.068,
          w = (4 - Math.abs(k)) * 0.125;
        for (const e of Math.abs(k) < 2 ? [-1, 1] : [0]) all.push(block(e ? w * 0.36 : w, 0.058, 0.07, e * w * 0.32, y, s * (at(y) + 0.012)));
      }
  const g = lay(mergeGeometries(all)!),
    q = g.attributes.position,
    a = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) {
    const y = q.getY(i),
      /* lime on the head, thin in places */ lime = i < p.count && y > -1.45 && y < 0.25,
      k = 0.92 + hash(i, 3) * 0.16;
    a.set((lime ? [2.1, 3.05, 4.9] : [1, 0.96, 1.15]).map((c) => c * k), i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
});
/** Flat stones laid dry round the foot, the ground at y 0. */
const footing = once(() => {
  const all: THREE.BufferGeometry[] = [];
  for (let c = 0; c < 4; c++)
    for (let i = 0; i < 12 - c; i++) {
      const a = ((i + (c % 2) * 0.5) / (12 - c)) * Math.PI * 2,
        h = hash(c, i),
        r = R + 0.17 - c * 0.045,
        /* round the corners of a square */ q = Math.min(1.24, 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))),
        g = new THREE.DodecahedronGeometry(0.2, 0).scale(0.95 + h * 0.4, 0.42 + hash(i, c) * 0.16, 0.7);
      g.rotateY(-a + Math.PI / 2 + (h - 0.5) * 0.5).translate(Math.cos(a) * r * q, c * 0.135 - 0.02, Math.sin(a) * r * q);
      all.push(g);
    }
  return lay(mergeGeometries(all)!, 1.1);
});
/** What hangs sways in the wind, more the lower it hangs. */
const wind = { value: 0 };
const sways = (m: THREE.MeshStandardMaterial) => {
  m.onBeforeCompile = (o) => {
    o.uniforms.wind = wind;
    o.vertexShader = 'uniform float wind;\n' + o.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float at = position.x + modelMatrix[3][0], low = min(position.y * position.y, 1.2);
      transformed.x += sin(wind * 1.9 + at * 1.3) * .05 * low;
      transformed.z += (sin(wind * 2.6 + at * .8) * .16 + sin(wind * 5.1 - at * 2.1) * .05) * low;`,
    );
  };
  m.customProgramCacheKey = () => 'race-gate';
  return m;
};
/** Threads side by side, light and dark. */
const threads = once(() =>
    canvasTex(128, 32, (x) => {
      for (let i = 0; i < 64; i++) {
        x.fillStyle = `hsl(30 8% ${62 + hash(i, 1) * 38}%)`;
        x.fillRect(i * 2, 0, 2, 32);
      }
    }),
  ),
  bark = once(() =>
    canvasTex(256, 64, (x) => {
      x.fillStyle = '#c9bfa6';
      x.fillRect(0, 0, 256, 64);
      for (let i = 0; i < 150; i++) {
        x.fillStyle = `rgba(70,58,42,${0.1 + hash(i, 2) * 0.35})`;
        x.fillRect(hash(i, 3) * 256, hash(i, 4) * 64, 1 + hash(i, 5) * 2, 4 + hash(i, 6) * 16);
      }
    }),
  ),
  wall = once(() => std(0xffffff, 1, { vertexColors: true })),
  rock = once(() => std(0xc9c0b4, 0.96)),
  pole = once(() => std(0xffffff, 0.9, { map: bark() })),
  wool = once(() => sways(std(0xffffff, 1, { map: threads(), vertexColors: true, side: THREE.DoubleSide }))),
  brass = once(() => sways(std(0xb98a3a, 0.35, { metalness: 0.85, side: THREE.DoubleSide })));
/** The pictures of brick and stone come when the first gate is built; the materials stay the same. */
const pictures = once(() => ({ done: false }));
function dress(g: Game) {
  const p = pictures();
  if (p.done) return;
  p.done = true;
  for (const [m, n] of [
    [wall(), 'mudbrick'],
    [rock(), 'cliff_rock'],
  ] as const)
    void g.assets.texture(`textures/${n}_col.webp`, true).then((t) => t && (m.map = t));
}
/** Madder red, saffron, indigo and undyed wool. */
const DYE = [0xb8321f, 0xe39a2e, 0x2f5190, 0xefe2c4].map((c) => new THREE.Color(c));
/** One tassel: a cord, a ball of wool and a skirt of threads. */
function tassel(x: number, y: number, dye: number) {
  const part = (g: THREE.BufferGeometry, down: number, c: THREE.Color) => {
    const q = g.attributes.position,
      a = new Float32Array(q.count * 3);
    for (let i = 0; i < q.count; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g.translate(x, y - down, 0);
  };
  const skirt = new THREE.CylinderGeometry(0.045, 0.1, 0.4, 12, 3, true),
    q = skirt.attributes.position;
  /* the threads end at different heights */ for (let i = 0; i < q.count; i++) if (q.getY(i) < -0.19) q.setY(i, -0.17 - hash(i % 12, x) * 0.09);
  return [
    part(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 4, 1), 0, DYE[3]),
    part(new THREE.SphereGeometry(0.085, 10, 7), 0.12, DYE[(dye + 1) % 4]),
    part(skirt, 0.38, DYE[dye % 4]),
  ];
}
/** `half`: from the middle of the way to the inner side of a tower. */
export function gate(g: Game, at: { x: number; z: number; yaw: number }, half: number, tall = 4.5): Gate {
  dress(g);
  const root = new THREE.Group(),
    W = g.world,
    c = Math.cos(at.yaw),
    s = Math.sin(at.yaw),
    y0 = W.floorAt(at.x, at.z) + tall,
    far = half + R,
    own: THREE.BufferGeometry[] = [],
    cols: ReturnType<Game['physics']['staticBox']>[] = [];
  root.name = 'race-gate';
  root.position.set(at.x, y0, at.z);
  root.rotation.y = at.yaw;
  const put = (q: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0) => {
    const o = new THREE.Mesh(q, m);
    o.position.set(x, y, 0);
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    return o;
  };
  for (const k of [-1, 1]) {
    const x = at.x - c * far * k,
      z = at.z + s * far * k,
      y = W.floorAt(x, z),
      h = (y0 - y) / 2 + 0.2;
    put(tower(), wall(), -far * k);
    put(footing(), rock(), -far * k, y - y0).rotation.y = k;
    cols.push(g.physics.staticBox(x, y + h, z, R - 0.03, h, R - 0.03, at.yaw));
  }
  const long = far * 2 + 1.7,
    beam = new THREE.CylinderGeometry(0.08, 0.11, long, 10, 14).rotateZ(Math.PI / 2),
    b = beam.attributes.position,
    sag = (x: number) => Math.sin(x * 0.9 + at.x) * 0.03 - 0.07 * (1 - (x / far) ** 2);
  for (let i = 0; i < b.count; i++) b.setY(i, b.getY(i) + sag(b.getX(i)));
  own.push(beam);
  put(beam, pole());
  const n = Math.round((half * 2 - 0.4) / 0.25),
    hang: THREE.BufferGeometry[] = [],
    bells: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * (half * 2 - 0.4),
      /* long and short in a row of points, as on a breast collar */ d = 0.12 + Math.abs(((i + 4) % 8) - 4) * 0.085,
      y = sag(x) - d;
    hang.push(new THREE.CylinderGeometry(0.014, 0.014, d, 4, 1).translate(x, y + d / 2, 0), ...tassel(x, y, i % 3));
    if (i % 8 === 0) bells.push(new THREE.CylinderGeometry(0.03, 0.08, 0.14, 10, 1, true).translate(x, y - 0.66, 0));
  }
  for (const q of hang) if (!q.attributes.color) q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(0.6), 3));
  const cloth = mergeGeometries(hang)!,
    ring = mergeGeometries(bells)!;
  own.push(cloth, ring);
  /* in the thin shadow of the beam they would look black */ put(cloth, wool()).receiveShadow = false;
  put(ring, brass());
  g.scene.add(root);
  return {
    root,
    ...at,
    half,
    wave(t) {
      wind.value = t;
    },
    remove() {
      root.removeFromParent();
      for (const q of own) q.dispose();
      for (const k of cols) g.physics.world.removeCollider(k, false);
    },
  };
}
