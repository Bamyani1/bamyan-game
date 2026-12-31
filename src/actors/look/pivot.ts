/** Every point of a body gets the middle of the ring round the limb that bends as it does. There the bones are blended, and the point only turns about it: an elbow keeps its width, a wrist can be turned.
 *  The idea is from "Real-time Skeletal Skinning with Optimized Centers of Rotation" by Binh Huy Le and Jessica Hodgins (2016). Theirs compares each point with every triangle, which takes minutes;
 *  here the triangles are first sorted by pairs of bones and by how far they are from one to the other, so a whole person takes some milliseconds. */
import * as THREE from 'three';
import type { BoneDef, MeshDef } from './library';

/** steps on the way from one bone to the next, how far alike points may be apart on it, and the reach of the numbers in metres (also in the shader, see frames.ts) */
const N = 32,
  ALIKE = 0.1;
export const REACH = 4;
type Rings = Map<number, Float32Array>;
/** What a part needs to give its points, or those of a jacket cut from it, their middles. */
export interface Turns {
  rings: Rings;
  joints: number[];
  /** from the numbers of the part to the body as it was drawn */ room: THREE.Matrix4;
  /** the bones of the upper arms */ arms: number[];
  /** the shirt hangs down over the trousers */ long?: boolean;
}
const pair = (a: number, b: number) => (a < b ? a * 1024 + b : b * 1024 + a);

