import * as THREE from 'three';
import type { Person } from '../../../actors/person';
import { rank } from '../../../actors/people';
import { combat } from '../../../combat';
import { arm, look as type } from '../../../combat/foe';
import { minds } from '../../../combat/mind';
import { soldier } from '../../../combat/soldier';
import { MADE } from '../../../combat/stuff';
import type { Fighter, Soldier, Stuff } from '../../../combat/types';
import { PACE } from '../../../combat/view/link';
import { SOLID } from '../../../core/physics';
import type { Game, V3, Vehicle } from '../../../core/types';
import type { Front, Fronts } from '../../../world/town/fronts';
import { box, canvasTex, mats, mesh, once, rod, std } from '../../life/things';
import type { Run } from '../../run';
import { sandbags } from '../props';
import type { Shining } from './post_build';
import {
  due,
  HARD_WAY,
  KIND_WAY,
  open,
  sets,
  Together,
  type Comer,
  type Cover,
  type Head,
  type Lamp,
  type Omen,
  type P,
  type Rules,
  type Space,
} from './space';
/** A place for a fight, set up from its numbers (space.ts): what one hides behind and the lamps, and the men who come there group after group.
 *   const place = build(m, POST);                        stands there until the mission ends or `place.end()`
 *   const w = new Waves(m, POST, { place, rules: HOT });  everybody is loaded and waits out of sight
 *   w.begin();  await m.until(() => w.over);
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  rnd = (i: number) => Math.abs((Math.sin(i * 91.7 + 3.1) * 43758.5) % 1),
  SUNK = 0.04;

// ---- shapes ----
const tiled = (t: THREE.Texture) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const boards = once(() =>
    tiled(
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
  ),
  cast = once(() =>
    tiled(
      canvasTex(256, 256, (x) => {
        x.fillStyle = '#97938a';
        x.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 900; i++) {
          x.fillStyle = `rgba(${i % 2 ? '60,56,50' : '200,196,186'},${0.05 + rnd(i) * 0.14})`;
          const r = 1 + rnd(i + 50) ** 3 * 9;
          x.fillRect(rnd(i + 100) * 256, rnd(i + 200) * 256, r, r);
        }
      }),
    ),
  ),
  woodMat = once(() => std(0xffffff, 0.92, { map: boards(), bumpMap: boards(), bumpScale: 1.2 })),
  stoneMat = once(() => std(0xffffff, 0.96, { map: cast(), bumpMap: cast(), bumpScale: 0.8 })),
  sackMat = once(() => std(0x5c4c36, 1)),
  bulbMat = once(() => std(0xffe2b0, 0.5, { emissive: 0xffc27a, emissiveIntensity: 9 })),
  deadMat = once(() => std(0x6d6455, 0.5));
/** A box whose picture keeps its size, `k` times to the metre. */
function block(w: number, h: number, d: number, k: number) {
  const q = box(w, h, d),
    { normal: n, position: p, uv: u } = q.attributes;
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
const shaded = <T extends THREE.Object3D>(o: T) => {
  o.traverse((q) => {
    q.castShadow = q.receiveShadow = true;
  });
  return o;
};
/** Bags of sand, `h` m high; the upper half lies on its head on the lower one. */
function bags(a: number, h: number, d: number) {
  const o = new THREE.Group(),
    n = Math.max(3, Math.round(a * 4)),
    low = sandbags(n);
  o.add(low);
  /* no light between the bags */ mesh(box(a * 2 - 0.8, h - 0.14, d), sackMat(), 0, h / 2 - 0.07, 0, o);
  if (h > 1) {
    const top = sandbags(n);
    top.position.y = 0.426 - (1.29 - h) / 2;
    top.rotation.y = Math.PI;
    o.add(top);
    low.position.y = -(1.29 - h) / 2;
  } else low.position.y = h - 0.86;
  return shaded(o);
}
function look(c: Cover) {
  const [a, b, d] = c.half,
    o = new THREE.Group();
  if (c.kind === 'bags') return bags(a, b * 2, d);
  if (c.kind === 'wood') {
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
  return shaded(o);
}
type Bit = [file: string, x: number, y: number, z: number, yaw: number, wide?: number, high?: number];
/** Things of the street, laid so that they fill the box one hides behind. */
const HEAPS: Record<NonNullable<Cover['look']>, Bit[]> = {
  cart: [
    ['hand_cart', 0, 0, 0, Math.PI / 2, 0.92],
    ['crate_wood', -0.5, 0.56, 0.02, 0.1, 1.15],
    ['crate_wood', 0.12, 0.56, -0.03, -0.08, 1.15],
    ['crate_wood', 0.68, 0.56, 0.03, 0.2, 1],
    ['crate_wood', -0.2, 0.84, 0, 0.3, 1.15],
    ['sack', 0.45, 0.8, 0, 1.4, 0.6],
  ],
  sacks: [
    ['sack_pile', 0, 0, 0, 0, 0.78],
    ['sack_pile', 0.03, 0.54, 0, Math.PI, 0.72, 0.85],
  ],
  tyres: [-0.47, 0.47].flatMap((x): Bit[] => [
    ['tyre_stack', x, 0, 0, Math.PI / 2 + x * 0.1, 1],
    ['tyre_stack', x * 0.95, 0.58, 0.01, -Math.PI / 2 + x * 0.2, 0.97],
  ]),
  barrels: [-0.62, 0, 0.62].map((x, i): Bit => ['barrel_metal', x, 0, i % 2 ? 0.05 : -0.04, i * 1.9, 1, 1.25]),
};
/** Mast, arm, hood and bulb. The arm looks along +z. */
function mast(y: number) {
  const o = new THREE.Group(),
    M = mats(),
    b = mesh(new THREE.SphereGeometry(0.075, 14, 10), deadMat(), 0, y - 0.1, 0.42);
  mesh(rod(0.035, y + 0.25, 8), M.iron, 0, (y + 0.25) / 2 - 0.1, 0, o);
  mesh(rod(0.018, 0.46, 6), M.iron, 0, y + 0.08, 0.2, o).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.05, 0.2, 0.13, 16, 1, true), M.iron, 0, y + 0.01, 0.42, o);
  mesh(rod(0.16, 0.12, 10), stoneMat(), 0, 0.04, 0, o);
  shaded(o).add(b);
  return { o, b, at: V(0, y - 0.12, 0.42) };
}
/** Shown once while loading. */
export const samples = () => [
  mast(3).o,
  look({ kind: 'wood', at: [0, 0], yaw: 0, half: [1, 0.6, 0.3] }),
  look({ kind: 'stone', at: [0, 0], yaw: 0, half: [1, 0.2, 0.3] }),
  bags(1, 1.2, 0.22),
  bags(1, 0.55, 0.22),
  mesh(box(0.1, 0.1, 0.1), bulbMat()),
];

