import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import type { Npc, V3 } from '../../../../core/types';
import { toWorld, type Frame } from '../../../../world/heritage/lib';
import { DIG, DIGY, GAL, line as ROUTE, pads, TOP } from '../../../../world/heritage/route';
import { lantern } from '../../../chapter2/night';
import { lamp, spot, vec, type Spot } from '../../../kit';
import { canvasTex, mats, mesh, once } from '../../../life/things';
import type { Mission, Run } from '../../../run';
import { face as looks, turn, two } from '../../../story';
import { cable, Charge, Line, samples, tube, work, type Puzzle, type Work } from '../../pieces/charges';
import { Abseil, descend, face, hang, ropeSamples, Torch, type Way } from '../../pieces/rope';
import type { TaleMission } from '../../info';
import { num } from '../../../../core/read';
import { MATE } from '../../words';
import { Watch, type Stand, type Watchman } from './watch';
import {
  BOX,
  CAVE,
  EDGE as TOPTALK,
  END,
  FACTS,
  FOOT,
  GOAL,
  HANDS,
  HEAD,
  HINT,
  LABEL,
  LOST,
  NUDGE,
  ROPE,
  secs,
  STAIRS,
  SUB,
  TEACH,
  TITLE,
  WHY,
  WORK,
  type Pair,
  type Said,
} from './words';

/** Mission 9: the charges in both niches, taken apart in one night. Every number and every place that may change stands here. */
const BOXES: Record<string, Puzzle> = {
  first: { id: 'first', lid: 55, sum: 55, cords: [17, 29, 38], beat: [2.2, 1.2] },
  second: { id: 'second', lid: 55, sum: 55, cords: [27, 14, 33, 41], beat: [2, 1.2] },
  third: { id: 'third', lid: 38, sum: 38, cords: [32, 15, 40, 23], beat: [1.8, 1.2] },
  fourth: { id: 'fourth', lid: 38, sum: 38, cords: [21, 9, 14, 29], beat: [2, 1.3] },
  fifth: { id: 'fifth', lid: 55, sum: 55, cords: [27, 44, 16, 11], beat: [1.7, 1.2] },
  last: { id: 'last', lid: null, sum: 93, cords: [27, 40, 18, 22, 35], beat: [1.6, 1.2] },
};
/** The rock east of Shahmama, where the rope of The Ledge ran: its edge, the place beside the hanging box, the shelf. */
const LIP = { x: -155, y: 113.2 },
  HUNG = { x: -157.1, y: 91 },
  SHELF = { x: -149.5, z: -951.6 },
  LONG = 52;
const HOLDS: [number, number][] = [
  [-156.4, 106],
  [-158.6, 98.6],
  [HUNG.x, HUNG.y],
  [-153.4, 84],
  [-150.6, 75.5],
];
const DARK = [
  { x: -154, y: 101, rx: 1.8, ry: 2 },
  { x: -153.6, y: 91.5, rx: 1.5, ry: 1.8 },
  { x: -156, y: 81.4, rx: 1.8, ry: 1.9 },
];
const FEET = { x: -167, z: -926 };
/** The walk-in cave with the fodder, east of the rope: where three boys played. */
const DEN = 6;
/** Round the man on the slope, by the trees. */
const ROUND: [number, number][] = [
  [-128, -908],
  [-98, -908],
  [-94, -930],
];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  L = MATE.name;
type Rock = {
  big: Frame;
  caves: { room?: number; u: number }[];
  path: { a(k: 'nx' | 'nz', u: number): number };
  spots: { x: number; y: number; z: number; ox: number; oz: number }[];
};
const rock = (m: Run) => m.g.heritage as unknown as Rock;
/** From the frame of the great niche (x east, z into the rock) to the world. */
const inn = (m: Run, x: number, y: number, z: number, to: [number, number] = [0, -1]): Spot => {
  const f = rock(m).big,
    p = toWorld(f, x, y, z);
  return { x: p[0], y: p[1], z: p[2], yaw: Math.atan2(f.tx * to[0] - f.nx * to[1], f.tz * to[0] - f.nz * to[1]) };
};
const pad = (m: Run, i: number, to: [number, number], dx = 0, dz = 0) => inn(m, pads[i].x + dx, pads[i].y, pads[i].z + dz, to);
/** The den in its own frame: x along the cliff, z out of the rock, the origin at the door. */
function den(m: Run) {
  const h = rock(m),
    s = h.spots[h.caves.filter((c) => c.room !== undefined).findIndex((c) => c.room === DEN)],
    c = h.caves.find((q) => q.room === DEN)!,
    nx = h.path.a('nx', c.u),
    nz = h.path.a('nz', c.u);
  return { at: (x: number, z: number, y = 0) => V(s.ox + nz * x + nx * z, s.y + y, s.oz - nx * x + nz * z), out: Math.atan2(nx, nz) };
}

const say = (m: Run, l: Said) => m.say(l[0], l[1], l[2], secs(l));
/** Lines that play while the action goes on. */
type Nudge = [who: string, en: string, fa?: string];
const chat = (m: Run, ...l: Said[]) => {
  for (const q of l) void m.g.ui.say(q[0], q[1], q[2], secs(q));
};
const goal = (m: Run, k: keyof typeof GOAL, o: Parameters<Run['goal']>[2] = {}) => m.goal(...(GOAL[k] as [Pair, Pair]), { way: false, ...o });
const lose = (m: Run, [why, tip]: [Pair, Pair]) => m.fail(why, tip);
const beat = (l: Said, cam?: Parameters<Run['scene']>[0][number]['cam'], slow = false) => ({ who: l[0], text: l[1], dari: l[2], secs: secs(l, slow), cam });