function count(rings: Rings, m: MeshDef, room: THREE.Matrix4, much: number) {
  const { position: p, skinIndex: si, skinWeight: sw } = m.geo.attributes,
    ix = m.geo.index,
    n = p.count,
    P = new Float32Array(n * 3),
    J = new Uint16Array(n * 4),
    W = new Float32Array(n * 4),
    v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(room).toArray(P, i * 3);
    for (let c = 0; c < 4; c++) {
      J[i * 4 + c] = m.joints[si.getComponent(i, c)];
      W[i * 4 + c] = sw.getComponent(i, c);
    }
  }
  const js: number[] = [],
    ws: number[] = [],
    end = ix ? ix.count : n;
  for (let t = 0; t + 2 < end; t += 3) {
    const a = ix ? ix.getX(t) : t,
      b = ix ? ix.getX(t + 1) : t + 1,
      c = ix ? ix.getX(t + 2) : t + 2;
    js.length = ws.length = 0;
    for (const i of [a, b, c])
      for (let k = i * 4; k < i * 4 + 4; k++) {
        if (W[k] < 0.004) continue;
        const at = js.indexOf(J[k]);
        if (at < 0) js.push(J[k]), ws.push(W[k] / 3);
        else ws[at] += W[k] / 3;
      }
    if (js.length < 2) continue;
    const x = P[a * 3],
      y = P[a * 3 + 1],
      z = P[a * 3 + 2],
      ux = P[b * 3] - x,
      uy = P[b * 3 + 1] - y,
      uz = P[b * 3 + 2] - z,
      vx = P[c * 3] - x,
      vy = P[c * 3 + 1] - y,
      vz = P[c * 3 + 2] - z,
      area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * much;
    for (let i = 0; i < js.length; i++)
      for (let k = i + 1; k < js.length; k++) {
        const key = pair(js[i], js[k]),
          f = ((js[i] < js[k] ? ws[k] : ws[i]) / (ws[i] + ws[k])) * N,
          s = area * ws[i] * ws[k];
        let r = rings.get(key);
        if (!r) rings.set(key, (r = new Float32Array((N + 1) * 4)));
        const o = Math.min(N - 1, Math.floor(f)),
          g = f - o;
        for (let e = 0; e < 2; e++) {
          const w = s * (e ? g : 1 - g),
            q = (o + e) * 4;
          r[q] += w * (x + (ux + vx) / 3);
          r[q + 1] += w * (y + (uy + vy) / 3);
          r[q + 2] += w * (z + (uz + vz) / 3);
          r[q + 3] += w;
        }
      }
  }
}
function smooth(r: Float32Array) {
  const o = new Float32Array(r.length);
  for (let i = 0; i <= N; i++)
    for (let k = 0; k <= N; k++) {
      const w = Math.exp(-(((i - k) / N / ALIKE) ** 2));
      for (let c = 0; c < 4; c++) o[i * 4 + c] += w * r[k * 4 + c];
    }
  return o;
}
/** Gives the points of a form their middles; a form cut from a part has its bones and its room. */
export function pivot(g: THREE.BufferGeometry, { rings, joints, room, arms, long }: Turns) {
  const { position: p, skinIndex: si, skinWeight: sw, aBd: kind } = g.attributes,
    o = new Int16Array(p.count * 4),
    back = room.clone().invert(),
    v = new THREE.Vector3(),
    j = [0, 0, 0, 0],
    w = [0, 0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    let x = 0,
      y = 0,
      z = 0,
      sum = 0,
      arm = 0;
    for (let c = 0; c < 4; c++) {
      w[c] = sw.getComponent(i, c);
      j[c] = joints[si.getComponent(i, c)];
    }
    for (let a = 0; a < 3; a++)
      for (let b = a + 1; b < 4; b++) {
        if (w[a] < 0.004 || w[b] < 0.004 || j[a] === j[b]) continue;
        const r = rings.get(pair(j[a], j[b]));
        if (!r) continue;
        const f = ((j[a] < j[b] ? w[b] : w[a]) / (w[a] + w[b])) * N,
          q = Math.min(N - 1, Math.floor(f)),
          k = f - q,
          s = w[a] * w[b] * (1 - k),
          t = w[a] * w[b] * k,
          at = q * 4,
          much = s * r[at + 3] + t * r[at + 7];
        x += s * r[at] + t * r[at + 4];
        y += s * r[at + 1] + t * r[at + 5];
        z += s * r[at + 2] + t * r[at + 6];
        sum += much;
        if (arms.includes(j[a]) || arms.includes(j[b])) arm += much;
      }
    v.fromBufferAttribute(p, i);
    if (sum > 1e-12) {
      /* the armpit is pulled straight when the arm goes up; a full ring would stand out there like a ball */
      const under = Math.min(1, Math.max(0, (y / sum - v.applyMatrix4(room).y) / 0.09));
      o[i * 4 + 3] = Math.round((arm / sum) * under * 0.8 * 32767);
      /* trousers under the skirt of a shirt stay as slim as they were, or the hips come through it */ if (long && kind.getW(i) > 2.5)
        o[i * 4 + 3] = Math.round(32767 * Math.min(1, Math.max(0, (v.y - 0.48) / 0.14)));
      v.set(x / sum, y / sum, z / sum).applyMatrix4(back);
    }
    for (let c = 0; c < 3; c++) o[i * 4 + c] = Math.round((v.getComponent(c) / REACH) * 32767);
  }
  g.setAttribute('aPivot', new THREE.BufferAttribute(o, 4, true));
}
/** For all parts of a person when they are finished. The hair counts only where nothing else does. */
export function pivots(bones: BoneDef[], near: MeshDef[], far: MeshDef[], world: Map<string, THREE.Matrix4>) {
  const rings: Rings = new Map(),
    arms = bones.flatMap((b, i) => (/_UpperArm$/.test(b.name) ? [i] : []));
  for (const m of [...near, ...far]) m.turns = { rings, joints: m.joints, room: world.get(bones[m.joints[0]].name)!.clone().multiply(m.inv[0]), arms };
  for (const { turns, geo } of [...near, ...far]) {
    const { position: p, aBd: kind } = geo.attributes;
    for (let i = 0; kind && !turns!.long && i < p.count; i++) turns!.long = kind.getW(i) < 0.5 && kind.getY(i) < 0.72 && kind.getY(i) > 0.4;
  }
  for (const m of near) count(rings, m, m.turns!.room, /_(hair|beard|opacity)/.test(([m.mat].flat()[0] as THREE.Material).name) ? 0.001 : 1);
  for (const [k, r] of rings) rings.set(k, smooth(r));
  for (const m of [...near, ...far]) {
    pivot(m.geo, m.turns!);
    m.mid?.setAttribute('aPivot', m.geo.attributes.aPivot);
  }
}
