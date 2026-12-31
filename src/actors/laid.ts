/** What a man wears who sits cross-legged: his long shirt over his legs, the shadow of it, and how far his hands move to lie on it. Only numbers, so it is worked out beside the game (see core/forge.ts). */
import * as THREE from 'three';
import { layShirt, type Bone2 } from './shirt';
import { joined, type Solid } from './join';
type Numbers = Float32Array | Int16Array | Uint8Array | Uint16Array | Uint32Array;
/** A form without its pictures: numbers, how many for a point, and whether whole numbers stand for 0..1. */
export interface Plain {
  at: Record<string, [Numbers, number, boolean]>;
  index: Numbers;
}
/** One part of him, near or low. worn: it may have a piece of the shirt. For M4, hip, over see Part in shirt.ts. */
export interface Sheet extends Omit<Solid, 'geo' | 'mid'> {
  form: Plain;
  mid?: Numbers;
  low: boolean;
  worn: boolean;
  M4: Float32Array;
  hip: number;
  over: number;
}
/** body: the place of the shirt among the parts. */
export interface Sits {
  parts: Sheet[];
  body: number;
  bones: Bone2[];
  up: number;
}
/** laid: for each part that changed. shade: near and low; none without a long shirt. */
export interface Lies {
  laid: (Plain | null)[];
  shade: (Plain | null)[];
  hands: THREE.Vector3[];
}
const MOVED = ['position', 'normal', 'skinIndex', 'skinWeight'],
  USED = [...MOVED, 'aBd', 'aBack', 'aPivot'];
/** Never a window into a whole file: all of that would be copied. */
const own = <T extends Numbers>(a: T) => (a.byteLength < a.buffer.byteLength ? (a.slice() as T) : a);
export const plain = (g: THREE.BufferGeometry, keys = USED): Plain => ({
  at: Object.fromEntries(
    keys.filter((k) => g.attributes[k]).map((k) => [k, [own(g.attributes[k].array as Numbers), g.attributes[k].itemSize, g.attributes[k].normalized]]),
  ),
  index: own(g.index!.array as Numbers),
});
/** The other way round. more: what else its points have. */
export function shape(q: Plain, more: THREE.BufferGeometry['attributes'] = {}) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(more)) g.setAttribute(k, a);
  for (const [k, [a, n, whole]] of Object.entries(q.at)) g.setAttribute(k, new THREE.BufferAttribute(a, n, whole));
  return g.setIndex(new THREE.BufferAttribute(q.index, 1));
}
const point = (v: THREE.Vector3) => new THREE.Vector3().copy(v);
export function lay({ parts, body, bones, up }: Sits): Lies {
  const all = parts.map((q) => {
      const geo = shape(q.form);
      return { ...q, geo, mid: q.mid && shape({ at: {}, index: q.mid }, geo.attributes), inv: q.inv.map((m) => new THREE.Matrix4().copy(m)) };
    }),
    me = all[body];
  const { by, hands } = layShirt(
    [me, ...all.filter((q) => q !== me && q.worn)],
    bones.map(({ a, b }) => ({ a: point(a), b: point(b) })),
    up,
    me.sewn,
  );
  const shade = [false, true].map((low) => {
    const g =
      by.size &&
      joined(
        all
          .filter((q) => q.low === low)
          .map((q) => {
            const n = by.get(q.geo);
            return n ? { ...q, geo: n, mid: n } : q;
          }),
      );
    return g ? plain(g) : null;
  });
  const laid = all.map((q) => {
    const n = by.get(q.geo);
    return n ? plain(n, MOVED) : null;
  });
  return { laid, shade, hands };
}
