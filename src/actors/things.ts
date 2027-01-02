import * as THREE from 'three';
import { level } from '../core/plain';
import { even } from './even';
import { frames } from './frames';
import { CLOTH, TROUSER } from './look/kinds';
import { pivot } from './look/pivot';
import type { Rig } from './rig';

/** What somebody is known by, in the hand or in the belt. A few boxes and turned shapes made here; nothing is loaded. */
export type Thing = 'book' | 'oldbook' | 'notebook' | 'papers' | 'case' | 'whip' | 'rounds';
const V = () => new THREE.Vector3(),
  a = V(),
  b = V(),
  c = V();
const mat = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
let kit: Record<'paper' | 'red' | 'brown' | 'black' | 'board' | 'leather' | 'brass' | 'lash', THREE.Material> | null = null;
const mats = () =>
  (kit ??= {
    paper: mat(0xe6dfcc),
    red: mat(0x6a2a2a),
    brown: mat(0x5c4226),
    black: mat(0x1e1c1c, { roughness: 0.6 }),
    board: mat(0x7a5a38),
    leather: mat(0x3a2618, { roughness: 0.55 }),
    brass: mat(0xb08a3a, { metalness: 0.8, roughness: 0.35 }),
    lash: mat(0x2a1c12, { roughness: 0.7 }),
  });
function add(o: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const q = new THREE.Mesh(g, m);
  q.position.set(x, y, z);
  q.castShadow = true;
  o.add(q);
  return q;
}
const smooth = (t: number) => {
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
};

