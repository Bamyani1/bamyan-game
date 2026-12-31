/** The dark pines of Kabul's parks, courts and avenues (Pinus eldarica): a bare stem, then heaps of needles on spreading boughs. Built by rule, for hand-built places; the map's own trees know no pine. */
import * as THREE from 'three';
import type { Game } from '../core/types';
const dice = (n: number) => () => {
  n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff;
  return n / 0x7fffffff;
};
/** A tuft of needles, white where there is one; a square beside it is bark. */
function picture() {
  const S = 256,
    c = new OffscreenCanvas(S * 2, S),
    g = c.getContext('2d')!,
    r = dice(3);
  for (let k = 0; k < 40; k++) {
    const q = Math.sqrt(r()) * 82,
      a = r() * 6.28,
      x = 128 + Math.cos(a) * q,
      y = 128 + Math.sin(a) * q,
      l = 0.5 + r() * 0.5;
    for (let i = 0; i < 26; i++) {
      const b = (i / 26) * 6.28 + r() * 0.3,
        n = 22 + r() * 18,
        k2 = l * (0.75 + r() * 0.5);
      g.strokeStyle = `rgb(${70 * k2 + 14},${82 * k2 + 14},${56 * k2 + 12})`;
      g.lineWidth = 1.9;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(b) * n, y + Math.sin(b) * n);
      g.stroke();
    }
  }
  g.fillStyle = '#5d4a3a';
  g.fillRect(S, 0, S, S);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = r() < 0.5 ? '#3c2f26' : '#77624f';
    g.fillRect(S + r() * S, r() * S, 4 + r() * 9, 16 + r() * 34);
  }
  const t = new THREE.CanvasTexture(c as unknown as HTMLCanvasElement);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** One tree, 10 m high. fine: near the eye; else a third of the tufts, larger. */
