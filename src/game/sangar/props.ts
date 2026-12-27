import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sackcloth } from '../../actors/harvest';
import { canvasTex, mats, mesh, once, std } from '../life/things';
/** Things of Sangar, made in code. They wear the shared materials of the activities, so that nothing new has to be prepared for the graphics chip. */
type Geo = THREE.BufferGeometry;
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Geo => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const bar = (r: number, l: number, x = 0, y = 0, z = 0, r2 = r): Geo => new THREE.CylinderGeometry(r2, r, l, 10).rotateX(Math.PI / 2).translate(x, y, z);
const one = (...g: Geo[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!;
const made = new Map<string, Geo>();
const geo = (k: string, f: () => Geo) => {
  let g = made.get(k);
  if (!g) made.set(k, (g = f()));
  return g;
};
/** Where the hands and the barrel are on a rifle: origin at the grip, barrel along +z, up +y. */
export const GUN = { muzzle: new THREE.Vector3(0, 0.045, 0.8), left: new THREE.Vector3(0, -0.012, 0.34), butt: -0.33 };
/** An old bolt-action rifle, 1.13 m. `plain`: one piece, for men further off. */
export function rifle(plain = false) {
  const o = new THREE.Group(),
    M = mats();
  const wood = geo('wood', () => {
    const s = new THREE.Shape();
    for (const [i, [z, y]] of [
      [-0.33, -0.115],
      [-0.33, 0.015],
      [-0.12, 0.022],
      [-0.02, 0.012],
      [0.05, 0.022],
      [0.56, 0.022],
      [0.57, -0.014],
      [0.16, -0.03],
      [0.06, -0.042],
      [-0.02, -0.03],
      [-0.1, -0.05],
    ].entries())
      if (i) s.lineTo(-z, y);
      else s.moveTo(-z, y);
    return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 2, steps: 1 })
      .translate(0, 0, -0.015)
      .rotateY(Math.PI / 2);
  });
  const iron = geo('iron', () =>
    one(
      bar(0.0115, 0.78, 0, 0.045, 0.42, 0.009),
      bar(0.016, 0.2, 0, 0.042, 0.06),
      box(0.026, 0.03, 0.17, 0, 0.026, 0.06),
      box(0.02, 0.05, 0.075, 0, -0.052, 0.085),
      box(0.004, 0.02, 0.004, 0, 0.066, 0.78),
      box(0.018, 0.014, 0.012, 0, 0.066, 0.17),
      bar(0.019, 0.02, 0, 0.032, 0.36),
      bar(0.019, 0.02, 0, 0.032, 0.54),
      box(0.006, 0.02, 0.06, 0, -0.046, 0.02),
      new THREE.CylinderGeometry(0.005, 0.005, 0.055, 8).rotateZ(1.2).translate(-0.036, 0.03, 0.0),
      new THREE.SphereGeometry(0.0105, 10, 8).translate(-0.062, 0.02, 0),
    ),
  );
  mesh(wood, plain ? M.dark : M.wood, 0, 0, 0, o);
  mesh(iron, M.dark, 0, 0, 0, o);
  if (plain) {
    /* its sling, seen only while the rifle hangs on somebody's back: Person lays it round him */ const s = (o.userData.strap = mesh(wood, M.strap, 0, 0, 0, o));
    s.visible = false;
    for (const c of o.children) c.castShadow = false;
  }
  return o;
}
/** A searchlight on its post, light along +z of the head. Origin at the foot of the post. */
export function searchlight() {
  const o = new THREE.Group(),
    head = new THREE.Group(),
    M = mats();
  head.name = 'head';
  head.position.y = 1.3;
  mesh(
    geo('slamp', () =>
      one(
        new THREE.LatheGeometry(
          [
            [0.001, -0.2],
            [0.12, -0.19],
            [0.2, -0.1],
            [0.23, 0.06],
            [0.25, 0.2],
            [0.265, 0.21],
            [0.265, 0.235],
            [0.235, 0.235],
            [0.2, 0.05],
            [0.001, -0.06],
          ].map(([r, y]) => new THREE.Vector2(r, y)),
          26,
        ).rotateX(Math.PI / 2),
        ...[-1, 1].map((s) => bar(0.018, 0.05, s * 0.29, 0, 0)),
        box(0.03, 0.34, 0.05, 0.31, -0.14, 0),
        box(0.03, 0.34, 0.05, -0.31, -0.14, 0),
        box(0.65, 0.03, 0.05, 0, -0.32, 0),
        box(0.2, 0.03, 0.03, 0, 0.0, -0.23),
        box(0.03, 0.03, 0.12, 0, 0.0, -0.2),
      ),
    ),
    M.dark,
    0,
    0,
    0,
    head,
  );
  mesh(
    geo('sglass', () => new THREE.CircleGeometry(0.235, 26).translate(0, 0, 0.215)),
    M.steel,
    0,
    0,
    0,
    head,
  );
  o.add(head);
  mesh(
    geo('post', () =>
      one(
        new THREE.CylinderGeometry(0.045, 0.06, 1.0, 10).translate(0, 0.5, 0),
        box(0.6, 0.05, 0.6, 0, 0.02, 0),
        box(0.03, 0.03, 0.7, 0.2, 0.3, 0).rotateX(0.0),
      ),
    ),
    M.iron,
    0,
    0,
    0,
    o,
  );
  return o;
}
/** A car battery on a crate behind the pickup, with its two cables: without it neither the lamp burns nor the engine starts. Front along +z. */
export function battery() {
  const o = new THREE.Group(),
    M = mats();
  mesh(
    geo('bcrate', () =>
      one(
        box(0.5, 0.03, 0.34, 0, 0.3, 0),
        box(0.5, 0.26, 0.025, 0, 0.15, 0.155),
        box(0.5, 0.26, 0.025, 0, 0.15, -0.155),
        box(0.025, 0.26, 0.34, 0.24, 0.15, 0),
        box(0.025, 0.26, 0.34, -0.24, 0.15, 0),
      ),
    ),
    M.wood,
    0,
    0,
    0,
    o,
  );
  mesh(
    geo('bbox', () =>
      one(
        box(0.32, 0.2, 0.19, 0, 0.415, 0),
        box(0.33, 0.02, 0.2, 0, 0.52, 0),
        new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10).translate(-0.11, 0.545, 0),
        new THREE.TorusGeometry(0.32, 0.011, 6, 18, 2.4).rotateY(Math.PI / 2).translate(-0.11, 0.3, -0.24),
      ),
    ),
    M.dark,
    0,
    0,
    0,
    o,
  );
  mesh(
    geo('bred', () =>
      one(
        new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10).translate(0.11, 0.545, 0),
        new THREE.TorusGeometry(0.32, 0.011, 6, 18, 2.4).rotateY(Math.PI / 2).translate(0.11, 0.3, -0.24),
      ),
    ),
    M.red,
    0,
    0,
    0,
    o,
  );
  return o;
}
/** A filled bag, 0.54 m long: sewn flat at both ends, lying heavy on what is under it. */
function bag(q: number, low: boolean) {
  const g = new THREE.SphereGeometry(1, 16, 10).rotateZ(Math.PI / 2),
    p = g.attributes.position as THREE.BufferAttribute,
    c = new Float32Array(p.count * 3),
    f = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e,
    tone = new THREE.Color(0xc4ab7e).multiplyScalar(0.86 + 0.22 * ((q * 0.618) % 1)),
    v = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      e = Math.abs(x) ** 4,
      a = Math.atan2(y, z),
      fold = 1 + 0.07 * e * Math.sin(a * 6 + q) + 0.035 * Math.sin(x * 5 + a * 2 + q * 1.7);
    p.setXYZ(
      i,
      f(x, 0.6) * 0.272 * (1 - 0.03 * Math.cos(a * 2)),
      f(y, 0.72) * (y < 0 ? 0.118 : 0.126) * fold * (1 - 0.42 * e),
      f(z, 0.62) * 0.192 * fold * (1 - 0.1 * e),
    );
    v.copy(tone)
      .multiplyScalar((1 - 0.3 * Math.max(0, -y)) * (1 - 0.16 * e) * (low && y < 0.2 ? 0.8 : 1))
      .toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
/** A wall of sandbags, `n` bags long and four high (about 0.9 m), long side on x. */
export function sandbags(n = 5) {
  const W = 0.5;
  return mesh(
    geo('bags' + n, () =>
      one(
        ...[0, 1, 2, 3].flatMap((y) =>
          Array.from({ length: y % 2 ? n - 1 : n }, (_, i) => {
            const r = ((i * 7 + y * 5) % 9) / 9 - 0.5;
            return bag(i * 3 + y * 5, !y)
              .rotateY(r * 0.22)
              .rotateZ(r * 0.06)
              .translate((i - ((y % 2 ? n - 1 : n) - 1) / 2) * W, 0.115 + y * 0.213, r * 0.05);
          }),
        ),
      ),
    ),
    sackcloth(),
  );
}
/** The barrier of a checkpoint: a drum with a post, and a striped pole of `l` metres along +x. */
export function barrier(l = 5) {
  const o = new THREE.Group(),
    M = mats(),
    n = Math.round(l / 0.5);
  mesh(
    geo('drum', () =>
      one(
        new THREE.CylinderGeometry(0.29, 0.29, 0.86, 20).translate(0, 0.43, 0),
        ...[0.02, 0.29, 0.57, 0.85].map((y) => new THREE.TorusGeometry(0.29, 0.012, 6, 20).rotateX(Math.PI / 2).translate(0, y, 0)),
        new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8).translate(0, 1.0, 0),
      ),
    ),
    M.iron,
    0,
    0,
    0,
    o,
  );
  for (const [q, mt] of [
    [0, M.red],
    [1, M.cloth],
  ] as const)
    mesh(
      geo('pole' + l + q, () =>
        one(
          ...Array.from({ length: n }, (_, i) => i)
            .filter((i) => i % 2 === q)
            .map((i) => new THREE.CylinderGeometry(0.035, 0.035, l / n, 8).rotateZ(Math.PI / 2).translate((i + 0.5) * (l / n), 1.02, 0)),
        ),
      ),
      mt,
      0,
      0,
      0,
      o,
    );
  mesh(
    geo('prest' + l, () => one(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8).translate(l - 0.15, 0.5, 0), box(0.3, 0.03, 0.3, l - 0.15, 0.015, 0))),
    M.dark,
    0,
    0,
    0,
    o,
  );
  return o;
}
export function wirebox() {
  const o = new THREE.Group(),
    M = mats();
  mesh(
    geo('wbox', () => one(box(0.42, 0.5, 0.26, 0, 0.25, 0), box(0.46, 0.04, 0.3, 0, 0.52, 0))),
    M.iron,
    0,
    0,
    0,
    o,
  );
  mesh(
    geo('reel', () =>
      one(
        new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18).rotateX(Math.PI / 2).translate(0, 0.27, 0.15),
        new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18).rotateX(Math.PI / 2).translate(0, 0.27, 0.25),
        new THREE.CylinderGeometry(0.11, 0.11, 0.1, 18).rotateX(Math.PI / 2).translate(0, 0.27, 0.2),
      ),
    ),
    M.wood,
    0,
    0,
    0,
    o,
  );
  return o;
}
/** A small hand radio with its aerial, upright; the ear piece is on its front (+z). */
export const radio = () => {
  const o = new THREE.Group(),
    M = mats();
  mesh(
    geo('radio', () =>
      one(
        box(0.055, 0.12, 0.032),
        new THREE.CylinderGeometry(0.006, 0.008, 0.13, 8).translate(0.017, 0.12, 0),
        new THREE.CylinderGeometry(0.009, 0.009, 0.016, 10).translate(-0.014, 0.067, 0),
      ),
    ),
    M.dark,
    0,
    0,
    0,
    o,
  );
  mesh(
    geo('rface', () => one(...[0, 1, 2, 3].map((i) => box(0.036, 0.003, 0.002, 0, 0.012 + i * 0.009, 0.017)))),
    M.steel,
    0,
    0,
    0,
    o,
  );
  return o;
};
/** Dull green paint on steel, scratched and rusty where it has been hit. */
const painted = once(() =>
  std(0xffffff, 0.82, {
    metalness: 0.25,
    map: canvasTex(256, 256, (x) => {
      let n = 11;
      const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
      x.fillStyle = '#56573f';
      x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        x.fillStyle = r() < 0.5 ? 'rgba(98,96,70,.10)' : 'rgba(30,30,22,.10)';
        const w = 4 + r() * 26;
        x.fillRect(r() * 256, r() * 256, w, w * r());
      }
      for (let i = 0; i < 26; i++) {
        const X = r() * 256,
          Y = r() * 256,
          l = 8 + r() * 46;
        const g = x.createLinearGradient(0, Y, 0, Y + l);
        g.addColorStop(0, 'rgba(112,62,34,.55)');
        g.addColorStop(1, 'rgba(112,62,34,0)');
        x.fillStyle = g;
        x.fillRect(X, Y, 1 + r() * 3, l);
        x.fillStyle = 'rgba(126,120,108,.9)';
        x.beginPath();
        x.ellipse(X, Y, 1 + r() * 3, 1 + r() * 2, r() * 3, 0, 7);
        x.fill();
      }
      for (let i = 0; i < 60; i++) {
        x.strokeStyle = r() < 0.5 ? 'rgba(150,146,128,.45)' : 'rgba(24,22,18,.4)';
        x.lineWidth = 0.6 + r();
        const X = r() * 256,
          Y = r() * 256;
        x.beginPath();
        x.moveTo(X, Y);
        x.lineTo(X + (r() - 0.5) * 60, Y + (r() - 0.5) * 26);
        x.stroke();
      }
    }),
  }),
);
/** What carries the gun on the bed of the gun truck: a post, and a plate that turns with the head. Barrel along +z of the head; the gun itself comes from combat/models.ts. */
export function mount() {
  const o = new THREE.Group(),
    head = new THREE.Group();
  head.name = 'head';
  head.position.y = 1.12;
  mesh(
    geo('mpost', () =>
      one(
        new THREE.CylinderGeometry(0.045, 0.06, 1.02, 14).translate(0, 0.51, 0),
        box(0.6, 0.05, 0.6, 0, 0.02, 0),
        ...[0, 1, 2].map((i) =>
          bar(0.018, 0.62, 0, 0, 0)
            .translate(0, 0, 0.2)
            .rotateX(0.95)
            .translate(0, 0.33, 0)
            .rotateY(i * 2.094 + 0.5),
        ),
      ),
    ),
    painted(),
    0,
    0,
    0,
    o,
  );
  mesh(
    geo('mplate', () =>
      one(
        ...[-1, 1].flatMap((k) => {
          const wing = (g: Geo) =>
            g
              .translate(0, 0, 0)
              .rotateY(k * 0.3)
              .translate(k * 0.24, 0.02, 0.325);
          return [
            wing(box(0.31, 0.62, 0.01)),
            wing(box(0.31, 0.03, 0.022, 0, 0.3)),
            wing(box(0.31, 0.03, 0.022, 0, -0.3)),
            wing(box(0.022, 0.62, 0.022, k * 0.15)),
            ...[-0.2, 0, 0.2].map((y) => wing(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8).rotateX(Math.PI / 2).translate(-k * 0.1, y, 0))),
            box(0.03, 0.03, 0.34, k * 0.12, -0.13, 0.2),
          ];
        }),
        box(0.21, 0.13, 0.01, 0, 0.265, 0.368),
        box(0.21, 0.28, 0.01, 0, -0.15, 0.368),
        box(0.23, 0.022, 0.022, 0, 0.2, 0.368),
      ),
    ),
    painted(),
    0,
    0,
    0,
    head,
  );
  o.add(head);
  return o;
}
export function rack() {
  const o = new THREE.Group(),
    M = mats();
  mesh(
    geo('crate', () =>
      one(
        box(1.3, 0.04, 0.5, 0, 0.4, 0),
        box(1.3, 0.34, 0.03, 0, 0.2, 0.235),
        box(1.3, 0.34, 0.03, 0, 0.2, -0.235),
        box(0.03, 0.34, 0.5, 0.635, 0.2, 0),
        box(0.03, 0.34, 0.5, -0.635, 0.2, 0),
      ),
    ),
    M.wood,
    0,
    0,
    0,
    o,
  );
  return o;
}
/** A small petrol generator in its frame of pipes, long side on x, pull rope in front (+z). */
export function generator() {
  const o = new THREE.Group(),
    M = mats(),
    pipe = (l: number, x: number, y: number, z: number, along: 'x' | 'y' | 'z') => {
      const g = new THREE.CylinderGeometry(0.014, 0.014, l, 8);
      if (along === 'x') g.rotateZ(Math.PI / 2);
      if (along === 'z') g.rotateX(Math.PI / 2);
      return g.translate(x, y, z);
    };
  mesh(
    geo('gframe', () =>
      one(
        ...[-1, 1].flatMap((s) => [
          pipe(0.7, 0, 0.03, s * 0.21, 'x'),
          pipe(0.7, 0, 0.52, s * 0.21, 'x'),
          pipe(0.49, -0.35, 0.275, s * 0.21, 'y'),
          pipe(0.49, 0.35, 0.275, s * 0.21, 'y'),
          pipe(0.42, s * 0.35, 0.03, 0, 'z'),
          pipe(0.42, s * 0.35, 0.52, 0, 'z'),
        ]),
      ),
    ),
    M.iron,
    0,
    0,
    0,
    o,
  );
  mesh(
    geo('gengine', () =>
      one(
        box(0.24, 0.24, 0.27, -0.13, 0.17, 0),
        new THREE.CylinderGeometry(0.115, 0.115, 0.28, 18).rotateZ(Math.PI / 2).translate(0.14, 0.18, 0),
        new THREE.CylinderGeometry(0.1, 0.1, 0.03, 18).rotateX(Math.PI / 2).translate(-0.13, 0.19, 0.15),
        ...[0, 1, 2, 3].map((i) => box(0.16, 0.012, 0.2, -0.13, 0.3 + i * 0.022, 0)),
        box(0.2, 0.13, 0.03, 0.17, 0.32, 0.17),
        new THREE.CylinderGeometry(0.045, 0.045, 0.2, 12).rotateZ(Math.PI / 2).translate(-0.12, 0.35, -0.16),
      ),
    ),
    M.dark,
    0,
    0,
    0,
    o,
  );
  mesh(
    geo('gtank', () => one(box(0.5, 0.13, 0.33, 0, 0.455, 0), new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14).translate(0.1, 0.535, 0))),
    M.red,
    0,
    0,
    0,
    o,
  );
  mesh(
    geo('gplate', () => box(0.1, 0.05, 0.004, 0.17, 0.33, 0.187)),
    M.steel,
    0,
    0,
    0,
    o,
  );
  return o;
}
export const handset = () =>
  mesh(
    geo('handset', () =>
      one(
        box(0.02, 0.15, 0.026, -0.012, 0, 0),
        ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.024, 0.02, 0.026, 14).rotateZ(Math.PI / 2).translate(0.004, s * 0.078, 0)),
      ),
    ),
    mats().dark,
  );
