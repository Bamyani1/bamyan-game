/** The dark pines of Kabul's parks, courts and avenues (Pinus eldarica): a bare stem, then boughs that end in sprays of needles. Built by rule, for hand-built places; the map's own trees know no pine. */
import * as THREE from 'three';
import type { Game } from '../core/types';
import { cutCards, twoShapes } from '../world/leaftrial';
const dice = (n: number) => () => {
  n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff;
  return n / 0x7fffffff;
};
const W = 1024,
  H = 512;
/** Two sprays, a bough's end seen from the side with its shoots like bottle brushes, one above the other on the left; bark on the right. */
function picture() {
  const c = new OffscreenCanvas(W, H),
    g = c.getContext('2d')!,
    r = dice(3);
  g.lineCap = 'round';
  const line = (x: number, y: number, a: number, l: number, w: number, s: string) => {
    g.strokeStyle = s;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  };
  /* bare at its foot, then a brush of long needles that opens towards the tip; the ones behind are darker */
  const shoot = (x: number, y: number, a: number, l: number, light: number) => {
    const n = Math.round(l / 1.15);
    line(x, y, a, l * 0.92, 3, '#5b4a35');
    for (const back of [0.55, 0.8, 1])
      for (let i = 0; i < n; i++) {
        const t = 0.28 + (0.72 * i) / n,
          s = r() < 0.5 ? -1 : 1,
          q = light * back * (0.72 + 0.5 * r()) * (0.8 + 0.35 * t);
        line(
          x + Math.cos(a) * l * t,
          y + Math.sin(a) * l * t,
          a + s * (0.12 + r() * 0.95) * (1.15 - 0.35 * t),
          36 + r() * 20,
          2.2,
          `rgb(${64 * q + 8},${80 * q + 10},${42 * q + 8})`,
        );
      }
  };
  for (const m of [128, 384]) {
    g.save();
    g.beginPath();
    g.rect(0, m - 116, 692, 232);
    g.clip();
    const k = m > 200 ? 9 : 8;
    for (let i = 0; i < k; i++) {
      const t = (i + r() * 0.9) / k,
        s = (i & 1 ? 1 : -1) * (r() < 0.2 ? 0.35 : 1),
        l = (135 - 45 * t) * (0.7 + r() * 0.45),
        x = 25 + t * 495;
      shoot(x, m + Math.sin(t * 5 + m) * 8, s * (0.85 - 0.3 * t + (r() - 0.5) * 0.5), l, 0.75 + r() * 0.4);
    }
    shoot(490, m, 0.05, 145, 1.1);
    line(0, m, 0.01, 505, 6, '#54442f');
    g.restore();
  }
  g.fillStyle = '#5d4a3a';
  g.fillRect(768, 0, 256, H);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = r() < 0.5 ? '#3c2f26' : '#77624f';
    g.fillRect(768 + r() * 256, r() * H, 4 + r() * 9, 16 + r() * 34);
  }
  const t = new THREE.CanvasTexture(c as unknown as HTMLCanvasElement);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** One tree, 10 m high. fine: near the eye; else fewer and larger sprays. */