/** On the rope the common guide is silent, as the climbing moves him: after 35 seconds without getting nearer his friend helps from here. */
function stuck(m: Run, at: () => V3, l: Said) {
  let best = 1e9,
    t = 0;
  m.each((dt) => {
    const d = at().distanceTo(m.g.player.position);
    if (d < best - 1.5 || (m.g.input as { use?: string }).use === 'hands') {
      best = Math.min(best, d);
      t = 0;
    } else if ((t += dt) > 35) {
      t = 0;
      best = d;
      m.remark([...l]);
    }
  });
}
/** A mark that goes ahead through the rock, from corner to corner, and ends at the place itself; and how many whole metres of the way are left. */
function ahead(m: Run, end: V3): { pos: () => V3; left: () => number } {
  const f = rock(m).big,
    way = ROUTE.map(([x, y, z]) => V(...toWorld(f, x, y, z)));
  const gap = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 2.5);
  const near = (p: V3) => way.reduce((b, q, i) => (gap(q, p) < gap(way[b], p) ? i : b), 0);
  const last = near(end),
    marks = way.map((q) => q.clone().setY(q.y + 1.1)),
    line = new THREE.Line3(),
    on = V();
  /* the route goes in and out of the room by the same corner: only one who left his stretch is sent anew */
  const off = (i: number, p: V3) => i > 0 && gap(line.set(way[i - 1], way[i]).closestPointToPoint(p, true, on), p) > 5;
  let i = near(m.g.player.position);
  const pos = () => {
    const p = m.g.player.position;
    if (i < last && off(i, p)) i = Math.min(last, near(p));
    while (i < last && Math.hypot(way[i].x - p.x, way[i].z - p.z) < 2.6 && Math.abs(way[i].y - p.y) < 1.6) i++;
    return i >= last ? end : marks[i];
  };
  const left = () => {
    let l = pos().distanceTo(m.g.player.position);
    for (let k = i; k < last; k++) l += way[k].distanceTo(way[k + 1]);
    return Math.round(l);
  };
  return { pos, left };
}