/** The table of the post: the field telephone with its crank, and the book in which they write what they take. `ear` is the receiver on its rest. */
export function desk() {
  const o = new THREE.Group(),
    M = mats();
  mesh(
    geo('table', () =>
      one(
        box(0.86, 0.035, 0.5, 0, 0.72, 0),
        ...[-1, 1].flatMap((s) => [-1, 1].map((z) => box(0.05, 0.7, 0.05, s * 0.38, 0.35, z * 0.2))),
        box(0.78, 0.09, 0.02, 0, 0.655, 0.21),
        box(0.78, 0.09, 0.02, 0, 0.655, -0.21),
      ),
    ),
    M.wood,
    0,
    0,
    0,
    o,
  );
  const t = new THREE.Group();
  t.position.set(0.24, 0.737, -0.04);
  t.rotation.y = -0.25;
  o.add(t);
  mesh(
    geo('tbox', () => one(box(0.27, 0.13, 0.17, 0, 0.065, 0), box(0.275, 0.012, 0.175, 0, 0.132, 0))),
    M.iron,
    0,
    0,
    0,
    t,
  );
  mesh(
    geo('tparts', () =>
      one(
        ...[-1, 1].flatMap((s) => [box(0.014, 0.03, 0.05, s * 0.05, 0.152, 0), box(0.03, 0.02, 0.012, s * 0.05, 0.172, 0.022)]),
        new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8).rotateZ(Math.PI / 2).translate(0.155, 0.075, 0),
        box(0.008, 0.07, 0.014, 0.178, 0.1, 0),
        new THREE.CylinderGeometry(0.009, 0.009, 0.034, 8).rotateZ(Math.PI / 2).translate(0.196, 0.13, 0),
      ),
    ),
    M.dark,
    0,
    0,
    0,
    t,
  );
  mesh(
    geo('tplate', () =>
      one(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 18).rotateX(Math.PI / 2).translate(-0.06, 0.07, 0.087), box(0.07, 0.028, 0.004, 0.05, 0.075, 0.087)),
    ),
    M.steel,
    0,
    0,
    0,
    t,
  );
  const ear = handset();
  ear.name = 'ear';
  ear.rotation.set(0, 0, -Math.PI / 2);
  ear.position.set(0, 0.198, 0);
  t.add(ear);
  const b = new THREE.Group();
  b.name = 'book';
  b.position.set(-0.17, 0.738, 0.04);
  b.rotation.y = 0.12;
  o.add(b);
  mesh(
    geo('cover', () => box(0.47, 0.008, 0.325, 0, 0.004, 0)),
    M.red,
    0,
    0,
    0,
    b,
  );
  mesh(
    geo('pages', () => one(...[-1, 1].map((s) => new THREE.BoxGeometry(0.222, 0.016, 0.3).rotateZ(-s * 0.035).translate(s * 0.113, 0.016, 0)))),
    M.cloth,
    0,
    0,
    0,
    b,
  );
  mesh(
    geo('lines', () =>
      one(
        ...[-1, 1].flatMap((s) =>
          Array.from({ length: 9 }, (_, i) =>
            new THREE.BoxGeometry(0.17 - ((i * 7) % 5) * 0.014, 0.001, 0.0035)
              .rotateZ(-s * 0.035)
              .translate(s * 0.113 - ((i * 7) % 5) * 0.005, 0.0248, -0.115 + i * 0.028),
          ),
        ),
      ),
    ),
    M.dark,
    0,
    0,
    0,
    b,
  );
  return o;
}
export const pebble = () =>
  mesh(
    geo('pebble', () => new THREE.IcosahedronGeometry(0.035, 1).scale(1, 0.7, 0.85)),
    mats().stone,
  );
export const samples = () => [
  rifle(),
  rifle(true),
  searchlight(),
  battery(),
  sandbags(),
  barrier(),
  wirebox(),
  radio(),
  mount(),
  rack(),
  generator(),
  desk(),
  pebble(),
];
