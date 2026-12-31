/** Rose bushes, dark clipped-looking shrubs and Judas trees in bloom, built by rule for hand-built gardens; the map's own plants know none of them. */
import * as THREE from 'three';
import type { Game } from '../core/types';
import { cutCards, twoShapes } from '../world/leaftrial';
export type ShrubKind = 'rose' | 'bush' | 'judas';
const KINDS: ShrubKind[] = ['rose', 'bush', 'judas'],
  /** metres up to which the fine form, and any form, is drawn */ NEAR = 26,
  FAR: Record<ShrubKind, number> = { rose: 110, bush: 170, judas: 420 };
const dice = (n: number) => () => {
  n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff;
  return n / 0x7fffffff;
};
/** Four squares side by side: leaves with roses, dark leaves, blossoms on bare twigs, bark. */
function picture() {
  const S = 256,
    c = new OffscreenCanvas(S * 4, S),
    g = c.getContext('2d')!,
    r = dice(11);
  const spot = (k: number, spread: number) => {
    const q = Math.sqrt(r()) * spread,
      a = r() * 6.28;
    return [k * S + S / 2 + Math.cos(a) * q, S / 2 + Math.sin(a) * q];
  };
  const leaf = (x: number, y: number, l: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, l, l * 0.5, r() * 6.28, 0, 6.28);
    g.fill();
  };
  for (let i = 0; i < 620; i++) {
    const [x, y] = spot(0, 116),
      b = 0.55 + r() * 0.6;
    leaf(x, y, 7 + r() * 6, `rgb(${62 * b},${86 * b},${44 * b})`);
  }
  for (let i = 0; i < 30; i++) {
    const [x, y] = spot(0, 104),
      p = r(),
      [R, G, B] = p < 0.55 ? [214, 92, 124] : p < 0.8 ? [176, 34, 58] : [232, 176, 178];
    for (let j = 0; j < 7; j++) {
      const b = 0.72 + r() * 0.34;
      g.fillStyle = `rgb(${R * b},${G * b},${B * b})`;
      g.beginPath();
      g.arc(x + (r() - 0.5) * 9, y + (r() - 0.5) * 9, 3 + r() * 4, 0, 6.28);
      g.fill();
    }
  }
  for (let i = 0; i < 820; i++) {
    const [x, y] = spot(1, 118),
      b = 0.45 + r() * 0.6;
    leaf(x, y, 5 + r() * 6, `rgb(${58 * b},${78 * b},${42 * b})`);
  }
  g.lineWidth = 2.4;
  for (let i = 0; i < 26; i++) {
    let [x, y] = spot(2, 60),
      a = r() * 6.28;
    for (let j = 0; j < 9; j++) {
      const [u, v] = [x + Math.cos(a) * 11, y + Math.sin(a) * 11];
      if (Math.hypot(u - 2.5 * S, v - S / 2) > 116) break;
      g.strokeStyle = '#4a3a33';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.stroke();
      for (let k = 0; k < 6; k++) {
        const b = 0.75 + r() * 0.4;
        g.fillStyle = `rgb(${158 * b},${72 * b},${116 * b})`;
        g.beginPath();
        g.arc(u + (r() - 0.5) * 13, v + (r() - 0.5) * 13, 2.6 + r() * 3, 0, 6.28);
        g.fill();
      }
      [x, y] = [u, v];
      a += (r() - 0.5) * 0.9;
    }
  }
  g.fillStyle = '#5a4b40';
  g.fillRect(S * 3, 0, S, S);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = r() < 0.5 ? '#43372f' : '#6f6054';
    g.fillRect(S * 3 + r() * S, r() * S, 3 + r() * 6, 12 + r() * 30);
  }
  const t = new THREE.CanvasTexture(c as unknown as HTMLCanvasElement);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** One plant a metre high (Judas tree: three metres). */
