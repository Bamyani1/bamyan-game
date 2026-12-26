import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import type { Pair } from '../../../core/read';
import type { Game, V3 } from '../../../core/types';
import { Abseil, Face, Wall, type Rot, type Will } from '../../chapter2/rope';
import { canvasTex, once } from '../../life/things';
import type { Run } from '../../run';

/** Down a rock on a rope at night, quietly: the rope, the wall and the footholds of chapter two, and somebody below who hears falling stones. */
export { Abseil, Wall };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _n = V();

/** Rocks of the nature set, one metre across and with their middle at the origin, as Face wants them. */
export async function stones(m: Run) {
  const all = await m.guard(Promise.all([1, 2, 4].map((n) => m.g.assets.model(`nature/rock_${n}.glb`))));
  return all.map((q) => {
    const o = q!.scene.clone();
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o),
      s = b.getSize(V()),
      t = new THREE.Group();
    o.position.sub(b.getCenter(V()));
    t.add(o);
    t.scale.setScalar(1 / Math.max(s.x, s.y, s.z));
    return t;
  });
}
/** Feels out the wall between two corners and puts footholds and loose rock on it. */
export async function face(m: Run, w: { x0: number; x1: number; y0: number; y1: number; z: number }, holds: [number, number][], loose: Rot[]) {
  const rocks = await stones(m);
  await m.wait(0.1);
  const f = new Face(m.g, new Wall(m.g, w.x0, w.x1, w.y0, w.y1, w.z), holds, loose, rocks);
  m.each((dt) => f.tick(dt, 0.12), true);
  m.after(() => f.end());
  return f;
}

const disc = once(
  () =>
    new THREE.MeshBasicMaterial({
      map: canvasTex(128, 128, (x) => {
        const r = x.createRadialGradient(64, 64, 4, 64, 64, 64);
        r.addColorStop(0, 'rgba(255,240,205,.5)');
        r.addColorStop(0.6, 'rgba(255,228,170,.3)');
        r.addColorStop(1, 'rgba(255,220,150,0)');
        x.fillStyle = r;
        x.fillRect(0, 0, 128, 128);
      }),
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
);
const shaft = once(
  () =>
    new THREE.MeshBasicMaterial({
      map: canvasTex(64, 128, (x) => {
        const d = x.createImageData(64, 128);
        for (let j = 0; j < 128; j++)
          for (let i = 0; i < 64; i++) {
            const u = Math.sin((i / 63) * Math.PI) ** 2,
              v = (j / 127) ** 1.5;
            d.data.set([255, 236, 196, 70 * u * v], (j * 64 + i) * 4);
          }
        x.putImageData(d, 0, 0);
      }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      side: THREE.DoubleSide,
    }),
);
/** A torch in the hand of somebody at the foot of the rock. It comes on when he hears something and looks for it. */
export class Torch {
  /** seconds it still searches */ on = 0;
  private k = 0;
  private spot = V();
  private want = V();
  private pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), disc());
  private ray = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), shaft());
  private late = 0;
  private roam = 0;
  constructor(
    private m: Run,
    private wall: Wall,
    private from: V3,
  ) {
    for (const o of [this.pool, this.ray]) {
      o.visible = false;
      o.renderOrder = 18;
      o.frustumCulled = false;
      m.g.scene.add(o);
    }
    m.g.engine.adopt(this.pool);
    m.after(() => {
      this.pool.removeFromParent();
      this.ray.removeFromParent();
      this.pool.geometry.dispose();
      this.ray.geometry.dispose();
    });
  }
  /** He heard something there. */
  hear(x: number, y: number) {
    if (this.on <= 0) {
      this.late = 1.1;
      this.spot.set(x + (Math.random() < 0.5 ? -7 : 7), y - 9, 0);
    }
    this.on = Math.max(this.on, 6.4);
    this.want.set(x, y, 0);
    this.roam = 0;
  }
  /** The light lies on this place of the wall. */
  covers(x: number, y: number) {
    return this.k > 0.6 && Math.hypot(this.spot.x - x, this.spot.y - y) < 2.3;
  }
  tick(dt: number) {
    this.late -= dt;
    if (this.late <= 0) this.on -= dt;
    const lit = this.on > 0 && this.late <= 0;
    this.k += ((lit ? 1 : 0) - this.k) * (1 - Math.exp(-9 * dt));
    const see = this.k > 0.02;
    this.pool.visible = this.ray.visible = see;
    if (!see) return;
    this.roam += dt;
    const r = Math.min(1, this.roam / 3);
    this.spot.x += (this.want.x + Math.sin(this.roam * 1.1) * 3.4 * r - this.spot.x) * (1 - Math.exp(-1.7 * dt));
    this.spot.y += (this.want.y + Math.sin(this.roam * 0.73 + 1) * 2.6 * r - this.spot.y) * (1 - Math.exp(-1.7 * dt));
    const p = this.pool,
      c = this.m.g.camera.position;
    this.wall.at(this.spot.x, this.spot.y, 0.2, p.position);
    this.wall.n(this.spot.x, this.spot.y, _n);
    p.quaternion.setFromUnitVectors(V(0, 0, 1), _n);
    p.scale.setScalar(5.2 * this.k);
    const u = V().subVectors(p.position, this.from),
      l = u.length(),
      side = V().crossVectors(u, V().subVectors(c, this.from)).normalize();
    u.divideScalar(l);
    this.ray.position.copy(this.from);
    this.ray.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, u, V().crossVectors(side, u)));
    this.ray.scale.set(3.6 * this.k, l, 1);
  }
}