// ---- light ----
/** The number of lights is part of every material, so none may be added: the town's own shine here while something shines and he is near. */
class Borrowed {
  private l: { o: THREE.PointLight; p: V3; c: THREE.Color; d: number; e: number }[] = [];
  private f = () => this.set();
  constructor(
    private g: Game,
    private at: { x: number; z: number },
    private all: () => Shining[],
  ) {
    g.engine.before.push(this.f);
  }
  private set() {
    const P = this.g.player.position,
      s = Math.hypot(P.x - this.at.x, P.z - this.at.z) < 110 ? this.all().filter((q) => q.k > 0.01) : [];
    if (!s.length) return this.back();
    if (!this.l.length)
      for (const q of this.g.scene.getObjectByName('town')?.children ?? []) {
        const o = q as THREE.PointLight;
        if (o.isPointLight) this.l.push({ o, p: o.position.clone(), c: o.color.clone(), d: o.distance, e: o.decay });
      }
    /* the flash of a shot has one of them for this picture */ const lent = (combat(this.g).fx as unknown as { lent?: THREE.PointLight | null }).lent;
    this.l
      .filter((q) => q.o !== lent)
      .forEach(({ o }, i) => {
        const q = s[i];
        o.intensity = q ? (q.power ?? 30) * q.k : 0;
        if (!q) return;
        o.position.copy(q.at);
        o.color.setHex(q.color ?? 0xffc184);
        o.distance = q.far ?? 26;
        o.decay = 1.35;
      });
  }
  private back() {
    for (const q of this.l.splice(0)) {
      q.o.position.copy(q.p);
      q.o.color.copy(q.c);
      q.o.distance = q.d;
      q.o.decay = q.e;
      q.o.intensity = 0;
    }
  }
  end() {
    const b = this.g.engine.before,
      i = b.indexOf(this.f);
    if (i >= 0) b.splice(i, 1);
    this.back();
  }
}