function shape(seed: number, fine: boolean) {
  const r = dice(seed * 977 + 5),
    p: number[] = [],
    n: number[] = [],
    t: number[] = [],
    ix: number[] = [];
  const quad = (c: number[][], uv: number[], nn: number[][]) => {
    const o = p.length / 3;
    c.forEach((q, i) => {
      p.push(...q);
      n.push(...nn[i]);
      t.push(uv[i * 2], uv[i * 2 + 1]);
    });
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const limb = (a: number[], b: number[], ra: number, rb: number, seg: number) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
      u = new THREE.Vector3(d.y, -d.x, 0.3).cross(d).normalize(),
      v = d.clone().cross(u),
      at = (c: number[], q: number, w: number) => [0, 1, 2].map((k) => c[k] + (u.getComponent(k) * Math.cos(w) + v.getComponent(k) * Math.sin(w)) * q),
      nn = (w: number) => [0, 1, 2].map((k) => u.getComponent(k) * Math.cos(w) + v.getComponent(k) * Math.sin(w));
    for (let i = 0; i < seg; i++) {
      const [w, z] = [(i / seg) * 6.2832, ((i + 1) / seg) * 6.2832];
      quad([at(a, ra, w), at(a, ra, z), at(b, rb, z), at(b, rb, w)], [0.52 + (0.46 * i) / seg, 0, 0.52 + (0.46 * (i + 1)) / seg, 0, 0.52 + (0.46 * (i + 1)) / seg, 1, 0.52 + (0.46 * i) / seg, 1], [nn(w), nn(z), nn(z), nn(w)]);
    }
  };
  const lean = (r() - 0.5) * 0.9,
    stem = (y: number) => [Math.sin(y * 0.35 + seed) * 0.16 + (lean * y) / 10, y, Math.cos(y * 0.3 + seed) * 0.12];
  const S = fine ? 6 : 4;
  for (let i = 0; i < (fine ? 5 : 2); i++) {
    const m = fine ? 5 : 2;
    limb(stem((i / m) * 9), stem(((i + 1) / m) * 9), 0.22 * (1 - (i / m) * 0.85), 0.22 * (1 - ((i + 1) / m) * 0.85), S);
  }
  const tuft = (c: number[], s: number) => {
    const m = fine ? 3 : 2,
      a0 = r() * 3.14;
    for (let i = 0; i < m; i++) {
      const a = a0 + (i / m) * Math.PI,
        tilt = (r() - 0.5) * 0.9,
        ux = [Math.cos(a), 0, Math.sin(a)],
        uy = [-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt)],
        q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => [0, 1, 2].map((k) => c[k] + (ux[k] * e + uy[k] * f * 0.78) * s));
      quad(
        q,
        [0.02, 0.03, 0.48, 0.03, 0.48, 0.97, 0.02, 0.97],
        /* light falls on it as on a round crown */ q.map((v) => {
          const w = new THREE.Vector3(v[0] - c[0] + c[0] * 0.5, v[1] - c[1] + (c[1] - 5) * 0.25 + 0.6 * s, v[2] - c[2] + c[2] * 0.5).normalize();
          return [w.x, w.y, w.z];
        }),
      );
    }
    if (fine) {
      const e = s * 0.9;
      quad(
        [[c[0] - e, c[1], c[2] + e], [c[0] + e, c[1], c[2] + e], [c[0] + e, c[1] + 0.1, c[2] - e], [c[0] - e, c[1] + 0.1, c[2] - e]],
        [0.02, 0.03, 0.48, 0.03, 0.48, 0.97, 0.02, 0.97],
        [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]],
      );
    }
  };
  const boughs = 22;
  for (let i = 0; i < boughs; i++) {
    const h = 2.6 + (i / (boughs - 1)) * 6.4,
      a = i * 2.4 + r(),
      far = (1 - ((h - 2.6) / 7.6) ** 1.6) * (1.7 + r() * 1.7) + 0.35,
      s = stem(h),
      e = [s[0] + Math.cos(a) * far, h + 0.35 + r() * 0.7, s[2] + Math.sin(a) * far];
    if (fine) limb(s, e, 0.07, 0.03, 3);
    if (fine) {
      tuft(e, 0.75 + r() * 0.45);
      tuft([s[0] + (e[0] - s[0]) * 0.58 + (r() - 0.5) * 0.9, e[1] + 0.25, s[2] + (e[2] - s[2]) * 0.58 + (r() - 0.5) * 0.9], 0.95 + r() * 0.25);
      if (i % 2) tuft([s[0] + (e[0] - s[0]) * 0.3, h + 0.5, s[2] + (e[2] - s[2]) * 0.3], 0.85);
    } else tuft([s[0] + (e[0] - s[0]) * 0.72, e[1] + 0.1, s[2] + (e[2] - s[2]) * 0.72], 1.25);
  }
  tuft([stem(9.2)[0], 9.4, stem(9.2)[2]], 0.75);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(ix);
  return g;
}
export function pineMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: picture(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, name: 'pine' });
  m.userData.leaves = true;
  m.onBeforeCompile = (s) => {
    /* both sides are lit like the crown's outside; far off the thin needles would vanish */ s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <alphatest_fragment>', 'diffuseColor.rgb/=max(diffuseColor.a,.1); diffuseColor.a*=1.+.35*max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*512.)); if(vMapUv.x<.505&&diffuseColor.a<alphaTest) discard; diffuseColor.a=1.;');
  };
  return m;
}
export const pineShape = shape;
/** Pines at x, y, z, height in metres, drawn up to `reach` metres. Near ones are fine, the others plain; asked for a new choice when the eye has gone 6 m. */
export function pines(g: Game, at: [number, number, number, number][], reach = Infinity) {
  const KINDS = 3,
    NEAR = 55,
    group = new THREE.Group(),
    mat = pineMaterial(),
    o = new THREE.Object3D(),
    sets = Array.from({ length: KINDS }, (_, k) => {
      const mine = at.filter((_, i) => i % KINDS === k);
      return { mine, m: [true, false].map((f) => new THREE.InstancedMesh(shape(k + 1, f), mat, mine.length)) };
    });
  g.engine.adoptMaterial(mat);
  group.name = 'pines';
  for (const s of sets)
    for (const m of s.m) {
      m.castShadow = m.receiveShadow = true;
      m.name = 'pines';
      group.add(m);
    }
  for (const [x, y, z] of at) g.physics.stream(x, z, 0.4, () => g.physics.boxDesc(x, y + 1.5, z, 0.2, 1.8, 0.2));
  const last = new THREE.Vector3(1e9, 0, 0);
  const update = () => {
    const c = g.camera.position;
    if (last.distanceTo(c) < 6) return;
    last.copy(c);
    sets.forEach(({ mine, m }, k) => {
      const n = [0, 0];
      mine.forEach(([x, y, z, h], i) => {
        const d = Math.hypot(x - c.x, y + h / 2 - c.y, z - c.z),
          l = d < NEAR ? 0 : 1;
        if (d > reach) return;
        o.position.set(x, y, z);
        o.rotation.y = i * 2.1 + k;
        o.scale.setScalar(h / 10);
        o.updateMatrix();
        m[l].setMatrixAt(n[l]++, o.matrix);
      });
      m.forEach((q, l) => {
        q.count = n[l];
        q.visible = n[l] > 0;
        q.instanceMatrix.needsUpdate = true;
        if (n[l]) q.computeBoundingSphere();
      });
    });
  };
  update();
  return { group, update };
}
