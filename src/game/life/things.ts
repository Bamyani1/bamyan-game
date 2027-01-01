import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { white } from '../../core/plain';
import { GOODS } from './goods';
import { V } from './hands';
/** Small shared models made in code: bread, bolani, fruit, coins, dough. */
const rnd = (a: number, b = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export function canvasTex(w: number, h: number, f: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Shapes used by several places at once: they stay when one place is cleared. */ const shared = new WeakSet<THREE.BufferGeometry>();
export const keep = (g: THREE.BufferGeometry) => void shared.add(g);
export const share = <T extends THREE.Object3D | null>(o: T) => {
  o?.traverse((q) => {
    const g = (q as THREE.Mesh).geometry;
    if (g) shared.add(g);
  });
  return o;
};
/** Gives back the graphics memory of the shapes and drawn pictures (userData.own) made for one place. */
export const drop = (root: THREE.Object3D) =>
  root.traverse((o) => {
    const m = o as THREE.InstancedMesh;
    if (!m.geometry) return;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      (o as THREE.SkinnedMesh).skeleton.dispose();
      return;
    }
    if (!shared.has(m.geometry)) m.geometry.dispose();
    if (m.isInstancedMesh) m.dispose();
    const q = m.material as THREE.MeshStandardMaterial;
    for (const t of [q.map, q.bumpMap]) if (t?.userData.own) t.dispose();
  });
export const once = <T>(f: () => T) => {
  let v: T | undefined;
  return () => {
    if (v === undefined) {
      v = f();
      const g = (v as { geo?: unknown }).geo ?? v;
      if (g instanceof THREE.BufferGeometry) shared.add(g);
    }
    return v;
  };
};
/** Always with a picture, if only a white dot: one drawing recipe for all of them. */ export const std = (
  color: number,
  roughness = 0.9,
  o: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness, map: white(), ...o });
/** Coarse woven cloth in red, dark blue and undyed stripes. */
const weave = once(() =>
  canvasTex(128, 128, (x) => {
    const C = ['#7a2c22', '#7a2c22', '#26304a', '#7a2c22', '#c9b48c', '#5e1f1a', '#26304a', '#7a2c22'];
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        x.fillStyle = C[(j >> 2) % 8];
        x.fillRect(i * 4, j * 4, 4, 4);
        x.fillStyle = `rgba(0,0,0,${0.05 + 0.22 * ((i + j) & 1) + 0.08 * Math.abs(Math.sin(i * 7 + j * 13))})`;
        x.fillRect(i * 4, j * 4, 4, 4);
      }
  }),
);
export const mats = once(() => ({
  plaster: std(0xb39670, 0.98),
  clay: std(0x8a5f41, 1, { side: THREE.DoubleSide }),
  wood: std(0x7a5a3a, 0.86),
  dark: std(0x2c2a28, 0.5, { metalness: 0.6 }),
  iron: std(0x4a4a4c, 0.45, { metalness: 0.8 }),
  steel: std(0xb8bcc0, 0.32, { metalness: 0.9 }),
  cloth: std(0xd8d0bc, 1),
  red: std(0x8c3b2e, 1),
  weave: std(0xffffff, 1, { map: weave() }),
  paper: std(0x6d8f72, 0.9, { side: THREE.DoubleSide }),
  stone: std(0x8d867a, 0.95),
  dough: std(0xe9dcc0, 0.75),
  cap: std(0x2f6fb0, 0.5),
  strap: std(0x57513c, 1, { side: THREE.DoubleSide }),
}));
/** Blisters and scorch marks, multiplied over the crust colour. */
const crust = once(() =>
  canvasTex(256, 512, (x) => {
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 210; i++) {
      const a = rnd(i) * 256,
        b = rnd(i + 300) * 512,
        r = 3 + rnd(i + 600) ** 2 * 17,
        d = rnd(i + 900);
      const g = x.createRadialGradient(a, b, 0, a, b, r);
      const c = d > 0.72 ? '92,48,20' : d > 0.35 ? '170,104,48' : '255,250,236';
      g.addColorStop(0, `rgba(${c},${d > 0.72 ? 0.75 : 0.6})`);
      g.addColorStop(0.55, `rgba(${c},.35)`);
      g.addColorStop(1, `rgba(${c},0)`);
      x.fillStyle = g;
      x.fillRect(a - r, b - r, 2 * r, 2 * r);
    }
    x.strokeStyle = 'rgba(120,70,34,.4)';
    x.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      x.beginPath();
      x.moveTo(128 + i * 36, 46);
      x.bezierCurveTo(128 + i * 40, 180, 128 + i * 40, 330, 128 + i * 34, 466);
      x.stroke();
    }
    const v = x.createRadialGradient(128, 256, 80, 128, 256, 270);
    v.addColorStop(0, 'rgba(150,90,40,0)');
    v.addColorStop(1, 'rgba(120,64,26,.5)');
    x.fillStyle = v;
    x.fillRect(0, 0, 256, 512);
  }),
);
export const crustMat = (color: number) => new THREE.MeshStandardMaterial({ color, map: crust(), bumpMap: crust(), bumpScale: 1.6, roughness: 0.85 });
/** Flat loaf lying in the xz plane, long side on z. `curve` rolls its width round a wall of that radius. */
export function loafGeo(w: number, l: number, t: number, curve = 0) {
  const n = 18,
    m = 30,
    p: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let s = 0; s < 2; s++)
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 2 - 1,
          b = (j / m) * 2 - 1;
        const k = Math.sqrt(Math.max(0, 1 - Math.abs(b) ** 3.2)) * (1 + 0.05 * Math.sin(b * 9 + 1));
        let x = a * k * w * 0.5,
          z = b * l * 0.5;
        const edge = Math.max(0, 1 - Math.max(Math.abs(a), Math.abs(b)) ** 6);
        let y = s ? t * 0.5 * edge * (0.8 + 0.35 * Math.cos(a * 15) + 0.22 * Math.sin(b * 21 + a * 5)) : -t * 0.5 * edge;
        if (curve) {
          const q = x / curve;
          x = Math.sin(q) * (curve - y);
          y = curve - Math.cos(q) * (curve - y);
        }
        p.push(x, y, z);
        uv.push(a * 0.5 + 0.5, b * 0.5 + 0.5);
      }
  const R = n + 1,
    S = R * (m + 1);
  for (let s = 0; s < 2; s++)
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const a = s * S + j * R + i,
          b = a + 1,
          c = a + R,
          d = c + 1;
        s ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
