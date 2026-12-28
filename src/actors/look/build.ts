// What is changed on the meshes of a person as they come in: face, shoes, skirt, waistcoat, coats, two files joined to one body, the simple body for far away.
import * as THREE from 'three';
// @ts-expect-error three ships this file without types
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { jacket } from '../winter';
import { pack } from '../throng';
import { even } from '../even';
import { isJan, marks } from '../jan';
import { CLOTH, SKIN, SHOE, TROUSER, EYE, type Dye, type Part, hemOf, dress, made, stuff } from './shade';
import type { BoneDef, CharDef, MeshDef } from './library';

// ---- faces ----
/** Bones of the face, and how the head stood when it was skinned. */
export interface FaceDef {
  head: number;
  inv: THREE.Quaternion;
  size: number;
  /** how much an eyelid bone must move for one metre of lid */ lid: number;
  /** how far his upper lid closes and how far it hangs when open, metres; without: as everybody */ shut?: [number, number];
  eyes: number[];
  top: number[];
  low: number[];
  jaw: number;
  lip: number;
  corner: number[];
  cheek: number[];
  brow: number[];
  nose: number;
  /** lower lip middle, left, right; upper lip left, right; beside the nose left, right */ lips: number[];
  all: number[];
  mid: THREE.Vector3;
}

/** Hats that stand too high on their heads: metres down, and radians to the front. */
const LOW: [RegExp, number, number][] = [
  [/^h_(goatee|broad)_cap/, 0.024, 0.1],
  [/^h_(old|stout)_cap/, 0.016, 0.06],
  [/^man_a_hat/, 0.022, 0.04],
  [/^h_(beard|white)_hat/, 0.022, 0.05],
];
function lower(g: THREE.BufferGeometry, bind: Float32Array, M: THREE.Matrix4, down: number, tip: number) {
  const I = M.clone().invert(),
    n = bind.length / 4,
    o = new Float32Array(n * 3),
    v = new THREE.Vector3(),
    c = new THREE.Vector3(),
    q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tip);
  for (let i = 0; i < n; i++) c.add(v.fromArray(bind, i * 4));
  c.divideScalar(n);
  for (let i = 0; i < n; i++) {
    v.fromArray(bind, i * 4)
      .sub(c)
      .applyQuaternion(q)
      .add(c);
    v.y -= down;
    v.toArray(bind, i * 4);
    v.applyMatrix4(I).toArray(o, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(o, 3));
}
/** Loose scraps of a hat far below its crown, in front of the face: the cap of the boy left two at his mouth. */
function scraps(g: THREE.BufferGeometry, bind: Float32Array) {
  const x = g.index;
  if (!x) return;
  let top = -1e9;
  for (let i = 1; i < bind.length; i += 4) top = Math.max(top, bind[i]);
  const I: number[] = [];
  for (let t = 0; t < x.count; t += 3) {
    const T = [x.getX(t), x.getX(t + 1), x.getX(t + 2)];
    if (!T.every((i) => bind[i * 4 + 1] < top - 0.16 && bind[i * 4 + 2] > 0 && Math.abs(bind[i * 4]) < 0.05)) I.push(...T);
  }
  if (I.length < x.count) g.setIndex(I);
}
/** What a hat covers is pressed in under it: hair and skull came through the cloth of caps that sit low. */
function press(g: THREE.BufferGeometry, bind: Float32Array, M: THREE.Matrix4, hat: Float32Array, up: number) {
  const B = 24,
    rim = new Float32Array(B).fill(1e9);
  let cx = 0,
    cz = 0;
  const n = hat.length / 4;
  for (let i = 0; i < n; i++) {
    cx += hat[i * 4] / n;
    cz += hat[i * 4 + 2] / n;
  }
  const at = (x: number, z: number) => Math.floor((Math.atan2(x - cx, z - cz) / 6.2832 + 0.5) * B) % B;
  let top = -1e9;
  for (let i = 0; i < n; i++) {
    const k = at(hat[i * 4], hat[i * 4 + 2]);
    rim[k] = Math.min(rim[k], hat[i * 4 + 1]);
    top = Math.max(top, hat[i * 4 + 1]);
  }
  const mid = [...rim].filter((y) => y < 1e8).sort((a, b) => a - b),
    med = mid[mid.length >> 1] ?? top;
  /* the brim as one tilted ring; the loose tail of a turban does not count */ let m0 = 0,
    ms = 0,
    mc = 0,
    c = 0;
  rim.forEach((y, k) => {
    if (Math.abs(y - med) < 0.03) {
      m0 += y;
      c++;
    }
  });
  m0 /= c || 1;
  rim.forEach((y, k) => {
    const a = ((k + 0.5) / B - 0.5) * 6.2832,
      d = Math.abs(y - med) < 0.03 ? y - m0 : 0;
    ms += (2 / B) * d * Math.sin(a);
    mc += (2 / B) * d * Math.cos(a);
  });
  const p = g.attributes.position as THREE.BufferAttribute,
    o = new Float32Array(p.count * 3),
    I = M.clone().invert(),
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromArray(bind, i * 4);
    const a = Math.atan2(v.x - cx, v.z - cz),
      y0 = m0 + ms * Math.sin(a) + mc * Math.cos(a) + up,
      t = Math.min(1, Math.max(0, (v.y - y0) / 0.014));
    if (t <= 0) {
      v.fromBufferAttribute(p, i).toArray(o, i * 3);
      continue;
    }
    v.x = cx + (v.x - cx) * (1 - 0.13 * t);
    v.z = cz + (v.z - cz) * (1 - 0.13 * t);
    v.y = y0 + (v.y - y0) * (1 - 0.38 * t);
    v.applyMatrix4(I).toArray(o, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(o, 3));
}
/** Hair cards get the normals of a round head: with their own flat ones each card mirrored sky and sun as a grey flake. */
function round(g: THREE.BufferGeometry, bind: Float32Array, M: THREE.Matrix4, mid: THREE.Vector3, size: number) {
  const n = bind.length / 4,
    o = new Float32Array(n * 3),
    v = new THREE.Vector3(),
    N = new THREE.Matrix3().setFromMatrix4(M).transpose(),
    cx = mid.x,
    cy = mid.y + 0.015 * size,
    cz = mid.z - 0.085 * size;
  for (let i = 0; i < n; i++) {
    const y = bind[i * 4 + 1] - cy;
    v.set(bind[i * 4] - cx, y < 0 ? y * 0.3 : y /* a beard is lit from the front, not from below */, bind[i * 4 + 2] - cz)
      .normalize()
      .applyMatrix3(N)
      .normalize()
      .toArray(o, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(o, 3));
}

/** Winter shoes: where each point of the front of a foot goes when a closed shoe (the smooth hull around all toes) is drawn over it, and which way it faces there. */
function shoes(g: THREE.BufferGeometry, bind: Float32Array, M: THREE.Matrix4) {
  const n = bind.length / 4,
    to = new Float32Array(n * 3),
    face = new Float32Array(n * 3),
    I = new THREE.Matrix3().setFromMatrix4(M).invert(),
    N = new THREE.Matrix3().setFromMatrix4(M).transpose(),
    old = g.attributes.normal,
    NM = new THREE.Matrix3().getNormalMatrix(M),
    v = new THREE.Vector3(),
    q = new THREE.Vector3(),
    a = new THREE.Vector3();
  let any = false;
  const dirs = Array.from({ length: 260 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 260,
      r = Math.sqrt(1 - y * y),
      t = i * 2.39996;
    return new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r);
  });
  for (const s of [-1, 1]) {
    const ids: number[] = [];
    let y0 = 1e9;
    for (let i = 0; i < n; i++)
      if (bind[i * 4 + 3] === SHOE && bind[i * 4] * s > 0) {
        ids.push(i);
        y0 = Math.min(y0, bind[i * 4 + 1]);
      }
    const foot = ids.filter((i) => bind[i * 4 + 1] < y0 + 0.1);
    if (foot.length < 20) continue;
    let z0 = 1e9,
      z1 = -1e9;
    for (const i of foot) {
      z0 = Math.min(z0, bind[i * 4 + 2]);
      z1 = Math.max(z1, bind[i * 4 + 2]);
    }
    const L = z1 - z0,
      front = foot.filter((i) => bind[i * 4 + 2] > z0 + L * 0.5),
      box = new THREE.Box3();
    for (const i of front) box.expandByPoint(v.set(bind[i * 4], bind[i * 4 + 1], bind[i * 4 + 2]));
    const c = box.getCenter(new THREE.Vector3());
    const h = dirs.map((d) => {
      let m = 0;
      for (const i of front)
        m = Math.max(
          m,
          v
            .set(bind[i * 4], bind[i * 4 + 1], bind[i * 4 + 2])
            .sub(c)
            .dot(d),
        );
      return m + 0.004;
    });
    any = true;
    for (const i of front) {
      const z = (bind[i * 4 + 2] - z0) / L,
        k0 = Math.min(1, Math.max(0, (z - 0.52) / 0.16)),
        k = k0 * k0 * (3 - 2 * k0);
      v.set(bind[i * 4], bind[i * 4 + 1], bind[i * 4 + 2]).sub(c);
      const l = v.length();
      if (l < 1e-4) continue;
      q.copy(v).divideScalar(l);
      let t = 1e9;
      dirs.forEach((d, j) => {
        const e = d.dot(q);
        if (e > 0.1) t = Math.min(t, h[j] / e);
      });
      a.set(0, 0, 0);
      dirs.forEach((d, j) => {
        const e = d.dot(q);
        if (e > 0.1) a.addScaledVector(d, Math.exp(-(h[j] / e - t) / 0.004));
      });
      q.multiplyScalar(t)
        .sub(v)
        .multiplyScalar(k)
        .applyMatrix3(I)
        .toArray(to, i * 3);
      v.fromBufferAttribute(old, i)
        .applyMatrix3(NM)
        .normalize()
        .lerp(a.normalize(), k)
        .applyMatrix3(N)
        .normalize()
        .toArray(face, i * 3);
    }
  }
  if (any) {
    g.setAttribute('aShoe', new THREE.BufferAttribute(to, 3));
    g.setAttribute('aShoeN', new THREE.BufferAttribute(face, 3));
  }
}