const line = (m: Run) => (m.data.line ??= new Line(m)) as Line;
const boxes = (m: Run) => (m.data.boxes ??= new Map<string, Charge>()) as Map<string, Charge>;
function box(m: Run, id: string, at: Spot, dead = false, hung = false) {
  const l = boxes(m);
  let c = l.get(id);
  if (!c) {
    line(m);
    c = new Charge(m.g, BOXES[id], at, hung);
    l.set(id, c);
    const k = c;
    m.after(() => k.end());
  }
  if (dead && !c.dead) c.done();
  return c;
}
/** The three boxes of the great niche and the cable that leads to them; those before `n` are dead already. */
function great(m: Run, n: number) {
  box(m, 'first', inn(m, -12.75, pads[14].y, 5.25, [-1, 0]), n > 0);
  box(m, 'second', inn(m, DIG.x + 0.1, DIGY, DIG.z + 0.2, [1, 0]), n > 1);
  box(m, 'third', inn(m, 1.6, TOP, 19.1, [-1, 0]), n > 2);
  if (m.data.cable) return;
  /* along the inner wall of the stairs, at the height of the hand: higher it would hang in front of the camera */ const q = ROUTE.filter(
      (p, i) => !i || Math.hypot(p[0] - ROUTE[i - 1][0], p[1] - ROUTE[i - 1][1], p[2] - ROUTE[i - 1][2]) > 0.01,
    ),
    way: V3[] = [];
  const side = (i: number) => {
    const a = q[i],
      b = q[i + 1],
      l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return [(b[2] - a[2]) / l, -(b[0] - a[0]) / l];
  };
  /* over the floor where the rock opens into a room */ const open = ([x, y]: number[]) => (x < -19 && y > DIGY - 0.1) || y > TOP - 0.1;
  for (let i = 1; i < q.length - 2; i++) {
    const s = side(i - 1),
      t = side(Math.min(i, q.length - 2)),
      same = s[0] * t[0] + s[1] * t[1] > 0.5,
      x = same ? s[0] : s[0] + t[0],
      z = same ? s[1] : s[1] + t[1];
    const p = toWorld(rock(m).big, q[i][0] - x * 1.02, q[i][1] + (open(q[i]) ? 0.05 : 1.25), q[i][2] - z * 1.02);
    way.push(V(...p));
  }
  const o = (m.data.cable = cable(m.g, way));
  m.after(() => {
    o.removeFromParent();
    o.traverse((r) => {
      if ((r as THREE.Mesh).isMesh) (r as THREE.Mesh).geometry.dispose();
    });
  });
}
const guards = (m: Run) => {
  const w = new Watch(m, { hold: LABEL.hold, heard: LABEL.heard, caught: () => lose(m, LOST.seen), held: (q) => void held(m, w, q) });
  return w;
};
/** From behind, an arm round his neck, and he is let down without a sound. Where there is no room for that, the screen goes dark for a moment and he sits against the wall. */
async function held(m: Run, w: Watch, q: Watchman) {
  const g = m.g,
    P = g.player;
  w.quiet = true;
  g.audio.play('cloth', { vol: 0.9 });
  q.free();
  const told = () => {
    w.quiet = false;
    if (!m.data.told) {
      m.data.told = 1;
      chat(m, STAIRS.held);
    }
  };
  if (await m.guard((P as unknown as Hero).takeDown(q.n))) return told();
  P.setControl(false);
  await m.guard(g.ui.fade(1, 0.35));
  g.audio.play('grunt', { vol: 0.35, rate: 0.85 });
  const p = q.n.position,
    y = q.n.yaw;
  q.sleep(m.data.nook?.(p) ?? { x: p.x, y: p.y, z: p.z, yaw: y, wait: 0 });
  await m.wait(0.7);
  P.setControl(true);
  await m.guard(g.ui.fade(0, 0.5));
  told();
}
const latif = (m: Run, at: Spot) => {
  const n = m.people.get('latif') ?? m.person('latif', MATE.model, L, at, { look: MATE.look });
  n.position.set(at.x, at.y, at.z);
  n.yaw = at.yaw;
  if (m.data.lit !== n) {
    m.data.lit = n;
    lantern(m, n);
  }
  return n;
};
/** The light of his lantern on both faces while they talk. */
async function lit(m: Run, n: Npc, f: () => Promise<void>, k = 0.3) {
  const H = m.g.heritage,
    l = H.lantern(true),
    end = () => {
      if (l) H.lantern(false);
    };
  if (l) {
    l.k = k;
    const P = m.g.player.position;
    l.pos.set(
      (n.position.x * 3 + P.x * 2) / 5 + (P.z - n.position.z) * 0.45,
      n.position.y + 1.25,
      (n.position.z * 3 + P.z * 2) / 5 - (P.x - n.position.x) * 0.45,
    );
  }
  m.after(end, true);
  await f();
  end();
}
/** Light for people in the dark rock, through this step: his hands and the scenes on a box have a light of their own. */
function glow(m: Run, k: number, at: () => V3) {
  const g = m.g;
  let l: { pos: V3; k: number } | null = null;
  m.each(() => {
    if (g.input.use === 'hands' || m.data.shown) {
      l = null;
      return;
    }
    l ??= g.heritage.lantern(true);
    if (l) {
      l.k = k;
      l.pos.copy(at());
    }
  });
  m.after(() => g.heritage.lantern(false), true);
}
/** What the lamps on the walls throw back: from above, on the side of the camera. */
function inside(m: Run) {
  const g = m.g,
    p = V();
  glow(m, 0.4, () =>
    p
      .copy(g.camera.position)
      .sub(g.player.position)
      .setY(0)
      .setLength(1.6)
      .add(g.player.position)
      .setY(g.player.position.y + 2),
  );
}
const front = (m: Run, d: number, s: number, yaw = 0): Spot => {
  const b = spot(m.g, 'big_base'),
    x = b.x + Math.sin(b.yaw) * d + Math.cos(b.yaw) * s,
    z = b.z + Math.cos(b.yaw) * d - Math.sin(b.yaw) * s;
  return { x, z, y: m.g.world.floorAt(x, z, b.y + 1), yaw: b.yaw + yaw };
};
const drop = (m: Run, id: string) => {
  m.people.get(id)?.remove();
  m.people.delete(id);
};
const words = (id: string): Work['words'] => ({ ...WORK, goal: WORK.goal(BOXES[id].lid) });

/** What the numbers and the lamp mean, shown on the box itself before he touches it. */
async function rules(m: Run, c: Charge, says: readonly Said[], view: ('lid' | 'cords' | 'lamp')[]) {
  const at = (a: [number, number, number], b: [number, number, number], fov: number) => {
    const p = c.spot(...a),
      q = c.spot(...b);
    return { from: [p.x, p.y, p.z] as [number, number, number], look: [q.x, q.y, q.z] as [number, number, number], fov, dur: 9, ease: 'linear' as const };
  };
  const cam = {
      lid: at([0.5, 0.85, 1.05], [0.3, 0.25, 0], 46),
      cords: at([0.02, 1.02, 0.5], [-0.03, 0.42, 0.03], 44),
      lamp: at([0.5, 0.95, 0.55], [0.2, 0.45, -0.1], 42),
    },
    P = m.g.player,
    k = c.spot(-0.75, 0, 0.75);
  P.teleport(k.x, k.z, c.at.yaw + Math.PI - 0.6, c.at.y);
  const H = m.g.heritage;
  m.data.shown = 1;
  const l = H.lantern(true),
    end = () => {
      m.data.shown = 0;
      if (l) H.lantern(false);
    };
  if (l) {
    l.k = 0.4;
    l.pos.copy(c.spot(-0.35, 0.9, 0.7));
  }
  m.after(end, true);
  await m.scene(says.map((q, i) => beat(q, cam[view[i]], true)));
  end();
}