// ---- the place ----
export interface Built {
  lamps: { at: V3; k: number }[];
  /** more light that moves: a torch, headlights */ more: Shining[];
  /** 0 out, 1 on */ glow(i: number, k: number): void;
  /** One lamp flickers and stays on. */ light(i: number): void;
  /** The lamp nearest to this place goes out for a moment, twice. */ blink(at: { x: number; z: number }): void;
  /** Sandbags hold so many bullets of this one, then only their lower half still stands. */ heavy(by: () => Fighter | null, rounds: number): void;
  end(): void;
}
const STUFF: Record<Cover['kind'], Stuff> = { bags: 'earth', wood: 'wood', stone: 'stone', step: 'stone', car: 'metal' };
/** s after its switch: how bright a lamp is */ const FLICKER = [
  [0.07, 0.6],
  [0.2, 0.05],
  [0.28, 0.8],
  [0.42, 0.25],
];
export function build(m: Run, s: Space): Built {
  const g = m.g,
    W = g.physics,
    bag: (() => void)[] = [],
    lamps: { at: V3; k: number; b: THREE.Mesh; t: number; power?: number }[] = [],
    walls: { c: Cover; o: THREE.Object3D; off: () => void; hits: number }[] = [];
  let gone = false;
  const put = (o: THREE.Object3D, [x, z]: P, yaw: number, up = 0) => {
    o.position.set(x, g.world.floorAt(x, z) - SUNK + up, z);
    o.rotation.y = yaw;
    g.scene.add(o);
    g.engine.adopt(o);
    bag.push(() => o.removeFromParent());
    return o;
  };
  const solid = ([x, z]: P, y: number, [a, b, d]: Cover['half'], yaw: number, stuff: Stuff) => {
    const c = W.staticBox(x, y, z, a, b, d, yaw),
      h = c.handle,
      near = () => minds(g).ground.touch(x, z, Math.max(a, d) + 2);
    let on = true;
    MADE.set(h, stuff);
    near();
    const off = () => {
      if (!on) return;
      on = false;
      MADE.delete(h);
      W.world.removeCollider(c, false);
      near();
    };
    bag.push(off);
    return off;
  };
  const heap = async (o: THREE.Object3D, bits: Bit[]) => {
    for (const [file, x, y, z, yaw, wide = 1, high = wide] of bits) {
      const q = await g.assets.instance(`props/${file}.glb`);
      if (gone || !q) return;
      q.position.set(x, y, z);
      q.rotation.y = yaw;
      q.scale.set(wide, high, wide);
      o.add(shaded(q));
      g.engine.adopt(q);
    }
  };
  const lamp = (l: Lamp) => {
    const q = mast(l.y),
      yaw = Math.atan2(s.stand[0] - l.at[0], s.stand[1] - l.at[1]),
      o = put(q.o, l.at, yaw);
    solid(l.at, o.position.y + l.y / 2, [0.05, l.y / 2, 0.05], yaw, 'metal');
    o.updateMatrixWorld(true);
    lamps.push({ at: o.localToWorld(q.at), k: 0, b: q.b, t: -1, power: l.power });
  };
  s.cover.forEach((c, i) => {
    if (c.kind === 'car') {
      const [x, z] = c.at,
        id = `${s.id}_car${i}`,
        v = m.car(id, 'corolla', { x, z, y: g.world.heightAt(x, z), yaw: c.yaw }, { locked: true });
      bag.push(() => {
        m.cars.delete(id);
        v.remove();
      });
      return;
    }
    const o = put(c.look ? new THREE.Group() : look(c), c.at, c.yaw, c.up);
    if (c.look) void heap(o, HEAPS[c.look]);
    walls.push({ c, o, off: solid(c.at, o.position.y + c.half[1], c.half, c.yaw, STUFF[c.kind]), hits: 0 });
  });
  s.lamps.forEach(lamp);
  const more: Shining[] = [],
    light = new Borrowed(g, { x: s.stand[0], z: s.stand[1] }, () => [...more, ...lamps]);
  const glow = (i: number, k: number) => {
    const l = lamps[i];
    l.k = k;
    l.t = -1;
    l.b.material = k > 0.02 ? bulbMat() : deadMat();
  };
  m.each((dt) => {
    if (!gone)
      lamps.forEach((l, i) => {
        if (l.t < 0) return;
        const t = l.t + dt;
        glow(i, FLICKER.find(([e]) => t < e)?.[1] ?? 1);
        if (t < 0.42) l.t = t;
      });
  }, true);
  const torn = (q: (typeof walls)[number]) => {
    const [a, , d] = q.c.half,
      p = q.o.position,
      half = 0.55;
    q.off();
    q.o.removeFromParent();
    const o = put(bags(a, half, d), q.c.at, q.c.yaw);
    o.rotation.z = 0.03;
    q.off = solid(q.c.at, o.position.y + half / 2, [a, half / 2, d], q.c.yaw, 'earth');
    q.hits = -1;
    g.audio.play('thud', { pos: p, vol: 1 });
    for (let i = 0; i < 9; i++) {
      const k = (i / 8 - 0.5) * 2 * a,
        x = p.x + Math.cos(q.c.yaw) * k,
        z = p.z - Math.sin(q.c.yaw) * k,
        l: V3 = V(x, p.y + 0.75, z);
      combat(g).fx.land(
        { dist: 0, at: l, normal: V(0, 1, 0), stuff: 'earth', who: null, car: null, zone: null, struck: null },
        V(rnd(i) - 0.5, -1, rnd(i + 9) - 0.5),
        2,
      );
    }
  };
  const end = () => {
    if (gone) return;
    gone = true;
    light.end();
    for (const f of bag.splice(0).reverse()) f();
  };
  m.after(end);
  return {
    lamps,
    more,
    glow,
    light(i) {
      if (lamps[i].k > 0.9) return;
      lamps[i].t = 0;
      g.audio.play('lamp_switch', { pos: lamps[i].at });
    },
    blink(at) {
      const far = (l: { at: V3 }) => Math.hypot(l.at.x - at.x, l.at.z - at.z),
        l = [...lamps].sort((a, c) => far(a) - far(c))[0];
      if (!l || l.k < 0.9 || far(l) > 14) return;
      l.t = 0;
      m.wait(1.5).then(
        () => l.k > 0.9 && (l.t = 0),
        () => {},
      );
    },
    heavy(by, rounds) {
      m.after(
        g.on('combat:land', (e) => {
          if (gone || !e.by || e.by !== by()) return;
          for (const q of walls) {
            if (q.c.kind !== 'bags' || q.hits < 0) continue;
            const x = e.at.x - q.o.position.x,
              z = e.at.z - q.o.position.z,
              k = Math.cos(q.c.yaw),
              u = Math.sin(q.c.yaw);
            if (
              Math.abs(x * k - z * u) < q.c.half[0] + 0.15 &&
              Math.abs(x * u + z * k) < q.c.half[2] + 0.3 &&
              e.at.y < q.o.position.y + 1.4 &&
              ++q.hits >= rounds
            )
              torn(q);
          }
        }),
      );
    },
    end,
  };
}