/** Works out for every vertex where it sits on the body and what it is, and dresses the materials. */
/** A long dress follows both legs softly. Without this, neighbouring points in the middle belong to different legs and the cloth folds into itself in a long step. */
function skirt(g: THREE.BufferGeometry, bind: Float32Array) {
  const ix = g.index,
    si = g.attributes.skinIndex,
    sw = g.attributes.skinWeight,
    n = bind.length / 4,
    id = new Int32Array(n).fill(-1),
    at = new Map<string, number>(),
    pts: number[][] = [];
  if (!ix) return;
  for (let i = 0; i < n; i++) {
    if (bind[i * 4 + 3] !== CLOTH || bind[i * 4 + 1] > 0.92 || Math.abs(bind[i * 4]) > 0.36) continue;
    const k = [0, 1, 2].map((c) => Math.round(bind[i * 4 + c] * 1000)).join();
    let q = at.get(k);
    if (q === undefined) {
      at.set(k, (q = pts.length));
      pts.push([]);
    }
    id[i] = q;
    pts[q].push(i);
  }
  const m = pts.length,
    near = pts.map(() => new Set<number>());
  for (let t = 0; t < ix.count; t += 3) {
    const q = [0, 1, 2].map((k) => id[ix.getX(t + k)]);
    for (const a of q) for (const b of q) if (a >= 0 && b >= 0 && a !== b) near[a].add(b);
  }
  /* two layers of one cloth stay together */
  const cell = new Map<string, number[]>(),
    key = (x: number, y: number, z: number) => `${x},${y},${z}`,
    B = (q: number, c: number) => bind[pts[q][0] * 4 + c],
    R = 0.025;
  for (let q = 0; q < m; q++) {
    const k = key(Math.floor(B(q, 0) / R), Math.floor(B(q, 1) / R), Math.floor(B(q, 2) / R));
    (cell.get(k) ?? cell.set(k, []).get(k)!).push(q);
  }
  for (let q = 0; q < m; q++)
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (let k = -1; k < 2; k++)
          for (const b of cell.get(key(Math.floor(B(q, 0) / R) + i, Math.floor(B(q, 1) / R) + j, Math.floor(B(q, 2) / R) + k)) ?? [])
            if (b !== q && Math.hypot(B(q, 0) - B(b, 0), B(q, 1) - B(b, 1), B(q, 2) - B(b, 2)) < R) near[q].add(b);
  const used: number[] = [],
    slot = new Map<number, number>();
  for (const L of pts)
    for (let c = 0; c < 4; c++) {
      const j = si.getComponent(L[0], c);
      if (sw.getComponent(L[0], c) > 0 && !slot.has(j)) {
        slot.set(j, used.length);
        used.push(j);
      }
    }
  const joints = used.length,
    list = near.map((N) => [...N]);
  if (joints < 4) return;
  let w = new Float32Array(m * joints),
    z = new Float32Array(m * joints);
  pts.forEach((L, q) => {
    for (let c = 0; c < 4; c++) {
      const j = slot.get(si.getComponent(L[0], c));
      if (j !== undefined) w[q * joints + j] += sw.getComponent(L[0], c);
    }
  });
  for (let it = 0; it < 20; it++) {
    for (let q = 0; q < m; q++) {
      const N = list[q],
        f = N.length ? 0.6 * Math.min(1, Math.max(0, (0.88 - bind[pts[q][0] * 4 + 1]) / 0.16)) : 0;
      for (let j = 0; j < joints; j++) {
        let s = 0;
        if (f) for (const b of N) s += w[b * joints + j];
        z[q * joints + j] = w[q * joints + j] * (1 - f) + (f ? (s / N.length) * f : 0);
      }
    }
    [w, z] = [z, w];
  }
  const I = new Uint16Array(n * 4),
    W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 4; c++) {
      I[i * 4 + c] = si.getComponent(i, c);
      W[i * 4 + c] = sw.getComponent(i, c);
    }
  pts.forEach((L, q) => {
    const top = Array.from({ length: joints }, (_, j) => j).sort((a, b) => w[q * joints + b] - w[q * joints + a]),
      fifth = joints > 4 ? w[q * joints + top[4]] : 0,
      V = top.slice(0, 4).map((j) => w[q * joints + j] - fifth),
      sum = V.reduce((s, v) => s + v, 0);
    if (sum < 1e-6) return;
    /* less the fifth weight, so that nothing jumps where the four strongest bones change */ for (const i of L)
      V.forEach((v, c) => {
        I[i * 4 + c] = used[top[c]];
        W[i * 4 + c] = v / sum;
      });
  });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
}
export function prepare(bones: BoneDef[], full: MeshDef[], low: MeshDef[], world: Map<string, THREE.Matrix4>): FaceDef | undefined {
  const at = (n: string) => bones.findIndex((b) => b.name === 'Bip01_' + n),
    W = (i: number) => new THREE.Vector3().setFromMatrixPosition(world.get(bones[i]?.name) ?? new THREE.Matrix4());
  const head = at('Head'),
    le = at('LEye'),
    re = at('REye');
  if (head < 0 || le < 0) return undefined;
  const mid = W(le).add(W(re)).multiplyScalar(0.5),
    size = W(le).distanceTo(W(re)) / 0.062;
  const inv = new THREE.Quaternion();
  world.get(bones[head].name)!.decompose(new THREE.Vector3(), inv, new THREE.Vector3());
  inv.invert();
  let lid = 0,
    own = false;
  const tops = [at('LEyeBlinkTop'), at('REyeBlinkTop')];
  for (const [L, far] of [
    [full, false],
    [low, true],
  ] as [MeshDef[], boolean][]) {
    let hat: Float32Array | null = null,
      band = 0.006;
    const heads: [THREE.BufferGeometry, Float32Array, THREE.Matrix4][] = [];
    for (const m of L) {
      const g = m.geo,
        p = g.attributes.position,
        si = g.attributes.skinIndex,
        sw = g.attributes.skinWeight,
        n = p.count,
        name = ([m.mat].flat()[0] as THREE.Material).name;
      if (!si || !world.get(bones[m.joints[0]].name)) continue;
      own ||= isJan(name);
      const kind = isJan(name)
        ? 'jan'
        : /_head/.test(name)
          ? 'head'
          : /_body/.test(name)
            ? 'body'
            : /_(hat|cap)|_beard\.\d/.test(name) /* from far a beard has no single hairs: drawn like a cap, it needs no shader of its own */
              ? 'cloth'
              : /_opacity|_beard|_hair/.test(name) && !/^(woman_[ab]|w_)/.test(name)
                ? 'hair'
                : 'cloth';
      const M = new THREE.Matrix4().multiplyMatrices(world.get(bones[m.joints[0]].name)!, m.inv[0]),
        v = new THREE.Vector3(),
        out = new Float32Array(n * 4);
      // charts of the texture: vertices joined by triangles
      const up = Int32Array.from({ length: n }, (_, i) => i),
        root = (i: number) => {
          while (up[i] !== i) i = up[i] = up[up[i]];
          return i;
        },
        ix = g.index;
      if (ix)
        for (let i = 0; i < ix.count; i += 3) {
          const a = root(ix.getX(i));
          up[root(ix.getX(i + 1))] = a;
          up[root(ix.getX(i + 2))] = root(a);
        }
      const cls = m.joints.map((j) => {
        const b = bones[j].name;
        return /_[LR]Eye$/.test(b)
          ? 1
          : /MJaw|MNose|Tongue|Cheek/.test(b)
            ? 2
            : /Hand|Finger/.test(b)
              ? 3
              : /Foot|Toe/.test(b)
                ? 4
                : /Thigh|Calf/.test(b)
                  ? 5
                  : 0;
      });
      const sum = new Float32Array(n * 6),
        tot = new Float32Array(n),
        tongue = m.joints.findIndex((j) => /Tongue/.test(bones[j].name));
      void tongue;
      for (let i = 0; i < n; i++) {
        const r = root(i);
        tot[r]++;
        for (let c = 0; c < 4; c++) {
          const j = si.getComponent(i, c),
            w = sw.getComponent(i, c);
          sum[r * 6 + cls[j]] += w;
          if ((kind === 'head' || kind === 'jan') && !far && tops.includes(m.joints[j])) lid = Math.max(lid, w);
        }
      }
      const woman = /^(woman_[ab]|w_|girl)/.test(name);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(M);
        const r = root(i),
          f = (k: number) => sum[r * 6 + k] / tot[r];
        let k = CLOTH;
        if (kind === 'head') k = f(1) > 0.9 ? EYE : f(1) + f(2) > 0.02 || !woman ? SKIN : CLOTH;
        else if (kind === 'body') k = f(3) > 0.55 ? SKIN : f(4) > 0.45 ? SHOE : f(5) + f(4) > 0.75 || (f(4) > 0.08 && sewn(m)) ? TROUSER : CLOTH;
        out[i * 4] = v.x;
        out[i * 4 + 1] = v.y;
        out[i * 4 + 2] = v.z;
        out[i * 4 + 3] = k;
      }
      if (kind === 'jan') marks(g, out, /_hair$/.test(name));
      if (kind === 'body' && /^(woman_[ab]|w_|c_dress)/.test(name)) skirt(g, out);
      if (kind === 'body' && !far) shoes(g, out, M);
      if (kind === 'hair' && !/_hair$/.test(name)) round(g, out, M, mid, size);
      const low = LOW.find(([k]) => k.test(name));
      if (low) lower(g, out, M, low[1] * size, low[2]);
      if (/_(hat|cap)/.test(name)) scraps(g, out);
      if (/_(hat|cap)/.test(name) && !/boy/.test(name)) {
        hat = out;
        if (/^man_c/.test(name)) band = 0.036; /* its inner band sits against the forehead */
      } else if (kind === 'head' || kind === 'hair') heads.push([g, out, M]);
      g.setAttribute('aBd', new THREE.BufferAttribute(out, 4));
      for (const t of [m.mat].flat()) {
        const s = t as THREE.MeshStandardMaterial;
        if (/_beard\.\d/.test(name)) s.side = THREE.DoubleSide; /* like all far cloth, or it is a shader of its own again */
        dress(s, { kind, far, eye: mid, apart: size * 0.031, sway: !far && (kind === 'body' || name === 'hero_hair') ? 0.1 : 0 });
      }
    }
    if (hat) for (const [g, b, M] of heads) press(g, b, M, hat, band);
  }
  const all: number[] = [];
  bones.forEach((b, i) => {
    if (/Eye|Lip|lip|Mouth|Masseter|Caninus|Cheek|Nose/.test(b.name)) all.push(i);
  });
  return {
    head,
    inv,
    size,
    lid: 1 / Math.max(0.3, lid),
    shut: own ? [0.0114 / size, 0.0003] : undefined,
    eyes: [le, re],
    top: tops,
    low: [at('LEyeBlinkBottom'), at('REyeBlinkBottom')],
    jaw: at('MJaw'),
    lip: at('MUpperLip'),
    corner: [at('LMouthCorner'), at('RMouthCorner')],
    cheek: [at('LCheek'), at('RCheek')],
    brow: ['LInnerEyebrow', 'RInnerEyebrow', 'MMiddleEyebrow', 'LOuterEyebrow', 'ROuterEyebrow'].map(at),
    nose: at('MNose'),
    lips: ['MBottomLip', 'LMouthBottom', 'RMouthBottom', 'LUpperlip', 'RUpperlip', 'LCaninus', 'RCaninus'].map(at),
    all,
    mid,
  };
}
/** Three numbers a corner, as they are read: many times faster to go through than the attribute itself, which is packed in the file. */
const flat = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
  const o = new Float64Array(a.count * 3);
  for (let i = 0; i < a.count; i++) {
    o[i * 3] = a.getX(i);
    o[i * 3 + 1] = a.getY(i);
    o[i * 3 + 2] = a.getZ(i);
  }
  return o;
};
/** A waistcoat hangs on the shoulders and the chest, not on the arms: with the weights of the shirt its side was torn into spikes behind a lifted arm. */
function sleeveless(m: MeshDef, bones: { name: string }[], u: number, y0: number) {
  const p = m.geo.attributes.position,
    si = m.geo.attributes.skinIndex,
    sw = m.geo.attributes.skinWeight,
    find = (k: RegExp) => m.joints.findIndex((j) => k.test(bones[j].name)),
    chest = find(/Spine2$/),
    side = m.joints.map((j) => /_([LR])_?(UpperArm|Clavicle)$/.exec(bones[j].name)),
    col = { L: find(/L_?Clavicle$/), R: find(/R_?Clavicle$/) };
  if (chest < 0 || col.L < 0 || col.R < 0) return;
  const ni = new Uint16Array(p.count * 4),
    nw = new Float32Array(p.count * 4),
    W = new Map<number, number>(),
    add = (j: number, w: number) => {
      if (w > 0) W.set(j, (W.get(j) ?? 0) + w);
    };
  for (let i = 0; i < p.count; i++) {
    /* 0 under the arm, 1 on the shoulder */ const h = Math.min(1, Math.max(0, ((p.getY(i) - y0) / u - 1.34) / 0.14));
    W.clear();
    for (let c = 0; c < 4; c++) {
      const j = si.getComponent(i, c),
        w = sw.getComponent(i, c),
        s = side[j];
      if (!s) add(j, w);
      else {
        const keep = s[2] === 'Clavicle' ? 0.35 + 0.65 * h : 0.55 * h,
          up = s[2] === 'Clavicle' ? 0 : (1 - keep) * 0.8 * h;
        add(j, w * keep);
        add(col[s[1] as 'L' | 'R'], w * up);
        add(chest, w * (1 - keep - up));
      }
    }
    const top = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4),
      sum = top.reduce((a, b) => a + b[1], 0) || 1;
    top.forEach(([j, w], c) => {
      ni[i * 4 + c] = j;
      nw[i * 4 + c] = w / sum;
    });
  }
  m.geo.setAttribute('skinIndex', new THREE.BufferAttribute(ni, 4));
  m.geo.setAttribute('skinWeight', new THREE.BufferAttribute(nw, 4));
}
/** Clothes from tools/characters/sew know already how to lie on each other. */
export const sewn = (m: MeshDef) => !!([m.mat].flat()[0] as THREE.Material).userData.sewn;
/** The long open edges of a garment: hem, neck and armholes, not the pockets and buttons. */
function edges(m: MeshDef, u: number) {
  const p = flat(m.geo.attributes.position),
    ix = m.geo.index,
    at = new Map<string, number>(),
    id = Array.from({ length: p.length / 3 }, (_, i) => {
      const q = [0, 1, 2].map((c) => Math.round((p[i * 3 + c] / u) * 2000)).join();
      if (!at.has(q)) at.set(q, i);
      return at.get(q)!;
    }),
    n = new Map<number, number>(),
    size = id.length;
  if (ix)
    for (let t = 0; t < ix.count; t += 3)
      for (let c = 0; c < 3; c++) {
        const a = id[ix.getX(t + c)],
          b = id[ix.getX(t + ((c + 1) % 3))],
          k = Math.min(a, b) * size + Math.max(a, b);
        if (a !== b) n.set(k, (n.get(k) ?? 0) + 1);
      }
  const up = new Map<number, number>(),
    root = (i: number): number => {
      while (up.get(i) !== i) i = up.get(i)!;
      return i;
    };
  for (const [k, times] of n)
    if (times === 1) {
      const l = [Math.floor(k / size), k % size];
      for (const i of l) if (!up.has(i)) up.set(i, i);
      up.set(root(l[0]), root(l[1]));
    }
  const loops = new Map<number, number[]>();
  for (const i of up.keys()) (loops.get(root(i)) ?? loops.set(root(i), []).get(root(i))!).push(i);
  return [...loops.values()]
    .filter((l) => Math.max(...l.map((i) => p[i * 3 + 1])) - Math.min(...l.map((i) => p[i * 3 + 1])) > 0.15 * u)
    .flat()
    .flatMap((i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
}
/** How much each point of the shirt lies under the back or the side of a waistcoat, 0 to 1, but not at its edges. The thinner body of 7 m and more came through there when he sits, see slim(). */
function under(body: MeshDef, vest: MeshDef, bones: { name: string }[], u: number) {
  const { position: p, skinIndex: si, skinWeight: sw } = body.geo.attributes,
    v = vest.geo.attributes.position,
    arm = body.joints.map((j) => (/UpperArm|Forearm/.test(bones[j].name) ? 1 : 0)),
    ramp = (x: number) => Math.min(1, Math.max(0, x)),
    BAND = 0.06 * u,
    all = new Map<number, number[]>(),
    rim = edges(vest, u);
  let lo = 1e9,
    hi = -1e9;
  for (let i = 0; i < v.count; i++) {
    lo = Math.min(lo, v.getY(i));
    hi = Math.max(hi, v.getY(i));
    const b = Math.floor(v.getY(i) / BAND);
    (all.get(b) ?? all.set(b, []).get(b)!).push(v.getX(i), v.getY(i), v.getZ(i));
  }
  return Float32Array.from({ length: p.count }, (_, i) => {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      /* under the arms a little further to the front */ side = 0.05 + 0.08 * ramp((Math.abs(x) / u - 0.09) / 0.04);
    let w = 0;
    for (let c = 0; c < 4; c++) w += sw.getComponent(i, c) * arm[si.getComponent(i, c)];
    const k = ramp(((y - lo) / u - 0.02) / 0.08) * ramp(((hi - y) / u - 0.05) / 0.06) * ramp((side - z / u) / 0.06) * ramp((0.6 - w) / 0.4);
    if (!k) return 0;
    const near = (l: number[] = [], d = 1e9) => {
        for (let e = 0; e < l.length; e += 3) d = Math.min(d, (l[e] - x) ** 2 + (l[e + 1] - y) ** 2 + (l[e + 2] - z) ** 2);
        return d;
      },
      b = Math.floor(y / BAND),
      edge = near(rim),
      any = near(all.get(b + 1), near(all.get(b), near(all.get(b - 1), edge)));
    /* outside of it, on the sleeve, an edge is always the nearest */ return k * ramp(((Math.sqrt(edge) - Math.sqrt(any)) / u - 0.004) / 0.02);
  });
}
/** The shirt under the waistcoat follows the waistcoat. With its own arm weights it was dragged out through the armhole when an arm reached forward. */
export function tuck(meshes: MeshDef[], bones: { name: string }[]) {
  const by = (k: RegExp) => meshes.find((m) => k.test(((Array.isArray(m.mat) ? m.mat[0] : m.mat) as THREE.Material).name)),
    body = by(/_body$/),
    vest = by(/_vest$/);
  if (body && sewn(body)) {
    const back = body.geo.attributes._back;
    if (back)
      body.geo.setAttribute(
        'aBack',
        new THREE.BufferAttribute(
          Float32Array.from({ length: back.count }, (_, i) => back.getX(i) * 2),
          1,
        ),
      ); /* in the file 0 to 2 */
    body.geo.deleteAttribute('_back');
    return;
  }
  if (body && !vest) {
    /* Kaka Rahim's is sewn to measure: only the depth */ const own = by(/_vest_sewn$/);
    if (own) body.geo.setAttribute('aBack', new THREE.BufferAttribute(under(body, own, bones, 1).map((k) => 2 * k), 1));
    return;
  }
  if (!body || !vest || body.joints.length !== vest.joints.length) return;
  const bp = body.geo.attributes.position,
    vn = vest.geo.attributes.normal,
    bi = body.geo.attributes.skinIndex,
    bw = body.geo.attributes.skinWeight;
  if (!vn || !bi || !vest.geo.attributes.skinIndex) return;
  let y0 = 1e9,
    y1 = -1e9;
  for (const m of meshes) {
    const q = m.geo.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  const u = (y1 - y0) / 1.764;
  sleeveless(vest, bones, u, y0);
  const vp = vest.geo.attributes.position,
    vi = vest.geo.attributes.skinIndex,
    vw = vest.geo.attributes.skinWeight;
  const ni = new Uint16Array(bi.count * 4),
    nw = new Float32Array(bi.count * 4),
    mix = new Map<number, number>();
  let v0 = 1e9,
    v1 = -1e9;
  for (let i = 0; i < vp.count; i++) {
    v0 = Math.min(v0, vp.getY(i));
    v1 = Math.max(v1, vp.getY(i));
  }
  // Weld the seams, then find how firmly each point follows the waistcoat and smooth that over the cloth, so no single point is left behind as a spike.
  const n = bp.count,
    near = new Int32Array(n).fill(-1),
    at = new Map<string, number>(),
    id = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const q = `${Math.round((bp.getX(i) / u) * 4000)},${Math.round((bp.getY(i) / u) * 4000)},${Math.round((bp.getZ(i) / u) * 4000)}`;
    if (!at.has(q)) at.set(q, i);
    id[i] = at.get(q)!;
  }
  const bn = body.geo.attributes.normal,
    back = new Float32Array(n),
    lies = under(body, vest, bones, u),
    np = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    np[i * 3] = bp.getX(i);
    np[i * 3 + 1] = bp.getY(i);
    np[i * 3 + 2] = bp.getZ(i);
  }
  let K = new Float32Array(n);
  const ix = body.geo.index,
    links: number[] = [];
  if (ix) for (let i = 0; i < ix.count; i += 3) for (let c = 0; c < 3; c++) links.push(id[ix.getX(i + c)], id[ix.getX(i + ((c + 1) % 3))]);
  const VP = flat(vp),
    BP = flat(bp),
    V = VP.length;
  for (let i = 0; i < n; i++) {
    const x = BP[i * 3],
      y = BP[i * 3 + 1],
      z = BP[i * 3 + 2];
    let b = -1,
      bd = (0.14 * u) ** 2;
    if (y > v0 - 0.02 * u && y < v1 + 0.02 * u)
      for (let k = 0; k < V; k += 3) {
        const a = VP[k] - x,
          e = VP[k + 1] - y,
          f = VP[k + 2] - z,
          d = a * a + e * e + f * f;
        if (d < bd) {
          bd = d;
          b = k / 3;
        }
      }
    let k = 0;
    if (b >= 0) {
      const d = Math.sqrt(bd) / u,
        out = ((vp.getX(b) - x) * vn.getX(b) + (vp.getY(b) - y) * vn.getY(b) + (vp.getZ(b) - z) * vn.getZ(b)) / u,
        inside = out > -0.002,
        f = inside ? 1 - (d - 0.045) / 0.03 : 1 - d / 0.03;
      k = Math.min(1, Math.max(0, f));
    }
    near[i] = b;
    const hem = Math.min(1, Math.max(0, ((y - v0) / (v1 - v0) - 0.4) / 0.2));
    /* only chest and shoulders */ K[i] = k * hem;
    if (b >= 0)
      back[i] =
        hem *
        Math.min(1, Math.max(0, (0.13 - Math.sqrt(bd) / u) / 0.05)) *
        Math.min(1, Math.max(0, (Math.abs(x) / u - 0.06) / 0.04)) *
        Math.min(1, Math.max(0, 1 - (y - VP[b * 3 + 1]) / u / 0.012, (Math.abs(x) / u - 0.1) / 0.03)); /* not the collar, which stands above it; the top of the sleeve does lie under it */
    if (b >= 0) back[i] = Math.max(back[i], 2 * lies[i]);
    /* and a little closer to him, or it throws its shadow on the waistcoat */ if (b >= 0 && bn)
      for (let c = 0; c < 3; c++) np[i * 3 + c] -= bn.getComponent(i, c) * 0.02 * u * lies[i];
  }
  for (let t = 0; t < 5; t++) {
    const a = new Float32Array(n),
      c = new Float32Array(n);
    for (let e = 0; e < links.length; e += 2) {
      const p = links[e],
        q = links[e + 1];
      a[p] += K[q];
      c[p]++;
      a[q] += K[p];
      c[q]++;
    }
    const o = new Float32Array(n);
    for (let i = 0; i < n; i++) o[i] = c[id[i]] ? 0.4 * K[id[i]] + (0.6 * a[id[i]]) / c[id[i]] : K[id[i]];
    K = o;
  }
  for (let i = 0; i < n; i++) {
    const b = near[i],
      k = b < 0 ? 0 : K[i];
    mix.clear();
    for (let c = 0; c < 4; c++) {
      const q = bw.getComponent(i, c) * (1 - k);
      if (q > 0) mix.set(bi.getComponent(i, c), (mix.get(bi.getComponent(i, c)) ?? 0) + q);
      if (k > 0) {
        const w = vw.getComponent(b, c) * k;
        if (w > 0) mix.set(vi.getComponent(b, c), (mix.get(vi.getComponent(b, c)) ?? 0) + w);
      }
    }
    const top = [...mix].sort((p, q) => q[1] - p[1]).slice(0, 4),
      sum = top.reduce((p, q) => p + q[1], 0) || 1;
    top.forEach(([j, w], c) => {
      ni[i * 4 + c] = j;
      nw[i * 4 + c] = w / sum;
    });
    if (k > 0.2 && bn) {
      const byNeck =
        Math.min(1, Math.max(0, ((bp.getY(i) - v0) / (v1 - v0) - 0.72) / 0.1)) * Math.min(1, Math.max(0, (0.12 - Math.abs(bp.getX(i)) / u) / 0.04));
      /* the skin of the neck lies right behind the shirt */ const d = 0.012 * u * Math.min(1, (k - 0.2) / 0.5) * (1 - byNeck);
      np[i * 3] -= bn.getX(i) * d;
      np[i * 3 + 1] -= bn.getY(i) * d;
      np[i * 3 + 2] -= bn.getZ(i) * d;
    }
  }
  // The sleeve is narrower where it comes out of the armhole: with the arm hanging it stood out behind the shoulder.
  for (const side of ['L', 'R']) {
    const [from, to] = ['UpperArm', 'Forearm'].map((k) => body.joints.findIndex((j) => bones[j].name.endsWith(`${side}_${k}`)));
    if (from < 0 || to < 0) continue;
    const a = new THREE.Vector3().setFromMatrixPosition(body.inv[from].clone().invert()),
      d = new THREE.Vector3().setFromMatrixPosition(body.inv[to].clone().invert()).sub(a).normalize(),
      v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      let w = 0;
      for (let c = 0; c < 4; c++) if (bi.getComponent(i, c) === from) w += bw.getComponent(i, c);
      if (w < 0.05) continue;
      v.fromArray(np, i * 3).sub(a);
      const t = v.dot(d),
        by = 0.2 * Math.min(1, w / 0.4) * THREE.MathUtils.smoothstep(0.2 - t / u, 0, 0.14);
      v.addScaledVector(d, -t).multiplyScalar(-by);
      for (let c = 0; c < 3; c++) np[i * 3 + c] += v.getComponent(c);
    }
  }
  // Trousers under the tunic: the inner of two layers of cloth at the hips is drawn a little further away too.
  if (bn) {
    const own = Int32Array.from(id),
      piece = (i: number) => {
        while (own[i] !== i) i = own[i] = own[own[i]];
        return i;
      };
    for (let e = 0; e < links.length; e += 2) own[piece(links[e])] = piece(links[e + 1]);
    /* a fold of the tunic is no second layer: only another piece of cloth is */ let y0 = 1e9;
    for (let i = 0; i < n; i++) y0 = Math.min(y0, bp.getY(i));
    const H = 1.764 * u,
      sel: number[] = [];
    for (let i = 0; i < n; i++) {
      const h = (bp.getY(i) - y0) / H;
      if (h > 0.36 && h < 0.66 && Math.abs(bp.getX(i)) < 0.24 * u) sel.push(i);
    }
    const BN = flat(bn);
    for (const i of sel) {
      const x = BP[i * 3],
        y = BP[i * 3 + 1],
        z = BP[i * 3 + 2],
        a = BN[i * 3],
        b = BN[i * 3 + 1],
        c = BN[i * 3 + 2];
      for (const j of sel) {
        const dx = BP[j * 3] - x,
          dy = BP[j * 3 + 1] - y,
          dz = BP[j * 3 + 2] - z,
          o = (dx * a + dy * b + dz * c) / u;
        if (o < 0.004 || o > 0.07 || piece(i) === piece(j)) continue;
        if (dx * dx + dy * dy + dz * dz - (o * u) ** 2 < (0.022 * u) ** 2 && a * BN[j * 3] + b * BN[j * 3 + 1] + c * BN[j * 3 + 2] > 0.4) {
          back[i] = Math.max(back[i], 0.8);
          break;
        }
      }
    }
  }
  /* where his gloves end, see gloves.mjs */ const glove = body.geo.attributes._back;
  if (glove) for (let i = 0; i < n; i++) if (glove.getX(i) > 0) back[i] = glove.getX(i) * 2;
  body.geo.deleteAttribute('_back');
  body.geo.setAttribute('aBack', new THREE.BufferAttribute(back, 1));
  body.geo.setAttribute('position', new THREE.BufferAttribute(np, 3));
  body.geo.setAttribute('skinIndex', new THREE.BufferAttribute(ni, 4));
  body.geo.setAttribute('skinWeight', new THREE.BufferAttribute(nw, 4));
}
/** Sleeves of the shirt under a coat lie closer to the arm: at a bent elbow they came out through the coat. And the back of the shirt is drawn further away than the coat: when he squats the cloth of both bends in other places. */
export function slim(meshes: MeshDef[], bones: BoneDef[]) {
  const nm = (m: MeshDef) => ([m.mat].flat()[0] as THREE.Material).name,
    body = meshes.find((m) => /_body(\.\d+)?$/.test(nm(m))),
    coat = meshes.find((m) => /^c_(coat|chapan).*_coat(\.\d+)?$/.test(nm(m)));
  if (!body || !coat) return;
  const g = body.geo.attributes,
    p = g.position,
    n = g.normal,
    si = g.skinIndex,
    sw = g.skinWeight;
  if (!n || !si) return;
  const arm = body.joints.map((j) => (/UpperArm|Forearm/.test(bones[j].name) ? 1 : 0)),
    w = new Float32Array(p.count),
    at = new Map<string, number[]>(),
    o = new Float32Array(p.count * 3);
  let lo = 1e9,
    hi = -1e9;
  for (let i = 0; i < p.count; i++) {
    lo = Math.min(lo, p.getY(i));
    hi = Math.max(hi, p.getY(i));
    const q = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
    (at.get(q) ?? at.set(q, []).get(q)!).push(i);
    for (let c = 0; c < 4; c++) w[i] += sw.getComponent(i, c) * arm[si.getComponent(i, c)];
  }
  const u = (hi - lo) / 1.536,
    cp = coat.geo.attributes.position,
    cloak = [1e9, -1e9],
    back = new Float32Array(p.count),
    ramp = (x: number) => Math.min(1, Math.max(0, x));
  for (let i = 0; i < cp.count; i++)
    if (cp.getZ(i) < 0 && Math.abs(cp.getX(i)) < 0.15 * u) {
      cloak[0] = Math.min(cloak[0], cp.getY(i));
      cloak[1] = Math.max(cloak[1], cp.getY(i));
    }
  /* 1 is 5 cm; not at the hem and the collar, where the shirt looks out */ for (let i = 0; i < p.count; i++)
    back[i] =
      2.6 *
      ramp(((p.getY(i) - cloak[0]) / u - 0.02) / 0.08) *
      ramp(((cloak[1] - p.getY(i)) / u - 0.05) / 0.06) *
      ramp((0.05 - p.getZ(i) / u) / 0.06) *
      ramp((0.6 - w[i]) / 0.4);
  body.geo.setAttribute('aBack', new THREE.BufferAttribute(back, 1));
  for (const L of at.values()) {
    /* seams move together */ let x = 0,
      y = 0,
      z = 0;
    for (const i of L) {
      x += n.getX(i);
      y += n.getY(i);
      z += n.getZ(i);
    }
    const l = Math.hypot(x, y, z) || 1;
    for (const i of L) {
      const d = 0.02 * u * Math.min(1, Math.max(0, (w[i] - 0.55) / 0.35));
      o[i * 3] = p.getX(i) - (x / l) * d;
      o[i * 3 + 1] = p.getY(i) - (y / l) * d;
      o[i * 3 + 2] = p.getZ(i) - (z / l) * d;
    }
  }
  body.geo.setAttribute('position', new THREE.BufferAttribute(o, 3));
}
/** The same body in straight trousers: the wide cloth of the legs is taken in. Everything else is shared with the first one. */
export function straight(def: CharDef): CharDef {
  const take = (m: MeshDef): MeshDef => {
    const A = m.geo.attributes,
      p = A.position,
      n = A.normal,
      bd = A.aBd;
    if (!/_body$/.test(([m.mat].flat()[0] as THREE.Material).name) || !n || !bd) return m;
    const o = new Float32Array(p.count * 3),
      at = new Map<string, number[]>();
    let top = 0,
      a0 = -1,
      b0 = -1;
    for (let i = 0; i < p.count; i++) {
      top = Math.max(top, bd.getY(i));
      if (a0 < 0) a0 = i;
      else if (b0 < 0 && Math.abs(bd.getY(i) - bd.getY(a0)) > 0.3) b0 = i;
      o[i * 3] = p.getX(i);
      o[i * 3 + 1] = p.getY(i);
      o[i * 3 + 2] = p.getZ(i);
      if (bd.getW(i) !== TROUSER) continue;
      const q = `${Math.round(bd.getX(i) * 2000)},${Math.round(bd.getY(i) * 2000)},${Math.round(bd.getZ(i) * 2000)}`;
      (at.get(q) ?? at.set(q, []).get(q)!).push(i);
    }
    if (b0 < 0) return m;
    const V = (i: number, t: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => new THREE.Vector3(t.getX(i), t.getY(i), t.getZ(i)),
      unit = V(a0, p).distanceTo(V(b0, p)) / V(a0, bd).distanceTo(V(b0, bd)),
      tall = top / 1.54;
    const rings = new Float32Array(2 * 40 * 3),
      ring = (i: number, h: number) =>
        (bd.getX(i) > 0 ? 40 : 0) +
        Math.min(
          39,
          Math.max(0, Math.round(h * 60)),
        ); /* the middle of each leg, every 2.5 cm: below the knee the cloth goes towards it, for along its own folds it would tear */
    for (const [i] of at.values()) {
      const k = ring(i, bd.getY(i) / tall) * 3;
      rings[k] += p.getX(i);
      rings[k + 1] += p.getZ(i);
      rings[k + 2]++;
    }
    for (const L of at.values()) {
      let x = 0,
        y = 0,
        z = 0;
      for (const i of L) {
        x += n.getX(i);
        y += n.getY(i);
        z += n.getZ(i);
      }
      let l = Math.hypot(x, y, z) || 1;
      const h = bd.getY(L[0]) / tall;
      {
        const k = ring(L[0], h) * 3,
          c = rings[k + 2] || 1,
          a = p.getX(L[0]) - rings[k] / c,
          b = p.getZ(L[0]) - rings[k + 1] / c,
          e = Math.hypot(a, b) || 1,
          w = Math.min(1, Math.max(0, (0.46 - h) / 0.1));
        x = (x / l) * (1 - w) + (a / e) * w;
        y = (y / l) * (1 - w);
        z = (z / l) * (1 - w) + (b / e) * w;
        l = 1;
      }
      const d = unit * tall * (0.004 + 0.022 * Math.min(1, Math.max(0, (0.82 - h) / 0.3)) * Math.min(1, Math.max(0, (h - 0.16) / 0.12)));
      for (const i of L) {
        o[i * 3] -= (x / l) * d;
        o[i * 3 + 1] -= (y / l) * d;
        o[i * 3 + 2] -= (z / l) * d;
      }
    }
    const share = (g: THREE.BufferGeometry) => {
        const c = new THREE.BufferGeometry();
        for (const k in g.attributes) c.setAttribute(k, k === 'position' ? pos : g.attributes[k]);
        c.setIndex(g.index);
        c.boundingSphere = g.boundingSphere;
        c.boundingBox = g.boundingBox;
        return c;
      },
      pos = new THREE.BufferAttribute(o, 3);
    return { ...m, geo: share(m.geo), ...(m.mid ? { mid: share(m.mid) } : {}) };
  };
  return { ...def, meshes: def.meshes.map(take), low: def.low.map(take) };
}
const cutout = (m: MeshDef) => [m.mat].flat().some((t) => t.alphaTest > 0);
/** Joins the solid parts, in the space of the first one. Null when they do not share one skin. */
/** Fewer triangles over the same points: no second set of files or pictures. */
export function thin(m: MeshDef, keep = 0) {
  const g = m.geo,
    ix = g.index,
    p = g.attributes.position;
  if (!ix || ix.count < (keep ? 300 : 1500) || cutout(m) || (keep && isJan(([m.mat].flat()[0] as THREE.Material).name))) return;
  const P = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    P[i * 3] = p.getX(i);
    P[i * 3 + 1] = p.getY(i);
    P[i * 3 + 2] = p.getZ(i);
  }
  const head = /_head/.test(([m.mat].flat()[0] as THREE.Material).name),
    [I] = MeshoptSimplifier.simplify(
      Uint32Array.from(ix.array as ArrayLike<number>).subarray(0, Math.min(ix.count, g.drawRange.count)),
      P,
      3,
      Math.floor((ix.count * (keep || (head ? 0.5 : 0.27))) / 3) * 3,
      keep ? 0.05 : 0.02,
    );
  const q = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a);
  q.setIndex(new THREE.BufferAttribute(p.count > 65535 ? I : Uint16Array.from(I), 1));
  if (keep) m.geo = q;
  else m.mid = q;
}
export const sameSkin = (a: MeshDef, b: MeshDef) =>
  a.joints.length === b.joints.length &&
  a.joints.every(
    (j, i) => j === b.joints[i] && (a.inv[i] === b.inv[i] || a.inv[i].elements.every((e, k) => Math.abs(e - b.inv[i].elements[k]) <= 1e-6 * (1 + Math.abs(e)))),
  );
