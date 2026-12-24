import * as THREE from 'three';
/** The graphics chip builds one drawing recipe for each kind of material, and the Mac keeps only a limited number of them. So simple things all use one kind: a picture on the front side. */
let dot: THREE.DataTexture | null = null;
/** A white dot, the picture of things that have only a colour. */
export const white = () => { if (!dot) { dot = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); dot.colorSpace = THREE.SRGBColorSpace; dot.needsUpdate = true; } return dot; };
/** Gives a thin shape a second set of faces that look the other way, in place of a material with two sides. */
export function twoFaced(g: THREE.BufferGeometry) {
  const n = g.attributes.position.count, at = g.index ? [...(g.index.array as ArrayLike<number> as number[])] : Array.from({ length: n }, (_, i) => i), all = at.slice(), o = new THREE.BufferGeometry(); for (let i = 0; i < at.length; i += 3) all.push(at[i] + n, at[i + 2] + n, at[i + 1] + n);
  for (const [k, a] of Object.entries(g.attributes)) { const A = a.array as Float32Array, B = new Float32Array(A.length * 2); B.set(A); B.set(A, A.length); if (k === 'normal') for (let i = A.length; i < B.length; i++) B[i] = -B[i]; o.setAttribute(k, new THREE.BufferAttribute(B, a.itemSize)); } o.setIndex(all); return o;
}
