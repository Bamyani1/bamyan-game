import * as THREE from 'three';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { gunModel } from '../../../../combat/models';
import { clamp, ease, Hands } from '../../../life/hands';
import { canvasTex, mesh, once, std } from '../../../life/things';
import { V } from '../../noise';
import { KAKA_AT } from './place';
import { by } from './street_beam';
/** Under a loose board of the tea house's floor: the rifle of Kaka's father, and a small box with room for four bullets. Three are in it. */
const /** he kneels so far from the hole, before the edge of the porch */ ARM = 0.66,
  HOLE = { l: -2.98, f: 1.4 },
  LONG = 1.36,
  WIDE = 0.25,
  LEANS = 1.75;
/** There he kneels, and which way he looks. */
export const DIG = { ...by(HOLE.l + ARM, HOLE.f), yaw: KAKA_AT.yaw - Math.PI / 2 };

const boards = once(() =>
  std(0xffffff, 0.95, {
    map: canvasTex(512, 96, (x) => {
      x.fillStyle = '#6d5038';
      x.fillRect(0, 0, 512, 96);
      for (let i = 0; i < 260; i++) {
        const y = (i * 37) % 96;
        x.fillStyle = i % 3 ? 'rgba(30,18,8,0.16)' : 'rgba(190,150,105,0.1)';
        x.fillRect((i * 91) % 512, y, 60 + ((i * 53) % 190), 1 + (i % 2));
      }
      x.fillStyle = 'rgba(12,8,4,0.9)';
      for (const q of [14, 498]) for (const y of [24, 72]) x.fillRect(q - 3, y - 3, 6, 6);
    }),
  }),
);
/** The dark between the joists: a wall of earth on the far side, nothing below. */
const dark = once(
  () =>
    new THREE.MeshBasicMaterial({
      map: canvasTex(256, 64, (x) => {
        const g = x.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, '#020101');
        g.addColorStop(0.7, '#090503');
        g.addColorStop(1, '#1d120a');
        x.fillStyle = g;
        x.fillRect(0, 0, 256, 64);
      }),
    }),
);
/** The box: tin, with faded green felt, and four beds pressed into it by the same bullets for forty years. */
const W = 0.176,
  D = 0.112,
  H = 0.03,
  /** from one bed to the next */ STEP = 0.038,
  bed = (i: number) => (i - 1.5) * STEP;
const tin = once(() => std(0x4a4f46, 0.5, { metalness: 0.6 })),
  brass = once(() => std(0xc99a45, 0.32, { metalness: 0.75, emissive: 0x3a2508 })),
  copper = once(() => std(0xb06a3c, 0.35, { metalness: 0.7, emissive: 0x2a1206 })),
  felt = once(() =>
    std(0xffffff, 1, {
      map: canvasTex(704, 448, (x) => {
        x.fillStyle = '#8fa588';
        x.fillRect(0, 0, 704, 448);
        for (let i = 0; i < 5000; i++) {
          x.fillStyle = i % 2 ? 'rgba(255,255,230,0.05)' : 'rgba(0,0,0,0.08)';
          x.fillRect((i * 97) % 704, (i * 61) % 448, 3, 2);
        }
        for (let i = 0; i < 4; i++) {
          const at = 352 + (bed(i) / W) * 704,
            line = (w: number) => {
              x.beginPath();
              x.roundRect(at - w, 58, 2 * w, 230, 6);
              x.roundRect(at - w * 0.62, 270, w * 1.24, 122, w * 0.6);
            };
          line(33);
          x.fillStyle = '#26352a';
          x.fill();
          line(26);
          x.fillStyle = '#141d16';
          x.fill();
        }
      }),
    }),
  );