export interface Way {
  hands: Record<'rest' | 'fresh' | 'tired' | 'burn' | 'still', Pair>;
  /** Share of his strength that a second on the wall costs. */
  loss: number;
  rope: number;
  /** The hands let go: the first two times the knot holds. */
  slip: (n: number) => void;
  /** Loose rock under his foot, for the first time. */
  crack?: () => void;
  /** Moved in the light. */
  seen: () => void;
  /** Hands gave up three times. */
  lost: () => void;
  /** Ends this part of the way. */
  done: () => boolean;
  /** Now and then, with the metres that are out. */
  metres?: (n: number) => void;
}
/** One part of the way down. Ends when `done` says so. */
export async function descend(m: Run, a: Abseil, f: Face, torch: Torch, o: Way) {
  const g = m.g,
    P = g.player,
    I = g.input;
  let hurt = 0,
    cracks = 0,
    shown = -1,
    bare = 0;
  const stone = (x: number, y: number) => {
    const k = f.rotten(x, y);
    if (k < 0 || hurt > 0) return;
    hurt = 1.6;
    f.crack(k, x, y);
    torch.hear(a.x, a.y);
    P.camera.shake(0.3, 0.3);
    if (!cracks++) o.crack?.();
  };
  a.onStep = stone;
  a.onLand = (x, y, hard) => {
    stone(x, y);
    if (hard > 3.6) torch.hear(x, y);
  };
  m.after(() => g.ui.meter(null), true);
  await m.until((dt) => {
    hurt -= dt;
    const M = I.move,
      w: Will = { down: M.y < -0.3 && a.l < o.rope ? 1 : 0, up: M.y > 0.3 ? 1 : 0, side: Math.abs(M.x) > 0.3 ? Math.sign(M.x) : 0, push: I.pressed('Space') };
    a.tick(dt, w);
    torch.tick(dt);
    const hold = a.onWall && f.hold(a.x, a.y) >= 0;
    a.rest = hold && Math.abs(a.vl) < 0.3;
    const lean = Math.abs(a.x - a.edge.x) / a.l,
      move = Math.abs(a.vl) + Math.abs(a.vx) + (a.onWall ? 0 : 2),
      lose = a.rest ? -0.3 : o.loss * (a.onWall ? 1 + (w.down ? 0.7 : 0) + (w.up ? 1 : 0) + Math.abs(w.side) * 0.6 + lean * 3 : 3);
    a.grip = Math.max(0, Math.min(1, a.grip - lose * dt));
    const light = torch.covers(a.x, a.y + 0.9);
    bare = light && move > 0.35 ? bare + dt : Math.max(0, bare - dt * 0.5);
    if (bare > 0.9) {
      o.seen();
      return true;
    }
    g.ui.meter(
      torch.on > 0 ? o.hands.still : a.rest ? o.hands.rest : a.grip > 0.6 ? o.hands.fresh : a.grip > 0.3 ? o.hands.tired : o.hands.burn,
      torch.on > 0 ? Math.max(0, 1 - bare / 0.9) : a.grip,
    );
    if (a.grip <= 0) {
      a.slide();
      torch.hear(a.x, a.y);
      if (a.slips > 2) {
        o.lost();
        return true;
      }
      o.slip(a.slips);
    }
    const n = Math.round(a.l);
    if (n !== shown) {
      shown = n;
      o.metres?.(n);
    }
    return o.done();
  });
  g.ui.meter(null);
}
/** Hangs quietly in one place while the hands do something else: `at` is where the right hand works, in the world. Call the result to let him climb on. */
export function hang(m: Run, a: Abseil, torch: Torch, at: () => V3 | null, /** eases him to this place on the wall */ to?: { x: number; y: number }) {
  let on = true;
  const p = V(),
    none: Will = { down: 0, up: 0, side: 0, push: false },
    root = m.g.player.root;
  m.each((dt) => {
    if (on) {
      a.vx *= Math.exp(-4 * dt);
      if (to) {
        const k = 1 - Math.exp(-2.2 * dt);
        a.x += (to.x - a.x) * k;
        a.l += (Math.hypot(a.x - a.edge.x, a.edge.y - to.y) - a.l) * k;
      }
      a.tick(dt, none);
      torch.tick(dt);
    }
  });
  a.more = null;
  const pose = m.g.player as unknown as { pose: ((r: Rig, dt: number) => void) | null },
    was = pose.pose;
  pose.pose = (r, dt) => {
    was?.(r, dt);
    const t = at();
    if (!t) return;
    const q = r.palms[0];
    root.worldToLocal(q.p.copy(p.copy(t)));
    q.w = q.dir = 1;
    q.grip = 0.6;
    q.f.set(0, 0.1, 1).normalize();
    q.n.set(0, -1, 0.1).normalize();
  };
  return () => {
    on = false;
    if (pose.pose) pose.pose = was;
  };
}
export const ropeSamples = () => [new THREE.Mesh(new THREE.PlaneGeometry(1, 1), disc()), new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shaft())];
