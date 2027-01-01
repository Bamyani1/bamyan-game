/** Builds one part of the park at one degree of detail beside the game. */
import type * as THREE from 'three';
import type { Lod } from '../khishti/mesh';
import { still } from './draw';
import { PARTS } from './yard';
export interface Asked {
  part: number;
  lod: Lod;
}
export type Flat = { name: string; a: Float32Array | Uint8Array; n: number; norm: boolean }[];
export interface Made extends Asked {
  gloss: Flat;
  skin: Flat;
  index: [Uint32Array, Uint32Array];
}
const flat = (g: THREE.BufferGeometry): Flat => Object.entries(g.attributes).map(([name, q]) => ({ name, a: (q as THREE.BufferAttribute).array as Float32Array, n: q.itemSize, norm: q.normalized }));
self.onmessage = (e: MessageEvent<Asked>) => {
  const { part, lod } = e.data,
    d = still(PARTS[part], lod),
    made: Made = { part, lod, gloss: flat(d.gloss), skin: flat(d.skin), index: [d.gloss, d.skin].map((g) => Uint32Array.from(g.index!.array)) as [Uint32Array, Uint32Array] };
  (self as unknown as Worker).postMessage(made, [...new Set([...made.gloss, ...made.skin].map((q) => q.a.buffer)), ...made.index.map((i) => i.buffer)] as Transferable[]);
};
