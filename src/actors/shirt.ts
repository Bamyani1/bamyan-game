/** The long shirt of a man who sits cross-legged. His standing shirt cannot be bent into that by a few bones: it stood out in stiff flaps. So it is cut open at the sides, dropped once over his crossed legs as cloth, and every point of the shirt goes where the cloth lies. Everybody with that body shares it. */
import * as THREE from 'three';

/** Threads across the front and across the back, and rows from the waist to the hem. */
const K = 18,
  M = 11,
  STEPS = 140,
  ROW = 2 * (K + 1),
  N = ROW * (M + 1);
/** The side seams are drawn this far before the middle of him. */
export const SEAM = 0.015;
/** Bind heights for hips 0.864 m high: here the cloth starts, over `BLEND` metres it takes over, and to here the sides are open. */
const H0 = 0.864,
  TOP = 0.965,
  BLEND = 0.05,
  SLIT = 0.86;
/** So far it stays off the trousers and off the ground: he sits on carpets and cushions. */
const GAP = 0.012,
  FLOOR = 0.034;
/** So much longer the front lies than it hangs: his belly holds it no more. */
const AHEAD = 0.97;
/** So much of the back lies on the ground behind him. */
const SPILL = 0.09;
/** Slices along each piece of a leg and round it. */
const ALONG = 10,
  ROUND = 16;
const SIDE = Math.PI / 2;
const tile = (x: number, z: number) => Math.round(x / 0.015) * 1000 + Math.round(z / 0.015);
const id = (back: number, c: number, k: number) => k * ROW + back * (K + 1) + c;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
type Points = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
export interface Bone2 {
  a: THREE.Vector3;
  b: THREE.Vector3;
}
/** A piece of a leg as thick as its trousers really are, measured round it. */
class Limb {
  private d = new THREE.Vector3();
  private e = new THREE.Vector3();
  private f = new THREE.Vector3();
  private l: number;
  readonly r = new Float32Array((ALONG + 1) * ROUND);
  private static v = new THREE.Vector3();
  constructor(
    private a: THREE.Vector3,
    b: THREE.Vector3,
    thick = 0,
  ) {
    this.r.fill(thick);
    this.d.subVectors(b, a);
    this.l = this.d.length() || 1;
    this.d.divideScalar(this.l);
    this.e.set(0, 1, 0).addScaledVector(this.d, -this.d.y);
    if (this.e.lengthSq() < 0.01) this.e.set(1, 0, 0).addScaledVector(this.d, -this.d.x);
    this.e.normalize();
    this.f.crossVectors(this.d, this.e);
  }
  /** Where the point is: how far along, 0..1, which way round, and how far off. */
  see(x: number, y: number, z: number, out: Float64Array) {
    const v = Limb.v.set(x, y, z).sub(this.a),
      s = Math.min(this.l, Math.max(0, v.dot(this.d)));
    v.addScaledVector(this.d, -s);
    out[0] = s / this.l;
    out[1] = Math.atan2(v.dot(this.f), v.dot(this.e));
    out[2] = v.length();
  }
  wear(at: Float64Array) {
    const s = Math.round(at[0] * ALONG),
      w = Math.round((at[1] / (Math.PI * 2)) * ROUND);
    for (let q = Math.max(0, s - 1); q <= Math.min(ALONG, s + 1); q++)
      for (let e = -1; e <= 1; e++) {
        const i = q * ROUND + ((w + e + ROUND * 2) % ROUND),
          r = at[2] * (q === s && !e ? 1 : 0.96);
        if (r > this.r[i]) this.r[i] = r;
      }
  }
  thick(at: Float64Array) {
    const s = at[0] * ALONG,
      w = (at[1] / (Math.PI * 2) + 1) * ROUND,
      i = Math.min(ALONG - 1, Math.floor(s)),
      j = Math.floor(w),
      p = s - i,
      q = w - j,
      r = (m: number, n: number) => this.r[m * ROUND + (n % ROUND)];
    return (r(i, j) * (1 - q) + r(i, j + 1) * q) * (1 - p) + (r(i + 1, j) * (1 - q) + r(i + 1, j + 1) * q) * p;
  }
  holds(x: number, y: number, z: number, at: Float64Array, gap: number) {
    this.see(x, y, z, at);
    return at[2] < this.thick(at) + gap;
  }
  /** Puts a point that is inside back on the cloth of the leg. */
  push(P: Float32Array, o: number, at: Float64Array, gap: number) {
    this.see(P[o], P[o + 1], P[o + 2], at);
    const r = this.thick(at) + gap;
    if (at[2] >= r || !r) return false;
    const v = Limb.v;
    if (v.y < 0) v.y *= 0.2; /* out at the top, not through the leg */
    v.setLength(r);
    const s = at[0] * this.l;
    P[o] = this.a.x + this.d.x * s + v.x;
    P[o + 1] = this.a.y + this.d.y * s + v.y;
    P[o + 2] = this.a.z + this.d.z * s + v.z;
    return true;
  }
}

