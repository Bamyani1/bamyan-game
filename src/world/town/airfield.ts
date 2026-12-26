/** Runway and apron: two meshes laid over the uneven ground, with a depth offset so far terrain cannot poke through. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../core/types';
import { noise3 } from './mb';
import { RUNWAY, at, type Frame, type Site } from './sites';
/** Concrete parking pads on the apron after satellite pictures: middle, and half their size. */
const PADS = [
    [-65, 1104],
    [-99, 1117],
    [-133, 1129],
    [-168.5, 1142],
    [-203.5, 1154],
  ],
  PAD = 8.6;
/** Yellow lines pilots follow from the pads to the runway. */
const LEAD = [
  [-222, 1186, -30, 1120],
  [-65, 1131, -59, 1146, -62, 1162, -72, 1179],
  [-99, 1143, -93, 1159, -95, 1172, -106, 1191],
  [-133, 1155, -127, 1171, -129, 1184, -139, 1203],
];
export async function airfield(g: Game, sites: Site[], root: THREE.Group) {
  const w = g.world,
    L = Math.hypot(RUNWAY.x1 - RUNWAY.x0, RUNWAY.z1 - RUNWAY.z0),
    ax = (RUNWAY.x1 - RUNWAY.x0) / L,
    az = (RUNWAY.z1 - RUNWAY.z0) / L,
    run: Frame = { x: RUNWAY.x0, z: RUNWAY.z0, ax, az, w: L };
  const sheet = (list: [Frame, number, number, number, number, number, number?][], step: number, up: number) => {
    const p: number[] = [],
      uv: number[] = [],
      c: number[] = [],
      ix: number[] = [];
    for (const [f, x0, z0, x1, z1, k, st] of list) {
      const nx = Math.max(1, Math.round((x1 - x0) / (st ?? step))),
        nz = Math.max(1, Math.round((z1 - z0) / step)),
        b = p.length / 3;
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= nz; j++) {
          const [x, z] = at(f, x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz);
          p.push(x, w.heightAt(x, z) + up, z);
          uv.push(x, z);
          const n = k * (0.8 + 0.4 * noise3(x * 0.045, 2, z * 0.045)) * (0.92 + 0.16 * noise3(x * 0.21, 7, z * 0.21));
          c.push(n, n, n);
        }
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const a = b + i * (nz + 1) + j,
            q = a + nz + 1;
          ix.push(a, a + 1, q + 1, a, q + 1, q);
        }
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    o.setIndex(ix);
    o.computeVertexNormals();
    return o;
  };
  const ap = sites.find((s) => s.t === 'apron')!.f,
    m = await g.assets.pbr('cracked_asphalt', {
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -70,
      tile: 9,
    });
  m.name = 'runway';
  m.vertexColors = true;
  if (!m.map) m.color.set(0x5c5852);
  const line = new THREE.MeshStandardMaterial({
    color: 0xcfccc0,
    roughness: 0.9,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -110,
  });
  g.engine.adoptMaterial(line);
  const pad = (x: number, z: number): Frame => {
    const c = Math.cos(0.337),
      n = -Math.sin(0.337);
    return { x: x - c * PAD + n * PAD, z: z - n * PAD - c * PAD, ax: c, az: n, w: PAD * 2 };
  };
  const S: [Frame, number, number, number, number, number, number?][] = [
    [run, 0, -15, L, 15, 1.35],
    [ap, 0, 0, ap.w, 71, 1.75],
  ];
  const P: typeof S = PADS.map(([x, z]) => [pad(x, z), 0, 0, PAD * 2, PAD * 2, 1]),
    Y: typeof S = LEAD.flatMap((p) =>
      Array.from({ length: p.length / 2 - 1 }, (_, i) => {
        const [x, z, u, v] = p.slice(i * 2, i * 2 + 4),
          l = Math.hypot(u - x, v - z);
        return [{ x, z, ax: (u - x) / l, az: (v - z) / l, w: l }, -0.05, -0.14, l + 0.05, 0.14, 1] as (typeof S)[number];
      }),
    );
  const T: typeof S = [
    [ap, 65, 1.2, 132, 2.2, 1],
    [run, 0, -14.4, L, -13.8, 1],
    [run, 0, 13.8, L, 14.4, 1],
  ];
  for (let x = 70; x < L - 70; x += 60) T.push([run, x, -0.45, x + 30, 0.45, 1]);
  for (const e of [8, L - 38]) for (let i = 0; i < 8; i++) if (i !== 4) T.push([run, e, -12.6 + i * 3.2, e + 30, -11 + i * 3.2, 1]);
  const tint = (c: number, o: number) => {
    const q = line.clone();
    q.color.set(c);
    q.opacity = o;
    g.engine.adoptMaterial(q);
    return q;
  };
  for (const [q, mt, o] of [
    [sheet(S, 3.75, 0.05), m, 1],
    [sheet(P, 3.5, 0.06), tint(0x8c8470, 0.5), 2],
    [sheet(T, 4, 0.07), line, 3],
    [sheet(Y, 4, 0.07), tint(0xb99a3e, 0.8), 3],
  ] as const) {
    const me = new THREE.Mesh(q, mt);
    me.receiveShadow = true;
    me.renderOrder = o;
    me.name = 'runway';
    me.matrixAutoUpdate = false;
    root.add(me);
  }
  windsock(g, root, -8, 1132);
}
/** Both goal nets of the football pitch in one draw call. The cord is a texture, so it fades with distance. */
export function nets(g: Game, sites: Site[], root: THREE.Group) {
  const s = sites.find((q) => q.t === 'football');
  if (!s) return;
  let CX = 0,
    CZ = 0,
    ax = 1,
    az = 0,
    HL = 27;
  const w = 3.72,
    C = 0.24,
    p: number[] = [],
    uv: number[] = [],
    W = (x: number, z: number): [number, number] => [CX + ax * x - az * z, CZ + az * x + ax * z],
    y = (x: number, z: number) => g.world.heightAt(...W(x, z));
  const quad = (q: number[][], t: number[][]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [X, Z] = W(q[i][0], q[i][2]);
      p.push(X, q[i][1], Z);
      uv.push(t[i][0] / C, t[i][1] / C);
    }
  };
  /* the boys' goals across the middle, then the two at the ends */ for (const end of [false, true]) {
    [CX, CZ] = at(s.f, s.f.w / 2, -s.d / 2);
    [ax, az] = end ? [-s.f.az, s.f.ax] : [s.f.ax, s.f.az];
    HL = end ? s.d / 2 - 1.5 : 27;
    for (const e of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const a = -w + (i / 3) * w,
          b = a + w / 3,
          X = e * HL,
          E = e * (HL + 1.5),
          M = (X + E) / 2,
          g0 = y(X, a),
          g1 = y(X, b),
          sag = (z: number) => e * 0.1 * (1 - (z / w) ** 2);
        quad(
          [
            [X, g0 + 2.42, a],
            [X, g1 + 2.42, b],
            [M + sag(b), g1 + 1.12, b],
            [M + sag(a), g0 + 1.12, a],
          ],
          [
            [a, 0],
            [b, 0],
            [b, 1.5],
            [a, 1.5],
          ],
        );
        quad(
          [
            [M + sag(a), g0 + 1.12, a],
            [M + sag(b), g1 + 1.12, b],
            [E, y(E, b) - 0.03, b],
            [E, y(E, a) - 0.03, a],
          ],
          [
            [a, 1.5],
            [b, 1.5],
            [b, 2.9],
            [a, 2.9],
          ],
        );
        if (i === 0 || i === 5) {
          const z = i ? w : -w,
            h = y(X, z);
          quad(
            [
              [X, h + 2.42, z],
              [X, h + 2.42, z],
              [E, y(E, z) - 0.03, z],
              [X, h - 0.03, z],
            ],
            [
              [0, 2.42],
              [0, 2.42],
              [1.5, 0],
              [0, 0],
            ],
          );
        }
      }
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  q.computeVertexNormals();
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.strokeStyle = '#f1efe6';
  x.lineWidth = 6;
  for (const k of [64, 192]) {
    x.beginPath();
    x.moveTo(k, 0);
    x.lineTo(k, 256);
    x.moveTo(0, k);
    x.lineTo(256, k);
    x.stroke();
    x.fillStyle = '#fff';
    for (const j of [64, 192]) x.fillRect(k - 6, j - 6, 12, 12);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  const mt = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1 });
  g.engine.adoptMaterial(mt);
  const m = new THREE.Mesh(q, mt);
  m.name = 'football_nets';
  m.matrixAutoUpdate = false;
  root.add(m);
}
/** Orange and white windsock on a mast beside the end of the runway, half full. */
function windsock(g: Game, root: THREE.Group, x: number, z: number) {
  const geo: THREE.BufferGeometry[] = [],
    c = new THREE.Color(),
    add = (q: THREE.BufferGeometry, k: number) => {
      q = q.toNonIndexed();
      q.deleteAttribute('uv');
      c.set(k);
      const n = q.attributes.position.count,
        a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(a, i * 3);
      q.setAttribute('color', new THREE.BufferAttribute(a, 3));
      geo.push(q);
    };
  add(new THREE.CylinderGeometry(0.05, 0.08, 6.4, 8).translate(0, 3, 0), 0xd8d8d2);
  for (let i = 0; i < 5; i++) {
    const at = (t: number) => [0.1 + t * 0.52, 6.05 - 0.055 * t * t],
      [x0, y0] = at(i),
      [x1, y1] = at(i + 1),
      q = new THREE.CylinderGeometry(0.3 - (i + 1) * 0.032, 0.3 - i * 0.032, Math.hypot(x1 - x0, y1 - y0), 12, 1, true);
    q.rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
    q.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
    add(q, i % 2 ? 0xeae6dc : 0xd8581e);
  }
  const mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  g.engine.adoptMaterial(mt);
  const me = new THREE.Mesh(mergeGeometries(geo)!, mt),
    y = g.world.heightAt(x, z);
  me.position.set(x, y, z);
  me.rotation.y = 0.6;
  me.castShadow = true;
  me.name = 'airfield_windsock';
  me.updateMatrix();
  me.updateMatrixWorld();
  me.matrixAutoUpdate = false;
  root.add(me);
  g.physics.staticBox(x, y + 3, z, 0.1, 3, 0.1);
}