/** Goes to a box, kneels, and stays with it until it is dead. */
async function take(
  m: Run,
  id: string,
  first: readonly Said[],
  after: readonly Said[],
  go: keyof typeof GOAL = id as keyof typeof GOAL,
  kneel: [number, number] = [-0.5, 0.55],
) {
  const g = m.g,
    c = boxes(m).get(id)!,
    P = g.player,
    W = () => m.data.watch as Watch | undefined;
  let told = false,
    use = false;
  const key = 'box-' + id,
    at = V(c.at.x, c.at.y + 0.4, c.at.z);
  m.after(() => g.interact.remove(key), true);
  while (!c.dead) {
    const way = c.at.y > 80 && ahead(m, at),
      help = { nudge: [...NUDGE[id === 'second' || id === 'third' ? 'box' : 'kneel']] as Nudge };
    goal(m, go, way ? { ...help, left: way.left } : help);
    if (way) m.near('metres', way.left, LABEL.next);
    else m.nearTo(at, LABEL.next);
    m.mark('goal', way ? way.pos : at, 'objective', LABEL.next);
    use = false;
    g.interact.add({
      id: key,
      pos: at,
      r: 2.1,
      label: LABEL.box,
      priority: 5,
      enabled: () => P.state === 'foot',
      run: () => {
        use = true;
      },
    });
    if (!told)
      void m
        .until(() => P.position.distanceTo(at) < 5 || use)
        .then(() => {
          if (!told) {
            told = true;
            chat(m, ...first);
          }
        })
        .catch(() => {});
    await m.until(() => use);
    m.nearness.end();
    g.interact.remove(key);
    g.ui.unmark('goal');
    const w = W();
    if (w) w.quiet = true;
    if (!m.data['told-' + id]) {
      m.data['told-' + id] = 1;
      if (id === 'first') await rules(m, c, BOX.rules, ['lid', 'cords', 'cords', 'cords', 'lamp']);
      if (id === 'last') await rules(m, c, BOX.last, ['lid', 'cords', 'cords']);
    }
    await work(m, c, {
      line: line(m),
      words: words(id),
      nudge: [...NUDGE[id === 'last' ? 'three' : 'cords']],
      kneel,
      teach: id === 'first' ? TEACH : undefined,
      learn:
        id === 'first'
          ? (q) => {
              g.ui.hush();
              chat(m, BOX.learn[q]);
            }
          : undefined,
      lies: () => {
        g.ui.hush();
        chat(m, BOX.lies);
      },
      bell: () => {
        g.audio.play('bell', { vol: 0.35, rate: 1.2 });
        lose(m, LOST.bell);
      },
    });
    if (w) w.quiet = false;
  }
  chat(m, ...after);
}