// ---- the men ----
export interface Friend {
  name: string;
  who?: { alive: boolean };
}
/** Somebody of theirs, in the world. */
export interface Foe {
  n: Person;
  s: Soldier;
  /** he is seen from the place: he runs to where his group sets out from, instead of standing there at once */ walks?: boolean;
}
export interface WavesOptions {
  friends?: Friend[];
  onEnd?: () => void;
  squad?: string;
  /** its lamps and torches */ place?: Built;
  /** HOT or KIND of aim.ts */ rules?: Partial<Rules>;
  /** he has lost here often: they give him more time */ kind?: boolean;
  /** makes one of them; left out: a plain soldier */ man?: (who: Comer, i: number) => Foe;
  /** Who is there already. The first `awake` of them fight from the beginning, the others go to the places of those who come; nobody is added for them. */ here?: {
    men: Foe[];
    awake: number;
  };
}
interface Runner extends Partial<Foe> {
  who: Comer;
  /** its wave, and his place in it */ w: number;
  k: number;
  stage: 'wait' | 'come' | 'on';
  t: number;
  /** s that he has been too far away to fight */ off?: number;
  /** he comes from his round through the streets */ road?: Road;
  /** where he stands without moving, shooting or being hit, and for how many s */ idle?: { x: number; z: number; k: number; t: number };
}
interface Road {
  /** s until he looks for a way again */ t: number;
  /** how often he found none */ vain: number;
  /** metres still to go when he looked last */ left: number;
  job: ReturnType<ReturnType<typeof minds>['ground']['way']> | null;
}
interface Carried {
  /** it hangs in the shop and stays there */ still?: boolean;
  /** only its beam is seen, on a wall */ wall?: boolean;
  light: Shining;
  t: number;
  from: P;
  man: Runner | undefined;
}
/** Metres at which he sees one who still waits, and that one him. */
const FOUND = 11,
  /** and from which on he is out of the fight */ OFF = 53,
  /** s in one place without a shot and without being hit: he can't get out there */ SHUT = 35;
