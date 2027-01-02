import * as THREE from 'three';
/** The panes of a model whose glass is made of a few flat pieces: each piece mirrored the sky its own way, like creased foil. One even bend over each pane instead: its normals become a linear function of the place, fitted to all its faces. */
export function even(geo: THREE.BufferGeometry) {
  const P = geo.attributes.position,
    I = geo.index;
  if (!I || geo.userData.even) return;
  geo.userData.even = true;
  const at = (i: number, o: THREE.Vector3) => o.fromBufferAttribute(P, i),
    key = new Map<string, number>(),
    /* corners at one place are one corner */ one = Array.from({ length: P.count }, (_, i) => {
      const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 2e3)).join();
      if (!key.has(k)) key.set(k, i);
      return key.get(k)!;
    }),
    up = Array.from({ length: P.count }, (_, i) => i),
    root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])));
  for (let i = 0; i < I.count; i += 3) for (const k of [1, 2]) up[root(one[I.getX(i + k)])] = root(one[I.getX(i)]);
  const panes = new Map<number, number[]>(),
    N = new THREE.BufferAttribute(new Float32Array(P.count * 3), 3),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    ab = new THREE.Vector3(),
    mid = new THREE.Vector3();
  for (let i = 0; i < I.count; i += 3) {
    const r = root(one[I.getX(i)]);
    panes.set(r, [...(panes.get(r) ?? []), i]);
  }
  for (const tris of panes.values()) {
    const faces = tris.map((i) => {
        at(I.getX(i), a);
        at(I.getX(i + 1), b);
        at(I.getX(i + 2), c);
        /* as long as the face is big */ const n = ab.subVectors(b, a).cross(c.clone().sub(a)).clone();
        return { i, n, w: n.length(), m: a.clone().add(b).add(c).divideScalar(3) };
      }),
      all = faces.reduce((s, f) => s + f.w, 0) || 1,
      main = faces.reduce((s, f) => s.add(f.n), new THREE.Vector3());
    mid.set(0, 0, 0);
    for (const f of faces) mid.addScaledVector(f.m, f.w / all);
    const M = new THREE.Matrix3().set(1e-3, 0, 0, 0, 1e-3, 0, 0, 0, 1e-3),
      e = M.elements,
      R = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
      n0 = new THREE.Vector3();
    for (const f of faces) {
      const d = f.m.sub(mid).toArray(),
        /* a face that looks the wrong way is turned round */ s = f.n.dot(main) < 0 ? -1 : 1;
      if (s < 0) {
        const q = I.getX(f.i + 1);
        I.setX(f.i + 1, I.getX(f.i + 2));
        I.setX(f.i + 2, q);
      }
      n0.addScaledVector(f.n, s / all);
      for (let j = 0; j < 3; j++) {
        R[j].addScaledVector(f.n, (s * d[j]) / all);
        for (let k = 0; k < 3; k++) e[j * 3 + k] += (f.w / all) * d[j] * d[k];
      }
    }
    M.invert();
    const bend = [0, 1, 2].map((j) => new THREE.Vector3().addScaledVector(R[0], e[j * 3]).addScaledVector(R[1], e[j * 3 + 1]).addScaledVector(R[2], e[j * 3 + 2]));
    for (const f of faces)
      for (let k = 0; k < 3; k++) {
        const v = I.getX(f.i + k);
        at(v, a).sub(mid);
        b.copy(n0).addScaledVector(bend[0], a.x).addScaledVector(bend[1], a.y).addScaledVector(bend[2], a.z).normalize();
        N.setXYZ(v, b.x, b.y, b.z);
      }
  }
  geo.setAttribute('normal', N);
}
