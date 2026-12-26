/** Kinds of surface in short words. Things that are built only when the player comes near (a bakery, a tyre, a game of marbles) are not there yet while the game loads, but one triangle with the same kind of surface can stand in for them. `node tools/qa/first.mjs --learn` finds the kinds and writes them into kinds.json. */
import * as THREE from 'three';
type Attr = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
/** Everything of a plain material that decides which shader it gets; the rest are only numbers in it. */
const FLAGS = [
  'transparent',
  'vertexColors',
  'flatShading',
  'alphaToCoverage',
  'premultipliedAlpha',
  'dithering',
  'wireframe',
  'fog',
  'depthWrite',
  'depthTest',
  'sizeAttenuation',
  'side',
  'shadowSide',
  'blending',
  'alphaTest',
  'normalMapType',
  'transmission',
  'clearcoat',
  'sheen',
  'iridescence',
  'anisotropy',
  'dispersion',
  'forceSinglePass',
] as const;
const TYPES = {
  MeshStandardMaterial: THREE.MeshStandardMaterial,
  MeshPhysicalMaterial: THREE.MeshPhysicalMaterial,
  MeshBasicMaterial: THREE.MeshBasicMaterial,
  MeshLambertMaterial: THREE.MeshLambertMaterial,
  SpriteMaterial: THREE.SpriteMaterial,
  PointsMaterial: THREE.PointsMaterial,
  LineBasicMaterial: THREE.LineBasicMaterial,
} as const;
const ARRAYS = { Float32Array, Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Uint8ClampedArray } as const;
type Type = keyof typeof TYPES;
type Bag = Record<string, unknown>;
const plain = new Map<Type, { m: Bag; key: string }>();
const base = (t: Type) => {
  let p = plain.get(t);
  if (!p) {
    const m = new TYPES[t]();
    plain.set(t, (p = { m: m as unknown as Bag, key: m.customProgramCacheKey() + m.onBeforeCompile.toString() }));
  }
  return p;
};
export interface Short {
  t: Type;
  /** object: mesh, rows of the same (with colours), with bones, sprite, points, line */ o: string;
  /** settings that are not the usual ones */ f?: Record<string, number | boolean>;
  /** pictures and their set of coordinates */ p?: Record<string, number>;
  /** marks for our own shader parts, see defs() in engine.ts */ u?: Record<string, number | boolean>;
  n?: string;
  /** throws a shadow */ s?: 1;
  /** corners: name: array, numbers, normalized, stride, offset, per thing */ a: Record<string, [keyof typeof ARRAYS, number, 0 | 1, number, number, 0 | 1]>;
}
/** Null: made with a shader of its own, or a batch; such a thing has to come from `warm()` of its system. */
export function describe(o: THREE.Object3D, m: THREE.Material): string | null {
  const q = o as THREE.InstancedMesh & { isSprite?: boolean; isPoints?: boolean; isLine?: boolean; isBatchedMesh?: boolean; isSkinnedMesh?: boolean },
    t = m.type as Type;
  if (!TYPES[t] || q.isBatchedMesh || q.customDepthMaterial || q.morphTexture || Object.keys(q.geometry.morphAttributes).length) return null;
  const B = base(t),
    M = m as unknown as Bag;
  if (m.customProgramCacheKey() !== B.key) return null;
  const r: Short = {
    t,
    o: q.isInstancedMesh
      ? q.instanceColor
        ? 'rowsC'
        : 'rows'
      : q.isSkinnedMesh
        ? 'bones'
        : q.isSprite
          ? 'sprite'
          : q.isPoints
            ? 'points'
            : q.isLine
              ? 'line'
              : 'mesh',
    a: {},
  };
  for (const k of FLAGS) if (M[k] !== B.m[k] && (typeof M[k] === 'number' || typeof M[k] === 'boolean')) (r.f ??= {})[k] = M[k] as number | boolean;
  for (const [k, v] of Object.entries(M)) if ((v as THREE.Texture | null)?.isTexture) (r.p ??= {})[k] = (v as THREE.Texture).channel;
  for (const [k, v] of Object.entries(m.userData)) if (k !== 'adopted' && v && (typeof v === 'boolean' || typeof v === 'number')) (r.u ??= {})[k] = v;
  if (/^(heritage|rock)/.test(m.name)) r.n = m.name;
  if (o.castShadow) r.s = 1;
  for (const k of Object.keys(q.geometry.attributes).sort()) {
    const a = q.geometry.attributes[k] as Attr,
      d = (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute).data : null,
      n = (d ?? (a as THREE.BufferAttribute)).array?.constructor.name as keyof typeof ARRAYS; /* houses keep buffers of the chip, without an array */
    if (!ARRAYS[n]) return null;
    r.a[k] = [
      n,
      a.itemSize,
      a.normalized ? 1 : 0,
      d?.stride ?? 0,
      d ? (a as THREE.InterleavedBufferAttribute).offset : 0,
      (a as { isInstancedBufferAttribute?: boolean }).isInstancedBufferAttribute ? 1 : 0,
    ];
  }
  return JSON.stringify(r);
}
/** One triangle of that kind. */
export function sample(s: Short): THREE.Object3D {
  const m = new TYPES[s.t](),
    M = m as unknown as Bag,
    g = Object.values(s.a).some((a) => a[5]) ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  Object.assign(M, s.f);
  Object.assign(m.userData, s.u);
  if (s.n) m.name = s.n;
  for (const [k, c] of Object.entries(s.p ?? {})) {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    t.channel = c;
    t.needsUpdate = true;
    M[k] = t;
  }
  for (const [k, [n, size, norm, stride, off, per]] of Object.entries(s.a)) {
    const A = ARRAYS[n];
    g.setAttribute(
      k,
      stride
        ? new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new A(stride * 3), stride), size, off, !!norm)
        : per
          ? new THREE.InstancedBufferAttribute(new A(size), size, !!norm)
          : new THREE.BufferAttribute(new A(size * 3), size, !!norm),
    );
  }
  g.setIndex([0, 1, 2]);
  g.boundingSphere = new THREE.Sphere();
  let o: THREE.Object3D;
  if (s.o === 'rows' || s.o === 'rowsC') {
    const i = new THREE.InstancedMesh(g, m, 1);
    if (s.o === 'rowsC') i.setColorAt(0, new THREE.Color());
    i.boundingSphere = new THREE.Sphere();
    o = i;
  } else if (s.o === 'bones') {
    const b = new THREE.Bone(),
      k = new THREE.SkinnedMesh(g, m);
    k.add(b);
    k.bind(new THREE.Skeleton([b]));
    k.boundingSphere = new THREE.Sphere();
    o = k;
  } else if (s.o === 'sprite') o = new THREE.Sprite(m as THREE.SpriteMaterial);
  else if (s.o === 'points') o = new THREE.Points(g, m);
  else if (s.o === 'line') o = new THREE.Line(g, m);
  else o = new THREE.Mesh(g, m);
  o.name = 'sample';
  o.castShadow = !!s.s;
  o.receiveShadow = true;
  return o;
}
/** Gives the triangles back; the shaders stay (see `kept` in gate.ts). */
export function clear(l: THREE.Object3D[]) {
  for (const o of l)
    o.traverse((q) => {
      const x = q as THREE.Mesh & { isSprite?: boolean };
      if (!x.material) return;
      for (const t of Object.values(x.material as unknown as Bag)) if ((t as THREE.Texture | null)?.isTexture) (t as THREE.Texture).dispose();
      (x.material as THREE.Material).dispose();
      if (!x.isSprite) x.geometry.dispose();
    });
}