/** The map ends in the rock; the ground on top belongs to the cliff itself. People find it while the mission runs. */
function summit(m: Run) {
  if (m.data.top) return;
  m.data.top = 1;
  const g = m.g,
    W = g.world,
    f = (x: number, z: number, y: number) => {
      if (x < -185 || x > -125 || z > -957 || z < -996 || y < 100) return null;
      const h = g.physics.groundY(x, Math.min(y + 1.4, 140), z, 60);
      return h !== null && h > 100 ? h : null;
    };
  W.floors.push(f);
  m.after(() => {
    const i = W.floors.indexOf(f);
    if (i >= 0) W.floors.splice(i, 1);
  });
}
const up = (m: Run, x: number, z: number, yaw: number): Spot => ({ x, z, yaw, y: m.g.world.floorAt(x, z) });
const ledge = (m: Run): Spot => ({ x: SHELF.x, z: SHELF.z, yaw: -Math.PI / 2, y: m.g.physics.groundY(SHELF.x, 74, SHELF.z, 14) ?? 67 });
/** An iron stake in the rock with the rope round it. */
async function edge(m: Run) {
  summit(m);
  await m.until(() => m.g.physics.groundY(LIP.x, 140, -967, 60) !== null);
  if (m.data.face) return;
  const g = m.g,
    s = up(m, LIP.x - 0.4, -967.6, 0),
    o = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.95, 8), mats().iron, 0, 0.32, 0, o).rotation.x = 0.24;
  const coil: V3[] = [];
  for (let i = 0; i <= 90; i++) {
    const a = i * 0.42;
    coil.push(V(0.7 + Math.cos(a) * (0.26 + (i % 7) * 0.006), 0.03 + (i / 90) * 0.1, 0.5 + Math.sin(a) * 0.26));
  }
  mesh(tube(coil, 0.014, 5), mats().red, 0, 0, 0, o);
  o.position.set(s.x, s.y, s.z);
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => {
    o.removeFromParent();
    o.children.forEach((q) => (q as THREE.Mesh).geometry.dispose());
  });
  const f = (m.data.face = await face(m, { x0: -174, x1: -138, y0: 60, y1: 114.5, z: -905 }, HOLDS, DARK));
  m.data.stake = V(s.x, s.y + 0.5, s.z);
  const low = up(m, FEET.x, FEET.z, Math.PI);
  m.data.torch = new Torch(m, f.wall, V(low.x, low.y + 1.3, low.z));
  for (const [i, dx, dz, y] of [
    [0, 0, 0, 2.6],
    [1, 1.5, 0.7, -2],
  ] as const)
    m.person('foot' + i, i ? 'looter_a' : 'looter_b', 'Guard', up(m, FEET.x + dx, FEET.z + dz, y), { look: 50 + i, anim: 'sit_ground' });
  const w = f.wall.at(HUNG.x - 0.54, HUNG.y + 0.34, 0.3, V());
  box(m, 'fourth', { x: w.x, y: w.y, z: w.z, yaw: 0 }, false, true);
  box(m, 'fifth', { ...ledge(m), x: SHELF.x + 0.35 }, false);
}
/** On top of the small niche's rock, with everything on and under it. */
async function atop(m: Run) {
  summit(m);
  await m.until(() => m.g.physics.groundY(LIP.x, 140, -967, 60) !== null);
  if (m.dist(up(m, LIP.x, -967, 0)) > 8) m.put(up(m, LIP.x - 1.6, -967.2, 1.4));
  await edge(m);
}
/** On the rope: at the edge, or after a checkpoint where the hanging box is. */
async function tie(m: Run, low = false): Promise<Abseil> {
  const g = m.g,
    P = g.player;
  if (m.data.ab) return m.data.ab;
  latif(m, up(m, LIP.x + 1.5, -965, 0.1));
  P.setControl(false);
  const a: Abseil = (m.data.ab = low
    ? new Abseil(m, m.data.face.wall, LIP.x, LIP.y, m.data.stake, Math.hypot(HUNG.x - LIP.x, LIP.y - HUNG.y), HUNG.x)
    : new Abseil(m, m.data.face.wall, LIP.x, LIP.y, m.data.stake, 1.6));
  P.camera.release();
  P.camera.yaw = Math.PI + 1;
  P.camera.pitch = -0.5;
  await m.wait(0.3);
  void g.ui.fade(0, 0.6);
  g.audio.music('tense');
  return a;
}
const hands = (m: Run): Way => ({
  hands: HANDS,
  loss: m.tries > 1 ? 0.009 : 0.013,
  rope: LONG,
  slip: () => chat(m, ROPE.slip),
  crack: () => {
    m.warn([...ROPE.still]);
    chat(m, ROPE.stone);
  },
  seen: () => lose(m, LOST.rock),
  lost: () => lose(m, LOST.hands),
  done: () => false,
});
/** His feet on the ledge, beside the box. */
function land(m: Run) {
  const S = ledge(m),
    x = SHELF.x - 0.75;
  m.g.player.teleport(x, SHELF.z, Math.PI / 2, m.g.physics.groundY(x, S.y + 2.5, SHELF.z, 6) ?? S.y);
}
const marks = once(
  () =>
    new THREE.MeshStandardMaterial({
      roughness: 0.95,
      map: canvasTex(512, 320, (x) => {
        x.fillStyle = '#8d8170';
        x.fillRect(0, 0, 512, 320);
        for (let i = 0; i < 500; i++) {
          const r = Math.random;
          x.fillStyle = `rgba(${r() > 0.5 ? '60,50,38' : '190,178,156'},${r() * 0.13})`;
          x.beginPath();
          x.ellipse(r() * 512, r() * 320, 2 + r() * 22, 2 + r() * 9, r() * 3, 0, 7);
          x.fill();
        }
        x.strokeStyle = '#d6d0c0';
        x.lineCap = 'round';
        /* a palm pressed on the stone: length and lean of each finger, the thumb first */ const hand = (a: number, b: number, k: number) => {
          x.fillStyle = x.strokeStyle;
          x.beginPath();
          x.moveTo(a - 27 * k, b - 20 * k);
          x.quadraticCurveTo(a, b - 34 * k, a + 27 * k, b - 16 * k);
          x.quadraticCurveTo(a + 30 * k, b + 22 * k, a + 14 * k, b + 36 * k);
          x.quadraticCurveTo(a - 6 * k, b + 42 * k, a - 20 * k, b + 30 * k);
          x.quadraticCurveTo(a - 32 * k, b + 6 * k, a - 27 * k, b - 20 * k);
          x.fill();
          for (const [px, py, t, l, w] of [
            [-22, 14, -2.5, 40, 15],
            [-21, -24, -1.78, 40, 13],
            [-7, -30, -1.6, 48, 13.5],
            [8, -28, -1.45, 43, 13],
            [21, -20, -1.2, 32, 11],
          ]) {
            x.lineWidth = w * k;
            x.beginPath();
            x.moveTo(a + px * k, b + py * k);
            x.lineTo(a + (px + Math.cos(t) * l) * k, b + (py + Math.sin(t) * l) * k);
            x.stroke();
          }
        };
        hand(90, 130, 0.8);
        hand(216, 136, 0.82);
        hand(384, 142, 1.3);
        x.fillStyle = 'rgba(244,240,228,.86)';
        x.font = '700 62px Kufi, sans-serif';
        x.textAlign = 'center';
        x.fillText('۵۵ + ۳۸', 190, 282);
      }),
    }),
);