type Lit = Vehicle & { beam?: boolean };
export class Waves {
  readonly total: number;
  /** when each group began, in s after `begin` */ readonly begun: number[] = [];
  /** s since the first group began; before it the time that is left, negative */ t = -1e9;
  over = false;
  private on = false;
  private all: Runner[] = [];
  private loadT = 0;
  private pack: Together | null = null;
  private front: Front | null = null;
  private torches: Carried[] = [];
  private beams: { v: Lit; light: Shining }[] = [];
  private barks: { at: V3; t: number }[] = [];
  private gone = false;
  constructor(
    private m: Run,
    readonly space: Space,
    private o: WavesOptions = {},
  ) {
    const here = [...(o.here?.men ?? [])],
      up = here.splice(0, o.here?.awake ?? 0);
    space.waves.forEach((w, i) => w.men.forEach((who, k) => this.all.push({ who, w: i, k, stage: 'wait', t: 0 })));
    /* nobody takes the place of a special one */ const plain = this.all.filter((r) => !r.who.kind);
    up.forEach((f, i) => {
      const r: Runner = plain[i] ?? { who: { at: [f.n.position.x, f.n.position.z], from: [] }, w: 0, k: 0, stage: 'on', t: 0 };
      if (!plain[i]) this.all.push(r);
      Object.assign(r, f, { stage: 'on' });
    });
    /* everybody joins the group whose place is nearest to him */ const free = plain.filter((r) => r.stage === 'wait');
    while (here.length && free.length) {
      const pair = here.flatMap((f) =>
          free.map((r) => ({ f, r, d: Math.hypot(f.n.position.x - r.who.from[0]?.[0], f.n.position.z - r.who.from[0]?.[1]) || 0 })),
        ),
        { f, r } = pair.sort((a, b) => a.d - b.d)[0];
      here.splice(here.indexOf(f), 1);
      free.splice(free.indexOf(r), 1);
      Object.assign(r, f);
      f.s.rest(true);
      if (!f.walks) this.set(r);
      else {
        void f.n.play(null);
        r.road = { t: 0, vain: 0, left: 1e9, job: null };
      }
    }
    /* more of them than places: they fight too */ for (const f of here) this.all.push({ ...f, who: { at: [0, 0], from: [] }, w: 0, k: 0, stage: 'on', t: 0 });
    this.total = this.all.length;
    this.shop();
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
  }
  get men(): Soldier[] {
    return this.all.flatMap((r) => (r.s ? [r.s] : []));
  }
  /** Who still stands, also those who have not come yet. */ get left() {
    return this.all.filter((r) => !r.s || r.s.alive).length;
  }
  /** Somebody is on him. */ get met() {
    return this.all.some((r) => r.stage === 'on' && !!r.s?.alive);
  }
  /** All of them are in the world. */ get ready() {
    return this.all.every((r) => !!r.s);
  }
  /** `calm`: s until the first group. */
  begin(calm = 0) {
    if (this.on) return;
    const g = this.m.g,
      hard = this.o.kind ? KIND_WAY : HARD_WAY;
    this.on = true;
    this.t = -calm;
    this.pack = new Together(minds(g) as never, combat(g).me, { ...this.space.rules, ...this.o.rules }, this.m.tries, hard);
    this.pack.onLost = (h) => void this.round(this.all.find((r) => (r.s as unknown) === h.s)?.n);
    for (const r of this.all) if (r.stage === 'on') this.free(r);
  }
  /** Out of sight, where he sets out. */
  private set(r: Runner) {
    const [x, z] = r.who.from[0] ?? r.who.at,
      n = r.n!;
    n.position.set(x, this.m.g.world.floorAt(x, z), z);
    n.yaw = Math.atan2(this.space.stand[0] - x, this.space.stand[1] - z);
  }
  private load(r: Runner) {
    if (r.s) return;
    const g = this.m.g,
      i = this.all.indexOf(r),
      [x, z] = r.who.from[0] ?? r.who.at;
    let f = this.o.man?.(r.who, i);
    if (!f) {
      const { kind } = r.who,
        { model, look } = kind ? type(kind, i) : r.who.rank ? rank(r.who.rank, i) : { model: i % 2 ? 'looter_b' : 'looter_a', look: 50 + (i % 5) },
        n = g.npcs.spawn({
          model: model as 'looter_a',
          look,
          x,
          z,
          y: g.world.floorAt(x, z),
          id: `${this.space.id}_${i}`,
          story: true,
          health: 100,
        }) as unknown as Person;
      const o = { id: n.id, grenades: 0 },
        join = { squad: this.o.squad ?? 'all' };
      f = { n, s: kind ? arm(g, n, kind, o, join) : soldier(g, n, { side: 'them', gun: 'ak', ...o }, join) };
    }
    Object.assign(r, f);
    f.s.rest(true);
    this.set(r);
  }
  private come(r: Runner) {
    r.stage = 'come';
    r.t = 0;
    this.load(r);
    if (r.road) return r.s!.halt();
    const way = [...r.who.from.slice(1), r.who.at].map(([x, z]) => ({ x, z }));
    if (r.who.from.length) void r.s!.go(way, { run: true }).then(() => this.free(r));
    else this.free(r);
  }
  /** By the streets to where his group sets out, or after it. Whoever finds no way is there as soon as nobody looks. */
  private road(r: Runner, dt: number) {
    const q = r.road!,
      s = r.s!,
      n = r.n!,
      [x, z] = (r.stage === 'wait' && r.who.from[0]) || r.who.at,
      to = V(x, this.m.g.world.floorAt(x, z), z);
    if (!s.alive) return void (r.road = undefined);
    if (n.position.distanceTo(to) < 1.5) {
      r.road = undefined;
      if (r.stage === 'come') this.free(r);
      return;
    }
    if (q.job?.done) {
      const o = q.job.out;
      q.job = null;
      if (o && o.left < 3) void s.go(o.way, { run: true });
      else q.vain++;
    } else if (!q.job && (q.t -= dt) <= 0) {
      const l = s.moving ? s.togo! : 1e9;
      if (s.moving && l > q.left - 1) q.vain++;
      q.left = l;
      q.t = s.moving ? 4 : 1;
      if (q.vain > 3 && !this.seen(n.position)) {
        s.halt();
        n.position.copy(to);
      } else q.job = minds(this.m.g).ground.way(n.position, to);
    }
  }
  /** He is there: his own head takes over. */
  private free(r: Runner) {
    const was = r.stage;
    r.stage = 'on';
    r.road = undefined;
    if (this.gone || !r.s?.alive || (was === 'on' && !r.s.resting && r.t > 0)) return;
    r.t = 1;
    r.s.rest(false);
    minds(this.m.g).alarm();
    minds(this.m.g).of(r.s)?.wake(0.1);
  }
  /** The hero has him before his eyes. */
  private seen(p: V3) {
    const g = this.m.g,
      c = g.camera.position,
      at = V(p.x, p.y + 1.2, p.z),
      wall = (a: V3, b: V3) => {
        const d = b.clone().sub(a),
          l = d.length();
        return !!g.physics.raycast(a, d.divideScalar(l), l - 0.4, SOLID);
      };
    return at.clone().sub(c).normalize().dot(g.camera.getWorldDirection(V())) > 0.4 && open(c, at, wall as never);
  }
  /** He finds no way to the hero: while nobody looks he comes out where one of them came from. */
  private round(n?: Person | null) {
    const g = this.m.g,
      P = g.player.position;
    if (!n || this.seen(n.position)) return false;
    const q = this.space.waves
      .flatMap((w) => w.men.flatMap((c) => c.from.slice(0, 1)))
      .map(([x, z]) => V(x, g.world.floorAt(x, z), z))
      .filter((p) => p.distanceTo(P) > 12 && !this.seen(p))
      .sort((a, b) => a.distanceTo(P) - b.distanceTo(P))[0];
    if (q) n.position.copy(q);
    return !!q;
  }
  /** Shut in somewhere, he hears him and can do nothing. */
  private shut(r: Runner, dt: number) {
    const n = r.n!,
      s = r.s!,
      k = s.rounds + s.spare + n.health,
      q = r.idle;
    if (!q || q.k !== k || Math.hypot(q.x - n.position.x, q.z - n.position.z) > 2.5) r.idle = { x: n.position.x, z: n.position.z, k, t: 0 };
    else if ((q.t += dt) > SHUT) q.t = this.round(n) ? 0 : SHUT - 2;
  }

