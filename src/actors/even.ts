import * as THREE from 'three';

/** Forms of the attributes of a part with a skin: numbers in one, a point, and whether whole numbers stand for 0..1. */
const FORM: Record<string, [new (n: number) => Float32Array | Int16Array | Uint8Array, number, number]> = { position: [Float32Array, 3, 0], normal: [Int16Array, 4, 32767], uv: [Float32Array, 2, 0], skinIndex: [Uint8Array, 4, 0], skinWeight: [Uint8Array, 4, 255], aBd: [Float32Array, 4, 0], aBack: [Float32Array, 1, 0], aShoe: [Float32Array, 3, 0], aShoeN: [Float32Array, 3, 0] };
type Attribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
const done = new WeakMap<Attribute, THREE.BufferAttribute>();
function form(k: string, a: Attribute) {
  let v = done.get(a); if (v) return v; const [Kind, n, whole] = FORM[k], o = new Kind(a.count * n), m = Math.min(n, a.itemSize);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < m; c++) { const x = a.getComponent(i, c); o[i * n + c] = whole ? Math.round(x * whole) : x; }
  if (k === 'skinWeight') for (let i = 0; i < o.length; i += 4) { /* together exactly 1: the largest takes the rest */ let top = i; for (let c = i + 1; c < i + 4; c++) if (o[c] > o[top]) top = c; o[top] += 255 - (o[i] + o[i + 1] + o[i + 2] + o[i + 3]); }
  v = new THREE.BufferAttribute(o, n, whole > 0); done.set(a, v); done.set(v, v); return v;
}
/** Brings the points of a part with a skin into the one form that all of them share. The files and the changes made while loading leave them in many: each made the graphics chip build the same drawing program once more, and Chrome on a Mac keeps fewer than a hundred of those (see tools/qa/recipes.mjs). Parts that share points still share them afterwards. */
export function even(g: THREE.BufferGeometry, body = false) {
  for (const k of Object.keys(g.attributes)) if (FORM[k]) g.setAttribute(k, form(k, g.attributes[k]));
  if (body) for (const k of ['aBack', 'aShoe', 'aShoeN']) if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new FORM[k][0](g.attributes.position.count * FORM[k][1]), FORM[k][1]));
  return g;
}

const dot = (r: number, g: number, b: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
let white: THREE.DataTexture | null = null, flat: THREE.DataTexture | null = null;
/** Pictures of one dot for parts that have none of their own, so that they are drawn by the same program as the others. */
export const blank = () => (white ??= dot(255, 255, 255)), level = () => (flat ??= dot(128, 128, 255));