const cliff: TaleMission = {
  tale: 'sangar',
  id: 's09_cliff',
  title: TITLE[0],
  dari: TITLE[1],
  sub: SUB,
  why: WHY,
  at: 'big_base',
  hour: 1,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  sky: { season: 'autumn', weather: 'clear' },
  city: 'bamyan',
  order: 9,
  needs: ['s08_dust'],
  hint: HINT,
  heroes: ['jan'],
  keys: [
    [['C'], 'Crouch'],
    [['E'], 'Hold a man quietly, work on a box'],
    [['A', 'D'], 'Choose a cord'],
    [['S'], 'Step back from a box'],
  ],
  warm: () => [...samples(), ...ropeSamples(), new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), marks())],
  steps: [
    {
      id: 'foot',
      back: (m) => {
        m.put('big_base');
        great(m, 0);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = latif(m, front(m, 1.9, 0.5, Math.PI));
        looks(m, n);
        turn(m, n.position);
        g.audio.music('tense');
        const c = two(
            m,
            () => P.position,
            () => n.position,
          ),
          b = spot(g, 'big_base'),
          far = (d: number, s: number, y: number): [number, number, number] => {
            const p = front(m, -d, s);
            return [p.x, Math.max(b.y + y, g.world.heightAt(p.x, p.z) + 3), p.z];
          };
        await lit(m, n, () =>
          m.scene([
            beat(FOOT[0], {
              from: far(74, -24, 9),
              to: far(62, -16, 8),
              look: [b.x, b.y + 21, b.z],
              lookTo: [b.x, b.y + 25, b.z],
              fov: 52,
              dur: 7,
              ease: 'linear',
            }),
            beat(FOOT[1], c.a),
            beat(FOOT[2], c.both),
          ]),
        );
        await m.reach(...GOAL.stairs, 'big_stairs', { r: 3, foot: true, beam: false, label: LABEL.stairs, way: false, nudge: [...NUDGE.stairs] });
        n.faceTo(null);
      },
    },
    {
      id: 'stairs',
      back: (m) => {
        great(m, 0);
        if (m.dist('big_stairs') > 6) m.put('big_stairs');
      },
      enter: async (m) => {
        inside(m);
        const g = m.g,
          w = (m.data.watch = guards(m)),
          E: [number, number] = [1, 0],
          O: [number, number] = [-1, 0],
          st = (s: Spot, wait: number): Stand => ({ ...s, wait });
        g.audio.music('tense');
        w.add('one', [st(pad(m, 1, E, 0.35), 8), st(pad(m, 2, [0, 1], 0, 0.35), 9)], 0);
        w.add('two', [st(pad(m, 6, [-0.75, -0.66], 0.62, 0.62), 0)], 1, true);
        chat(m, STAIRS.first);
        /* never on the steps: on the nearest landing, in its corner */ m.data.nook = (p: V3) => {
          const q = [pad(m, 1, E, 0.62, -0.5), pad(m, 2, E, 0.62, 0.62), pad(m, 3, O, -0.62, 0.62)].sort(
            (c, d) => vec(c).distanceTo(p) - vec(d).distanceTo(p),
          )[0];
          return { ...q, yaw: q.yaw + Math.PI, wait: 0 };
        };
        const end = pad(m, 12, O),
          y0 = g.player.position.y,
          way = ahead(m, vec(end));
        goal(m, 'climb', { left: way.left, nudge: [...NUDGE.climb] });
        m.near('metres', way.left, LABEL.up);
        m.mark('goal', way.pos, 'objective', LABEL.up);
        m.teach('creep', TEACH.creep, { done: () => g.player.crouching });
        let said = 0;
        await m.until(() => {
          const P = g.player.position;
          if (said === 0 && P.y > y0 + 2.5) {
            said = 1;
            chat(m, STAIRS.cable);
          }
          if (said === 1 && P.distanceTo(w.men[1].n.position) < 4) {
            said = 2;
            chat(m, STAIRS.asleep);
          }
          return Math.hypot(P.x - end.x, P.z - end.z) < 2.6 && Math.abs(P.y - end.y) < 1.5;
        });
      },
    },
    {
      id: 'gallery',
      back: (m) => {
        great(m, 0);
        const s = pad(m, 11, [0, 1]);
        if (m.dist(s) > 6) m.put(s);
      },
      enter: async (m) => {
        inside(m);
        const g = m.g,
          w = (m.data.watch = guards(m)),
          out: [number, number] = [0, -1];
        for (const id of ['one', 'two']) drop(m, id);
        /* he looks out at a slant: straight out there is no room behind him for the hold */ const slant: [number, number] = [-0.5, -0.87];
        w.add(
          'three',
          [
            { ...inn(m, 4.6, GAL, 16, slant), wait: 7 },
            { ...inn(m, -4.6, GAL, 16, slant), wait: 7 },
          ],
          2,
        );
        m.data.nook = (p: V3) => {
          const s = inn(m, 0, GAL, 17.35, out),
            f = rock(m).big,
            x = (p.x - f.ox) * f.tx + (p.z - f.oz) * f.tz,
            q = inn(m, x, GAL, 17.35, out);
          return { ...q, yaw: s.yaw, wait: 0 };
        };
        chat(m, STAIRS.third);
        const c = boxes(m).get('first')!,
          way = ahead(m, V(c.at.x, c.at.y + 0.5, c.at.z));
        goal(m, 'gallery', { left: way.left, nudge: [...NUDGE.gallery] });
        m.near('metres', way.left, LABEL.next);
        m.mark('goal', way.pos, 'objective', LABEL.next);
        await m.until(() => g.player.position.distanceTo(c.root.position) < 3.2);
      },
    },
    {
      id: 'first',
      back: (m) => {
        great(m, 0);
        const s = pad(m, 14, [1, 0]);
        if (m.dist(s) > 6) m.put(s);
      },
      enter: async (m) => {
        drop(m, 'three');
        m.data.watch = undefined;
        inside(m);
        await take(m, 'first', [], BOX.firstDone);
      },
    },
    {
      id: 'second',
      back: (m) => {
        great(m, 1);
        const s = pad(m, 15, [-1, 0]);
        if (m.dist(s) > 9) m.put(s);
      },
      enter: (m) => {
        inside(m);
        return take(m, 'second', BOX.second, BOX.secondDone);
      },
    },
    {
      id: 'third',
      back: (m) => {
        great(m, 2);
        if (m.dist('dig_site') > 9) m.put('dig_site');
      },
      enter: async (m) => {
        const g = m.g;
        inside(m);
        await take(m, 'third', BOX.third, []);
        const P = g.player;
        await m.wait(0.4);
        const a = inn(m, 0.4, TOP, 16.6, [0, -1]);
        P.teleport(a.x, a.z, a.yaw, a.y);
        const q = (x: number, y: number, z: number): [number, number, number] => {
          const s = inn(m, x, TOP + y, z);
          return [s.x, s.y, s.z];
        };
        await m.scene([
          beat(HEAD[0], { from: q(1.3, 1.6, 15.1), to: q(1.1, 1.58, 15), look: q(0.35, 1.45, 16.6), fov: 38, dur: 6, ease: 'linear' }),
          beat(HEAD[1], { from: q(-1.6, 2, 19.6), to: q(-1.2, 1.95, 19.3), look: q(2.5, 1, 4), fov: 58, dur: 6, ease: 'linear' }),
          beat(HEAD[2], { from: q(1.3, 1.6, 15.1), to: q(1.2, 1.6, 15.1), look: q(0.35, 1.45, 16.6), fov: 36, dur: 6, ease: 'linear' }),
        ]);
        await m.guard(g.ui.fade(1, 0.6));
        drop(m, 'latif');
      },
    },
    {
      id: 'edge',
      back: atop,
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        await atop(m);
        const n = latif(m, up(m, LIP.x + 0.6, -967, -1.6));
        looks(m, n);
        turn(m, n.position);
        void g.ui.fade(0, 0.8);
        const c = two(
          m,
          () => P.position,
          () => n.position,
        );
        await lit(m, n, () =>
          m.scene([
            beat(TOPTALK[0], { from: [LIP.x + 30, 96, -912], to: [LIP.x + 24, 99, -916], look: [LIP.x - 2, 101, -958], fov: 48, dur: 6, ease: 'linear' }),
            ...TOPTALK.slice(1).map((l, i) => beat(l, [c.b, c.a, c.b][i])),
          ]),
        );
        n.faceTo(null);
        const lip = () => V(LIP.x, g.world.floorAt(LIP.x, -964.6), -964.6);
        await m.use(...GOAL.rope, lip, LABEL.rope, 2.2, lip, { name: LABEL.edge, way: false, nudge: [...NUDGE.rope] });
        await m.guard(g.ui.fade(1, 0.4));
      },
    },
    {
      id: 'rope',
      back: atop,
      enter: async (m) => {
        const P = m.g.player,
          t = m.data.torch as Torch,
          c = boxes(m).get('fourth')!,
          a = await tie(m);
        let since = 9;
        m.each((dt) => {
          since += dt;
        });
        stuck(m, () => c.root.position, NUDGE.down);
        while (!c.dead) {
          goal(m, 'down');
          m.mark('goal', () => c.root.position, 'objective', LABEL.next);
          await descend(m, a, m.data.face, t, { ...hands(m), done: () => since > 2 && a.onWall && t.on <= 0 && Math.hypot(a.x - HUNG.x, a.y - HUNG.y) < 0.6 });
          if (m.over) return;
          m.g.ui.unmark('goal');
          let reach: V3 | null = null;
          const free = hang(m, a, t, () => reach, HUNG);
          if (!m.data.fourth) {
            m.data.fourth = 1;
            chat(m, ...BOX.fourth);
          }
          await work(m, c, {
            line: line(m),
            words: words('fourth'),
            lies: () => chat(m, BOX.lies),
            bell: () => lose(m, LOST.bell),
            shake: () => 0.2,
            reach: (p) => {
              reach = p;
            },
            eye: { from: [0.3, 1.3, 1.05], look: [0.04, 0.5, 0], fov: 52 },
          });
          free();
          P.setControl(false);
          P.camera.yaw = Math.PI + 1;
          P.camera.pitch = -0.35;
          since = 0;
        }
      },
    },
    {
      id: 'ledge',
      back: async (m) => {
        await atop(m);
        boxes(m).get('fourth')!.done();
      },
      enter: async (m) => {
        const g = m.g,
          a = await tie(m, true),
          e = boxes(m).get('fifth')!,
          S = ledge(m);
        goal(m, 'shelf');
        m.mark('goal', () => e.root.position, 'objective', LABEL.next);
        stuck(m, () => e.root.position, NUDGE.down);
        await descend(m, a, m.data.face, m.data.torch, { ...hands(m), done: () => Math.abs(a.x - S.x) < 2 && a.y < S.y + 1.5 });
        if (m.over) return;
        await m.guard(g.ui.fade(1, 0.45));
        a.end();
        m.data.ab = undefined;
        g.player.setControl(true);
        land(m);
        void g.ui.fade(0, 0.5);
      },
    },
    {
      id: 'fifth',
      back: async (m) => {
        await atop(m);
        boxes(m).get('fourth')!.done();
        land(m);
      },
      enter: async (m) => {
        await take(m, 'fifth', BOX.fifth, []);
        await m.guard(m.g.ui.fade(1, 0.6));
      },
    },
    {
      id: 'needle',
      back: (m) => m.put(up(m, -141, -927, 1.5)),
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        for (const id of ['latif', 'foot0', 'foot1']) drop(m, id);
        if (m.dist(up(m, -141, -927, 0)) > 6) m.put(up(m, -141, -927, 1.5));
        const d = den(m),
          door = d.at(0, 0.6);
        box(m, 'last', { ...d.at(0.15, -4.7), yaw: d.out });
        const w = (m.data.watch = guards(m)),
          st = (x: number, z: number, yaw: number, wait: number): Stand => ({ ...up(m, x, z, yaw), wait });
        w.add('four', [st(-122, -931, 0.3, 5), st(-104, -931, 0.2, 6)], 3);
        m.data.nook = undefined;
        void g.ui.fade(0, 0.8);
        g.audio.music('tense');
        w.quiet = true;
        const p0 = P.position,
          me = m.shot(p0, P.yaw, { az: 0.5, d: 1.8, h: 1.6, look: 1.5, fov: 36 }),
          over = m.shot(p0, P.yaw, { az: 2.7, d: 3.4, h: 2.3, look: 1.4, fov: 46 });
        const H = g.heritage,
          own = H.lantern(true);
        if (own) {
          own.k = 0.2;
          own.pos.set(p0.x + Math.sin(P.yaw + 0.9) * 1.3, p0.y + 1.2, p0.z + Math.cos(P.yaw + 0.9) * 1.3);
        }
        m.after(() => H.lantern(false), true);
        await m.scene([
          beat(CAVE.needle[0], me),
          beat(CAVE.needle[1]),
          beat(CAVE.needle[2], { from: over.from, look: [door.x, door.y + 2, door.z], fov: 34, dur: 9, ease: 'linear' }),
        ]);
        H.lantern(false);
        w.quiet = false;
        goal(m, 'needle', { way: ROUND, nudge: [...NUDGE.cave] });
        m.mark('goal', door, 'place', LABEL.cave);
        let t = 0;
        await m.until((dt) => {
          t += dt;
          const p = P.position,
            l = Math.hypot(door.x - p.x, door.z - p.z),
            a = Math.atan2(door.x - p.x, door.z - p.z) - P.camera.yaw,
            k = Math.max(0, 1 - l / 75) * (0.3 + 0.7 * Math.max(0, Math.cos(a))) + 0.03 * Math.sin(t * 9);
          if (!w.men.some((q) => !q.out && q.sus > 0.06)) g.ui.meter(LABEL.needle, Math.max(0.02, k));
          return l < 2.4;
        });
        g.ui.meter(null);
      },
    },
    {
      id: 'den',
      back: (m) => {
        const d = den(m),
          p = d.at(0, -0.6);
        if (m.dist(() => p) > 5) m.put({ x: p.x, y: p.y, z: p.z, yaw: d.out + Math.PI });
        box(m, 'last', { ...d.at(0.15, -4.7), yaw: d.out });
      },
      enter: async (m) => {
        const g = m.g,
          d = den(m);
        drop(m, 'four');
        m.data.watch = undefined;
        const s = mesh(new THREE.BoxGeometry(0.62, 0.07, 0.4), mats().stone, 0, 0, 0),
          top = mesh(new THREE.PlaneGeometry(0.62, 0.4).rotateX(-Math.PI / 2), marks(), 0, 0.036, 0, s);
        void top;
        const c = boxes(m).get('last')!;
        s.position.copy(c.spot(-0.82, 0.05, 1.3));
        s.rotation.set(0, d.out + 0.25, 0);
        g.scene.add(s);
        g.engine.adopt(s);
        m.after(() => {
          s.removeFromParent();
          s.geometry.dispose();
        });
        const own = lamp(true);
        own.position.copy(c.spot(-0.5, 0, 1.15));
        g.scene.add(own);
        g.engine.adopt(own);
        m.after(() => own.removeFromParent());
        glow(m, 0.4, () => c.spot(-0.4, 0.8, 1.5));
        const from = c.spot(-0.6, 1.2, 2.25),
          look = c.spot(-0.9, 0.05, 1.25);
        await m.scene([beat(CAVE.stone[0], { from: [from.x, from.y, from.z], look: [look.x, look.y, look.z], fov: 40, dur: 9, ease: 'linear' })]);
        await take(m, 'last', [], CAVE.done);
        await m.wait(0.6);
        await m.until(() => !g.ui.talking);
        await m.guard(g.ui.fade(1, 0.6));
      },
    },
    {
      id: 'end',
      back: (m) => {
        m.put(front(m, -52, -9));
        great(m, 3);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          p = front(m, -52, -9);
        great(m, 3);
        m.put(p);
        const n = latif(m, front(m, -52.5, -7.6)) as Npc;
        g.audio.music('explore');
        const lookAt = front(m, 0, 0),
          eye = (d: number, s: number, y: number): [number, number, number] => {
            const q = front(m, -d, s);
            return [q.x, q.y + y, q.z];
          },
          c = two(
            m,
            () => P.position,
            () => n.position,
          );
        void g.ui.fade(0, 0.9);
        await lit(m, n, () =>
          m.scene([
            beat(END[0], { from: eye(60, -11, 1.9), to: eye(58, -10.4, 1.9), look: [lookAt.x, lookAt.y + 22, lookAt.z], fov: 50, dur: 7, ease: 'linear' }),
            beat(END[1], { from: eye(30, 6, 3), to: eye(24, 5, 4), look: [lookAt.x, lookAt.y + 40, lookAt.z], fov: 46, dur: 7, ease: 'linear' }),
            beat(END[2], c.b),
            beat(END[3], c.a),
            { secs: 0.8 },
          ]),
        );
        m.facts = [
          [FACTS.boxes, num(6)],
          [FACTS.shots, num(0)],
          [FACTS.lamps, num(6)],
        ];
      },
    },
  ],
};
export default cliff;
