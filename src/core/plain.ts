import * as THREE from 'three';

/** The graphics chip builds a recipe for each pair of drawing program and form of the points. Chrome on a Mac keeps 64 to 96 of them; a picture that needs more makes nearly all of them anew, every time (see tools/qa/recipes.mjs). So things that differ only in having a picture or not are drawn alike: those without get a picture of one dot. */
const dot = (r: number, g: number, b: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
let white: THREE.DataTexture | null = null, flat: THREE.DataTexture | null = null;
/** For colour, roughness and metal. */ export const blank = () => (white ??= dot(255, 255, 255));
/** For the relief. */ export const level = () => (flat ??= dot(128, 128, 255));

const OTHER = ['alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap'] as const; let key = '';
/** Has nothing but colours, and at most one picture. */
const simple = (m: THREE.Material): m is THREE.MeshStandardMaterial => { if (m.type !== 'MeshStandardMaterial') return false; if (!key) { const q = new THREE.MeshStandardMaterial(); key = q.customProgramCacheKey() + q.onBeforeCompile.toString(); } const s = m as THREE.MeshStandardMaterial; return !s.alphaTest && !s.transparent && OTHER.every((k) => !s[k]) && m.customProgramCacheKey() === key; };
/** Gives a plain thing the dot and the points for it. Its material has to be adopted by the engine already. */
export function plain(o: THREE.Object3D) {
  const q = o as THREE.SkinnedMesh; if (!q.isMesh || q.isSkinnedMesh || (o as THREE.BatchedMesh).isBatchedMesh || Array.isArray(q.material) || !simple(q.material)) return; const m = q.material, g = q.geometry, p = g.attributes.position;
  if (!m.map) { m.map = blank(); m.needsUpdate = true; } if (p && !g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
}