export function shrubShape(kind: ShrubKind, fine: boolean, seed = 1) {
  const r = dice(seed * 733 + 17),
    p: number[] = [],
    n: number[] = [],
    t: number[] = [],
    ix: number[] = [],
    cell = KINDS.indexOf(kind),
    quad = (c: THREE.Vector3[], uv: number[], nn: THREE.Vector3[]) => {
      const o = p.length / 3;
      c.forEach((q, i) => {
        p.push(q.x, q.y, q.z);
        n.push(nn[i].x, nn[i].y, nn[i].z);
        t.push(uv[i * 2], uv[i * 2 + 1]);
      });
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    },
    mid = new THREE.Vector3(0, kind === 'judas' ? 1.5 : 0.2, 0);
  const tuft = (x: number, y: number, z: number, s: number, planes: number) => {
    const a0 = r() * 3.14,
      u = [cell / 4 + 0.01, (cell + 1) / 4 - 0.01];
    for (let i = 0; i < planes; i++) {
      const a = a0 + (i / planes) * Math.PI,
        e = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)),
        tilt = (r() - 0.5) * 0.8,
        f = new THREE.Vector3(-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt)),
        c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([q, w]) => new THREE.Vector3(x, y, z).addScaledVector(e, q * s).addScaledVector(f, w * s * 0.85));
      quad(c, [u[0], 0.02, u[1], 0.02, u[1], 0.98, u[0], 0.98], c.map((q) => q.clone().sub(mid).setY(Math.max(0.15, q.y - mid.y + 0.35)).normalize()));
    }
  };
  if (kind !== 'judas') {
    const k = fine ? 5 : 1;
    if (!fine) tuft(0, 0.42, 0, 0.62, 3);
    else
      for (let i = 0; i < k; i++) {
        const a = (i / k) * 6.28 + r();
        tuft(Math.cos(a) * 0.3, 0.34 + r() * 0.34, Math.sin(a) * 0.3, 0.36 + r() * 0.1, 2);
      }
  } else {
    const stems = 5;
    for (let i = 0; i < stems; i++) {
      const a = (i / stems) * 6.28 + r() * 0.6,
        far = 0.75 + r() * 0.5,
        h = 1.9 + r() * 0.7,
        e = new THREE.Vector3(Math.cos(a) * far, h, Math.sin(a) * far),
        w = 0.045,
        side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(w),
        out = new THREE.Vector3(Math.cos(a), 0.2, Math.sin(a)).normalize(),
        foot = new THREE.Vector3(Math.cos(a) * 0.08, -0.05, Math.sin(a) * 0.08);
      quad([foot.clone().sub(side), foot.clone().add(side), e.clone().addScaledVector(side, 0.4), e.clone().addScaledVector(side, -0.4)], [0.78, 0, 0.98, 0, 0.98, 1, 0.78, 1], [out, out, out, out]);
      if (fine) quad([foot.clone().addScaledVector(out, -w), foot.clone().addScaledVector(out, w), e.clone().addScaledVector(out, w * 0.4), e.clone().addScaledVector(out, -w * 0.4)], [0.78, 0, 0.98, 0, 0.98, 1, 0.78, 1], [side, side, side, side].map((q) => q.clone().normalize()));
      tuft(e.x, h, e.z, 0.72 + r() * 0.2, fine ? 3 : 2);
      if (fine) tuft(e.x * 0.6, h * 0.72, e.z * 0.6, 0.5 + r() * 0.15, 2);
    }
    tuft(0, 2.4, 0, 0.8, fine ? 3 : 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(ix);
  return g;
}
export function shrubMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: picture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85, name: 'shrub' });
  m.userData.leaves = true;
  m.onBeforeCompile = (s) => {
    /* both sides are lit like the outside of the bush */ s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <alphatest_fragment>', 'diffuseColor.rgb/=max(diffuseColor.a,.1); diffuseColor.a*=1.+.3*max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*1024.)); if(diffuseColor.a<alphaTest) discard; diffuseColor.a=1.;');
  };
  return m;
}
/** Plants at x, y, z, height in metres, kind. Only those near the eye are drawn; chosen anew when it has gone 5 m. */
export function shrubs(g: Game, at: [number, number, number, number, ShrubKind][]) {
  const group = new THREE.Group(),
    mat = shrubMaterial(),
    o = new THREE.Object3D(),
    tint = new THREE.Color(),
    last = new THREE.Vector3(1e9, 0, 0),
    sets = KINDS.map((k) => {
      const mine = at.filter((a) => a[4] === k);
      const m = [true, false].map((f) => new THREE.InstancedMesh(shrubShape(k, f), mat, Math.max(1, mine.length)));
      m.forEach((q, i) => twoShapes('shrubs', [q], cutCards(q.geometry, mat.map!, { least: (l) => 0.38 / (1 + 0.3 * (l + 1)), far: i ? 4 : 2, corners: 8, leaf: (u) => u < 0.76 })));
      return { k, mine, m };
    });
  g.engine.adoptMaterial(mat);
  group.name = 'shrubs';
  for (const s of sets)
    for (const [i, m] of s.m.entries()) {
      m.receiveShadow = true;
      m.castShadow = s.k === 'judas' || i === 0;
      m.name = `shrubs ${s.k}`;
      m.count = 0;
      m.setColorAt(0, tint.setRGB(1, 1, 1));
      group.add(m);
    }
  const update = () => {
    const c = g.camera.position;
    if (last.distanceTo(c) < 5) return;
    last.copy(c);
    for (const { k, mine, m } of sets) {
      const n = [0, 0];
      mine.forEach(([x, y, z, h], i) => {
        const d = Math.hypot(x - c.x, y - c.y, z - c.z);
        if (d > FAR[k]) return;
        const l = d < NEAR ? 0 : 1,
          q = 0.82 + ((i * 0.618) % 1) * 0.36;
        o.position.set(x, y - (k === 'judas' ? 0 : 0.1 * h), z);
        o.rotation.y = i * 2.4;
        o.scale.setScalar(h / (k === 'judas' ? 3 : 1));
        o.updateMatrix();
        m[l].setMatrixAt(n[l], o.matrix);
        m[l].setColorAt(n[l]++, tint.setRGB(q, q, q));
      });
      m.forEach((e, l) => {
        e.count = n[l];
        e.visible = n[l] > 0;
        e.instanceMatrix.needsUpdate = true;
        e.instanceColor!.needsUpdate = true;
        if (n[l]) e.computeBoundingSphere();
      });
    }
  };
  update();
  return { group, update };
}