const round = once(() => {
  const line = (q: number[][]) =>
    new THREE.LatheGeometry(
      q.map(([r, y]) => new THREE.Vector2(r, y)),
      16,
    ).translate(0, -0.039, 0);
  return {
    geo: line([
      [0, 0],
      [0.0067, 0],
      [0.0067, 0.0016],
      [0.0056, 0.0022],
      [0.0058, 0.004],
      [0.0051, 0.044],
      [0.0043, 0.048],
      [0.0043, 0.056],
    ]),
    tip: line([
      [0.004, 0.055],
      [0.004, 0.063],
      [0.0032, 0.07],
      [0.0018, 0.076],
      [0, 0.078],
    ]),
  };
});
export class Box {
  o = new THREE.Group();
  private lid = new THREE.Group();
  constructor() {
    const part = (w: number, h: number, d: number, x: number, y: number, z: number, m = tin()) => {
        const q = mesh(new THREE.BoxGeometry(w, h, d), m);
        q.position.set(x, y, z);
        return q;
      },
      bottom = mesh(new THREE.PlaneGeometry(W - 0.006, D - 0.006).rotateX(-Math.PI / 2), felt());
    bottom.position.y = H * 0.55;
    this.o.add(part(W, 0.003, D, 0, 0.0015, 0), bottom);
    for (const s of [-1, 1]) this.o.add(part(0.003, H, D, (s * W) / 2, H / 2, 0), part(W, H, 0.003, 0, H / 2, (s * D) / 2));
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group(),
        { geo, tip } = round();
      b.add(mesh(geo, brass()), mesh(tip, copper()));
      /* the points away from him: the same way as in the felt */ b.rotation.x = Math.PI / 2;
      b.position.set(bed(i), H * 0.55 + 0.004, 0.001);
      this.o.add(b);
    }
    this.lid.position.set(0, H, -D / 2);
    this.lid.add(part(W + 0.004, 0.003, D + 0.004, 0, 0.0015, D / 2), part(W + 0.004, 0.009, 0.002, 0, -0.003, D + 0.002));
    this.o.add(this.lid);
  }
  /** Its hinge is on Kaka's side: whoever stands before him sees into it. */
  set open(v: number) {
    this.lid.rotation.x = -1.95 * v;
  }
}

const p0 = V(0, 0, 0),
  p1 = V(0, 0, 0),
  p2 = V(0, 0, 0),
  dir = V(0, 0, 0),
  side = V(0, 0, 0),
  up = V(0, 0, 0),
  M4 = new THREE.Matrix4(),
  qa = new THREE.Quaternion();
/** The rifle lies this way: `at` is the point of it that a hand holds, `HELD` metres before the grip. */
const HELD = 0.42,
  turn = (x: number, y: number, z: number, back = 0) => {
    dir.set(x, y, z).normalize();
    side.crossVectors(V(0, 1, back), dir).normalize();
    up.crossVectors(dir, side);
    return new THREE.Quaternion().setFromRotationMatrix(M4.makeBasis(side, up, dir));
  };
/** Level before him with the muzzle to his right, and upright at his left side with the butt on the ground. */
const LEVEL = turn(-1, 0.02, 0.06),
  STANDING = turn(0.06, 0.99, -0.1, 1);
const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
/** Seconds after he has begun to kneel: the board is over, the rifle is out, it lies on the floor, the box is out, he stands. */
const FLIP = [1.0, 1.9],
  GUN = [2.5, 3.4],
  LAID = 4.0,
  TIN = [4.5, 5.1],
  RISE = [5.2, 6.3];