export function joinShade(d: MeshDef[]): THREE.BufferGeometry | null {
  const L = d.filter((m) => !cutout(m));
  if (L.length < 2 || L[0] !== d[0]) return null;
  const at = new Map(L[0].joints.map((j, i) => [j, i])),
    v = new THREE.Vector3(),
    n0 = new THREE.Vector3(),
    M = new THREE.Matrix4(),
    T = new THREE.Matrix4();
  const P: number[] = [],
    J: number[] = [],
    W: number[] = [],
    I: number[] = [];
  for (const m of L) {
    if (m.joints.some((j) => !at.has(j))) return null;
    const rel = (k: number, o: THREE.Matrix4) => o.copy(L[0].inv[at.get(m.joints[k])!]).invert().multiply(m.inv[k]);
    rel(0, M);
    for (const k of [m.joints.length >> 1, m.joints.length - 1]) {
      rel(k, T);
      if (T.elements.some((e, i) => Math.abs(e - M.elements[i]) > 1e-3 * (1 + Math.abs(e)))) return null;
    }
    const g = m.geo.attributes,
      p = g.position,
      si = g.skinIndex,
      sw = g.skinWeight,
      o = P.length / 3;
    /* wide trousers bulge through the hem of the shirt where nobody sees it: in the shadow they are slimmer there. unit: one metre in the numbers of this mesh */
    const ys = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) =>
        Array.from({ length: a.count }, (_, i) => a.getY(i)).reduce(([l, h], y) => [Math.min(l, y), Math.max(h, y)], [9e9, -9e9]),
      tall = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => ys(a)[1] - ys(a)[0],
      unit = sewn(m) && g.aBd ? tall(p) / tall(g.aBd) : 1;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (sewn(m) && g.aBd.getW(i) === TROUSER)
        v.addScaledVector(n0.fromBufferAttribute(g.normal, i), -0.045 * unit * Math.min(1, Math.max(0, (g.aBd.getY(i) - 0.38) / 0.1)));
      v.applyMatrix4(M);
      P.push(v.x, v.y, v.z);
      for (let c = 0; c < 4; c++) {
        J.push(at.get(m.joints[si.getComponent(i, c)]) ?? 0);
        W.push(sw.getComponent(i, c));
      }
    }
    const x = ((!sewn(m) && m.mid) || m.geo).index /* folds would throw shadows on themselves */,
      n = x ? x.count : p.count;
    /* what lies under other sewn clothes may come through where nobody sees it: it throws no shadow on them */
    const bd = g.aBd,
      ab = sewn(m) ? g.aBack : null,
      under = (i: number) => !!ab && (bd.getW(i) === TROUSER ? bd.getY(i) > 0.5 : bd.getW(i) === CLOTH && ab.getX(i) > 0.95);
    for (let i = 0; i < n; i += 3) {
      const t = [0, 1, 2].map((c) => (x ? x.getX(i + c) : i + c));
      if (!t.every(under)) for (const c of t) I.push(o + c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  g.setIndex(I);
  return even(g);
}
/** A small readable copy of a picture, linear colours. */
const pix = new Map<string, Uint8ClampedArray | null>(),
  PX = 128;
function pixels(t: THREE.Texture | null) {
  if (!t?.image) return null;
  let v = pix.get(t.uuid);
  if (v !== undefined) return v;
  v = null;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = PX;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(t.image as CanvasImageSource, 0, 0, PX, PX);
    v = x.getImageData(0, 0, PX, PX).data;
  } catch {
    /* stays with the pictures */
  }
  pix.set(t.uuid, v);
  return v;
}
export const crowds = new Map<string, THREE.BufferGeometry | null>();
/** Where the faces round each point look, whatever the file says. */
const ownNormals = (geo: THREE.BufferGeometry) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position);
  g.setIndex(geo.index);
  g.computeVertexNormals();
  return g.attributes.normal;
};
/** the mean of the picture that spots the dust, see dress() */ const MEAN = 0.63;
/** A person far away as one mesh: the colours of cloth and skin sit in its points, so it needs no picture and is drawn together with all the others. */
export function crowdGeo(low: MeshDef[], mats: THREE.Material[], coat: { colour: number; hem: number } | null): THREE.BufferGeometry | null {
  const L = low.map((d, i) => ({ d, m: mats[i] as THREE.MeshStandardMaterial })).filter((q) => !cutout(q.d));
  if (!L.length || L[0].d !== low[0]) return null;
  const at = new Map(low[0].joints.map((j, i) => [j, i])),
    v = new THREE.Vector3(),
    M = new THREE.Matrix4(),
    N = new THREE.Matrix3(),
    c = new THREE.Color(),
    t = new THREE.Color();
  const P: number[] = [],
    Q: number[] = [],
    C: number[] = [],
    J: number[] = [],
    W: number[] = [],
    I: number[] = [],
    lies: number[] = [],
    cloak = [0, 0, 0, 0];
  for (const { d, m } of L) {
    const part = m.userData.part as Part | undefined,
      hem = part ? hemOf(part) : 0.96;
    const px = pixels(m.map),
      dye = (m.userData.dye ?? {}) as Dye,
      wool = stuff(m) > 0,
      g = d.geo.attributes,
      uv = g.uv,
      bd = g.aBd;
    if (!px || !uv || !bd || d.joints.some((j) => !at.has(j))) return null;
    M.copy(low[0].inv[at.get(d.joints[0])!]).invert().multiply(d.inv[0]);
    N.getNormalMatrix(M);
    let own: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
    const o = P.length / 3,
      n = g.position.count;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.position, i).applyMatrix4(M);
      P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(g.normal, i).applyMatrix3(N).normalize();
      /* the turned-in edge of a hem looks at the ground and made the whole cloth above it black at night: there the faces themselves say where it looks */
      if (bd.getW(i) === CLOTH && v.y < -0.15) {
        v.fromBufferAttribute((own ??= ownNormals(d.geo)), i).applyMatrix3(N);
        v.setY(Math.max(v.y, -0.15 * v.length())).normalize();
      }
      Q.push(v.x, v.y, v.z);
      for (let k = 0; k < 4; k++) {
        J.push(at.get(d.joints[g.skinIndex.getComponent(i, k)]) ?? 0);
        W.push(g.skinWeight.getComponent(i, k));
      }
      const w = (x: number) => Math.min(PX - 1, Math.floor((x - Math.floor(x)) * PX)),
        e = (w(uv.getY(i)) * PX + w(uv.getX(i))) * 4;
      c.setRGB(px[e] / 255, px[e + 1] / 255, px[e + 2] / 255, THREE.SRGBColorSpace);
      const kind = bd.getW(i),
        h =
          kind === SKIN
            ? dye.skin
            : kind === CLOTH && dye.knit !== undefined && bd.getY(i) > hem
              ? dye.knit
              : kind === CLOTH
                ? dye.cloth
                : kind === TROUSER
                  ? (dye.trouser ?? dye.cloth)
                  : undefined;
      if (coat && kind === CLOTH && bd.getY(i) > coat.hem && !/_head|_hat|_cap|_ring|_cowl|_shawl/.test(m.name)) c.set(coat.colour);
      else if (h !== undefined) c.multiply(t.set(h));
      if (kind === SKIN) {
        /* as close by, see dress() */ const g = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
        c.lerp(t.setRGB(g * 1.06, g * 0.99, g * 0.93), 0.28).multiply(t.setRGB(0.69, 0.615, 0.585));
        if (/_body/.test(m.name)) c.multiply(t.setRGB(0.86, 0.8, 0.7));
      }
      if (kind !== SKIN && kind !== EYE && !/_head/.test(m.name)) {
        /* dust as close by, with its mean instead of its spots */ const y = bd.getY(i),
          low = 1 - THREE.MathUtils.smoothstep(y, 0.05, 0.62),
          knee = kind === TROUSER ? 0.5 * Math.exp(-(((y - 0.5) / 0.09) ** 2)) : 0;
        c.lerp(
          t.setRGB(0.42, 0.32, 0.22).multiplyScalar(0.55 + 0.5 * MEAN),
          0.75 * Math.min(1, (low + knee + 0.12) * (0.35 + 0.95 * MEAN)) * (dye.dust ?? 0.35) * (kind === SHOE ? 0.45 : 1),
        );
      }
      if (kind === CLOTH && wool) c.multiplyScalar(0.93); /* the shade between its threads */
      C.push(c.r, c.g, c.b);
    }
    const x = d.geo.index,
      cut = dye.short && /_body/.test(m.name) ? (hem * 0.525) / 0.585 : -1,
      below = (i: number) => bd.getW(i) === CLOTH && bd.getY(i) < cut,
      ab = !coat && /^c_(coat|chapan).*_body/.test(m.name) ? d.geo.attributes.aBack : null,
      /** shirt under the back of his coat, see slim(): from far away nobody misses it, but it came through; what is left at the hem takes the colour of the coat */ under = (i: number) =>
        !!ab && bd.getW(i) === CLOTH && ab.getX(i) > 0.2,
      edge = new Map<string, number>();
    if (ab) for (let i = 0; i < n; i++) if (ab.getX(i) > 0.02 && bd.getW(i) !== SKIN) lies.push((o + i) * 3);
    if (/^c_(coat|chapan).*_coat/.test(m.name)) for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) cloak[k] += k < 3 ? C[(o + i) * 3 + k] : 1;
    /* the point where the edge from u down to d meets the hem */
    const snip = (u: number, d: number) => {
      const key = u + ',' + d;
      let j = edge.get(key);
      if (j !== undefined) return j;
      j = P.length / 3;
      edge.set(key, j);
      const t = Math.min(1, Math.max(0, (bd.getY(u) - cut) / Math.max(1e-4, bd.getY(u) - bd.getY(d)))),
        A = o + u,
        B = o + d;
      for (const [L, c] of [
        [P, 3],
        [Q, 3],
        [C, 3],
      ] as [number[], number][])
        for (let k = 0; k < c; k++) L.push(L[A * c + k] + (L[B * c + k] - L[A * c + k]) * t);
      const F = t < 0.5 ? A : B;
      for (let k = 0; k < 4; k++) {
        J.push(J[F * 4 + k]);
        W.push(W[F * 4 + k]);
      }
      return j;
    };
    for (let i = 0, k = x ? x.count : n; i + 2 < k; i += 3) {
      const T = [0, 1, 2].map((q) => (x ? x.getX(i + q) : i + q)),
        low3 = cut < 0 ? 0 : T.filter(below).length;
      if (T.every(under)) continue;
      if (!low3) {
        I.push(o + T[0], o + T[1], o + T[2]);
        continue;
      }
      if (low3 === 3) continue;
      const first = T.findIndex((q) => below(q) === (low3 === 1)),
        [a, b, e] = [T[first], T[(first + 1) % 3], T[(first + 2) % 3]]; /* a stands alone on its side of the hem */
      if (low3 === 2) I.push(o + a, snip(a, b), snip(a, e));
      else {
        const p = snip(b, a),
          q = snip(e, a);
        I.push(p, o + b, o + e, p, o + e, q);
      }
    }
  }
  if (cloak[3]) for (const i of lies) for (let k = 0; k < 3; k++) C[i + k] = cloak[k] / cloak[3];
  return pack(P, Q, C, J, W, I);
}
const TOP = /_(head|hat|cap|opacity|hair|beard)/;
/** The head of one file on the clothes of another. Both must stand on the same bones. */
export function join(h: CharDef, w: CharDef): CharDef {
  const at = new Map(w.bones.map((b, i) => [b.name, i]));
  for (const b of h.bones) {
    const i = at.get(b.name),
      c = i === undefined ? null : w.bones[i];
    if (!c || (!/Eye|Lip|lip|Mouth|Masseter|Caninus|Cheek|Nose|Jaw|Tongue|cloth_/.test(b.name) && c.pos.distanceTo(b.pos) > 0.012)) {
      console.info('people: skeletons differ, kept whole', b.name);
      return h;
    }
  }
  const name = (m: MeshDef) => ([m.mat].flat()[0] as THREE.Material).name,
    go = (m: MeshDef): MeshDef => ({ ...m, joints: m.joints.map((j) => at.get(h.bones[j].name)!), skin: undefined, flat: undefined });
  const mix = (a: MeshDef[], b: MeshDef[]) => [...b.filter((m) => !TOP.test(name(m))), ...a.filter((m) => TOP.test(name(m))).map(go)];
  // the face keeps the bones of its own head
  const bones = w.bones.map((b) => ({ ...b }));
  for (const b of h.bones)
    if (/Eye|Lip|lip|Mouth|Masseter|Caninus|Cheek|Nose|Jaw|Tongue/.test(b.name)) {
      const c = bones[at.get(b.name)!];
      c.pos = b.pos;
      c.quat = b.quat;
    }
  const f = h.face,
    k = (i: number) => (i < 0 ? i : at.get(h.bones[i].name)!);
  const face = f && {
    ...f,
    head: k(f.head),
    eyes: f.eyes.map(k),
    top: f.top.map(k),
    low: f.low.map(k),
    jaw: k(f.jaw),
    lip: k(f.lip),
    corner: f.corner.map(k),
    cheek: f.cheek.map(k),
    brow: f.brow.map(k),
    nose: k(f.nose),
    lips: f.lips.map(k),
    all: f.all.map(k),
  };
  return { bones, meshes: mix(h.meshes, w.meshes), low: mix(h.low, w.low), base: w.base, height: h.height, tall: w.tall, face, girth: w.girth };
}
/** One more thing on him, such as glasses: a file of its own on the same bones. */
/** His scarf is sewn to lie on his own waistcoat. The other coats have a thicker collar: at the nape it moves out over it. */
export function wider(m: MeshDef): MeshDef {
  const bd = m.geo.attributes.aBd,
    p = m.geo.attributes.position;
  if (!bd || !/_cowl/.test(([m.mat].flat()[0] as THREE.Material).name)) return m;
  const step = (x: number) => {
      const t = Math.min(1, Math.max(0, x));
      return t * t * (3 - 2 * t);
    },
    to = new Float32Array(p.count * 3);
  let hi = 0,
    lo = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > p.getY(hi)) hi = i;
    if (p.getY(i) < p.getY(lo)) lo = i;
  }
  const u = (p.getY(hi) - p.getY(lo)) / (bd.getY(hi) - bd.getY(lo));
  for (let i = 0; i < p.count; i++) {
    const k = step((bd.getY(i) - 1.3) / 0.08) * step((0.06 - bd.getZ(i)) / 0.1) * u;
    to[i * 3] = p.getX(i) + Math.sign(bd.getX(i)) * step(Math.abs(bd.getX(i)) / 0.06) * 0.012 * k;
    to[i * 3 + 1] = p.getY(i) + 0.014 * k;
    to[i * 3 + 2] = p.getZ(i) - 0.034 * k;
  }
  const geo = m.geo.clone();
  geo.setAttribute('position', new THREE.BufferAttribute(to, 3));
  return { ...m, geo, mid: undefined };
}
export function extra(d: CharDef, x: CharDef): CharDef {
  const at = new Map(d.bones.map((b, i) => [b.name, i])),
    on = (l: MeshDef[]) => l.map((m) => ({ ...m, joints: m.joints.map((j) => at.get(x.bones[j].name) ?? 0), skin: undefined, flat: undefined }));
  return { ...d, meshes: [...d.meshes, ...on(x.meshes)], low: [...d.low, ...on(x.low)] };
}
/** Across the bones: trousers like barrels, thick sleeves and a large head made a child of every man. */
const WIDTH: [RegExp, number][] = [
    [/Thigh$/, 0.89],
    [/Calf$/, 0.85],
    [/Spine$/, 0.95],
    [/Spine1$/, 0.98],
    [/Spine2$/, 1.025],
    [/Forearm$/, 0.9],
    [/UpperArm$/, 0.98],
  ],
  HEAD = 0.94,
  COLLAR = 1.08;