  // ---- what one sees before they come ----
  private get fronts() {
    return (this.m.g.npcs as unknown as { ambient?: { folk?: { fronts?: Fronts | null } } }).ambient?.folk?.fronts ?? null;
  }
  /** The shop they come out of is shut until then. */
  private shop() {
    const o = this.space.waves.find((w) => w.omen?.kind === 'shutter')?.omen,
      F = this.fronts;
    if (!o || !F) return;
    const l = F.list.map((q) => {
        const [x, z] = F.at(q.u, q.u.w / 2, 0);
        return { q, d: Math.hypot(x - o.at[0], z - o.at[1]) };
      }),
      b = l.sort((a, c) => a.d - c.d)[0];
    if (!b || b.d > 4) return;
    this.front = b.q;
    b.q.held = true;
    F.shut(b.q, true, true);
  }
  private omen(o: Omen, man: Runner | undefined) {
    const g = this.m.g,
      at = V(o.at[0], g.world.floorAt(...o.at) + 1, o.at[1]);
    if (o.kind === 'shutter') {
      if (this.front) this.fronts?.shut(this.front, false);
      g.audio.play('shutter_roll', { pos: at, vol: 0.9 });
      /* light falls out of the door onto the road: he sees it over his sandbags */ const [x, z] = man?.who.at ?? o.at,
        d = Math.hypot(x - at.x, z - at.z) || 1,
        light: Shining = { at: V(at.x + ((x - at.x) / d) * 1.3, at.y + 1.1, at.z + ((z - at.z) / d) * 1.3), k: 1, color: 0xffd9a0, far: 20, power: 70 };
      this.o.place?.more.push(light);
      this.torches.push({ light, t: 0, from: o.at, man, still: true });
    } else if (o.kind === 'dog') {
      this.barks.push(...[0, 0.9, 1.5, 2.7].map((t) => ({ at, t })));
      this.o.place?.blink(at);
    } else if (o.kind === 'torch') {
      const from = o.lit ?? o.at,
        light: Shining = { at: V(from[0], g.world.floorAt(...from) + 1.4, from[1]), k: 1, color: 0xffe0b0, far: 17, power: o.lit ? 34 : 26 };
      this.o.place?.more.push(light);
      this.torches.push({ light, t: 0, from, man, wall: !!o.lit });
      g.audio.play('lamp_switch', { pos: at });
    } else {
      const near = (g.vehicles.list as unknown as Lit[]).filter((v) => !v.dead && Math.hypot(v.position.x - at.x, v.position.z - at.z) < 5)[0];
      if (!near) return;
      near.beam = true;
      const light: Shining = {
        at: V(near.position.x + Math.sin(near.yaw) * 4.2, near.position.y + 0.9, near.position.z + Math.cos(near.yaw) * 4.2),
        k: 1,
        color: 0xfff0d8,
        far: 34,
        power: 44,
      };
      this.o.place?.more.push(light);
      this.beams.push({ v: near, light });
      g.audio.play('lamp_switch', { pos: near.position });
    }
  }
  private signs(dt: number) {
    const g = this.m.g;
    for (const b of this.barks) if ((b.t -= dt) <= 0) g.audio.play('dog', { pos: b.at, vol: 1 });
    this.barks = this.barks.filter((b) => b.t > 0);
    for (const b of this.beams) if (b.v.dead) b.light.k = 0;
    for (const q of this.torches) {
      q.t += dt;
      const r = q.man,
        l = q.light;
      if (!r || r.stage === 'on' || (r.s && !r.s.alive)) {
        l.k = Math.max(0, l.k - dt * 2.5);
        continue;
      }
      if (q.still) continue;
      const p = r.n?.position,
        sway = Math.sin(q.t * 5) * 0.35;
      if (q.wall) l.at.set(q.from[0] + sway * 4, l.at.y, q.from[1] + Math.sin(q.t * 1.7) * 1.6);
      else if (r.stage === 'come' && p) l.at.set(p.x + Math.sin(r.n!.yaw) * 0.7, p.y + 1.15 + sway * 0.2, p.z + Math.cos(r.n!.yaw) * 0.7);
      else l.at.x = q.from[0] + sway;
    }
  }