export class Hidden {
  gun: THREE.Object3D | null = null;
  /** he stands with the closed box in his hand */ ready = false;
  /** he walks with it, the butt off the ground */ walks = false;
  private high = 0;
  /** he opens the box and shows it */ shows = false;
  /** seconds since the box is put away; then he holds the rifle out */ private g = -1;
  readonly box = new Box();
  private rifle: THREE.Object3D | null = null;
  private board = new THREE.Group();
  private hole: THREE.Mesh;
  private open = 0;
  private gone = 0;
  private hands = new Hands();
  private said = 0;
  constructor(
    private m: Run,
    private body: () => THREE.Object3D,
  ) {
    const g = m.g;
    void gunModel(g, 'enfield').then((q) => {
      g.engine.adopt(q.o);
      this.rifle = q.o;
    });
    const p = by(HOLE.l, HOLE.f),
      y = (this.floor = g.physics.groundY(p.x, g.world.floorAt(KAKA_AT.x, KAKA_AT.z) + 1.2, p.z, 3) ?? g.world.floorAt(p.x, p.z)),
      far = by(HOLE.l - WIDE / 2, HOLE.f);
    this.hole = new THREE.Mesh(new THREE.PlaneGeometry(LONG - 0.03, WIDE - 0.02).rotateX(-Math.PI / 2), dark());
    this.hole.position.set(p.x, y + 0.006, p.z);
    const plank = mesh(new THREE.BoxGeometry(LONG, 0.024, WIDE), boards());
    plank.position.set(0, 0.012, -WIDE / 2);
    this.board.position.set(far.x, y + 0.004, far.z);
    this.board.add(plank);
    this.board.rotation.order = 'YXZ';
    for (const o of [this.hole, this.board]) {
      /* seen as he sees it: x along the porch, z away from him */ o.rotation.y = DIG.yaw;
      g.scene.add(o);
      g.engine.adopt(o);
      m.after(() => o.removeFromParent());
    }
    m.after(() => this.box.o.removeFromParent());
  }
  private floor: number;
  /** How far the board is turned up, 0..1: then it leans against the boxes behind the hole. */
  private lift(v: number) {
    this.board.rotation.x = LEANS * v;
  }
  give() {
    const o = this.gun;
    this.gun = null;
    return o;
  }
  /** Long ago: the board stands open and his hands hang down. */
  emptied() {
    this.lift(1);
    this.gone = 9;
  }
  get offers() {
    return this.g > 1.1;
  }
  /** Jan has the bullets, the rifle is next. */
  putAway() {
    if (this.g >= 0) return;
    this.g = 0;
    this.shows = false;
    this.box.o.removeFromParent();
  }
  /** Seconds since Jan took it. */ get empty() {
    return this.gone;
  }
  letGo(r: Rig, dt: number) {
    const [L, R] = r.palms;
    this.gone += dt;
    /* he holds on until Jan has it, his hands stay open a moment, then sink */ R.w = L.w = clamp(1.6 - this.gone);
    R.grip = L.grip = 0.62 - 0.5 * ease((this.gone - 0.28) / 0.25);
    r.bend *= Math.exp(-2 * dt);
  }
  private sound(n: number, at: number, t: number, name: string, vol: number) {
    if (this.said !== n || t < at) return;
    this.said++;
    this.m.g.audio.play(name, { pos: this.board.position, vol });
  }
  /** `t`: seconds since he began to kneel. */
  step(r: Rig, t: number, dt: number) {
    const o = this.rifle,
      h = this.hands,
      body = this.body(),
      y = this.floor - body.position.y,
      stands = span(t, RISE[0], RISE[1]),
      flip = clamp((t - FLIP[0]) / (FLIP[1] - FLIP[0])) ** 1.5;
    if (!o) return;
    r.kneel = span(t, 0, 0.9) * (1 - stands);
    this.lift(flip);
    this.sound(0, FLIP[0] + 0.05, t, 'door_creak', 0.6);
    this.sound(1, FLIP[1], t, 'beam_fall', 0.18);
    this.sound(2, GUN[0], t, 'gun_up', 0.5);
    this.sound(3, LAID, t, 'gun_up', 0.35);
    if (t > GUN[0] - 0.05 && !this.gun && this.g < 0) {
      this.gun = o;
      body.add(o);
    }
    if (t > TIN[0] - 0.05 && !this.box.o.parent && this.g < 0) {
      body.add(this.box.o);
      this.m.g.engine.adopt(this.box.o);
    }
    r.local('Spine2', p2);
    if (this.g >= 0) this.g += dt;
    const gives = span(this.g, 0.05, 1);
    /* out of the hole, onto the floor before it, up at his left side, out to Jan */ p0.set(0, y - 0.09, ARM);
    p0.lerp(p1.set(0, y + 0.24, ARM - 0.14), span(t, GUN[0], GUN[1]));
    p0.lerp(p1.set(0, y + 0.045, ARM - 0.24), span(t, GUN[1], LAID));
    p0.lerp(p1.set(0.36, 0.83, 0.2), stands);
    this.high += ((this.walks ? 0.12 : 0) - this.high) * (1 - Math.exp(-6 * dt));
    p0.y += this.high;
    p0.lerp(p1.set(-0.05, p2.y - 0.14, p2.z + 0.45), gives);
    qa.copy(LEVEL).slerp(STANDING, stands).slerp(LEVEL, gives);
    o.quaternion.copy(qa);
    o.position.copy(p0).addScaledVector(dir.set(0, 0, 1).applyQuaternion(qa), -HELD);
    /* the box comes up in his right hand and stays before his chest */ const lifted = span(t, TIN[0], TIN[1]),
      b = this.box.o;
    b.position.set(-0.2, y - 0.05, ARM);
    b.position.lerp(p1.set(-0.2, y + 0.2, ARM - 0.12), lifted);
    b.position.lerp(p1.set(-0.1, p2.y - 0.1, p2.z + 0.36), stands);
    this.open += ((this.shows ? 1 : 0) - this.open) * (1 - Math.exp(-(this.shows ? 7 : 16) * dt));
    this.box.open = this.open;
    if (t < FLIP[1]) {
      /* both hands at the near edge of the board, over with it */ const a = LEANS * flip;
      for (const i of [0, 1]) {
        p1.set(i ? -0.22 : 0.22, y + 0.03 + Math.sin(a) * WIDE, ARM + WIDE / 2 - Math.cos(a) * WIDE);
        if (t > 0.35) h.body(i, p1, { f: FRONT, n: DOWN, grip: 0.55 });
      }
    } else if (t < RISE[0]) {
      const gun = t < LAID + 0.1;
      /* one hand before the bolt, one at the barrel; then the right one goes for the box */ h.body(0, p1.set(0.16, 0.03, 0).add(p0), {
        f: FRONT,
        n: DOWN,
        grip: 0.65,
      });
      if (gun) h.body(1, p1.set(-0.2, 0.03, 0).add(p0), { f: FRONT, n: DOWN, grip: 0.65 });
      else h.body(1, p1.copy(b.position).add(OVER), { f: FRONT, n: DOWN, grip: 0.5 });
    } else if (this.g < 0) {
      h.body(0, p1.copy(p0).addScaledVector(dir.set(0, 0, 1).applyQuaternion(qa), 0.06), { f: LEFT_F, n: LEFT_N, grip: 0.7, quick: 30 });
      /* from above it, to under it */ p1.copy(b.position).addScaledVector(OVER, 1 - 1.75 * stands);
      h.body(1, p1, { f: PALM, n: stands > 0.5 ? UP : DOWN, grip: 0.3, quick: 30 });
    } else {
      for (const i of [0, 1]) h.body(i, p1.set(i ? -0.2 : 0.2, -0.045, 0).add(p0), { f: FRONT, n: UP, grip: 0.62, quick: 18 });
    }
    h.bend(0.06 + 0.3 * r.kneel);
    h.look = stands < 1 ? -0.55 : this.shows ? -0.35 : null;
    h.apply(r, dt);
    if (t > RISE[1]) this.ready = true;
  }
}
const FRONT = V(0, 0.25, 1).normalize(),
  DOWN = V(0, -1, 0),
  UP = V(0, 1, 0),
  OVER = V(0, 0.045, 0),
  PALM = V(0.35, 0.1, 1).normalize(),
  LEFT_F = V(-0.5, 0.1, 0.9).normalize(),
  LEFT_N = V(-0.9, 0, -0.45).normalize();