export function grown(d: CharDef) {
  const B = d.bones,
    g = (d.girth = new Float32Array(B.length * 3).fill(1)),
    top = B.findIndex((b) => b.name === 'Bip01_Head');
  B.forEach((b, i) => {
    const w = WIDTH.find(([k]) => k.test(b.name));
    if (w) g[i * 3 + 1] = g[i * 3 + 2] = w[1];
    if (/UpperArm$/.test(b.name)) b.pos.multiplyScalar(COLLAR);
    let k = i;
    while (k > top) k = B[k].parent;
    if (k !== top || b.name.startsWith('cloth_')) return;
    g.fill(HEAD, i * 3, i * 3 + 3);
    if (i > top) b.pos.multiplyScalar(HEAD);
  });
}

const I4 = new THREE.Matrix4();
type Cut = 'long' | 'short';
export const cutOf = (long: boolean): Cut => (long ? 'long' : 'short');
type Dressed = MeshDef & { coats?: Partial<Record<Cut, MeshDef | null>>; sewing?: Partial<Record<Cut, Promise<void>>> };
export const bodyOf = (def: CharDef, far: boolean): [number, Dressed | undefined] => {
  const D = far ? def.low : def.meshes,
    i = D.findIndex((d) => /_body/.test(([d.mat].flat()[0] as THREE.Material).name));
  return [i, D[i]];
};
/** The points of a jacket cut from another man, on the bones of this body. */
function onto(geo: THREE.BufferGeometry, from: MeshDef, theirs: CharDef, own: MeshDef, def: CharDef) {
  const num = new Map(own.joints.map((j, i) => [def.bones[j].name, i])),
    to = from.joints.map((j) => num.get(theirs.bones[j].name) ?? 0),
    pel = from.joints.findIndex((j) => theirs.bones[j].name === 'Bip01_Pelvis'),
    M = own.inv[to[pel]].clone().invert().multiply(from.inv[pel]),
    g = geo.clone(),
    si = g.attributes.skinIndex;
  for (let i = 0; i < si.count; i++) for (let c = 0; c < 4; c++) si.setComponent(i, c, to[si.getComponent(i, c)]);
  g.attributes.position.applyMatrix4(M);
  return g;
}
/** Has the jacket for this body sewn, for a woman also the long coat (she wears the short one when she sits). Call it and wait before Rig.warm(). */
export async function coats(def: CharDef, lady = false) {
  await Promise.all(
    [false, true].flatMap((far) => {
      const own = bodyOf(def, far)[1],
        shawl = (far ? def.low : def.meshes).some((q) => /_shawl/.test(([q.mat].flat()[0] as THREE.Material).name));
      return own
        ? (lady ? [true, false] : [false]).map(
            (long) =>
              ((own.sewing ??= {})[cutOf(long)] ??= jacket(own, CLOTH, long, shawl).then(async (d) => {
                const other = d && !far ? await def.whole?.() : undefined,
                  from = other && bodyOf(other, false)[1],
                  cut = from && (await jacket(from, CLOTH, long, shawl));
                if (d && cut) d.geo = onto(cut.geo, from, other, own, def);
                if (d && !far) thin(d);
                (own.coats ??= {})[cutOf(long)] = d;
              })),
          )
        : [];
    }),
  );
}
export function woolen(colour: number, far: boolean, eye = new THREE.Vector3(0, 1.6, 0)) {
  const key = 'jacket' + colour + +far;
  let v = made.get(key);
  if (!v) {
    const s = new THREE.MeshStandardMaterial({ name: 'winter_jacket', color: colour, roughness: 0.95, side: THREE.DoubleSide });
    dress(s, { kind: 'cloth', far, eye, sway: 0 }, { dust: 0.3 });
    made.set(key, (v = s));
  }
  return v;
}
/** A jacket near and far, to be prepared while loading. */
export async function coatSamples(def: CharDef) {
  await coats(def);
  return [false, true].flatMap((far) => {
    const d = bodyOf(def, far)[1]?.coats?.short;
    if (!d) return [];
    const m = new THREE.SkinnedMesh(d.geo, woolen(0x3a3f49, far, def.face?.mid));
    m.bind(new THREE.Skeleton([new THREE.Bone()]), I4);
    m.boundingSphere = new THREE.Sphere();
    /* it cannot be drawn without bones, nor measured with one */ m.receiveShadow = true;
    return [m];
  });
}