export const naanGeo = once(() => loafGeo(0.23, 0.44, 0.022));
export const wallGeo = once(() => loafGeo(0.21, 0.36, 0.022, 0.26));
export const naanMat = once(() => crustMat(0xdca35c));
/** Half-moon turnover, flat side on x. */
/** Folded half-moon: thin at the round edge, a soft fold along the straight one, never quite flat. */
export const bolaniGeo = once(() => {
  const R = 0.14,
    nr = 9,
    na = 26,
    p: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let s = 0; s < 2; s++)
    for (let i = 0; i <= nr; i++)
      for (let k = 0; k <= na; k++) {
        const a = (k / na) * Math.PI,
          q = i / nr,
          r = q * R * (1 + 0.035 * Math.sin(a * 5 + 0.7) + 0.02 * Math.sin(a * 11)),
          x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        const rim = Math.sqrt(Math.max(0, 1 - q ** 5)),
          fold = Math.sqrt(Math.min(1, z / 0.012)),
          sag = 0.004 * Math.sin(x * 21 + 1) * Math.cos(z * 25) - 0.05 * (x * x + z * z) * (0.6 + 0.6 * Math.sin(a * 2));
        p.push(x, (s ? 0.007 * rim * fold * (0.85 + 0.3 * Math.sin(x * 47 + z * 31)) : 0) + sag, z - 0.06);
        uv.push(x * 3.3 + 0.5, z * 3.3 + 0.26);
        if (i < nr && k < na) {
          const e = s * (nr + 1) * (na + 1) + i * (na + 1) + k,
            f = e + na + 1;
          if (s) ix.push(e, e + 1, f, e + 1, f + 1, f);
          else ix.push(e, f, e + 1, e + 1, f, f + 1);
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
});
/** Pan-fried dough: pale between irregular brown patches where it touched the iron. */
const fried = once(() =>
  canvasTex(256, 256, (x) => {
    const im = x.createImageData(256, 256),
      n = (u: number, v: number, f: number, o: number) => {
        const X = u * f,
          Y = v * f,
          i = Math.floor(X),
          j = Math.floor(Y),
          a = X - i,
          b = Y - j,
          s = a * a * (3 - 2 * a),
          t = b * b * (3 - 2 * b);
        return (rnd(i, j + o) * (1 - s) + rnd(i + 1, j + o) * s) * (1 - t) + (rnd(i, j + 1 + o) * (1 - s) + rnd(i + 1, j + 1 + o) * s) * t;
      };
    for (let j = 0; j < 256; j++)
      for (let i = 0; i < 256; i++) {
        const u = i / 256,
          v = j / 256,
          big = n(u, v, 7, 0) * 0.55 + n(u, v, 17, 40) * 0.3 + n(u, v, 41, 90) * 0.15,
          k = Math.min(1, Math.max(0, (big - 0.5) / 0.17)),
          d = Math.min(1, Math.max(0, (big - 0.66) / 0.1)),
          g = 1 - 0.09 * n(u, v, 90, 130);
        const o = (j * 256 + i) * 4;
        im.data[o] = 250 * g * (1 - 0.3 * k) * (1 - 0.45 * d);
        im.data[o + 1] = 240 * g * (1 - 0.5 * k) * (1 - 0.5 * d);
        im.data[o + 2] = 214 * g * (1 - 0.68 * k) * (1 - 0.5 * d);
        im.data[o + 3] = 255;
      }
    x.putImageData(im, 0, 0);
  }),
);
export const bolaniMat = (c: number) =>
  (bm[c] ??= new THREE.MeshStandardMaterial({ color: c, map: fried(), bumpMap: fried(), bumpScale: 0.5, roughness: 0.62, side: THREE.DoubleSide }));
const bm: Record<number, THREE.MeshStandardMaterial> = {};
/** A loose pile of bolani in one draw call. */
export function bolaniPile(n: number, c: number, seed = 0) {
  const m = new THREE.InstancedMesh(bolaniGeo(), bolaniMat(c), n),
    o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    o.position.set((rnd(i, seed) - 0.5) * 0.05, 0.006 + i * 0.0085, (rnd(i, seed + 9) - 0.5) * 0.045);
    o.rotation.set((rnd(i, seed + 3) - 0.5) * 0.07, (rnd(i, seed + 5) - 0.5) * 1.5 + (i % 3 === 2 ? Math.PI : 0), (rnd(i, seed + 7) - 0.5) * 0.07);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, new THREE.Color().setScalar(0.86 + rnd(i, seed + 1) * 0.2));
  }
  m.castShadow = m.receiveShadow = true;
  return m;
}
const fruitGeo = (r: number, cleft: number) => {
  const g = new THREE.SphereGeometry(r, 14, 11);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.atan2(z, x),
      top = Math.max(0, y / r) ** 6;
    const k = 1 - cleft * Math.exp(-(a * a) * 26) - top * 0.16;
    p.setXYZ(i, x * k, y * (1 - top * 0.12), z * k);
  }
  g.computeVertexNormals();
  return g;
};
export const apricotGeo = once(() => fruitGeo(0.023, 0.09));
export const appleGeo = once(() => fruitGeo(0.037, 0));
const fm: Record<number, THREE.MeshStandardMaterial> = {};
export const fruitMat = (c: number) => (fm[c] ??= std(c, 0.55));
/** Heap of fruit filling a round tray, one draw call. */
export function heap(geo: THREE.BufferGeometry, mat: THREE.Material, r: number, size: number, layers: number, tint: [number, number]) {
  const at: THREE.Vector3[] = [];
  for (let l = 0; l < layers; l++) {
    const R = r * (1 - l / (layers + 0.6)),
      y = size + l * size * 1.45;
    for (let q = R; q >= 0; q -= size * 2) {
      const n = Math.max(1, Math.floor((2 * Math.PI * q) / (size * 2.1)));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + l * 0.7 + q * 9;
        at.push(V(Math.cos(a) * q, y + (rnd(at.length) - 0.5) * size * 0.35, Math.sin(a) * q));
      }
    }
  }
  const m = new THREE.InstancedMesh(geo, mat, at.length),
    o = new THREE.Object3D(),
    a = new THREE.Color(tint[0]),
    b = new THREE.Color(tint[1]),
    c = new THREE.Color();
  at.forEach((p, i) => {
    o.position.copy(p);
    o.rotation.set(rnd(i) * 6, rnd(i + 9) * 6, rnd(i + 5) * 6);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.copy(a).lerp(b, rnd(i + 77)));
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent?.add(o);
  return o;
}
/** Saddle rug: over the back, then straight down on both sides. The texture runs across the back, with a fringe at both ends. */
export const rugGeo = once(() => {
  const R = 0.272,
    W = 0.66,
    S = 36,
    H = 0.2,
    P: number[] = [],
    U: number[] = [],
    I: number[] = [],
    q = (Math.PI / 2) * R,
    T = q + H;
  for (let i = 0; i <= S; i++)
    for (let k = 0; k <= 4; k++) {
      const s = (i / S) * 2 * T - T,
        a = Math.abs(s),
        sg = Math.sign(s),
        v = k / 4,
        low = Math.max(0, a - q),
        wave = 0.012 * Math.sin(v * 13 + sg) * (low / H);
      P.push(sg * ((a < q ? Math.sin(a / R) * R : R) + 0.02 * (low / H) + wave), a < q ? Math.cos(a / R) * R : -low, (v - 0.5) * W);
      U.push(i / S, v);
      if (i && k) {
        const n = i * 5 + k;
        I.push(n - 6, n - 5, n - 1, n - 5, n, n - 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
});
export const rugMat = once(() => {
  const t = canvasTex(512, 256, (x) => {
    const bands: [number, string][] = [
      [26, '#5a1f18'],
      [10, '#d8c7a0'],
      [22, '#1f2c40'],
      [8, '#b07a2c'],
      [44, '#6b241b'],
      [8, '#d8c7a0'],
      [20, '#23483f'],
      [8, '#b07a2c'],
    ];
    let u = 22;
    x.fillStyle = '#6b241b';
    x.fillRect(22, 0, 468, 256);
    for (const [w, c] of bands) {
      x.fillStyle = c;
      x.fillRect(u, 0, w, 256);
      x.fillRect(512 - u - w, 0, w, 256);
      u += w;
    }
    const dia = (cx: number, cy: number, a: number, c: string) => {
      x.fillStyle = c;
      for (let k = -4; k <= 4; k++) {
        const w = a * (1 - Math.abs(k) / 5);
        x.fillRect(cx - w, cy + (k * a) / 4.5 - a / 9, w * 2, a / 4.5 + 0.5);
      }
    };
    for (let j = 0; j < 4; j++) {
      const y = 32 + j * 64;
      for (const [cx, a] of [
        [256, 30],
        [110, 16],
        [402, 16],
      ]) {
        dia(cx, y, a, '#d8c7a0');
        dia(cx, y, a * 0.72, '#1f2c40');
        dia(cx, y, a * 0.4, '#b07a2c');
      }
    }
    for (let i = 0; i < 512; i += 2) {
      x.fillStyle = `rgba(0,0,0,${0.05 + 0.1 * Math.abs(Math.sin(i * 12.9))})`;
      x.fillRect(i, 0, 1, 256);
    }
    for (let j = 0; j < 256; j += 3) {
      x.fillStyle = `rgba(255,240,210,${0.03 + 0.05 * Math.abs(Math.sin(j * 7.7))})`;
      x.fillRect(22, j, 468, 1);
    }
    x.clearRect(0, 0, 22, 256);
    x.clearRect(490, 0, 22, 256);
    x.fillStyle = '#cbb88e';
    for (let j = 2; j < 256; j += 8) {
      const l = 17 + 5 * Math.sin(j * 3.1);
      x.fillRect(22 - l, j, l, 4);
      x.fillRect(490, j, l, 4);
    }
  });
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.8, roughness: 1, side: THREE.DoubleSide, alphaTest: 0.5 });
});
/** Loading deck of rough planks in one draw call; `w` along x, `d` along z. */
export function planks(w: number, d: number) {
  const n = Math.round(w / 0.17),
    t = canvasTex(64, 256, (x) => {
      x.fillStyle = '#8d7355';
      x.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 70; i++) {
        x.fillStyle = `rgba(${i % 3 ? '50,34,20' : '190,165,130'},${0.08 + 0.14 * Math.abs(Math.sin(i * 5.3))})`;
        x.fillRect((i * 23.7) % 64, 0, 1 + (i % 3), 256);
      }
      x.fillStyle = '#2b241d';
      for (const y of [22, 128, 234]) for (const a of [18, 46]) x.fillRect(a, y, 3, 3);
    });
  t.userData.own = true;
  const m = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }), n + 3),
    o = new THREE.Object3D(),
    c = new THREE.Color();
  for (let i = 0; i < n + 3; i++) {
    const b = i - n;
    o.rotation.set(0, b < 0 ? Math.sin(i * 7.1) * 0.012 : 0, 0);
    if (b < 0) {
      o.position.set(-w / 2 + (i + 0.5) * (w / n), 0.082 + Math.sin(i * 3.7) * 0.003, Math.sin(i * 5.9) * 0.025);
      o.scale.set(w / n - 0.014, 0.026, d);
    } else {
      o.position.set(0, 0.034, (b - 1) * (d / 2 - 0.12));
      o.scale.set(w - 0.06, 0.068, 0.09);
    }
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setScalar(0.72 + 0.28 * Math.abs(Math.sin(i * 11.3))));
  }
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Joins the still parts of a place that share a material, to save draw calls. `keep` stays as it is. */
export function fuse(root: THREE.Object3D, ...keep: (THREE.Object3D | null | undefined)[]) {
  const by = new Map<string, THREE.Mesh[]>();
  for (const o of root.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || m.children.length || keep.includes(m) || !m.visible) continue;
    const k = `${(m.material as THREE.Material).uuid},${m.castShadow},${!m.geometry.index},${Object.keys(m.geometry.attributes).sort()}`;
    by.set(k, [...(by.get(k) ?? []), m]);
  }
  for (const l of by.values()) {
    if (l.length < 2) continue;
    const g = mergeGeometries(
      l.map((m) => {
        m.updateMatrix();
        return m.geometry.clone().applyMatrix4(m.matrix);
      }),
    );
    if (!g) continue;
    const o = new THREE.Mesh(g, l[0].material);
    o.castShadow = l[0].castShadow;
    o.receiveShadow = l[0].receiveShadow;
    for (const m of l) {
      m.removeFromParent();
      drop(m);
    }
    root.add(o);
  }
}
export const box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c);
export const rod = (r: number, l: number, seg = 10) => new THREE.CylinderGeometry(r, r, l, seg);
export const lathe = (pts: number[][], seg = 32) =>
  new THREE.LatheGeometry(
    pts.map(([a, b]) => new THREE.Vector2(a, b)),
    seg,
  );
