import * as THREE from 'three';
import { combat } from '../../../combat';
import { MADE } from '../../../combat/stuff';
import { gunModel } from '../../../combat/models';
import { minds } from '../../../combat/mind';
import type { Game, V3 } from '../../../core/types';
import type { Stuff } from '../../../combat/types';
import { box, canvasTex, mats, mesh, once, rod, std } from '../../life/things';
import { rack, sandbags } from '../props';
import type { Cover, Lamp, Space } from './space';
/** What stands at the crossroads in the test fight: cover, the crate with the guns, lamps on their masts and the light they give. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  rnd = (i: number) => Math.abs((Math.sin(i * 91.7 + 3.1) * 43758.5) % 1),
  SUNK = 0.04;
const boards = once(() =>
    canvasTex(256, 256, (x) => {
      for (let i = 0; i < 4; i++) {
        const k = 118 + rnd(i) * 26;
        x.fillStyle = `rgb(${k * 1.06},${k},${k * 0.88})`;
        x.fillRect(0, i * 64, 256, 64);
        for (let j = 0; j < 26; j++) {
          x.fillStyle = `rgba(${j % 3 ? '46,36,26' : '205,195,175'},${0.05 + rnd(i * 31 + j) * 0.12})`;
          x.fillRect(0, i * 64 + rnd(i * 7 + j) * 64, 256, 1 + rnd(j) * 2);
        }
        x.fillStyle = 'rgba(20,14,8,.85)';
        x.fillRect(0, i * 64, 256, 3);
        for (const a of [12, 244]) x.fillRect(a, i * 64 + 30, 4, 4);
      }
    }),
  ),
  cast = once(() =>
    canvasTex(256, 256, (x) => {
      x.fillStyle = '#97938a';
      x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        x.fillStyle = `rgba(${i % 2 ? '60,56,50' : '200,196,186'},${0.05 + rnd(i) * 0.14})`;
        const r = 1 + rnd(i + 50) ** 3 * 9;
        x.fillRect(rnd(i + 100) * 256, rnd(i + 200) * 256, r, r);
      }
      const d = x.createLinearGradient(0, 200, 0, 256);
      d.addColorStop(0, 'rgba(70,55,38,0)');
      d.addColorStop(1, 'rgba(70,55,38,.55)');
      x.fillStyle = d;
      x.fillRect(0, 190, 256, 66);
    }),
  );
const tiled = (t: THREE.Texture) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const woodMat = once(() => std(0xffffff, 0.92, { map: tiled(boards()), bumpMap: boards(), bumpScale: 1.2 })),
  stoneMat = once(() => std(0xffffff, 0.96, { map: tiled(cast()), bumpMap: cast(), bumpScale: 0.8 })),
  sackMat = once(() => std(0x5c4c36, 1)),
  bulbMat = once(() => std(0xffe2b0, 0.5, { emissive: 0xffc27a, emissiveIntensity: 9 })),
  deadMat = once(() => std(0x6d6455, 0.5));
/** A box whose picture keeps its size, so many times to the metre. */
function block(w: number, h: number, d: number, k: number) {
  const q = box(w, h, d),
    n = q.attributes.normal,
    p = q.attributes.position,
    u = q.attributes.uv;
  for (let i = 0; i < u.count; i++) {
    const X = p.getX(i),
      Y = p.getY(i) + h / 2,
      Z = p.getZ(i);
    if (Math.abs(n.getX(i)) > 0.5) u.setXY(i, Z * k, Y * k);
    else if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, X * k, Z * k);
    else u.setXY(i, X * k, Y * k);
  }
  return q;
}
function look(c: Cover) {
  const [a, b, d] = c.half,
    o = new THREE.Group();
  if (c.kind === 'bags') {
    const n = Math.max(3, Math.round(a * 4));
    o.add(sandbags(n));
    /* no light between the bags */ mesh(box(a * 2 - 0.8, b * 2 - 0.14, d), sackMat(), 0, b - 0.07, 0, o);
    if (b > 0.5) {
      const top = sandbags(n);
      top.position.y = 0.426 - (1.29 - 2 * b) / 2;
      top.rotation.y = Math.PI;
      o.add(top);
      o.children[0].position.y = -(1.29 - 2 * b) / 2;
    }
  } else if (c.kind === 'wood') {
    const M = woodMat(),
      t = 0.045;
    mesh(block(a * 2 - t, b * 2 - t, d * 2 - t, 1.67), M, 0, b, 0, o);
    for (const s of [-1, 1]) {
      for (const q of [-1, 1]) mesh(block(0.09, b * 2, 0.09, 1.67), M, s * (a - 0.045), b, q * (d - 0.045), o);
      for (const y of [0.045, b * 2 - 0.045]) {
        mesh(block(a * 2, 0.085, 0.03, 1.67), M, 0, y, s * (d - 0.012), o);
        mesh(block(0.03, 0.085, d * 2, 1.67), M, s * (a - 0.012), y, 0, o);
      }
    }
  } else mesh(block(a * 2, b * 2 + SUNK, d * 2, 0.9), stoneMat(), 0, b - SUNK / 2, 0, o);
  o.traverse((q) => {
    q.castShadow = q.receiveShadow = true;
  });
  return o;
}
const STUFF: Record<Cover['kind'], Stuff> = { bags: 'earth', wood: 'wood', stone: 'stone', step: 'stone', car: 'metal' };
/** Mast, arm, hood and bulb. The arm looks along +z. */
function mast(y: number) {
  const o = new THREE.Group(),
    M = mats(),
    b = mesh(new THREE.SphereGeometry(0.075, 14, 10), bulbMat(), 0, y - 0.1, 0.42, o);
  mesh(rod(0.035, y + 0.25, 8), M.iron, 0, (y + 0.25) / 2 - 0.1, 0, o);
  mesh(rod(0.018, 0.46, 6), M.iron, 0, y + 0.08, 0.2, o).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.05, 0.2, 0.13, 16, 1, true), M.iron, 0, y + 0.01, 0.42, o);
  mesh(rod(0.16, 0.12, 10), stoneMat(), 0, 0.04, 0, o);
  o.traverse((q) => {
    if (q !== b) q.castShadow = q.receiveShadow = true;
  });
  b.castShadow = false;
  return { o, b, at: V(0, y - 0.12, 0.42) };
}
export interface Shining {
  at: V3;
  /** 0..1 */ k: number;
  color?: number;
  far?: number;
  power?: number;
}
/** The number of lights is part of every material, so none may be added: the town's own shine here meanwhile, as in 13_zuhak/shine.ts. */
class Light {
  private l: { o: THREE.PointLight; p: V3; c: THREE.Color; d: number; e: number }[] = [];
  private f = () => this.set();
  constructor(
    private g: Game,
    private all: () => Shining[],
  ) {
    for (const q of g.scene.getObjectByName('town')?.children ?? []) {
      const o = q as THREE.PointLight;
      if (o.isPointLight) this.l.push({ o, p: o.position.clone(), c: o.color.clone(), d: o.distance, e: o.decay });
    }
    g.engine.before.push(this.f);
  }
  private set() {
    /* the flash of a shot has one of them for this picture */ const lent = (combat(this.g).fx as unknown as { lent?: THREE.PointLight | null }).lent,
      s = this.all().filter((q) => q.k > 0.01);
    this.l
      .filter((q) => q.o !== lent)
      .forEach(({ o }, i) => {
        const q = s[i];
        if (!q) {
          o.intensity = 0;
          return;
        }
        o.position.copy(q.at);
        o.color.setHex(q.color ?? 0xffc184);
        o.distance = q.far ?? 26;
        o.decay = 1.35;
        o.intensity = (q.power ?? 30) * q.k;
      });
  }
  end() {
    const b = this.g.engine.before,
      i = b.indexOf(this.f);
    if (i >= 0) b.splice(i, 1);
    for (const q of this.l) {
      q.o.position.copy(q.p);
      q.o.color.copy(q.c);
      q.o.distance = q.d;
      q.o.decay = q.e;
      q.o.intensity = 0;
    }
    this.l = [];
  }
}
export class Ground {
  private bag: (() => void)[] = [];
  readonly lamps: { at: V3; b: THREE.Mesh; k: number }[] = [];
  /** more light that moves: the pickup */ more: Shining[] = [];
  readonly crate = V();
  private light: Light;
  constructor(
    private g: Game,
    readonly space: Space,
  ) {
    const { at, yaw } = space.crate,
      c = this.put(rack(), at[0], at[1], yaw, 0);
    this.crate.copy(c.position).setY(c.position.y + 0.42);
    this.solid(at[0], c.position.y + 0.22, at[1], 0.65, 0.22, 0.25, yaw, 'wood');
    for (const i of [0, 1, 2])
      void gunModel(g, 'ak').then((m) => {
        if (!this.bag.length) return;
        m.o.rotation.set(0, Math.PI / 2 + (i - 1) * 0.08, Math.PI / 2);
        m.o.position.set(-0.1 + i * 0.05, 0.46, -0.14 + i * 0.14);
        g.engine.adopt(m.o);
        c.add(m.o);
      });
    for (const l of space.lamps) this.lamp(l);
    for (const q of space.cover) {
      if (q.kind === 'car') continue;
      const [a, b, d] = q.half,
        o = this.put(look(q), q.at[0], q.at[1], q.yaw);
      this.solid(q.at[0], o.position.y + b, q.at[1], a, b, d, q.yaw, STUFF[q.kind]);
      minds(g).ground.touch(q.at[0], q.at[1], Math.max(a, d) + 2);
    }
    this.light = new Light(g, () => [...this.lamps.map((l) => ({ at: l.at, k: l.k })), ...this.more]);
  }
  private put<T extends THREE.Object3D>(o: T, x: number, z: number, yaw: number, down = SUNK) {
    o.position.set(x, this.g.world.floorAt(x, z) - down, z);
    o.rotation.y = yaw;
    this.g.scene.add(o);
    this.g.engine.adopt(o);
    this.bag.push(() => o.removeFromParent());
    return o;
  }
  private solid(x: number, y: number, z: number, a: number, b: number, d: number, yaw: number, stuff: Stuff) {
    const w = this.g.physics,
      c = w.staticBox(x, y, z, a, b, d, yaw),
      h = c.handle;
    MADE.set(h, stuff);
    this.bag.push(() => {
      MADE.delete(h);
      w.world.removeCollider(c, false);
      minds(this.g).ground.touch(x, z, Math.max(a, d) + 2);
    });
  }
  private lamp(l: Lamp) {
    const m = mast(l.y),
      [cx, cz] = this.space.crate.at,
      yaw = Math.atan2(cx - l.at[0], cz - l.at[1]),
      o = this.put(m.o, l.at[0], l.at[1], yaw);
    this.solid(l.at[0], o.position.y + l.y / 2, l.at[1], 0.05, l.y / 2, 0.05, yaw, 'metal');
    o.updateMatrixWorld(true);
    this.lamps.push({ at: o.localToWorld(m.at), b: m.b, k: 1 });
  }
  /** 0 out, 1 on */ glow(i: number, k: number) {
    const l = this.lamps[i];
    l.k = k;
    l.b.material = k > 0.02 ? bulbMat() : deadMat();
  }
  end() {
    for (const f of this.bag.splice(0).reverse()) f();
    this.light.end();
  }
}
/** Shown once while loading. */
export const samples = () => [
  mast(3).o,
  look({ kind: 'wood', at: [0, 0], yaw: 0, half: [1, 0.6, 0.3] }),
  look({ kind: 'step', at: [0, 0], yaw: 0, half: [1, 0.2, 0.3] }),
  mesh(box(0.1, 0.1, 0.1), deadMat()),
];
