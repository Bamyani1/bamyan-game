import * as THREE from 'three';
import type { LoopHandle, V3 } from '../../../../core/types';
import type { Front, Fronts } from '../../../../world/town/fronts';
import { box, canvasTex, mats, mesh, once, std } from '../../../life/things';
import type { Night } from '../../night';
import { TONES } from '../../glow';
import { flat, V, type Source } from '../../noise';
import { radio } from '../../props';
import { doorway, type Spot } from '../01_night/door_place';
import { NAME } from './script';
import type { Law } from './voices';
/** Shops walled up long ago, where people live now, each by the first corner of its front. Two on the way to the roof, three on the dark road. */
const HOMES: [number, number][] = [
  [5, -200.3],
  [36.1, -223.5],
  [144.7, -234.3],
  [166.6, -216.1],
  [198.2, -238.6],
];
/** Two guards stand before this one of them. */
const WATCHED = 2;
/** The house of Kaka's neighbour: they came for him last night, and no radio speaks. */
export const SILENT: [number, number] = [41.4, -204.1];
/** The voice speaks as long as its sentence, then it is quiet, s; so far it hides his steps, and so near one understands it, m. */
const SPEAKS = 7,
  PAUSE = 8,
  COVERS = 30,
  /** the nearest one within so many metres speaks */ NEAR = 60;
const BLUE = 0x2456a0;
interface Hole {
  x: number;
  w: number;
  y: number;
  h: number;
}
/** A clay wall in the opening of a shop, with holes in it. `at`: metres from its middle, and out of it. */
function wall(n: Night, f: Front, holes: Hole[]) {
  const { g } = n.m,
    u = f.u,
    w = u.w - 0.36,
    h = u.oh + 0.04,
    o = new THREE.Group(),
    clay = mats().plaster,
    put = (x0: number, x1: number, y0: number, y1: number) => {
      if (x1 - x0 > 0.02 && y1 - y0 > 0.02) mesh(box(x1 - x0, y1 - y0, 0.12), clay, (x0 + x1) / 2, (y0 + y1) / 2, 0.08, o);
    };
  const at = (x: number, z: number) => ({ x: u.x + u.ax * (u.w / 2 + x) - u.az * z, z: u.z + u.az * (u.w / 2 + x) + u.ax * z });
  o.position.set(at(0, 0).x, u.fy, at(0, 0).z);
  o.rotation.y = f.yaw;
  let x = -w / 2;
  for (const q of holes) {
    put(x, q.x - q.w / 2, 0, h);
    x = q.x + q.w / 2;
    put(q.x - q.w / 2, x, 0, q.y);
    put(q.x - q.w / 2, x, q.y + q.h, h);
  }
  put(x, w / 2, 0, h);
  g.scene.add(o);
  n.m.after(() => o.removeFromParent());
  return { o, at, yaw: f.yaw };
}
const DOOR: Hole = { x: 0.85, w: 1, y: 0, h: 2.05 },
  PANE: Hole = { x: -0.75, w: 0.8, y: 1, h: 0.85 };