function shape(seed: number, fine: boolean) {
  const r = dice(seed * 977 + 5),
    p: number[] = [],
    n: number[] = [],
    t: number[] = [],
    col: number[] = [],
    ix: number[] = [];
  const quad = (c: number[][], uv: number[], nn: number[][], shade: number[]) => {
    const o = p.length / 3;
    c.forEach((q, i) => {
      p.push(...q);
      n.push(...nn[i]);
      t.push(uv[i * 2], uv[i * 2 + 1]);
      col.push(shade[i], shade[i], shade[i]);
    });
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const [u, v, w, d] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  /** two ways across a line */ const across = (a: number[], b: number[]) => {
    d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    u.set(d.z, 0, -d.x);
    if (u.lengthSq() < 0.01) u.set(1, 0, 0);
    u.normalize();
    v.crossVectors(d, u);
  };
  const limb = (a: number[], b: number[], ra: number, rb: number, seg: number) => {
    across(a, b);
    const nn = (g: number) => w.set(0, 0, 0).addScaledVector(u, Math.cos(g)).addScaledVector(v, -Math.sin(g)).toArray(),
      at = (c: number[], q: number, g: number) => nn(g).map((e, k) => c[k] + e * q);
    for (let i = 0; i < seg; i++) {
      const [g, h] = [(i / seg) * 6.2832, ((i + 1) / seg) * 6.2832],
        [x0, x1] = [0.76 + (0.23 * i) / seg, 0.76 + (0.23 * (i + 1)) / seg];
      quad([at(a, ra, g), at(a, ra, h), at(b, rb, h), at(b, rb, g)], [x0, 0, x1, 0, x1, 1, x0, 1], [nn(g), nn(h), nn(h), nn(g)], [0.8, 0.8, 0.8, 0.8]);
    }
  };
  const lean = (r() - 0.5) * 0.9,
    stem = (y: number) => [Math.sin(y * 0.35 + seed) * 0.16 + (lean * y) / 10, y, Math.cos(y * 0.3 + seed) * 0.12],
    FOOT = 1.9 + r() * 0.6;
  /** how far the crown reaches at a height: broad low down, a blunt top */ const reach = (h: number) => {
    const q = Math.max(0, (h - FOOT) / (10 - FOOT));
    return 2.9 * Math.min(1, 0.62 + q * 2.2) * Math.pow(Math.max(0, 1 - q), 0.72) + 0.12;
  };
  for (let i = 0; i < (fine ? 5 : 2); i++) {
    const m = fine ? 5 : 2;
    limb(stem((i / m) * 9.3), stem(((i + 1) / m) * 9.3), 0.2 * (1 - (i / m) * 0.88), 0.2 * (1 - ((i + 1) / m) * 0.88), fine ? 6 : 4);
  }
  /** A spray from a on, along q, l long: two pictures through the same line. */
  const spray = (a: number[], q: number[], l: number, wide: number) => {
    const m = Math.hypot(...q),
      b = a.map((e, k) => e + (q[k] / m) * l),
      up = r() < 0.5 ? 0 : 0.5,
      g0 = r() * 3.14;
    across(a, b);
    const light = (c: number[]) => {
        const s = stem(c[1]),
          x = c[0] - s[0],
          z = c[2] - s[2],
          e = Math.min(1, Math.hypot(x, z) / (reach(c[1]) + 0.35));
        w.set(x, 0.5 + (c[1] - 5) * 0.16, z).normalize();
        return [w.toArray(), 0.34 + 0.66 * e * e + 0.12 * Math.max(0, (c[1] - 6) / 4)] as const;
      },
      cards = [0, 1.57];
    for (const g of cards) {
      const s = w.set(0, 0, 0).addScaledVector(u, Math.cos(g0 + g)).addScaledVector(v, Math.sin(g0 + g)).toArray(),
        c = [a.map((e, k) => e - s[k] * wide), b.map((e, k) => e - s[k] * wide), b.map((e, k) => e + s[k] * wide), a.map((e, k) => e + s[k] * wide)],
        L = c.map(light);
      quad(c, [0, up + 0.02, 0.68, up + 0.02, 0.68, up + 0.48, 0, up + 0.48], L.map((e) => e[0]), L.map((e) => e[1])); // prettier-ignore
    }
  };
  const boughs = fine ? 40 : 28;
  for (let i = 0; i < boughs; i++) {
    const f = i / (boughs - 1),
      h = FOOT + (9.1 - FOOT) * Math.pow(f, 0.92) + (r() - 0.5) * 0.3,
      a = i * 2.4 + r() * 0.8,
      far = reach(h + 0.4) * (0.66 + 0.42 * r()),
      s = stem(h),
      /* low boughs lie flat, the upper ones climb */ rise = 0.12 + 0.75 * f + r() * 0.18,
      on = (e: number) => [s[0] + Math.cos(a) * far * e, h + far * rise * e * (0.45 + 0.55 * e), s[2] + Math.sin(a) * far * e],
      out = [Math.cos(a), rise * 1.2, Math.sin(a)];
    if (fine) {
      limb(s, on(0.55), 0.05, 0.032, 3);
      limb(on(0.55), on(0.95), 0.032, 0.014, 3);
    }
    const L = 0.62 + 0.28 * far;
    spray(on(0.62), out, L * 1.15, L * (fine ? 0.4 : 0.55));
    const k = fine ? 2 + Math.round(far * 1.7) : 1 + Math.round(far * 0.6);
    for (let j = 0; j < k; j++) {
      const e = 0.25 + (0.62 * (j + r() * 0.7)) / k,
        side = (j & 1 ? 1 : -1) * (0.75 + r() * 0.5),
        b = a + side;
      spray(on(e), [Math.cos(b), rise + (r() - 0.35) * 0.9, Math.sin(b)], (fine ? 0.95 : 1.3) * L * (0.8 + r() * 0.4), L * (fine ? 0.36 : 0.55));
    }
  }
  for (let i = 0; i < 3; i++) spray(stem(8.7), [Math.cos(i * 2.1) * 0.35, 1, Math.sin(i * 2.1) * 0.35], 1.15 + 0.2 * r(), 0.4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  return g;
}
export function pineMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: picture(), alphaTest: 0.42, vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, name: 'pine' });
  m.userData.leaves = true;
  m.onBeforeCompile = (s) => {
    /* both sides are lit like the crown's outside; far off the thin needles would vanish; a picture seen along its edge is left out */ s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.35; material.specularF90=.12;')
      .replace('#include <alphatest_fragment>', 'diffuseColor.rgb/=max(diffuseColor.a,.1); diffuseColor.a*=1.+.35*clamp(log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*724.),0.,3.); if(vMapUv.x<.7&&(diffuseColor.a<alphaTest||abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)))<.16)) discard; diffuseColor.a=1.;');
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
      const m = [true, false].map((f) => new THREE.InstancedMesh(shape(k + 1, f), mat, mine.length));
      m.forEach((q, i) => twoShapes('pines', [q], cutCards(q.geometry, mat.map!, { least: (l) => 0.4 / (1 + 0.35 * Math.min(3, l + 1)), far: i ? 4 : 2, corners: i ? 6 : 8, leaf: (u) => u < 0.7 })));
      return { mine, m };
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