/** The way of a point on the shirt: front or back, thread, row. */
function place(x: number, y: number, z: number, hem: Float32Array, u: number, out: Float64Array) {
  const back = z > SEAM * u ? 0 : 1,
    t = Math.atan2(back ? -x : x, back ? -z : z),
    c = Math.min(K, Math.max(0, (t / Math.PI + 0.5) * K)),
    i = Math.min(K - 1, Math.floor(c)),
    h = hem[back * (K + 1) + i] * (1 - c + i) + hem[back * (K + 1) + i + 1] * (c - i);
  out[0] = back;
  out[1] = c;
  out[2] = Math.min(M, Math.max(0, ((TOP * u - y) / (TOP * u - h)) * M));
}
const X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3();
/** At each point of the cloth: the way along a row, the way down, and outwards. */
function frames(P: Float32Array) {
  const F = new Float32Array(N * 9);
  for (let b = 0; b < 2; b++)
    for (let k = 0; k <= M; k++)
      for (let c = 0; c <= K; c++) {
        const p = id(b, Math.max(0, c - 1), k) * 3,
          q = id(b, Math.min(K, c + 1), k) * 3,
          r = id(b, c, Math.max(0, k - 1)) * 3,
          s = id(b, c, Math.min(M, k + 1)) * 3,
          o = id(b, c, k) * 9;
        X.set(P[q] - P[p], P[q + 1] - P[p + 1], P[q + 2] - P[p + 2]).normalize();
        Y.set(P[s] - P[r], P[s + 1] - P[r + 1], P[s + 2] - P[r + 2]);
        Z.crossVectors(Y, X).normalize();
        Y.crossVectors(X, Z);
        X.toArray(F, o);
        Y.toArray(F, o + 3);
        Z.toArray(F, o + 6);
      }
  return F;
}
/** One part of him that wears a piece of the shirt or lies on it: its forms with the same points, and the matrices of its bones as he sits. */
export interface Part {
  forms: THREE.BufferGeometry[];
  M4: Float32Array;
  /** the pelvis among them */ hip: number;
  /** metres that it lies over the shirt */ over: number;
}
/** The cloth as it was cut and as it lies. */
class Cloth {
  constructor(
    private u: number,
    private hem: Float32Array,
    private rest: Float32Array,
    private laid: Float32Array,
    private legs: Limb[],
    private closed: boolean,
  ) {
    /* each square of the cloth in 6 by 6 */ for (let b = 0; b < 2; b++)
      for (let k = 0; k < M; k++)
        for (let c = 0; c < K; c++)
          for (let e = 0; e < 36; e++) {
            const s = (e % 6) / 6,
              t = Math.floor(e / 6) / 6,
              at = (a: number) =>
                (laid[id(b, c, k) * 3 + a] * (1 - s) + laid[id(b, c + 1, k) * 3 + a] * s) * (1 - t) +
                (laid[id(b, c, k + 1) * 3 + a] * (1 - s) + laid[id(b, c + 1, k + 1) * 3 + a] * s) * t,
              q = tile(at(0), at(2));
            this.top.set(q, Math.max(this.top.get(q) ?? 0, at(1)));
          }
  }
  /** how high the cloth lies, in squares of 1.5 cm */ private top = new Map<number, number>();
  /** Trousers right under the cloth and not near its edge. Nobody sees them, and their folds would come through it. */
  private hides(v: THREE.Vector3) {
    const h = this.top.get(tile(v.x, v.z)) ?? 9;
    if (v.y > h + 0.035 || v.y < h - 0.2) return false;
    /* deep under it only in the middle */ const r = v.y < h - 0.035 ? 0.14 : 0.08;
    for (let a = 0; a < 6.2; a += Math.PI / 6) if (!this.top.has(tile(v.x + Math.cos(a) * r, v.z + Math.sin(a) * r))) return false;
    return true;
  }
  /** The same part with its shirt laid over the legs. */
  *of({ forms, M4, hip, over }: Part, out: Map<THREE.BufferGeometry, THREE.BufferGeometry>): Generator<void> {
    const bd = forms[0].attributes.aBd;
    let any = false;
    for (let i = 0; i < bd.count && !any; i++) any = skirt(bd, i, this.u);
    if (!any) return;
    /* the thinner one would cut through his knees */ const I = this.closed ? forms[0].index! : this.cut(forms[0]),
      A = yield* this.lay(forms[0], M4, hip, over);
    const { position: p, skinIndex: j, skinWeight: w } = forms[0].attributes,
      gone = new Uint8Array(bd.count),
      seen: number[] = [];
    for (let i = 0, n = 0; i < bd.count; i++) {
      if (bd.getW(i) < 2.5) continue;
      if (n++ % 500 === 0) yield;
      gone[i] = +this.hides(sit(M4, p, j, w, i, X));
    }
    yield;
    for (let t = 0; t < I.count; t += 3) {
      const T = [I.getX(t), I.getX(t + 1), I.getX(t + 2)];
      if (!T.every((i) => gone[i])) seen.push(...T);
    }
    const r = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(forms[0].attributes)) r.setAttribute(k, a);
    ['position', 'normal', 'skinIndex', 'skinWeight'].forEach((k, e) => r.setAttribute(k, A[e]));
    r.setIndex(new THREE.BufferAttribute(new (I.array.constructor as Uint32ArrayConstructor)(seen), 1));
    for (const g of forms) out.set(g, r);
    this.edge.clear();
  }
  /** Points at the side seams, which are open from here on. */ private edge = new Set<number>();
  /** The triangles without those that hold front and back together below the hips: most shirts are drawn as a closed tube. */
  private cut(g: THREE.BufferGeometry) {
    const ix = g.index!,
      bd = g.attributes.aBd,
      L: number[][] = [],
      u = this.u,
      low = (i: number) => skirt(bd, i, u) && bd.getY(i) < SLIT * u,
      fore = (i: number) => bd.getZ(i) > SEAM * u;
    for (let t = 0; t < ix.count; t += 3) {
      const T = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)];
      if (T.some(low) && T.some(fore) && !T.every(fore)) for (const i of T) this.edge.add(i);
      else L.push(T);
    }
    /* what is left of the seam itself would hang there like a thread */ const I = L.filter((T) => !T.every((i) => this.edge.has(i))).flat();
    return new THREE.BufferAttribute(new (ix.array.constructor as Uint32ArrayConstructor)(I), 1);
  }
  private *lay(g: THREE.BufferGeometry, M4: Float32Array, hip: number, over: number): Generator<void, THREE.BufferAttribute[]> {
    const { position: p, normal: n, skinIndex: j, skinWeight: w, aBd: bd } = g.attributes,
      u = this.u,
      Q = p.clone() as THREE.BufferAttribute,
      R = n.clone() as THREE.BufferAttribute,
      J = j.clone() as THREE.BufferAttribute,
      W = w.clone() as THREE.BufferAttribute,
      F0 = frames(this.rest),
      F1 = frames(this.laid),
      at = new Float64Array(3),
      o = new Float32Array(3),
      back = new THREE.Matrix4().fromArray(M4, hip * 16).invert(),
      mine = new Uint8Array(p.count),
      out = new Float32Array(p.count * 3),
      v = new THREE.Vector3(),
      d = new THREE.Vector3();
    for (let i = 0, n = 0; i < p.count; i++) {
      if (!skirt(bd, i, u)) continue;
      if (n++ % 400 === 0) yield;
      mine[i] = 1;
      const x = bd.getX(i),
        y = bd.getY(i),
        z = bd.getZ(i);
      place(x, y, z, this.hem, u, at);
      const side = this.edge.has(i);
      if (side) at[1] = at[1] < K / 2 ? 0 : K;
      const c = Math.min(K - 1, Math.floor(at[1])),
        k = Math.min(M - 1, Math.floor(at[2])),
        a = at[1] - c,
        b = at[2] - k;
      const near = [id(at[0], c, k), id(at[0], c + 1, k), id(at[0], c, k + 1), id(at[0], c + 1, k + 1)],
        share = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
      v.set(0, 0, 0);
      d.set(x, y, z);
      near.forEach((q, e) => {
        for (let s = 0; s < 3; s++) {
          v.setComponent(s, v.getComponent(s) + this.laid[q * 3 + s] * share[e]);
          d.setComponent(s, d.getComponent(s) - this.rest[q * 3 + s] * share[e]);
        }
      });
      /* the folds and the thickness of the shirt go with it, but what lies on the ground is flat */ const l = Math.min(1, 0.03 / (d.length() || 1)),
        flat = at[0] ? 0.2 : 0.5;
      near.forEach((q, e) => {
        for (let s = side ? 3 : 0; s < 9; s += 3) {
          const m = (d.x * F0[q * 9 + s] + d.y * F0[q * 9 + s + 1] + d.z * F0[q * 9 + s + 2]) * share[e] * l * (s > 5 ? flat : 1);
          v.x += F1[q * 9 + s] * m;
          v.y += F1[q * 9 + s + 1] * m;
          v.z += F1[q * 9 + s + 2] * m;
        }
        v.addScaledVector(X.fromArray(F1, q * 9 + 6), over * share[e]);
      });
      const f = smooth((TOP * u - y) / (BLEND * u));
      if (f < 1) v.lerp(sit(M4, p, j, w, i, X), 1 - f);
      else {
        v.toArray(o);
        for (const q of this.legs) q.push(o, 0, at, GAP + over);
        if (o[1] < FLOOR - 0.012) o[1] = FLOOR - 0.012;
        v.fromArray(o);
      }
      v.toArray(out, i * 3);
      J.setXYZW(i, hip, 0, 0, 0);
      W.setXYZW(i, 1, 0, 0, 0);
    }
    yield;
    const name = names(bd);
    for (let e = 0; e < 3; e++) yield* this.lift(g.index!, mine, out, name, over);
    for (let i = 0; i < p.count; i++) {
      if (!mine[i]) continue;
      v.fromArray(out, i * 3).applyMatrix4(back);
      Q.setXYZ(i, v.x, v.y, v.z);
    }
    yield* this.light(g, mine, out, back, R, M4);
    return [Q, R, J, W];
  }
  /** The sides of a big triangle and its middle stay off the legs too, not only its corners. */
  private *lift(ix: THREE.BufferAttribute, mine: Uint8Array, out: Float32Array, name: (i: number) => number, over: number): Generator<void> {
    const by = new Map<number, THREE.Vector3>(),
      o = new Float32Array(3),
      at = new Float64Array(3),
      T = [0, 0, 0];
    for (let t = 0, m = 0; t < ix.count; t += 3) {
      for (let e = 0; e < 3; e++) T[e] = ix.getX(t + e);
      if (!mine[T[0]] || !mine[T[1]] || !mine[T[2]]) continue;
      if (m++ % 250 === 0) yield;
      for (let e = 0; e < 4; e++) {
        const S = e < 3 ? [T[e], T[(e + 1) % 3]] : T;
        X.set(0, 0, 0);
        for (const i of S) X.add(Y.fromArray(out, i * 3));
        X.divideScalar(S.length).toArray(o);
        let on = false;
        for (const q of this.legs) if (q.push(o, 0, at, GAP * 0.6 + over)) on = true;
        if (!on) continue;
        X.sub(Y.fromArray(o)).negate();
        for (const i of S) {
          const k = name(i),
            d = by.get(k);
          if (!d) by.set(k, X.clone());
          else if (d.lengthSq() < X.lengthSq()) d.copy(X);
        }
      }
    }
    if (by.size)
      for (let i = 0; i < mine.length; i++) {
        const d = mine[i] && by.get(name(i));
        if (d) for (let a = 0; a < 3; a++) out[i * 3 + a] += d.getComponent(a);
      }
  }
  /** Which way the laid cloth looks. Points at one place count as one, unless they are the two sides of a sheet. */
  private *light(
    g: THREE.BufferGeometry,
    mine: Uint8Array,
    out: Float32Array,
    back: THREE.Matrix4,
    R: THREE.BufferAttribute,
    M4: Float32Array,
  ): Generator<void> {
    const { position: p, normal: n, skinIndex: j, skinWeight: w, aBd: bd } = g.attributes,
      ix = g.index!,
      at = new Map<number, number[]>(),
      name = names(bd),
      A = [0, 1, 2].map(() => new THREE.Vector3()),
      T = [0, 0, 0];
    for (let t = 0, m = 0; t < ix.count; t += 3) {
      for (let e = 0; e < 3; e++) T[e] = ix.getX(t + e);
      if (!mine[T[0]] && !mine[T[1]] && !mine[T[2]]) continue;
      if (m++ % 700 === 0) yield;
      T.forEach((i, e) => A[e].fromBufferAttribute(p, i));
      X.subVectors(A[1], A[0]).cross(Y.subVectors(A[2], A[0]));
      const { x, y, z } = X;
      T.forEach((i, e) => (mine[i] ? A[e].fromArray(out, i * 3) : sit(M4, p, j, w, i, A[e])));
      X.subVectors(A[1], A[0]).cross(Y.subVectors(A[2], A[0]));
      for (const i of T)
        if (mine[i]) {
          const k = name(i),
            L = at.get(k);
          if (L) L.push(x, y, z, X.x, X.y, X.z);
          else at.set(k, [x, y, z, X.x, X.y, X.z]);
        }
    }
    yield;
    const turn = new THREE.Matrix3().setFromMatrix4(back);
    for (let i = 0; i < mine.length; i++) {
      const L = mine[i] && at.get(name(i));
      if (!L) continue;
      Y.set(0, 0, 0);
      for (let e = 0; e < L.length; e += 6) {
        const s = L[e] * n.getX(i) + L[e + 1] * n.getY(i) + L[e + 2] * n.getZ(i);
        /* as the file has it: some sheets are wound the other way */ if (s > 0) Y.add(Z.set(L[e + 3], L[e + 4], L[e + 5]));
      }
      if (Y.lengthSq() < 1e-16) continue;
      Y.applyMatrix3(turn).normalize();
      R.setXYZ(i, Y.x, Y.y, Y.z);
    }
  }
}
/** One number for all points at the same place. */
const names = (bd: Points) => {
  const grid = (v: number) => Math.round(v * 5e3) + 1e4;
  return (i: number) => (grid(bd.getX(i)) * 2e4 + grid(bd.getY(i))) * 2e4 + grid(bd.getZ(i));
};
/** Cloth of the shirt below the waist. */
const skirt = (bd: Points, i: number, u: number) => Math.abs(bd.getW(i)) < 0.5 && bd.getY(i) < TOP * u && Math.abs(bd.getX(i)) < 0.36 * u;
/** A point of the body in the pose of these matrices. */
function sit(M4: Float32Array, p: Points, j: Points, w: Points, i: number, out: THREE.Vector3) {
  const x = p.getX(i),
    y = p.getY(i),
    z = p.getZ(i);
  let a = 0,
    b = 0,
    c = 0;
  for (let e = 0; e < 4; e++) {
    const f = w.getComponent(i, e),
      o = j.getComponent(i, e) * 16;
    if (!f) continue;
    a += f * (M4[o] * x + M4[o + 4] * y + M4[o + 8] * z + M4[o + 12]);
    b += f * (M4[o + 1] * x + M4[o + 5] * y + M4[o + 9] * z + M4[o + 13]);
    c += f * (M4[o + 2] * x + M4[o + 6] * y + M4[o + 10] * z + M4[o + 14]);
  }
  return out.set(a, b, c);
}
/** Pieces of one leg: thigh, calf, foot. */
const LEG = 3;
/** What `layShirt` makes: the forms with the cloth laid, and how far the left and the right hand move to lie on it. */
export interface Laid {
  by: Map<THREE.BufferGeometry, THREE.BufferGeometry>;
  hands: THREE.Vector3[];
}
/** Lays the shirt of a body, the first of the parts, and what the others have of it. `bones`: the pieces of the left leg, of the right leg, and the hips, `up`: how high his hips stand, `closed`: its side seams are. Works in small bites, so that no frame waits for it. Without forms: this body has no long shirt. */
export function* layShirt(parts: Part[], bones: Bone2[], up: number, closed: boolean): Generator<void, Laid> {
  const { forms, M4 } = parts[0],
    { position: p, skinIndex: j, skinWeight: w, aBd: bd } = forms[0].attributes,
    u = up / H0,
    own: number[] = [],
    v = new THREE.Vector3(),
    at = new Float64Array(3);
  for (let i = 0; i < p.count; i++) if (skirt(bd, i, u)) own.push(i);
  yield;
  const legs = bones.map((b) => new Limb(b.a, b.b));
  /* trousers, shoes and bare ankles, each to the bone it is nearest to */ for (let i = 0; i < p.count; i++) {
    if (Math.abs(bd.getW(i)) < 0.5 || bd.getY(i) > (bd.getW(i) < 1.5 ? 0.5 : 0.8) * u || Math.abs(bd.getX(i)) > 0.36 * u) continue;
    sit(M4, p, j, w, i, v);
    let best = legs[0],
      d = 1e9;
    for (const l of legs) {
      l.see(v.x, v.y, v.z, at);
      if (at[2] < d) {
        d = at[2];
        best = l;
      }
    }
    best.see(v.x, v.y, v.z, at);
    if (at[2] < 0.2) best.wear(at);
  }
  /* wide trousers fill the lap between the thighs */ for (const f of [0.3, 0.6]) {
    const [a, b] = [bones[0], bones[LEG]].map((q) => new THREE.Vector3().lerpVectors(q.a, q.b, f));
    legs.push(new Limb(a, b, 0.05 * u));
  }
  /* hands and sleeves rest on the cloth: how low they come, in squares of 3 cm */ const over = new Map<number, number>(),
    cell = (x: number, z: number) => Math.round(x / 0.03) * 1000 + Math.round(z / 0.03);
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(bd.getX(i)) < 0.36 * u || bd.getY(i) > 1.2 * u) continue;
    sit(M4, p, j, w, i, v);
    for (const x of [-0.03, 0, 0.03])
      for (const z of [-0.03, 0, 0.03]) {
        const k = cell(v.x + x, v.z + z);
        over.set(k, Math.min(over.get(k) ?? 9, v.y));
      }
  }
  yield;
  const lies = new Set<number>();
  /** The clip puts his hands on bare knees: out of the trousers with them, and on top of the cloth where it lies. */
  function* hands(): Generator<void, THREE.Vector3[]> {
    const both: THREE.Vector3[] = [];
    for (const side of [1, -1]) {
      const L: THREE.Vector3[] = [],
        t = new THREE.Vector3(),
        o = new Float32Array(3);
      for (let i = 0; i < p.count; i++)
        if (Math.round(bd.getW(i)) === 1 && bd.getX(i) * side > 0.36 * u && bd.getY(i) < 1.2 * u) L.push(sit(M4, p, j, w, i, new THREE.Vector3()));
      for (let e = 0; e < 20; e++) {
        if (e % 3 === 0) yield;
        let far = 0.002;
        Y.set(0, 0, 0);
        for (const q of L) {
          X.addVectors(q, t).toArray(o);
          const gap = lies.has(cell(X.x, X.z)) ? GAP + 0.006 : 0.004;
          for (const l of legs) l.push(o, 0, at, gap);
          const d = X.sub(v.fromArray(o)).length();
          if (d > far) {
            far = d;
            Y.copy(X);
          }
        }
        t.addScaledVector(Y, -0.6);
      }
      both.push(t);
    }
    return both;
  }
  /* the shirt as it was cut */ const rest = new Float32Array(N * 3),
    hem = new Float32Array(ROW).fill(9);
  const turnOf = (b: number, c: number) => (c / K - 0.5) * Math.PI + b * Math.PI,
    apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  /* angle, height and distance from the middle of each point of the shirt */ const T = Float32Array.from(own, (i) => Math.atan2(bd.getX(i), bd.getZ(i))),
    H = Float32Array.from(own, (i) => bd.getY(i)),
    D = Float32Array.from(own, (i) => Math.hypot(bd.getX(i), bd.getZ(i)));
  for (let b = 0; b < 2; b++)
    for (let c = 0; c <= K; c++)
      for (let e = 0; e < own.length; e++) if (apart(T[e], turnOf(b, c)) < 0.14) hem[b * (K + 1) + c] = Math.min(hem[b * (K + 1) + c], H[e]);
  /* a short one stays in his lap */ if (hem.some((h) => h > 0.5 * u || h < 0.3 * u)) return { by: new Map(), hands: yield* hands() };
  yield;
  const ring = Array.from({ length: ROW }, () => new THREE.Vector3());
  for (let b = 0; b < 2; b++)
    for (let c = 0; c <= K; c++) {
      const t = turnOf(b, c),
        q = b * (K + 1) + c,
        S = new Float32Array(M + 1),
        R = new Float32Array(M + 1);
      for (let e = 0; e < own.length; e++) {
        const a = apart(T[e], t);
        if (a > 0.4) continue;
        const f = Math.exp(-((a / 0.12) ** 2));
        for (let k = 0; k <= M; k++) {
          const d = (H[e] - TOP * u + (k / M) * (TOP * u - hem[q])) / 0.03;
          if (d * d > 9) continue;
          const g = f * Math.exp(-d * d);
          S[k] += g;
          R[k] += g * D[e];
          if (!k) ring[q].addScaledVector(sit(M4, p, j, w, own[e], v), g);
        }
      }
      if (S.some((v) => !v)) return { by: new Map(), hands: yield* hands() };
      ring[q].divideScalar(S[0]);
      for (let k = 0; k <= M; k++) {
        const r = R[k] / S[k];
        v.set(Math.sin(t) * r, TOP * u - (k / M) * (TOP * u - hem[q]), Math.cos(t) * r).toArray(rest, id(b, c, k) * 3);
      }
      if (c % 6 === 0) yield;
    }
  const P = new Float32Array(N * 3),
    O = new Float32Array(N * 3),
    links: number[] = [],
    long: number[] = [],
    kind: number[] = [];
  const link = (a: number, b: number, only = 0, l = 1) => {
    links.push(a * 3, b * 3);
    /* it reaches over his knees */ if (Math.abs(a - b) >= ROW - 1) l *= AHEAD;
    long.push(Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]) * l);
    kind.push(only);
  };
  for (let c = 0; c <= K; c++) {
    const q = ring[c];
    let s = 0;
    for (let k = 0; k <= M; k++) {
      const o = id(0, c, k);
      if (k) s += (TOP * u - hem[c]) / M;
      /* the front is held out over the legs and let go */ v.set(q.x + rest[o * 3] - rest[c * 3], q.y + s * 0.6, q.z + s * 0.8).toArray(P, o * 3);
      if (k && c < K) link(o, id(0, c + 1, k));
      if (k < M) link(o, id(0, c, k + 1));
      if (k < M && c < K) {
        link(o, id(0, c + 1, k + 1), 1, 1.08);
        link(id(0, c + 1, k), id(0, c, k + 1), 1, 1.08);
      }
      /* does not fold flat */ if (k < M - 1) link(o, id(0, c, k + 2), 2, 0.8);
      if (c < K - 1) link(o, id(0, c + 2, k), 2, 0.7);
      if (k && (c === K || !c) && (closed || rest[o * 3 + 1] > (SLIT - 0.02) * u)) link(o, id(1, K - c, k));
    }
  }
  /* The back falls straight to the ground and lies there a hand's breadth. He sits on the rest: the rows between the waistcoat and the hem lie close together. */
  for (let c = 0; c <= K; c++) {
    const q = ring[K + 1 + c],
      t = turnOf(1, c),
      down = Math.max(0, q.y - FLOOR),
      row = (TOP * u - hem[K + 1 + c]) / M,
      all = down + SPILL * u * (1 + 0.12 * Math.sin(5 * t)),
      few = Math.min(1, Math.max(0.05, (all / row - 4) / (M - 4)));
    for (let k = 0, s = 0; k <= M; k++) {
      const out = Math.min(s, down) * 0.3 + Math.max(0, s - down);
      v.set(q.x + Math.sin(t) * out, q.y - Math.min(s, down), q.z + (Math.cos(t) - 0.4) * out).toArray(P, id(1, c, k) * 3);
      s += row * (k > 1 && k < M - 2 ? few : 1);
    }
  }
  O.set(P);
  const free = (o: number) => o >= ROW * 3 && (o / 3) % ROW <= K;
  /* between his knees */ const amid = (bones[0].b.x + bones[LEG].b.x) / 2;
  let past = false; /* it falls past his hands first */
  const touch = (all = false) => {
    for (let o = ROW * 3; o < N * 3; o += 3) {
      if (!all && !free(o)) continue;
      let on = false;
      const top = past ? (over.get(cell(P[o], P[o + 2])) ?? 9) - GAP : 9;
      if (P[o + 1] > top && !legs.some((l) => l.holds(P[o], top, P[o + 2], at, GAP))) {
        P[o + 1] = top;
        on = true;
      }
      for (const l of legs) if (l.push(P, o, at, GAP)) on = true;
      if (P[o + 1] < FLOOR) {
        P[o + 1] = FLOOR;
        on = true;
      }
      if (on) for (let a = 0; a < 3; a++) O[o + a] += (P[o + a] - O[o + a]) * 0.9; /* cloth on cloth hardly slides */
    }
  };
  for (let s = 0; s < STEPS; s++) {
    yield;
    past = s > STEPS * 0.6;
    for (let o = ROW * 3; o < N * 3; o += 3) {
      if (!free(o)) continue;
      for (let a = 0; a < 3; a++) {
        const q = (P[o + a] - O[o + a]) * (s > 8 ? 0.9 : 0);
        O[o + a] = P[o + a];
        /* first it only finds its own width */ if (s > 7) P[o + a] += q;
      }
      if (s < 8) continue;
      P[o + 1] -= 0.0022;
      /* he draws it over both knees */ if (s > STEPS * 0.9) continue;
      const c = (o / 3) % ROW,
        k = Math.floor(o / 3 / ROW) / M;
      P[o + 2] += (0.002 + 0.002 * Math.abs((2 * c) / K - 1)) * k;
      P[o] += ((c / K - 0.5) * 0.01 + (amid - P[id(0, K / 2, Math.floor(o / 3 / ROW)) * 3]) * 0.04) * k;
    }
    for (let e = 0; e < 4; e++) {
      for (let m = 0; m < long.length; m++) {
        const l = (s + e) % 2 ? long.length - 1 - m : m,
          a = links[l * 2],
          b = links[l * 2 + 1],
          x = P[b] - P[a],
          y = P[b + 1] - P[a + 1],
          z = P[b + 2] - P[a + 2],
          d = Math.hypot(x, y, z) || 1e-6;
        if (kind[l] === 1 ? d < long[l] : kind[l] === 2 && d > long[l]) continue;
        const f = free(a) ? 1 : 0,
          h = free(b) ? 1 : 0,
          r = (d - long[l]) / d / (f + h || 1);
        P[a] += x * r * f;
        P[a + 1] += y * r * f;
        P[a + 2] += z * r * f;
        P[b] -= x * r * h;
        P[b + 1] -= y * r * h;
        P[b + 2] -= z * r * h;
      }
      touch();
    }
  }
  /* the last small crumples are ironed out */ for (let e = 0; e < 10; e++) {
    O.set(P);
    for (let b = 0; b < 2; b++)
      for (let k = 1; k <= M; k++)
        for (let c = 0; c <= K; c++) {
          const o = id(b, c, k) * 3,
            q = [id(b, Math.max(0, c - 1), k), id(b, Math.min(K, c + 1), k), id(b, c, k - 1), id(b, c, Math.min(M, k + 1))];
          for (let a = 0; a < 3; a++) P[o + a] = O[o + a] * 0.5 + q.reduce((s, i) => s + O[i * 3 + a], 0) * 0.125;
        }
    touch(true);
  }
  yield;
  for (let o = 0; o < N * 3; o += 3) for (const a of [-0.03, 0, 0.03]) for (const b of [-0.03, 0, 0.03]) lies.add(cell(P[o] + a, P[o + 2] + b));
  const lifted = yield* hands();
  yield;
  const cloth = new Cloth(u, hem, rest, P, legs, closed),
    out = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  for (const q of parts) {
    yield* cloth.of(q, out);
    yield;
  }
  return { by: out, hands: lifted };
}