/** Folded banknote with no picture or writing. */
export const note = once(() => {
  const g = new THREE.PlaneGeometry(0.13, 0.062, 6, 1).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getX(i)) * 0.28);
  g.computeVertexNormals();
  return g;
});
export const money = () => mesh(note(), mats().paper);
/** One bought thing, sized for the hand. */
export function item(id: string): THREE.Object3D {
  const g = GOODS[id];
  if (!g) return new THREE.Group();
  if (g.shape === 'naan') return mesh(naanGeo(), naanMat());
  if (g.shape === 'bolani') return mesh(bolaniGeo(), bolaniMat(g.color!));
  if (g.shape === 'fruit') return mesh(id === 'apple' ? appleGeo() : apricotGeo(), fruitMat(g.color!));
  if (g.shape === 'bottle') {
    const o = new THREE.Group();
    mesh(
      lathe(
        [
          [0, 0],
          [0.03, 0],
          [0.032, 0.02],
          [0.03, 0.09],
          [0.032, 0.13],
          [0.022, 0.165],
          [0.012, 0.185],
          [0.012, 0.2],
        ],
        18,
      ),
      waterMat(),
      0,
      -0.09,
      0,
      o,
    );
    mesh(rod(0.0145, 0.018, 14), mats().cap, 0, 0.115, 0, o);
    return o;
  }
  if (g.shape === 'glass') {
    const o = new THREE.Group();
    mesh(
      lathe(
        [
          [0, 0.004],
          [0.022, 0.004],
          [0.026, 0.066],
          [0, 0.066],
        ],
        18,
      ),
      teaMat(),
      0,
      -0.04,
      0,
      o,
    );
    mesh(
      lathe(
        [
          [0, 0],
          [0.025, 0],
          [0.03, 0.086],
          [0.028, 0.086],
          [0.024, 0.005],
          [0, 0.005],
        ],
        18,
      ),
      glassMat(),
      0,
      -0.04,
      0,
      o,
    );
    return o;
  }
  if (g.shape === 'wrap') return wrap(g.color!);
  if (g.shape === 'dish') return dish(id);
  if (g.shape === 'cup') {
    const o = new THREE.Group();
    mesh(
      lathe(
        [
          [0, 0.004],
          [0.029, 0.004],
          [0.036, 0.118],
          [0, 0.118],
        ],
        20,
      ),
      fruitMat(g.color!),
      0,
      -0.07,
      0,
      o,
    );
    mesh(
      lathe(
        [
          [0, 0],
          [0.031, 0],
          [0.04, 0.14],
          [0.0385, 0.14],
          [0.03, 0.006],
          [0, 0.006],
        ],
        20,
      ),
      glassMat(),
      0,
      -0.07,
      0,
      o,
    );
    return o;
  }
  return new THREE.Group();
}
/** Meat in a rolled loaf, long side on z; its front end is open. */
function wrap(meat: number) {
  const o = new THREE.Group();
  mesh(wrapGeo(), naanMat(), 0, 0, 0, o);
  for (let i = 0; i < 4; i++) {
    const m = mesh(lumpGeo(), fruitMat(meat), (rnd(i) - 0.5) * 0.012, 0.006, 0.02 + i * 0.022, o);
    m.scale.setScalar(0.9 + rnd(i, 3) * 0.25);
  }
  return o;
}
const wrapGeo = once(() => loafGeo(0.17, 0.2, 0.012, 0.031)),
  lumpGeo = once(() => bumpy(new THREE.SphereGeometry(0.019, 10, 8), 0.16)),
  /** a steamed dumpling, pinched at the top */ mantuGeo = once(() => {
    const g = new THREE.SphereGeometry(0.021, 14, 10),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        a = Math.atan2(z, x),
        up = Math.max(0, y / 0.021),
        k = (1 - 0.55 * up ** 2) * (1 + 0.1 * Math.cos(a * 4) * (0.3 + up));
      p.setXYZ(i, x * k * 1.1, Math.max(-0.012, y * 0.95), z * k * 1.1);
    }
    g.computeVertexNormals();
    return g;
  });