/** A room behind the pane: a lamp on the sill lights a wall and a curtain. */
const room = once(() =>
  canvasTex(128, 136, (x) => {
    const c = x.createRadialGradient(44, 84, 3, 50, 80, 105);
    c.addColorStop(0, '#fff0c4');
    c.addColorStop(0.12, '#f3b765');
    c.addColorStop(0.5, '#a5602a');
    c.addColorStop(1, '#4a2410');
    x.fillStyle = c;
    x.fillRect(0, 0, 128, 136);
    x.fillStyle = 'rgba(70,24,14,.75)';
    for (let i = 0; i < 5; i++) x.fillRect(88 + i * 9, 0, 6, 136);
  }),
);
/** One window with a lamp and a radio in it. */
class Home {
  s: Source;
  p: V3;
  private glass = std(0x000000, 1, { emissive: 0xffffff, emissiveMap: room(), emissiveIntensity: 0.3 });
  private loop: LoopHandle | null = null;
  private k = 0;
  private before: { x: number; z: number };
  /** where two who stand before it have their feet, one behind the other */ two: Spot[];
  constructor(
    private n: Night,
    f: Front,
    i: number,
    law: Law,
  ) {
    const { m } = n,
      M = mats(),
      { o, at, yaw } = wall(n, f, [PANE, DOOR]),
      { x, w, y, h } = PANE,
      set = radio();
    mesh(box(w, h, 0.02), this.glass, x, y + h / 2, 0.03, o);
    for (const s of [-1, 1]) mesh(box(0.07, h + 0.14, 0.1), M.wood, x + s * (w / 2), y + h / 2, 0.13, o);
    mesh(box(0.035, h, 0.04), M.wood, x, y + h / 2, 0.1, o);
    for (const s of [0, 1]) mesh(box(w + 0.2, 0.07, s ? 0.1 : 0.26), M.wood, x, y + s * h, s ? 0.13 : 0.2, o);
    set.scale.setScalar(1.4);
    set.position.set(x + 0.18, y + 0.04, 0.24);
    o.add(set);
    m.g.engine.adopt(o);
    doorway(m, { ...at(DOOR.x, 0), yaw });
    this.before = at(x, 1.1);
    this.two = [at(x - 0.1, 1.7), at(x + 0.35, 2.9)].map((q) => ({ ...q, yaw: yaw + Math.PI }));
    const c = at(x, 0.35);
    this.p = V(c.x, f.u.fy + y + h / 2, c.z);
    this.s = n.noise.add({
      id: 'radio' + i,
      name: [NAME.radio],
      at: this.p,
      r: COVERS,
      round: SPEAKS + PAUSE,
      spans: [[0, SPEAKS]],
      on: (k, s) => {
        this.loop?.stop(0.08);
        this.loop = null;
        if (k !== 'begin') return void m.g.audio.play('radio_small_off', { pos: this.p, vol: 0.4 });
        const { secs, said } = law.next(this.p, flat(m.g.player.position, this.p) < COVERS && !n.squad.angry);
        /* from afar only a murmur, near by the words with a little of it below */ this.loop = m.g.audio.loop('radio_small', {
          pos: this.p,
          vol: said ? 0.22 : 1,
          ref: 7,
        });
        s.t %= s.plan.round;
        s.plan.round = secs + PAUSE;
        s.plan.spans = [[0, secs]];
      },
    });
    this.s.quiet = true;
    m.after(() => this.loop?.stop(0.1));
  }
  /** The lamp in the window grows brighter as long as the voice speaks. */
  update(dt: number) {
    const on = this.s.sounding;
    this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-(on ? 7 : 3) * dt));
    const t = this.n.m.g.time;
    this.glass.emissiveIntensity = 0.28 + this.k * (1.25 + 0.22 * Math.sin(t * 11) * Math.sin(t * 3.7));
  }
  draw() {
    const l = this.n.glow,
      k = this.k;
    if (flat(this.p, this.n.m.g.player.position) > 120) return;
    l.lamp(this.p, 1.1 + k * 0.5, TONES.lamp, 0.1 + 0.3 * k);
    l.ring(this.before.x, this.before.z, 0.5, 1.5, TONES.lamp, 0.05 + 0.16 * k, undefined, true);
  }
}
/** The door hangs on one hinge, a plank is gone, a chair lies before it, and beside it a child's kite is left on its nail. */
function silent(n: Night, f: Front) {
  const { m } = n,
    { g } = m,
    { o, at, yaw } = wall(n, f, [DOOR]),
    door = doorway(m, { ...at(DOOR.x, 0), yaw }, { open: -0.5 }),
    blue = std(BLUE, 0.8);
  door.leaf.traverse((q) => {
    const e = q as THREE.Mesh;
    if (e.isMesh && e.material === mats().wood) e.material = blue;
  });
  door.leaf.children[3]?.removeFromParent();
  /* torn off above, it leans out across the way in */ door.leaf.rotation.z = -0.3;
  const kite = new THREE.Group(),
    paper = std(0xffffff, 1, {
      side: THREE.DoubleSide,
      map: canvasTex(128, 128, (x) => {
        for (const [c, a, b] of [
          ['#c8402c', 0, 0],
          ['#e6b23a', 64, 0],
          ['#e6b23a', 0, 64],
          ['#c8402c', 64, 64],
        ] as const) {
          x.fillStyle = c;
          x.fillRect(a, b, 64, 64);
        }
      }),
    });
  mesh(new THREE.PlaneGeometry(0.42, 0.42).rotateZ(Math.PI / 4), paper, 0, 0, 0, kite);
  for (let i = 0; i < 4; i++) mesh(new THREE.PlaneGeometry(0.09, 0.05), i % 2 ? mats().red : paper, Math.sin(i * 1.7) * 0.05, -0.4 - i * 0.13, 0, kite);
  mesh(box(0.01, 0.55, 0.004), mats().wood, 0, -0.55, -0.004, kite);
  kite.position.set(-0.75, 1.62, 0.17);
  kite.rotation.z = 0.14;
  o.add(kite);
  g.engine.adopt(o);
  void g.assets.instance('props/plastic_chair.glb').then((c) => {
    if (!c || m.over) return;
    const p = at(0.2, 1.35);
    c.position.set(p.x, g.world.floorAt(p.x, p.z) + 0.24, p.z);
    c.rotation.set(Math.PI / 2, 0, yaw + 0.7);
    g.scene.add(c);
    g.engine.adopt(c);
    m.after(() => c.removeFromParent());
  });
}
/** A front door that somebody opens for himself. */
export interface Way {
  /** before it, in the middle */ at: Spot;
  open: (on: boolean) => void;
}
const fronts = (F: Fronts, [x, z]: [number, number]) => F.list.reduce((b, q) => (Math.hypot(q.u.x - x, q.u.z - z) < Math.hypot(b.u.x - x, b.u.z - z) ? q : b));
/** A walled-up shop with nothing but its door. */
export function entrance(n: Night, F: Fronts, p: [number, number]): Way {
  const { m } = n,
    { o, at, yaw } = wall(n, fronts(F, p), [DOOR]),
    { leaf } = doorway(m, { ...at(DOOR.x, 0), yaw });
  m.g.engine.adopt(o);
  let to = 0;
  m.each((dt) => {
    leaf.rotation.y += (to - leaf.rotation.y) * Math.min(1, dt * 5);
  }, true);
  return {
    at: { ...at(DOOR.x, 0.8), yaw },
    open: (on) => {
      to = on ? -1.7 : 0;
      m.g.audio.play(on ? 'door_open' : 'door_close', { pos: V(at(DOOR.x, 0).x, o.position.y + 1, at(DOOR.x, 0).z), vol: 0.6 });
    },
  };
}
/** All of them; only the nearest one speaks, so that there are never two voices. Returns the places of the two guards. */
export function homes(n: Night, F: Fronts, law: Law) {
  const all = HOMES.map((q, i) => new Home(n, fronts(F, q), i, law)),
    P = n.m.g.player.position;
  silent(n, fronts(F, SILENT));
  n.m.each((dt) => {
    if (n.fight) for (const h of all) h.s.quiet = true;
    else if (!all.some((h) => h.s.sounding)) {
      const near = all.reduce((b, h) => (flat(h.p, P) < flat(b.p, P) ? h : b));
      for (const h of all) h.s.quiet = h !== near || flat(h.p, P) > NEAR;
    }
    for (const h of all) h.update(dt);
  }, true);
  n.more.push(() => all.forEach((h) => h.draw()));
  return all[WATCHED].two;
}
