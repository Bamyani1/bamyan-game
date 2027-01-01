/** Two football pitches on real open ground: the trodden field of Chaman-e Hozori, where the satellite pictures show people playing, and the largest place without trees in Shahr-e Naw Park. Goals, lines and hours are a guess. */
import * as THREE from 'three';
import { Football, type Pitch } from '../football';
import type { Life } from '../index';
import { canvasTex, fuse, mesh, once, rod, std } from '../things';
type Ground = (x: number, z: number) => number;
const DEEP = 1.5,
  lime = once(() => {
    const t = canvasTex(256, 32, (x) => {
      for (let i = 0; i < 1500; i++) {
        const a = Math.random() * 256,
          b = Math.random() * 32,
          edge = 1 - Math.abs(b - 16) / 16;
        x.fillStyle = `rgba(238,234,222,${0.5 * edge * (0.45 + 0.55 * Math.sin(a * 0.049) ** 2)})`;
        x.fillRect(a, b, 2 + Math.random() * 7, 1.5 + Math.random() * 2);
      }
    });
    t.wrapS = THREE.RepeatWrapping;
    return std(0xffffff, 1, { map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  }),
  cord = once(() => {
    const t = canvasTex(128, 128, (x) => {
      x.strokeStyle = '#e9e6da';
      x.lineWidth = 3;
      for (const k of [32, 96]) {
        x.beginPath();
        x.moveTo(k, 0);
        x.lineTo(k, 128);
        x.moveTo(0, k);
        x.lineTo(128, k);
        x.stroke();
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return std(0xffffff, 1, { map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  });
/** A mesh from four-cornered pieces: corners and their places in the picture. */
function quads(list: { p: number[][]; t: number[][] }[], m: THREE.Material, root: THREE.Object3D) {
  const P: number[] = [],
    U: number[] = [];
  for (const q of list)
    for (const i of [0, 1, 2, 0, 2, 3]) {
      P.push(...q.p[i]);
      U.push(...q.t[i]);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeVertexNormals();
  const o = mesh(g, m, 0, 0, 0, root);
  o.castShadow = false;
  return o;
}
/** Chalk along a way, laid over the ground in short pieces; here and there feet have rubbed it out. */
function chalk(ways: [number, number][][], h: Ground, root: THREE.Object3D) {
  const out: { p: number[][]; t: number[][] }[] = [],
    W = 0.07;
  for (const w of ways)
    for (let i = 1; i < w.length; i++) {
      const [a, b] = [w[i - 1], w[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(1, Math.round(l / 1.2)),
        sx = (-(b[1] - a[1]) / l) * W,
        sz = ((b[0] - a[0]) / l) * W;
      for (let k = 0; k < n; k++) {
        const at = (u: number, s: number) => {
          const x = a[0] + (b[0] - a[0]) * u + sx * s,
            z = a[1] + (b[1] - a[1]) * u + sz * s;
          return [x, h(x, z) + 0.025, z];
        };
        if (Math.sin(a[0] * 3.1 + a[1] * 1.7 + k * 2.3) > 0.86) continue;
        out.push({ p: [at(k / n, 1), at((k + 1) / n, 1), at((k + 1) / n, -1), at(k / n, -1)], t: [[k * 0.6, 1], [k * 0.6 + 0.6, 1], [k * 0.6 + 0.6, 0], [k * 0.6, 0]] });
      }
    }
  return quads(out, lime(), root);
}
const ring = (r: number) => Array.from({ length: 25 }, (_, i): [number, number] => [Math.cos((i / 24) * 2 * Math.PI) * r, Math.sin((i / 24) * 2 * Math.PI) * r]);
const draw =
  (paint: number, nets: boolean): Pitch['draw'] =>
  (root, h, [L, W], [gw, gh]) => {
    const pipe = std(paint, 0.6, { metalness: 0.3 }),
      w = gw + 0.08,
      net: { p: number[][]; t: number[][] }[] = [];
    chalk(
      [
        [[-L, -W], [L, -W], [L, W], [-L, W], [-L, -W]],
        [[0, -W], [0, W]],
        ring(5),
        ...[-1, 1].map((e): [number, number][] => [[e * L, -7], [e * (L - 6), -7], [e * (L - 6), 7], [e * L, 7]]),
      ],
      h,
      root,
    );
    for (const e of [-1, 1]) {
      const X = e * L,
        E = e * (L + DEEP),
        y = [h(X, -w), h(X, w)];
      for (const i of [0, 1]) {
        const z = i ? w : -w;
        mesh(rod(0.05, gh + 0.3), pipe, X, y[i] + gh / 2 - 0.1, z, root);
        if (!nets) continue;
        const b = mesh(rod(0.025, Math.hypot(DEEP, gh)), pipe, (X + E) / 2, y[i] + gh / 2, z, root);
        b.rotation.z = e * Math.atan2(DEEP, gh);
        net.push({ p: [[X, y[i] + gh, z], [X, y[i] + gh, z], [E, y[i], z], [X, y[i], z]], t: [[0, 16], [0, 16], [10, 0], [0, 0]] });
      }
      const bar = mesh(rod(0.05, 2 * w + 0.1), pipe, X, (y[0] + y[1]) / 2 + gh, 0, root);
      bar.rotation.x = Math.PI / 2 - Math.atan2(y[1] - y[0], 2 * w) * 1;
      if (nets) {
        const M = (X + E) / 2 + e * 0.12;
        net.push(
          { p: [[X, y[0] + gh, -w], [X, y[1] + gh, w], [M, y[1] + gh * 0.46, w], [M, y[0] + gh * 0.46, -w]], t: [[0, 0], [48, 0], [48, 10], [0, 10]] },
          { p: [[M, y[0] + gh * 0.46, -w], [M, y[1] + gh * 0.46, w], [E, y[1], w], [E, y[0], -w]], t: [[0, 10], [48, 10], [48, 19], [0, 19]] },
        );
      }
    }
    fuse(root);
    if (nets) quads(net, cord(), root).name = 'goal nets';
  };
/** Middle of each pitch and how it lies. Hozori: along the field, clear of its wheel tracks. The park: as far from the trees as 54 by 34 m can be. */
export const PITCHES: Pitch[] = [
  {
    id: 'football_hozori',
    title: 'Football on Chaman-e Hozori',
    note: 'Four against four on the big field by the stadium. They agree on something new each time.',
    at: [5785, 815],
    turn: -Math.atan2(480, 100),
    hours: [7, 19],
    who: 'men',
    draw: draw(0xd9d5c8, true),
  },
  {
    id: 'football_naw',
    title: 'Football in Shahr-e Naw Park',
    note: 'The boys of the quarter play between the trees. They agree on something new each time.',
    at: [3545, -1156],
    turn: (147 * Math.PI) / 180,
    hours: [8, 19.5],
    who: 'boys',
    draw: draw(0x8fa9bd, false),
  },
];
export const pitches = (L: Life) => PITCHES.map((p) => new Football(L, p));