function bumpy(g: THREE.BufferGeometry, k: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const q = 1 + k * Math.sin(p.getX(i) * 260 + 1) * Math.cos(p.getZ(i) * 310 + p.getY(i) * 190);
    p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q);
  }
  g.computeVertexNormals();
  return g;
}
const DISH: Record<string, { piece: 'mantu' | 'scoop'; color: number; top: number }> = {
  mantu: { piece: 'mantu', color: 0xeadfc8, top: 0xa9402a },
  ashak: { piece: 'mantu', color: 0xdfe3c4, top: 0x5f7c3a },
  sheeryakh: { piece: 'scoop', color: 0xf3ead2, top: 0x86a04e },
  mangoice: { piece: 'scoop', color: 0xf0b548, top: 0xd98a2a },
};
/** A small steel plate or a paper bowl, and four mouthfuls on it; `eaten` says with which bite each one goes. */
function dish(id: string) {
  const d = DISH[id],
    o = new THREE.Group(),
    bowl = d.piece === 'scoop',
    r = bowl ? 0.048 : 0.088;
  mesh(
    lathe(
      bowl
        ? [
            [0, 0],
            [0.034, 0],
            [r, 0.046],
            [r - 0.002, 0.046],
            [0.032, 0.004],
            [0, 0.004],
          ]
        : [
            [0, 0],
            [r * 0.8, 0],
            [r, 0.016],
            [r + 0.002, 0.018],
            [r * 0.79, 0.004],
            [0, 0.004],
          ],
      24,
    ),
    bowl ? fruitMat(0xf2efe8) : mats().steel,
    0,
    0,
    0,
    o,
  );
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.5,
      q = bowl ? 0.018 : 0.04,
      m = mesh(bowl ? lumpGeo() : mantuGeo(), fruitMat(d.color), Math.cos(a) * q, bowl ? 0.042 : 0.015, Math.sin(a) * q, o);
    if (bowl) m.scale.set(1.25, 1.1, 1.25);
    const t = mesh(lumpGeo(), fruitMat(d.top), m.position.x, m.position.y + (bowl ? 0.02 : 0.017), m.position.z, o);
    t.scale.set(bowl ? 0.35 : 0.55, 0.22, bowl ? 0.35 : 0.5);
    m.userData.eaten = t.userData.eaten = i;
  }
  return o;
}
/** What he takes from a plate with his fingers, or from a bowl with a spoon. */
export function morsel(id: string) {
  const d = DISH[id];
  if (d.piece === 'mantu') return mesh(mantuGeo(), fruitMat(d.color));
  const o = new THREE.Group();
  const s = mesh(rod(0.0028, 0.1, 6), mats().steel, 0, 0, -0.03, o);
  s.rotation.x = Math.PI / 2;
  const m = mesh(lumpGeo(), fruitMat(d.color), 0, 0.004, 0.025, o);
  m.scale.set(0.7, 0.45, 0.8);
  return o;
}
const waterMat = once(() => std(0xbfd6dc, 0.12, { transparent: true, opacity: 0.55 })),
  glassMat = once(() => std(0xeaf2ee, 0.06, { transparent: true, opacity: 0.3 })),
  teaMat = once(() => std(0xa8a04a, 0.15, { transparent: true, opacity: 0.85 }));
