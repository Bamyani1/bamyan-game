import * as THREE from 'three';
import { picture } from '../core/picture';
import type { V3 } from '../core/types';
import type { Blow, Fighter, Hit, Rides, Struck, Zone } from './types';
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3();
/** [half width, from, to] of the board, from the feet up */ const PARTS: [Zone, number, number, number][] = [
  ['head', 0.12, 1.5, 1.78],
  ['chest', 0.23, 1.08, 1.46],
  ['belly', 0.19, 0.82, 1.08],
  ['leg', 0.17, 0.05, 0.82],
];
const shape = () => {
  const s = new THREE.Shape(
    [
      [-0.15, 0],
      [0.15, 0],
      [0.18, 0.5],
      [0.19, 0.95],
      [0.21, 1.1],
      [0.25, 1.36],
      [0.2, 1.45],
      [0.07, 1.49],
      [0.08, 1.52],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  s.absarc(0, 1.64, 0.13, -0.95, Math.PI + 0.95, false);
  s.lineTo(-0.07, 1.49);
  s.lineTo(-0.2, 1.45);
  s.lineTo(-0.25, 1.36);
  s.lineTo(-0.21, 1.1);
  s.lineTo(-0.19, 0.95);
  s.lineTo(-0.18, 0.5);
  return s;
};
export class Board implements Fighter {
  side = 'them' as const;
  readonly stuff = 'wood' as const;
  position = new THREE.Vector3();
  velocity = new THREE.Vector3();
  crouching = false;
  lit = 1;
  safe = 0;
  health = 100;
  private down = 0;
  private lean = 0;
  private t = Math.random() * 9;
  readonly o = new THREE.Group();
  readonly board: Rides = { root: this.o, speed: 1 };
  constructor(
    readonly id: string,
    private home: V3,
    readonly yaw: number,
    private pull: number,
    private pace: number,
    board: THREE.Mesh,
  ) {
    this.o.add(board);
    this.o.rotation.set(0, yaw, 0, 'YXZ');
    this.position.copy(home);
  }
  get alive() {
    return this.down <= 0;
  }
  eyes(o: V3) {
    return o.copy(this.position).setY(this.position.y + 1.64);
  }
  chest(o: V3) {
    return o.copy(this.position).setY(this.position.y + 1.27);
  }
  meet(o: V3, d: V3, max: number): Hit | null {
    const n = _a.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)),
      v = n.dot(d);
    if (Math.abs(v) < 0.05) return null;
    const t = _b.copy(this.position).sub(o).dot(n) / v;
    if (t < 0 || t > max) return null;
    _b.copy(o).addScaledVector(d, t).sub(this.position);
    const x = Math.abs(_b.x * n.z - _b.z * n.x),
      p = PARTS.find(([, w, a, b]) => x < w && _b.y > a && _b.y < b);
    return p ? { dist: t, zone: p[0], bone: '' } : null;
  }
  take(b: Blow): Struck {
    this.knock?.(b.at, b.zone);
    this.health -= b.damage;
    this.lean += 0.05 * b.power;
    if (this.health > 0) return 'hurt';
    this.down = 2.4;
    return 'down';
  }
  /** Somebody wants to hear of each hit. */ knock: ((at: V3, zone: Zone) => void) | null = null;
  step(dt: number) {
    this.down -= dt;
    if (this.down > 0) this.health = 100;
    const to = this.down > 0 ? 1.5 : 0;
    this.lean += (to - this.lean) * (1 - Math.exp(-(to ? 11 : 5) * dt));
    if (this.pull && this.down <= 0) {
      const w = this.pace / this.pull;
      this.t += dt;
      const s = Math.sin(this.t * w) * this.pull;
      this.velocity.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(Math.cos(this.t * w) * this.pace);
      this.position.copy(this.home).addScaledVector(_a.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), s);
    } else this.velocity.set(0, 0, 0);
    this.o.position.copy(this.position);
    this.o.rotation.x = -this.lean;
  }
}
/** The shape cut out of planks, and its face: a man in dark paint with white rings on his chest and head. */
export async function cutout() {
  const H = 1.8,
    B = 0.54,
    k = 1100,
    c = document.createElement('canvas'),
    x = c.getContext('2d')!;
  c.width = Math.round(B * k);
  c.height = Math.round(H * k);
  const planks = await picture(import.meta.env.BASE_URL + 'assets/textures/wood_planks_col.webp', false).catch(() => null);
  x.fillStyle = '#b89a6c';
  x.fillRect(0, 0, c.width, c.height);
  if (planks) {
    const s = 1024;
    for (let y = 0; y < c.height; y += s) x.drawImage(planks.image as ImageBitmap, 0, y, s, s);
    planks.dispose();
  }
  x.setTransform(k, 0, 0, -k, c.width / 2, c.height);
  const path = (m: number) => {
    const s = shape().getPoints(18);
    x.beginPath();
    for (const [i, p] of s.entries()) {
      /* a little inside the edge */ const cy = p.y > 1.49 ? 1.64 : Math.max(0.1, Math.min(1.36, p.y)),
        l = Math.hypot(p.x, p.y - cy) || 1,
        X = p.x - (p.x / l) * m,
        Y = p.y - ((p.y - cy) / l) * m;
      if (i) x.lineTo(X, Y);
      else x.moveTo(X, Y);
    }
    x.closePath();
  };
  x.fillStyle = 'rgba(226,214,186,.72)';
  x.fillRect(-1, 0, 2, 2);
  path(0.028);
  x.fillStyle = 'rgba(38,42,36,.9)';
  x.fill();
  const ring = (y: number, r: number[], w: number) => {
    x.lineWidth = w;
    x.strokeStyle = 'rgba(236,230,212,.92)';
    for (const q of r) {
      x.beginPath();
      x.arc(0, y, q, 0, 7);
      x.stroke();
    }
    x.fillStyle = 'rgba(178,44,30,.95)';
    x.beginPath();
    x.arc(0, y, r[0] * 0.62, 0, 7);
    x.fill();
  };
  ring(1.27, [0.042, 0.085, 0.128, 0.171], 0.009);
  ring(1.64, [0.035, 0.075], 0.007);
  /* the grain and old scratches come through the paint */ let n = 7;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) {
    const X = (r() - 0.5) * B,
      Y = r() * H,
      l = 0.02 + r() * 0.1;
    x.strokeStyle = r() < 0.6 ? 'rgba(196,166,118,.16)' : 'rgba(20,16,12,.13)';
    x.lineWidth = 0.001 + r() * 0.0022;
    x.beginPath();
    x.moveTo(X, Y);
    x.lineTo(X + (r() - 0.5) * 0.006, Y + l);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(1 / B, 1 / H);
  t.offset.set(0.5, 0);
  const geo = new THREE.ExtrudeGeometry(shape(), { depth: 0.03, bevelEnabled: false }),
    face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.86 }),
    edge = new THREE.MeshStandardMaterial({ map: t, color: 0xcdb48a, roughness: 0.95 });
  return {
    mesh() {
      const m = new THREE.Mesh(geo, [face, edge]);
      m.castShadow = m.receiveShadow = true;
      return m;
    },
    dispose() {
      for (const q of [geo, t, face, edge]) q.dispose();
    },
  };
}
