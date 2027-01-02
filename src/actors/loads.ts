import * as THREE from 'three';
import type { Person } from './person';
import { Hands } from '../game/life/hands';
import { aj } from '../ajian/aj';

/** What people carry through the street: a basin on the head, a sack on the shoulder, a shopping bag in the hand. */
export type Load = 'basin' | 'sack' | 'bag';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
  _h = new THREE.Vector3();
interface Kit {
  basin: THREE.BufferGeometry;
  heap: THREE.BufferGeometry;
  sack: THREE.BufferGeometry;
  bag: THREE.BufferGeometry;
  tin: THREE.Material;
  heaps: THREE.Material[];
  sacks: THREE.Material[];
  bags: THREE.Material[];
}
let kit: Kit | null = null;
/** A ball pushed into another form; the seam stays smooth. */
function lump(f: (v: THREE.Vector3, a: number) => void, w = 28, h = 18) {
  const g = new THREE.SphereGeometry(1, w, h),
    p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    f(v, Math.atan2(v.z, v.x));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let r = 0; r <= h; r++) {
    const a = r * (w + 1),
      b = a + w;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}
/** Coarse cloth: threads, seams and old stains. */
function weave() {
  if (cloth) return cloth;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#d8d8d8';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * 256,
      b = Math.random() * 256,
      r = 15 + Math.random() * 45,
      g = x.createRadialGradient(a, b, 0, a, b, r);
    g.addColorStop(0, `rgba(70,55,40,${0.12 + Math.random() * 0.2})`);
    g.addColorStop(1, 'rgba(70,55,40,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
  }
  for (let i = 0; i < 256; i += 2) {
    x.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.14})`;
    x.fillRect(i, 0, 1, 256);
    x.fillRect(0, i, 256, 1);
  }
  cloth = new THREE.CanvasTexture(c);
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
  cloth.repeat.set(3, 3);
  cloth.anisotropy = 4;
  cloth.colorSpace = THREE.SRGBColorSpace;
  return cloth;
}
let cloth: THREE.CanvasTexture | null = null;
function make(): Kit {
  if (kit) return kit;
  const mat = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...o });
  const rim = [
    [0.001, 0],
    [0.13, 0],
    [0.15, 0.012],
    [0.215, 0.11],
    [0.235, 0.116],
    [0.236, 0.124],
    [0.21, 0.118],
    [0.145, 0.02],
    [0.001, 0.012],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return (kit = {
    basin: new THREE.LatheGeometry(rim, 36),
    heap: lump((v, a) => {
      const k = 1 + 0.07 * Math.sin(a * 5 + v.y * 4) + 0.05 * Math.sin(a * 11);
      v.set(v.x * 0.165 * k, 0.1 + v.y * 0.085 * (v.y > 0 ? 1 + 0.25 * Math.sin(a * 3) : 0.5), v.z * 0.165 * k);
    }),
    /* a woven sack, tied at the front end, that sags over the shoulder */
    sack: lump(
      (v, a) => {
        const t = v.y,
          r =
            0.145 *
            Math.pow(Math.max(0, 1 - Math.abs(t) ** 5), 0.5) *
            (t > 0.8 ? 0.8 : 1) *
            (1 + 0.045 * Math.sin(a * 5 + t * 7) + 0.03 * Math.sin(a * 3 - t * 13)),
          z = t * 0.4;
        v.set(-Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.8 - 0.16 * t * t, z);
      },
      24,
      26,
    ),
    bag: lump(
      (v, a) => {
        const t = (1 - v.y) / 2,
          w = t < 0.3 ? 0.018 + (t / 0.3) ** 1.6 * 0.09 : 0.108 + 0.03 * Math.sin((t - 0.3) * 4.4),
          q = t > 0.93 ? Math.sqrt(Math.max(0, 1 - ((t - 0.93) / 0.07) ** 2)) : 1,
          fold = 1 + (0.13 * (1 - t) + 0.03) * Math.sin(a * 7 + t * 3);
        v.set(Math.cos(a) * w * q * fold * 0.72, -t * 0.34, Math.sin(a) * w * q * fold * 1.15);
      },
      28,
      24,
    ),
    tin: mat(0xb9bdc0, { metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide }),
    heaps: [0x9c4a52, 0x50708a, 0xc9b48a, 0x8f9a6c].map((c) => mat(c)),
    sacks: [0xa8a08c, 0x94784e].map((c) => mat(c, { map: weave(), bumpMap: weave(), bumpScale: 1.5 })),
    bags: [0x3a6fa8, 0xc8c8c0, 0xc07088, 0x26272b].map((c) => mat(c, { roughness: 0.6 })),
  });
}
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** One of each, for the loading screen. */
export function samples() {
  const k = make();
  return [new THREE.Mesh(k.basin, k.tin), new THREE.Mesh(k.heap, k.heaps[0]), new THREE.Mesh(k.sack, k.sacks[0]), new THREE.Mesh(k.bag, k.bags[0])];
}
/** Gives somebody a load and the way of carrying it. */
export function give(p: Person, what: Load) {
  const k = make(),
    o = new THREE.Group(),
    add = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const q = new THREE.Mesh(g, m);
      q.castShadow = true;
      o.add(q);
    },
    hs = new Hands();
  o.visible = false;
  let sw = 0,
    sv = 0,
    was = 0,
    lost = 0;
  if (what === 'basin') {
    add(k.basin, k.tin);
    add(k.heap, pick(k.heaps));
  } else if (what === 'sack') add(k.sack, pick(k.sacks));
  else add(k.bag, pick(k.bags));
  p.root.add(o);
  p.act = (r, dt) => {
    o.visible = true;
    if (p.down || lost > 0) {
      lost = Math.min(1, lost + dt * 2.5);
      const y = what === 'bag' ? 0.3 : 0.1;
      o.position.lerp(V(-0.75, y, 0.3), Math.min(1, dt * 9));
      if (!p.down) {
        o.visible = false;
      }
      hs.apply(r, dt);
      return;
    }
    if (what === 'basin') {
      r.local('Head', _h);
      o.position.set(_h.x, _h.y + 0.135, _h.z + 0.015);
      hs.body(1, V(_h.x - 0.215, _h.y + 0.205, _h.z + 0.05), { f: V(0.25, 1, 0.05).normalize(), n: V(1, -0.1, 0).normalize(), grip: 0.3 });
    } else if (what === 'sack') {
      r.local('Spine2', _h);
      o.position.set(_h.x - 0.265, _h.y + 0.25, _h.z - 0.06);
      o.rotation.set(-0.12, 0.05, 0.1);
      hs.bend(0.09);
      hs.body(1, V(_h.x - 0.235, _h.y + 0.165, _h.z + 0.31), { f: V(0.1, 1, -0.45).normalize(), n: V(0, -0.35, -1).normalize(), grip: 0.45 });
    } else {
      r.local('R_Hand', _h);
      const v = (_h.z - was) / Math.max(dt, 0.004);
      was = _h.z;
      sv += (-sw * 42 - sv * 3.2 - Math.max(-2, Math.min(2, v)) * 5) * Math.min(dt, 0.05);
      sw = Math.max(-0.5, Math.min(0.5, sw + sv * Math.min(dt, 0.05)));
      o.position.set(_h.x - 0.01, _h.y - 0.075, _h.z + 0.01);
      o.rotation.set(-sw, 0, 0);
      aj.bag?.(r, hs);
    }
    hs.apply(r, dt);
  };
}