/** Covers, back and the pale block of pages; x through the covers, the back at -z. */
function book(h: number, w: number, t: number, cover: THREE.Material) {
  const o = new THREE.Group();
  add(o, new THREE.BoxGeometry(t - 0.006, h - 0.008, w - 0.006), mats().paper, 0, 0, 0.002);
  for (const s of [-1, 1]) add(o, new THREE.BoxGeometry(0.003, h, w), cover, s * (t / 2 - 0.0015));
  add(o, new THREE.BoxGeometry(t, h, 0.003), cover, 0, 0, -w / 2 + 0.0015);
  return o;
}
/** A board with forms under a clip. */
function papers() {
  const o = new THREE.Group(),
    m = mats();
  add(o, new THREE.BoxGeometry(0.006, 0.32, 0.23), m.board);
  add(o, new THREE.BoxGeometry(0.004, 0.297, 0.21), m.paper, 0.005, -0.006);
  add(o, new THREE.BoxGeometry(0.012, 0.022, 0.09), m.black, 0.006, 0.148);
  return o;
}
/** A doctor's bag: wide below, closed to a ridge above, hanging from its handle. */
function bag() {
  const o = new THREE.Group(),
    m = mats(),
    g = new THREE.BoxGeometry(0.14, 0.2, 0.34, 4, 6, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      t = smooth((y + 0.02) / 0.12),
      e = 1 - 0.1 * (Math.abs(p.getZ(i)) / 0.17) ** 3;
    p.setXYZ(i, p.getX(i) * (1 - 0.72 * t) * e, y * e, p.getZ(i) * (1 - 0.06 * t));
  }
  g.computeVertexNormals();
  add(o, g, m.leather, 0, -0.16);
  add(o, new THREE.TorusGeometry(0.05, 0.007, 6, 14, Math.PI), m.leather, 0, -0.058).rotation.y = Math.PI / 2;
  add(o, new THREE.BoxGeometry(0.03, 0.018, 0.03), m.brass, 0, -0.064);
  return o;
}
/** A rider's whip: a wound handle, the lash looped back to the hand. Its origin is where the belt holds it. */
function whip() {
  const o = new THREE.Group(),
    m = mats();
  add(o, new THREE.CylinderGeometry(0.009, 0.012, 0.4, 8), m.leather, 0, 0.08);
  add(o, new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8), m.brass, 0, 0.285);
  const lash = new THREE.CatmullRomCurve3(
    [
      [0, -0.12, 0],
      [0.012, -0.3, 0.01],
      [0.03, -0.42, 0.012],
      [0.05, -0.3, 0.016],
      [0.03, -0.1, 0.014],
      [0.014, 0.02, 0.012],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  add(o, new THREE.TubeGeometry(lash, 20, 0.004, 5), m.lash);
  return o;
}
/** Three dots side by side, for the band, the cases and the bullets. */
const dots = (...d: number[]) => {
  const t = new THREE.DataTexture(new Uint8Array(d.flatMap((v) => [v >> 16, (v >> 8) & 255, v & 255, 255])), d.length, 1);
  t.needsUpdate = true;
  return t;
};
let brass: THREE.MeshStandardMaterial | null = null;
const cartridges = () => {
  if (brass) return brass;
  const map = dots(0x1f1c17, 0xc79a45, 0xa8683c);
  map.colorSpace = THREE.SRGBColorSpace;
  return (brass = new THREE.MeshStandardMaterial({ map, normalMap: level(), roughnessMap: dots(0xf0f0f0, 0x606060, 0x707070), metalness: 0.45 }));
};
type Weights = Map<number, number>;
/** A place on the belt: along the slanting plane, out of it, which way the cloth looks there, how much each bone moves it. */
interface Point {
  u: number;
  z: number;
  n: THREE.Vector3;
  w: Weights;
}
const blend = (a: Weights, b: Weights, k: number) => {
  const o: Weights = new Map();
  for (const [j, w] of a) o.set(j, w * (1 - k));
  for (const [j, w] of b) o.set(j, (o.get(j) ?? 0) + w * k);
  return o;
};
/** Where the belt lies on a man at rest, m: on his left shoulder and on his right hip. */
const HIGH = V().set(0.105, 1.45, 0),
  LOW = V().set(-0.165, 1, 0),
  /** from round to round, half as long, as thick; and how far off the cloth */ STEP = 0.0245,
  HALF = 0.036,
  THICK = 0.0078,
  OFF = 0.006,
  belts = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const named = (r: Rig, k: RegExp) => r.full.find((m) => k.test([m.material].flat()[0].name));
/** What he wears, cut by the plane of the belt: a point every centimetre. */
function section(r: Rig, body: THREE.SkinnedMesh, worn: THREE.SkinnedMesh[], scarf: THREE.SkinnedMesh | undefined, along: THREE.Vector3, side: THREE.Vector3) {
  const d = r.def.meshes[r.full.indexOf(body)],
    off = side.dot(HIGH),
    arm = d.joints.map((j) => /Arm|Forearm|Hand|Finger|Head/.test(r.def.bones[j].name)),
    cut: Point[] = [];
  for (const { geometry } of scarf ? [...worn, scarf] : worn) {
    const { aBd: at, skinIndex: si, skinWeight: sw } = geometry.attributes,
      loose = geometry === scarf?.geometry,
      ix = geometry.index!,
      bones = (i: number): Weights => {
        const o: Weights = new Map();
        for (let c = 0; c < 4; c++) o.set(si.getComponent(i, c), (o.get(si.getComponent(i, c)) ?? 0) + sw.getComponent(i, c));
        return o;
      },
      cloth = (i: number) => [CLOTH, TROUSER].includes(Math.round(at.getW(i))),
      sleeve = (w: Weights) => [...w].reduce((s, [j, k]) => s + (arm[j] ? k : 0), 0) > 0.5;
    for (let t = 0; t < ix.count; t += 3) {
      const T = [0, 1, 2].map((k) => ix.getX(t + k)),
        P = T.map((i) => V().fromBufferAttribute(at, i)),
        D = P.map((p) => side.dot(p) - off);
      if (Math.min(...D) >= 0 || Math.max(...D) < 0 || !T.every(cloth)) continue;
      const n = V().subVectors(P[1], P[0]).cross(a.subVectors(P[2], P[0])).normalize(),
        W = loose ? [] : T.map(bones);
      if (W.some(sleeve)) continue;
      const [p, q] = [0, 1, 2].flatMap((i) => {
          const j = (i + 1) % 3,
            k = D[i] / (D[i] - D[j]);
          return D[i] < 0 === D[j] < 0 ? [] : [{ p: P[i].clone().lerp(P[j], k), w: loose ? new Map<number, number>() : blend(W[i], W[j], k) }];
        }),
        m = Math.ceil(p.p.distanceTo(q.p) / 0.01);
      for (let i = 0; i <= m; i++) {
        a.lerpVectors(p.p, q.p, i / (m || 1));
        cut.push({ u: along.dot(a), z: a.z, n, w: blend(p.w, q.w, i / (m || 1)) });
      }
    }
  }
  return cut;
}
/** A belt of rounds round his chest: a string pulled tight round that cut, a round every few centimetres. Each lies flat on the cloth and moves with its bones. */
function rounds(r: Rig, body: THREE.SkinnedMesh, worn: THREE.SkinnedMesh[], scarf?: THREE.SkinnedMesh) {
  const along = V().subVectors(HIGH, LOW).normalize(),
    side = V().set(along.y, -along.x, 0),
    cut = section(r, body, worn, scarf, along, side),
    gap = (p: Point, q: Point) => Math.hypot(p.u - q.u, p.z - q.z),
    L: Point[] = [],
    left = (o: Point, p: Point, q: Point) => (p.u - o.u) * (q.z - o.z) - (p.z - o.z) * (q.u - o.u);
  cut.sort((p, q) => p.u - q.u || p.z - q.z);
  for (const l of [cut, cut.slice().reverse()]) {
    const from = L.length;
    for (const p of l) {
      while (L.length > from + 1 && left(L[L.length - 2], L[L.length - 1], p) <= 0) L.pop();
      L.push(p);
    }
    L.pop();
  }
  L.push(L[0]);
  const far = [0];
  for (let i = 1; i < L.length; i++) far.push(far[i - 1] + gap(L[i], L[i - 1]));
  const n = Math.round(far[far.length - 1] / STEP),
    P = Array.from({ length: n }, (_, m): Point => {
      const s = (far[far.length - 1] * m) / n,
        i = far.findIndex((f) => f > s),
        k = (s - far[i - 1]) / (far[i] - far[i - 1]),
        [p, q] = [L[i - 1], L[i]];
      return { u: p.u + (q.u - p.u) * k, z: p.z + (q.z - p.z) * k, n: V(), w: p.w };
    }),
    next = (i: number) => P[(i + n) % n],
    near = [-1, 0, 1],
    /* the way of the belt there */ dir = (i: number) => {
      const [o, q] = [next(i - 1), next(i + 1)],
        l = gap(o, q);
      return [(q.u - o.u) / l, (q.z - o.z) / l];
    },
    ways = P.map((_, i) => dir(i)),
    /* it is heavy: where the string stands off a hollow back it sinks onto the cloth */ room = P.map((p, i) => {
      const [tu, tz] = ways[i];
      return cut.reduce((m, q) => (Math.abs((q.u - p.u) * tu + (q.z - p.z) * tz) < STEP * 0.7 ? Math.min(m, (p.u - q.u) * tz - (p.z - q.z) * tu) : m), 0.05);
    }),
    least = room.map((_, i) => Math.max(0, Math.min(...near.map((k) => room[(i + k + n) % n])))),
    coat = cut.filter((p) => p.w.size);
  P.forEach((p, i) => {
    const by = near.reduce((m, k) => m + least[(i + k + n) % n] / 3, 0),
      [tu, tz] = ways[i];
    p.u -= tz * by;
    p.z += tu * by;
    /* on the scarf it moves with the coat below, not with his head */ p.w = coat.reduce((m, q) => (gap(p, q) < gap(p, m) ? q : m)).w;
    a.copy(along).multiplyScalar(tz).setZ(-tu);
    for (const q of cut) if (q.n.dot(a) > 0.1) p.n.addScaledVector(q.n, Math.exp(-((gap(p, q) / 0.03) ** 2)));
    p.n.normalize();
  });
  for (let t = 0; t < 6; t++)
    P.map((p, i) => ({ w: blend(p.w, blend(next(i - 1).w, next(i + 1).w, 0.5), 0.5), n: p.n.clone().multiplyScalar(2).add(next(i - 1).n).add(next(i + 1).n).normalize() })).forEach((q, i) => Object.assign(P[i], q));

  const pos: number[] = [],
    nor: number[] = [],
    uv: number[] = [],
    J: number[] = [],
    W: number[] = [],
    I: number[] = [],
    turns = { ...r.def.meshes[r.full.indexOf(body)].turns!, long: false },
    back = turns.room.clone().invert(),
    M = new THREE.Matrix4();
  P.forEach((p, i) => {
    const [tu, tz] = dir(i),
      /* along the round, along the belt, off the cloth */ T = V().copy(along).multiplyScalar(tu).setZ(tz),
      S = V().crossVectors(T, p.n).normalize(),
      N = V().crossVectors(S, T);
    M.makeBasis(S, T, N).setPosition(a.copy(along).multiplyScalar(p.u).addScaledVector(side, side.dot(HIGH)).setZ(p.z)).premultiply(back);
    const top = [...p.w].sort((x, y) => y[1] - x[1]).slice(0, 4),
      sum = top.reduce((s, [, w]) => s + w, 0),
      put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, dot: number) => {
        pos.push(...a.set(-x, y, z).applyMatrix4(M).toArray());
        nor.push(...a.set(-nx, ny, nz).transformDirection(M).toArray());
        uv.push((dot + 0.5) / 3, 0.5);
        for (let c = 0; c < 4; c++) {
          J.push(top[c]?.[0] ?? 0);
          W.push((top[c]?.[1] ?? 0) / sum);
        }
        return pos.length / 3 - 1;
      },
      e = put(-HALF * 0.75, 0, OFF, 0, 0, 1, 0),
      m = ((i + 1) % n) * 14 - i * 14;
    put(HALF * 0.55, 0, OFF, 0, 0, 1, 0);
    I.push(e, e + m, e + 1, e + m, e + m + 1, e + 1);
    const ring = (x: number, k: number, nx: number, dot: number) =>
        [-1.35, 0, 1.35].map((q) => put(x, Math.sin(q) * THICK * k, OFF + THICK * (0.6 + Math.cos(q) * k), nx, Math.sin(q), Math.cos(q), dot))[0],
      A = ring(-HALF, 1, 0, 1),
      B = ring(HALF * 0.35, 1, 0.2, 1),
      C = ring(HALF, 0.2, 0.4, 2),
      D = ring(-HALF, 1, -9, 1);
    I.push(D, D + 2, D + 1);
    for (const c of [0, 1]) I.push(A + c, A + c + 1, B + c, A + c + 1, B + c + 1, B + c, B + c, B + c + 1, C + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  g.setIndex(I);
  pivot(g, turns);
  return even(g);
}
type Step = (r: Rig) => void;
/** In the right hand beside the leg; when both hands lie together in front, held there with both. */
function held(o: THREE.Object3D, drop: number, both = true): Step {
  return (r) => {
    r.palm(1, a);
    r.palm(0, b);
    r.local('Pelvis', c);
    const k = both && Math.min(a.z, b.z) > c.z + 0.06 ? smooth(1 - (a.distanceTo(b) - 0.1) / 0.14) : 0;
    o.position.copy(a).lerp(b.add(a).multiplyScalar(0.5), k);
    o.position.y -= drop * (1 - 0.4 * k);
    o.position.z += 0.035 * k;
    o.rotation.set(0, (-k * Math.PI) / 2, 0); /* its face to the street */
  };
}
const MAKE: Record<Thing, (root: THREE.Object3D) => Step> = {
  book: (root) => held(root.add(book(0.24, 0.17, 0.034, mats().red)).children.at(-1)!, 0.09),
  oldbook: (root) => held(root.add(book(0.21, 0.15, 0.045, mats().brown)).children.at(-1)!, 0.08),
  notebook: (root) => held(root.add(book(0.15, 0.1, 0.016, mats().black)).children.at(-1)!, 0.05),
  papers: (root) => held(root.add(papers()).children.at(-1)!, 0.12),
  case: (root) => held(root.add(bag()).children.at(-1)!, -0.03, false),
  whip: (root) => {
    const o = whip();
    root.add(o);
    o.rotation.set(0.2, 0, -0.45);
    return (r) => {
      r.local('Pelvis', c);
      o.position.set(c.x + 0.15, c.y + 0.03, c.z + 0.13);
    };
  },
  rounds: (root) => {
    const o = new THREE.SkinnedMesh(new THREE.BufferGeometry(), cartridges());
    o.name = 'rounds';
    o.matrixAutoUpdate = o.visible = false;
    o.receiveShadow = true;
    o.raycast = () => {};
    let on: THREE.Object3D | undefined;
    return (r) => {
      const body = named(r, /_body/),
        /* in the cold it goes over the thick jacket */ coat = body?.children.find((m) => m.name === 'jacket') as THREE.SkinnedMesh | undefined;
      if (!body?.geometry.attributes.aBd || (coat ?? body) === on) return;
      on = coat ?? body;
      const key = (coat ?? body).geometry;
      let g = belts.get(key);
      if (!g) belts.set(key, (g = rounds(r, body, coat ? [body, coat] : [body], named(r, /_mask/))));
      o.geometry = g;
      if (!o.visible) {
        frames.bind(o, body.skeleton);
        o.boundingSphere = body.boundingSphere;
        o.boundingBox = body.boundingBox;
        o.visible = true;
        /* not before: without bones three.js cannot draw it, and the warm-up tries everything that hangs on him */ root.add(o);
      }
    };
  },
};
/** Puts the things on somebody; the answer is called once a frame, after his bones are worked out. */
export function things(root: THREE.Object3D, list: Thing[]): Step {
  const steps = list.map((t) => MAKE[t](root));
  return (r) => {
    for (const f of steps) f(r);
  };
}