/** Truncated-icosahedron look on a plain sphere: black patches round the twelve corners. */
export const football = once(() => {
  const p = (1 + Math.sqrt(5)) / 2,
    c: THREE.Vector3[] = [];
  for (const a of [-1, 1]) for (const b of [-p, p]) c.push(V(0, a, b).normalize(), V(a, b, 0).normalize(), V(b, 0, a).normalize());
  const t = canvasTex(512, 256, (x) => {
    const im = x.createImageData(512, 256),
      v = V(0, 0, 0);
    for (let j = 0; j < 256; j++)
      for (let i = 0; i < 512; i++) {
        const th = ((j + 0.5) / 256) * Math.PI,
          ph = ((i + 0.5) / 512) * 2 * Math.PI;
        v.set(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
        let b1 = -1,
          b2 = -1;
        for (const q of c) {
          const d = v.dot(q);
          if (d > b1) {
            b2 = b1;
            b1 = d;
          } else if (d > b2) b2 = d;
        }
        const dark = b1 > 0.94,
          seam = Math.abs(b1 - 0.94) < 0.004 || (b1 - b2 < 0.012 && !dark);
        const n = rnd(i * 3.3 + j * 71.1) * 14;
        const l = (dark ? 34 : seam ? 120 : 214) + n - (dark ? 7 : 20 * rnd(Math.floor(i / 23) + Math.floor(j / 19) * 40));
        const o = (j * 512 + i) * 4;
        im.data[o] = l;
        im.data[o + 1] = l * 0.97;
        im.data[o + 2] = l * 0.9;
        im.data[o + 3] = 255;
      }
    x.putImageData(im, 0, 0);
  });
  return { geo: new THREE.SphereGeometry(0.11, 28, 20), mat: new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }) };
});
/** Soft puff for steam, smoke and dust. */
export const puffTex = once(() =>
  canvasTex(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.55)');
    g.addColorStop(0.5, 'rgba(255,255,255,.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  }),
);
export class Puffs {
  o = new THREE.Group();
  private s: { m: THREE.Sprite; t: number; x: number; z: number }[] = [];
  private mat: THREE.SpriteMaterial[] = [];
  constructor(
    n: number,
    color: number,
    private size: number,
    private rise: number,
    private life: number,
    private alpha: number,
  ) {
    for (let i = 0; i < n; i++) {
      const mt = new THREE.SpriteMaterial({ map: puffTex(), color, transparent: true, depthWrite: false, opacity: 0 });
      const m = new THREE.Sprite(mt);
      this.mat.push(mt);
      this.o.add(m);
      this.s.push({ m, t: (i / n) * life, x: 0, z: 0 });
    }
  }
  update(dt: number, on = true, spread = 0.05) {
    this.s.forEach((p, i) => {
      p.t += dt;
      if (p.t > this.life) {
        if (!on) {
          this.mat[i].opacity = 0;
          return;
        }
        p.t = 0;
        p.x = (Math.random() - 0.5) * spread;
        p.z = (Math.random() - 0.5) * spread;
      }
      const u = p.t / this.life;
      p.m.position.set(p.x + u * u * 0.12, u * this.rise, p.z + u * 0.03);
      p.m.scale.setScalar(this.size * (0.4 + u));
      this.mat[i].opacity = this.alpha * Math.sin(Math.PI * Math.min(1, u)) ** 0.8;
    });
  }
}