  // ---- each frame ----
  private update(dt: number) {
    if (!dt || this.gone || this.over) return;
    /* one after the other, long before they are wanted */ if ((this.loadT -= dt) <= 0) {
      this.loadT = 0.3;
      const r = this.all.find((q) => !q.s);
      if (r) this.load(r);
    }
    this.signs(dt);
    for (const r of this.all) if (r.road) this.road(r, dt);
    if (!this.on) return;
    this.t += dt;
    const g = this.m.g,
      P = g.player.position,
      W = this.space.waves,
      i = this.begun.length,
      up = this.all.filter((r) => r.stage === 'on' && r.s?.alive),
      out = this.all.every((r) => r.w >= i || r.stage === 'on' || (r.s && !r.s.alive));
    if (this.t >= 0 && i < W.length && (!i || due(this.pack!.rooted ? { ...W[i], when: 99 } : W[i], this.t - this.begun[i - 1], up.length, out))) {
      const w = W[i],
        mine = this.all.filter((r) => r.w === i && r.stage === 'wait');
      this.begun.push(this.t);
      if (w.omen && mine.length) this.omen(w.omen, mine[0]);
      const f = w.say && this.o.friends?.find((q) => q.who?.alive !== false);
      if (f) g.ui.remark(f.name, [w.say!]);
    }
    for (const r of this.all) {
      const b = this.begun[r.w];
      if (r.stage === 'wait') {
        if (b !== undefined && this.t - b >= sets(W[r.w], r.k, PACE.foe)) this.come(r);
        else if (r.s && (r.n!.health < r.n!.max || Math.hypot(r.n!.position.x - P.x, r.n!.position.z - P.z) < FOUND)) this.free(r);
      } else if (r.stage === 'come' && ((r.t += dt) > 12 || r.n!.health < r.n!.max)) this.free(r);
      else if (r.stage === 'on' && r.s?.alive) {
        /* the streets may lead him a long way about */ r.off = Math.hypot(r.n!.position.x - P.x, r.n!.position.z - P.z) > OFF ? (r.off ?? 0) + dt : 0;
        if (r.off > 15) r.off = this.round(r.n) ? 0 : 14;
        this.shut(r, dt);
      }
    }
    const M = minds(g);
    this.pack!.update(dt, up.flatMap((r) => M.of(r.s!) ?? []) as unknown as Head[]);
    if (this.begun.length < W.length || this.all.some((r) => !r.s || r.s.alive)) return;
    this.over = true;
    for (const q of this.torches) q.light.k = 0;
    this.o.onEnd?.();
  }
  end() {
    if (this.gone) return;
    this.gone = true;
    const more = this.o.place?.more;
    for (const l of [...this.torches, ...this.beams].map((q) => q.light)) if (more?.includes(l)) more.splice(more.indexOf(l), 1);
    for (const b of this.beams) b.v.beam = false;
    if (this.front) this.front.held = false;
    /* whom the mission made it also takes away */ if (this.o.man) return;
    for (const r of this.all) {
      r.s?.remove();
      r.n?.remove();
    }
  }
}
