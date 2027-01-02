import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex, mats, mesh, once, std } from '../../../life/things';
/** What the mission puts on and against the tower, made in code: her small drone, the camera on the lift house, the glass room with its desk and screens, the window cleaners' cradle. All of it is invented; it goes when the mission ends. */
type Geo = THREE.BufferGeometry;
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Geo => new THREE.BoxGeometry(w, h, d).translate(x, y, z),
  rod = (r: number, l: number, x = 0, y = 0, z = 0, seg = 8): Geo => new THREE.CylinderGeometry(r, r, l, seg).translate(x, y, z),
  lie = (g: Geo, x = 0, y = 0, z = 0): Geo => g.rotateX(Math.PI / 2).translate(x, y, z),
  one = (...g: Geo[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!,
  rnd = (i: number) => {
    const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
/** Scratched, dusty sheet metal: multiplied over a colour. */
const worn = once(() => {
  const t = canvasTex(256, 256, (x) => {
    x.fillStyle = '#d9d9d9';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const a = rnd(i) * 256,
        b = rnd(i + 999) * 256,
        l = 3 + rnd(i + 77) * 26;
      x.strokeStyle = `rgba(${rnd(i + 5) > 0.5 ? '255,255,255' : '60,52,44'},${0.05 + rnd(i + 9) * 0.16})`;
      x.lineWidth = 0.6 + rnd(i + 3);
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(a + l * (rnd(i + 1) - 0.5), b + l);
      x.stroke();
    }
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(120,96,70,0)');
    g.addColorStop(1, 'rgba(120,96,70,.38)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});
const M = once(() => ({
  white: std(0xdcd8cf, 0.62, { map: worn(), metalness: 0.25 }),
  grey: std(0x8d9196, 0.5, { map: worn(), metalness: 0.6 }),
  yellow: std(0xc9a02a, 0.7, { map: worn(), metalness: 0.2 }),
  black: std(0x1c1d20, 0.55, { map: worn(), metalness: 0.3 }),
  lens: std(0x0a0c10, 0.08, { metalness: 0.9 }),
  blur: std(0x222428, 0.6, { transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
  glass: std(0x9fc4cf, 0.06, { transparent: true, opacity: 0.26, metalness: 0.6, side: THREE.DoubleSide, depthWrite: false }),
  red: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.14, 0.08) }),
  green: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.4, 0.5) }),
  paint: std(0xe8e4da, 0.95),
}));
const shade = (o: THREE.Object3D) => {
  o.traverse((q) => {
    const m = q as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent && !(m.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) m.castShadow = m.receiveShadow = true;
  });
  return o;
};
/** Her drone: four rotors on folding arms, 36 cm from motor to motor, a camera on a gimbal under its nose (+z). `spin` turns the rotors, `lamp` is its light. */
/** Everything of the mission has a name that begins alike: a test counts what is left of it. */
const named = <T extends THREE.Object3D>(o: T, n: string) => {
  o.name = 't18_' + n;
  return o;
};
export function quad() {
  const o = named(new THREE.Group(), 'quad'),
    m = M();
  mesh(one(box(0.1, 0.045, 0.2, 0, 0, 0), box(0.085, 0.02, 0.12, 0, 0.03, -0.01), box(0.07, 0.03, 0.09, 0, -0.035, -0.03)), m.grey, 0, 0, 0, o);
  const arms: Geo[] = [],
    legs: Geo[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      arms.push(new THREE.BoxGeometry(0.022, 0.014, 0.2).rotateY(Math.atan2(sx * 0.13, sz * 0.13)).translate(sx * 0.085, 0.004, sz * 0.09), rod(0.02, 0.03, sx * 0.13, 0.018, sz * 0.13, 10));
      if (sz > 0) legs.push(box(0.008, 0.06, 0.012, sx * 0.13, -0.025, sz * 0.13));
    }
  mesh(one(...arms, ...legs, lie(rod(0.024, 0.03, 0, 0, 0, 12), 0, -0.04, 0.1)), m.black, 0, 0, 0, o);
  mesh(new THREE.CircleGeometry(0.017, 14).translate(0, -0.04, 0.1155), m.lens, 0, 0, 0, o);
  const spin: THREE.Object3D[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(sx * 0.13, 0.037, sz * 0.13);
      mesh(box(0.16, 0.003, 0.018), m.black, 0, 0, 0, p);
      mesh(new THREE.CircleGeometry(0.082, 20).rotateX(-Math.PI / 2), m.blur, 0, 0.001, 0, p);
      o.add(p);
      spin.push(p);
    }
  const lamp = mesh(new THREE.SphereGeometry(0.008, 8, 6), m.green, 0, 0.012, -0.1, o);
  shade(o);
  return Object.assign(o, { spin, lamp });
}
/** The camera that sees the whole roof: a mast on the lift house, a white housing that turns slowly, a red light. `head` turns; `splat` is the paint on its glass. */
export function roofCam() {
  const o = named(new THREE.Group(), 'roofCam'),
    m = M();
  mesh(one(rod(0.045, 1.5, 0, 0.75, 0, 10), box(0.3, 0.02, 0.3, 0, 0.01, 0), rod(0.07, 0.06, 0, 1.5, 0, 12)), m.grey, 0, 0, 0, o);
  mesh(one(box(0.22, 0.3, 0.12, 0.12, 0.7, 0), rod(0.012, 0.75, 0.05, 1.1, 0, 6)), m.black, 0, 0, 0, o);
  const head = new THREE.Group();
  head.position.y = 1.62;
  o.add(head);
  mesh(one(box(0.16, 0.14, 0.4, 0, 0.02, 0.06), box(0.2, 0.012, 0.5, 0, 0.1, 0.1), box(0.05, 0.1, 0.05, 0, -0.07, -0.02)), m.white, 0, 0, 0, head);
  mesh(lie(rod(0.055, 0.02, 0, 0, 0, 14), 0, 0.02, 0.262), m.lens, 0, 0, 0, head);
  const light = mesh(new THREE.SphereGeometry(0.012, 8, 6), m.red, 0.055, 0.07, 0.262, head),
    splat = mesh(new THREE.CircleGeometry(0.075, 9), m.paint, 0, 0.02, 0.275, head);
  splat.visible = false;
  head.rotation.x = 0.42;
  shade(o);
  return Object.assign(o, { head, light, splat });
}
/** What the screens show: a wall of small street pictures, each with a red dot. `k`: the share of them that has gone dark, 0..1. */
function wallOfEyes(k: number) {
  return canvasTex(256, 144, (x) => {
    x.fillStyle = '#05070a';
    x.fillRect(0, 0, 256, 144);
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 8; i++) {
        const n = j * 8 + i,
          X = 3 + i * 31.5,
          Y = 3 + j * 23.5;
        if (rnd(n + 40) < k) {
          x.fillStyle = '#0c0f13';
          x.fillRect(X, Y, 29, 21);
          continue;
        }
        const g = x.createLinearGradient(X, Y, X, Y + 21);
        g.addColorStop(0, `hsl(${205 + rnd(n) * 30},${18 + rnd(n + 1) * 20}%,${38 + rnd(n + 2) * 22}%)`);
        g.addColorStop(0.55, `hsl(32,${14 + rnd(n + 3) * 14}%,${30 + rnd(n + 4) * 14}%)`);
        g.addColorStop(1, `hsl(28,12%,${16 + rnd(n + 5) * 10}%)`);
        x.fillStyle = g;
        x.fillRect(X, Y, 29, 21);
        x.fillStyle = 'rgba(20,18,16,.7)';
        for (let q = 0; q < 4; q++) x.fillRect(X + rnd(n * 7 + q) * 24, Y + 8 + rnd(n * 9 + q) * 4, 3 + rnd(n + q) * 6, 12);
        x.fillStyle = '#e8261c';
        x.fillRect(X + 25, Y + 2, 2, 2);
      }
  });
}
export const SCREENS = 5;
/** Steps of the screens from all eyes open to all dark. */
const shown = once(() => Array.from({ length: 6 }, (_, i) => new THREE.MeshBasicMaterial({ map: wallOfEyes(i / 5), color: new THREE.Color(1.5, 1.5, 1.5) })));
export interface Room extends THREE.Group {
  /** sheets of glass that a shot breaks: middle, half sizes and direction in the room's own metres */ panes: { o: THREE.Mesh; at: THREE.Vector3; w: number; h: number; side: boolean }[];
  /** 0..1 of the street cameras are dark */ show(k: number): void;
  /** where Farhad stands, and where his hands are, in the room's own metres */ seat: THREE.Vector3;
}
/** The control room: a box of glass in a steel frame, `w` long (x) and `d` deep (z), a sheet roof, a raised floor, doors in both short sides. Inside a desk along the back with five screens, and two racks. */
export function room(w = 10, d = 7, h = 2.8): Room {
  const o = named(new THREE.Group(), 'room') as Room,
    m = M(),
    P = mats(),
    posts: Geo[] = [],
    xs = [-w / 2, -w / 4, 0, w / 4, w / 2];
  for (const x of xs) for (const z of [-d / 2, d / 2]) posts.push(box(0.1, h, 0.1, x, h / 2, z));
  for (const z of [-d / 2, d / 2]) posts.push(box(w + 0.1, 0.1, 0.1, 0, h, z), box(w + 0.1, 0.06, 0.08, 0, 0.09, z));
  for (const x of [-w / 2, w / 2]) posts.push(box(0.1, 0.1, d, x, h, 0), box(0.1, h, 0.1, x, h / 2, -0.75 - 0.6), box(0.1, h, 0.1, x, h / 2, 0.75 + 0.6), box(0.1, 0.5, 2.8, x, h - 0.25, 0));
  mesh(one(...posts), m.grey, 0, 0, 0, o);
  mesh(one(box(w + 0.7, 0.07, d + 0.7, 0, h + 0.085, 0), box(1.4, 0.5, 0.9, w / 4, h + 0.37, 1)), m.white, 0, 0, 0, o);
  mesh(box(w, 0.12, d, 0, 0, 0), P.iron, 0, 0, 0, o);
  o.panes = [];
  const pane = (x: number, z: number, pw: number, side: boolean) => {
    const g = new THREE.PlaneGeometry(pw, h - 0.22);
    if (side) g.rotateY(Math.PI / 2);
    const p = mesh(g, m.glass, x, h / 2 + 0.03, z, o);
    p.renderOrder = 4;
    o.panes.push({ o: p, at: new THREE.Vector3(x, h / 2 + 0.03, z), w: pw / 2, h: (h - 0.22) / 2, side });
  };
  for (let i = 0; i < 4; i++) for (const z of [-d / 2, d / 2]) pane(xs[i] + w / 8, z, w / 4 - 0.1, false);
  for (const x of [-w / 2, w / 2]) for (const s of [-1, 1]) pane(x, s * (d / 4 + 0.68), d / 2 - 1.45, true);
  /* the desk along the back (-z), five screens on arms, two racks with small lights */ const desk: Geo[] = [box(6.2, 0.05, 0.8, 0, 0.78, -d / 2 + 0.75)];
  for (const x of [-3, -1, 1, 3]) desk.push(box(0.06, 0.75, 0.7, x, 0.4, -d / 2 + 0.75));
  mesh(one(...desk), P.wood, 0, 0, 0, o);
  const arms: Geo[] = [],
    S = shown();
  const scr: THREE.Mesh[] = [];
  for (let i = 0; i < SCREENS; i++) {
    const x = (i - 2) * 1.18,
      z = -d / 2 + 0.52 + Math.abs(i - 2) * 0.08,
      turn = (2 - i) * 0.2;
    arms.push(rod(0.018, 0.32, x, 0.96, z - 0.05, 6), box(0.2, 0.015, 0.16, x, 0.812, z - 0.05));
    const f = mesh(box(1.1, 0.64, 0.035), m.black, x, 1.38, z, o),
      p = mesh(new THREE.PlaneGeometry(1.04, 0.585), S[0], x, 1.38, z + 0.019, o);
    f.rotation.y = p.rotation.y = turn;
    scr.push(p);
  }
  arms.push(box(0.44, 0.02, 0.15, -0.5, 0.815, -d / 2 + 1), box(0.44, 0.02, 0.15, 0.7, 0.815, -d / 2 + 1), box(0.3, 0.1, 0.25, 2.3, 0.855, -d / 2 + 0.85));
  for (const x of [w / 2 - 0.55, w / 2 - 1.25]) arms.push(box(0.6, 1.9, 0.9, x, 1.0, d / 2 - 0.7));
  mesh(one(...arms), m.black, 0, 0, 0, o);
  const leds: Geo[] = [];
  for (let i = 0; i < 40; i++) leds.push(box(0.012, 0.012, 0.004, w / 2 - 0.55 - (i % 2) * 0.7 + (rnd(i) - 0.5) * 0.4, 0.3 + rnd(i + 60) * 1.5, d / 2 - 1.152));
  mesh(one(...leds), m.green, 0, 0, 0, o);
  o.show = (k) => {
    const n = Math.max(0, Math.min(5, Math.round(k * 5)));
    scr.forEach((p, i) => (p.material = S[Math.max(0, Math.min(5, n + (k > 0 && k < 1 && (i & 1) ? -1 : 0)))]));
  };
  o.seat = new THREE.Vector3(0, 0.06, -d / 2 + 1.55);
  shade(o);
  return o;
}
/** The cradle's hand winch: where its axle lies, how long its arms are, how far out each hand holds it. */
export const WINCH = { x: -0.55, y: 1.16, z: -0.29, r: 0.1, hand: 0.16 };
/** The cradle of the window cleaners: a steel floor of 4.6 m with rails and toe boards, a winch at each end, a bucket and a wiper. Its two wire ropes are `wires`: scale their y to the metres up to the roof. */
export function cradle(l = 4.6, wd = 0.78) {
  const o = named(new THREE.Group(), 'cradle'),
    m = M(),
    rails: Geo[] = [box(l, 0.04, wd, 0, 0.02, 0)];
  for (const z of [-wd / 2, wd / 2]) {
    rails.push(box(l, 0.035, 0.035, 0, 1.05, z), box(l, 0.03, 0.03, 0, 0.56, z), box(l, 0.14, 0.012, 0, 0.11, z));
    for (let i = 0; i <= 4; i++) rails.push(box(0.035, 1.05, 0.035, -l / 2 + (i * l) / 4, 0.53, z));
  }
  for (const x of [-l / 2, l / 2]) rails.push(box(0.035, 0.035, wd, x, 1.05, 0), box(0.035, 0.035, wd, x, 0.56, 0), box(0.035, 2.1, 0.035, x, 1.05, 0), box(0.5, 0.035, 0.035, x, 2.08, 0));
  mesh(one(...rails), m.yellow, 0, 0, 0, o);
  const gear: Geo[] = [];
  for (const x of [-l / 2 + 0.22, l / 2 - 0.22]) gear.push(box(0.3, 0.78, 0.3, x, 0.43, 0), lie(rod(0.1, 0.22, 0, 0, 0, 12), x, 0.9, 0), box(0.02, 0.02, 0.1, x, 0.9, 0.15), box(0.02, 0.2, 0.02, x, 0.99, 0.19), lie(rod(0.014, 0.1), x, 1.08, 0.24));
  /* the hand winch on the wall-side rail: its body stands, `crank` turns in it */ const { x: wx, y: wy, z: wz, r, hand } = WINCH;
  gear.push(box(0.12, 0.2, 0.13, wx, wy - 0.02, wz - 0.03), box(0.05, 0.1, 0.05, wx, wy - 0.13, -wd / 2));
  gear.push(rod(0.13, 0.26, 0.9, 0.17, 0.1, 12), box(0.45, 0.02, 0.05, -0.8, 0.06, 0.1), box(0.02, 1.1, 0.02, -1.0, 0.6, 0.12));
  mesh(one(...gear), m.black, 0, 0, 0, o);
  const wires = [-l / 2, l / 2].map((x) => mesh(rod(0.007, 1, 0, 0.5, 0, 5), m.grey, x, 2.1, 0, o));
  const turn: Geo[] = [rod(0.014, 0.22).rotateZ(Math.PI / 2)];
  for (const s of [-1, 1]) turn.push(box(0.018, 0.024, r, s * 0.09, 0, (s * r) / 2), rod(0.016, 0.14).rotateZ(Math.PI / 2).translate(s * hand, 0, s * r));
  const crank = mesh(one(...turn), m.grey, wx, wy, wz, o);
  shade(o);
  return Object.assign(o, { wires, crank, long: l, wide: wd });
}
/** A steel ring bolted to the roof, with a coil of rope beside it. */
export function anchor() {
  const o = named(new THREE.Group(), 'anchor'),
    m = M();
  mesh(one(box(0.22, 0.02, 0.22, 0, 0.01, 0), new THREE.TorusGeometry(0.07, 0.014, 6, 14).translate(0, 0.09, 0)), m.grey, 0, 0, 0, o);
  const coil: Geo[] = [];
  for (let i = 0; i < 5; i++) coil.push(new THREE.TorusGeometry(0.2 - i * 0.012, 0.014, 6, 18).rotateX(Math.PI / 2).translate(0.45, 0.02 + i * 0.024, 0.1));
  mesh(one(...coil), std(0xc8622a, 0.9), 0, 0, 0, o);
  return shade(o);
}
/** The goods door in the tower's north end, on the street: two steel leaves in a frame, a lamp over it, a call box beside it. It stands 6 cm before the wall. */
export function goodsDoor() {
  const o = named(new THREE.Group(), 'goodsDoor'),
    m = M();
  mesh(one(box(1.18, 2.4, 0.05, -0.6, 1.2, 0.05), box(1.18, 2.4, 0.05, 0.6, 1.2, 0.05), box(0.05, 0.3, 0.04, -0.1, 1.1, 0.1), box(0.05, 0.3, 0.04, 0.1, 1.1, 0.1)), m.grey, 0, 0, 0, o);
  mesh(one(box(0.12, 2.56, 0.12, -1.26, 1.28, 0.04), box(0.12, 2.56, 0.12, 1.26, 1.28, 0.04), box(2.64, 0.12, 0.12, 0, 2.5, 0.04), box(0.16, 0.24, 0.08, 1.6, 1.35, 0.05), box(0.3, 0.09, 0.2, 0, 2.72, 0.12)), m.black, 0, 0, 0, o);
  mesh(box(0.22, 0.03, 0.14, 0, 2.665, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1.5) }), 0, 0, 0, o);
  return shade(o);
}
/** What a phone that films shows: the street at dusk, dark figures, a red dot. */
const screen = once(() => {
  const t = canvasTex(96, 192, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 192);
    g.addColorStop(0, '#8fb2e8');
    g.addColorStop(0.5, '#e8c9a8');
    g.addColorStop(0.52, '#8c8f9c');
    g.addColorStop(1, '#b9bcc6');
    x.fillStyle = g;
    x.fillRect(0, 0, 96, 192);
    x.fillStyle = '#23252c';
    for (const [a, b] of [
      [26, 84],
      [48, 78],
      [68, 88],
    ]) {
      x.fillRect(a - 7, b, 14, 52);
      x.beginPath();
      x.arc(a, b - 7, 6, 0, 7);
      x.fill();
    }
    x.fillStyle = '#ff2a1a';
    x.beginPath();
    x.arc(14, 14, 6, 0, 7);
    x.arc(48, 172, 11, 0, 7);
    x.fill();
  });
  return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.7, 1.8, 2.1) });
});
/** Many phones in two draw calls: each stands upright at its matrix, its screen towards -z, where its owner is. */
export function phones(most: number) {
  const o = named(new THREE.Group(), 'phones'),
    body = new THREE.InstancedMesh(box(0.08, 0.165, 0.009), M().black, most),
    face = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.073, 0.155).rotateY(Math.PI).translate(0, 0, -0.0055), screen(), most);
  for (const q of [body, face]) {
    q.frustumCulled = false;
    q.count = 0;
    o.add(q);
  }
  return Object.assign(o, {
    put(i: number, m: THREE.Matrix4) {
      body.setMatrixAt(i, m);
      face.setMatrixAt(i, m);
    },
    done(n: number) {
      for (const q of [body, face]) {
        q.count = n;
        q.instanceMatrix.needsUpdate = true;
      }
    },
  });
}
/** A piece of broken glass in the air. */
export const shard = once(() => new THREE.CircleGeometry(0.09, 3));
export const glassMat = () => M().glass;
/** Seen for the first time in play: drawn once while the game loads. */
export const samples = () => [quad(), roofCam(), room(), cradle(), anchor(), goodsDoor(), phones(1), new THREE.Mesh(shard(), M().glass)];
