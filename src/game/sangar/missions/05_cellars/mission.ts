import * as THREE from 'three';
import { digits, num, took, type Pair } from '../../../../core/read';
import type { CameraShot, Npc, NpcModel } from '../../../../core/types';
import { digs, shovel } from '../../../chapter2/snow';
import { onRoad, sack, type Spot } from '../../../kit';
import { Hands } from '../../../life/hands';
import { heap, Puffs, share } from '../../../life/things';
import type { Rig } from '../../../../actors/rig';
import { rank } from '../../../../actors/people';
import type { Beat, Run, Said } from '../../../run';
import { two } from '../../../story';
import type { TaleMission } from '../../info';
import { between, Cellars, DEEP, materials, SEVEN, tuber, tuberM, type Plan, type Way } from '../../pieces/cellar';
import { dig, Ears, Face, mound, thunder, type Cover } from '../../pieces/dig';
import { COUNT, K, MATE, THEM, type Line } from '../../words';
import { chart, Gauge } from './screen';
import { Balance, crate, full, place, platform, shed, shelf } from './things';
import {
  BAKER,
  CELLAR,
  CHART,
  digTo,
  DO,
  DRIVER,
  END,
  FACTS,
  FIGHT,
  fill,
  FIRST,
  GOAL,
  H,
  HINT,
  KNOCK,
  lampsLeft,
  LOST,
  MAP,
  menLeft,
  NAMES,
  NIGHT,
  SACKS,
  SAFE,
  SATTAR,
  SECOND,
  TAX,
  TEACH,
  TITLE,
  WALL,
  WHY,
  YUSUF,
  type Pick,
} from './words';
type V3 = THREE.Vector3;
type P3 = [a: number, b: number, up: number];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
interface Keep {
  first?: 'wet' | 'tin';
  second?: 'post' | 'road';
  heard?: number;
  t0?: number;
}
const keep = (m: Run) => (m.data.keep ??= {}) as Keep,
  first = (m: Run) => (keep(m).first ??= 'wet'),
  second = (m: Run) => (keep(m).second ??= 'post');
const cell = (m: Run) => (m.data.cell ??= new Cellars(m)) as Cellars;
/** Who leads and who goes with him, put into a line. */
const pair = (m: Run) =>
  m.data.hero === 'latif'
    ? { me: NAMES.latif, mate: NAMES.jan, model: 'hero' as NpcModel, look: 0 }
    : { me: NAMES.jan, mate: NAMES.latif, model: MATE.model as NpcModel, look: MATE.look };
const named = (m: Run, s: string) => {
  const p = pair(m);
  return s.replaceAll('{hero-dari}', p.me[1]).replaceAll('{mate-dari}', p.mate[1]).replaceAll('{hero}', p.me[0]).replaceAll('{mate}', p.mate[0]);
};
const chat = (m: Run, l: Line): Said => [named(m, l[0]), named(m, l[1]), named(m, l[2])];
const say = (m: Run, l: Line, o: Beat = {}): Beat => {
  const [who, text, dari] = chat(m, l);
  return { who, text, dari, secs: l[3], ...o };
};
const n2 = (n: number): [number, string] => [n, digits(n)];

/** The ways, always bent the same. */
const way = (a: string, b: string): Way => between(SEVEN[a], SEVEN[b], a === 'tea' ? 0 : a === 'hawa' ? 6 : b === 'market' ? 7 : -5);
const plan = (...ids: string[]): Plan => ({ rooms: ids.map((i) => SEVEN[i]), ways: ids.slice(1).map((b, i) => way(ids[i], b)) });
/** What stands or hangs about in one step and goes with it. */
const thing = <T extends THREE.Object3D>(m: Run, o: T, at: { x: number; y: number; z: number; yaw?: number }, turn = 0) => {
  place(m, o, at, turn);
  (m.data.things as (() => void)[]).push(() => o.removeFromParent());
  return o;
};
const lose = (m: Run, f: () => void) => void (m.data.things as (() => void)[]).push(f);
function clear(m: Run) {
  for (const f of ((m.data.things as (() => void)[] | undefined) ?? []).splice(0)) f();
  m.data.things ??= [];
  m.g.player.carry(null);
  m.g.ui.over(null);
  for (const n of m.people.values()) n.remove();
  m.people.clear();
}
/** One picture of the mission: built behind the black, or by the checkpoint when play goes on here. `title`: how much later it is. */
async function stage(m: Run, id: string, make: () => Promise<void> | void, title?: Pair) {
  const g = m.g;
  if (m.data.stage === id) return;
  const go = !!m.data.stage;
  if (go) {
    g.player.setControl(false);
    await m.guard(g.ui.fade(1, 0.6));
    let t = 0;
    await m.until((dt) => (t += dt) > 2.6 || !g.ui.talking);
    g.ui.hush();
  }
  if (!m.data.stage)
    m.after(() => {
      for (const f of ((m.data.things as (() => void)[] | undefined) ?? []).splice(0)) f();
      g.ui.over(null);
    });
  m.data.stage = id;
  clear(m);
  await m.guard(make());
  if (go) {
    if (title) {
      g.ui.banner(title[0], ['', title[1]]);
      await m.wait(2.6);
    } else await m.wait(0.4);
    g.player.setControl(true);
    void g.ui.fade(0, 0.8);
  }
}
/** Below: the same dim hour whatever the clock says, and only the thunder that the sign knows. */
async function below(m: Run, p: Plan, at: (c: Cellars) => Spot) {
  const g = m.g,
    c = cell(m);
  await c.dig(p);
  c.down(true);
  g.sky.scene({ season: 'autumn', weather: 'fair' });
  g.sky.time = 21;
  m.put(at(c));
  g.audio.music('tense');
  return c;
}
function above(m: Run, hour: number, weather: 'shower' | 'fresh', at: Spot) {
  cell(m).down(false);
  m.g.sky.scene({ season: 'autumn', weather });
  m.g.sky.time = hour;
  m.put(at);
}
const cast = (m: Run, id: string, model: NpcModel, name: string, at: Spot, look = 0, anim?: string) => m.person(id, model, name, at, { look, anim });
const kaka = (m: Run, at: Spot) => cast(m, 'kaka', 'elder_man', K, at);
const mate = (m: Run, at: Spot, anim?: string) => {
  const p = pair(m);
  return cast(m, 'mate', p.model, p.mate[0], at, p.look, anim);
};
const hawa = (m: Run, at: Spot) => cast(m, 'hawa', 'woman_a', H, at, 5);
/** A shot inside a room, in its own metres. */
const shot = (c: Cellars, id: string, a: P3, b: P3, fov = 42, to?: P3): CameraShot => {
  const p = c.at(id, a[0], a[1], a[2]),
    q = c.at(id, b[0], b[1], b[2]),
    t = to ? c.at(id, to[0], to[1], to[2]) : p.clone().lerp(q, 0.06);
  return { from: [p.x, p.y, p.z], to: [t.x, t.y, t.z], look: [q.x, q.y, q.z], fov, dur: 6, ease: 'linear' };
};
/** Something in his arms that goes with the picture. */
const hold = <T extends THREE.Object3D>(m: Run, o: T) => {
  m.g.player.carry(o);
  lose(m, () => o.removeFromParent());
  return o;
};
/** He puts down what he carries: his hands go with it to its place. */
async function lay(m: Run, o: THREE.Object3D, to: { x: number; y: number; z: number; yaw: number }, sound: string, tilt = 0) {
  const P = m.g.player,
    g = m.g;
  P.setControl(false);
  P.carry(null);
  const a = o.position.clone(),
    q = o.quaternion.clone(),
    b = V(to.x, to.y, to.z),
    turn = Math.round((P.yaw - to.yaw) / Math.PI) * Math.PI,
    e = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, to.yaw + (tilt ? 0 : turn), 0, 'YXZ'));
  let t = 0;
  await m.until((dt) => {
    t += dt / 0.8;
    const k = Math.min(1, t),
      s = k * k * (3 - 2 * k);
    o.position.lerpVectors(a, b, s);
    o.position.y += 0.12 * Math.sin(k * Math.PI) * (b.y > a.y ? 1 : 0);
    o.quaternion.slerpQuaternions(q, e, s);
    return k >= 1;
  });
  g.audio.play(sound, { pos: o.position });
  await m.wait(0.55);
  P.setControl(true);
}

const wall = (m: Run) => m.data.face as Face;
/** Earth that closes a way, `s` metres from its start (or from its end). */
async function close(m: Run, id: string, s: number, depth: number, blows: number) {
  const c = cell(m),
    M = await m.guard(materials(m.g)),
    f = new Face(m, c, c.on(id, s), depth, blows, M.earth);
  m.data.face = f;
  lose(m, () => f.remove());
  return f;
}
/** The hammer of the tinsmith, heard through the earth. */
const hammer = (m: Run, at: V3): Cover => ({
  id: 'hammer',
  now: SAFE.hammer,
  round: 19,
  spans: [[2.5, 8.5]],
  start: (secs) => {
    for (let t = 0; t < secs - 1; t += 2.9) window.setTimeout(() => m.over || m.g.audio.play('hammer', { pos: at, vol: 1 }), t * 1000);
  },
});
/** A truck on the road above: it comes, shakes the earth and goes. */
const truck = (m: Run): Cover => ({
  id: 'truck',
  now: SAFE.truck,
  round: 21,
  spans: [[1, 7]],
  start: (secs) => {
    const a = m.g.audio,
      h = a.loop('eng_diesel_1on', { vol: 0 });
    let t = 0;
    const f = (dt: number) => {
      t += dt;
      const k = Math.sin(Math.min(1, t / secs) * Math.PI);
      h.set({ vol: 0.75 * k, rate: 0.62 + 0.1 * k });
    };
    m.each(f);
    const end = () => h.stop(0.3);
    m.after(end, true);
    window.setTimeout(end, secs * 1000);
  },
});
/** The guard above: his boots come, stop, and go on. Earth trickles from the roof where he walks. */
function boots(m: Run, ears: Ears, F: Face) {
  const g = m.g,
    dust = new Puffs(6, 0xa8906e, 0.5, -1.4, 1, 0.35),
    at = V();
  g.scene.add(dust.o);
  g.engine.adopt(dust.o);
  lose(m, () => dust.o.removeFromParent());
  let t = 0,
    n = 0;
  m.each((dt) => {
    t += dt;
    const u = t % 18,
      near = u > 7 && u < 13.6,
      walks = (u > 4.5 && u < 7.6) || (u > 13 && u < 16.5);
    ears.above = near;
    ears.rest = (13.6 - u) / 6.6;
    const s = u < 9 ? 7.6 - u : u - 13;
    F.point(0, 2.05, F.front - 0.6 - (walks ? s * 1.7 : 0), at);
    dust.o.position.copy(at);
    dust.update(dt, walks);
    if (walks && (n -= dt) <= 0) {
      n = 0.52;
      g.audio.play('step_wood', { pos: at, vol: 0.9, rate: 0.72 });
    }
  });
}

/** Digs with the sign until the way is open. Whoever is with him works only while it is safe, too. */
async function tunnel(
  m: Run,
  o: {
    goal: readonly [Pair, Pair];
    covers: Cover[];
    nudge: Line;
    free?: boolean;
    pace?: number;
    above?: boolean;
    held?: () => boolean;
    blow?: () => void;
    helper?: Npc;
    by?: Line;
  },
) {
  const g = m.g,
    F = wall(m),
    ears = (m.data.ears = new Ears(m, o.covers, 2.5));
  lose(m, () => ears.remove());
  m.tip = LOST.heard[1];
  ears.most = m.tries > 1 ? 5 : 3;
  let blows = 0,
    said = 0,
    luck = 0;
  if (o.above) boots(m, ears, F);
  const show = () => {
    m.goal(...o.goal, { left: () => Math.ceil(F.blows * (1 - F.done)), nudge: chat(m, o.nudge) });
    m.mark('goal', () => F.point(0, 1.2, F.front), 'objective', DO.earth);
  };
  show();
  m.near('blows', () => F.blows * (1 - F.done), undefined, F.blows);
  m.data.show = show;
  m.teach('dig05', TEACH.dig, { when: () => flat(g.player.position, F.at) < 4, done: () => blows > 1 });
  let end: (() => void) | null = null,
    was = false;
  if (o.helper) {
    const h = o.helper;
    m.each(() => {
      const go = ears.safe && !F.through;
      if (go === was) return;
      was = go;
      if (go) {
        end ??= digs(m, h, false);
        void h.play('work_dig', { loop: true });
      } else void h.play('crouch_idle', { loop: true });
    });
  }
  let green: boolean | null = null;
  m.each(() => {
    const s = ears.safe;
    if (s === green || (g.ui.talking && !s)) return;
    green = s;
    if (!o.free || said > 2 || blows > 5) return;
    const l = s ? WALL.now : said ? null : WALL.wait;
    if (!l || m.remark(chat(m, l))) said++;
  });
  await dig(m, {
    face: F,
    ears,
    label: DO.dig,
    pace: o.pace,
    held: o.held,
    blow: (safe) => {
      blows++;
      o.blow?.();
      if (o.by && F.done > 0.55) {
        m.remark(chat(m, o.by));
        o.by = undefined;
      }
      if (safe) return;
      keep(m).heard = (keep(m).heard ?? 0) + 1;
      if (ears.heard < ears.most) {
        if (ears.heard === 1) m.remark(chat(m, WALL.stop));
        return;
      }
      if (o.free && luck < 9) {
        luck++;
        ears.heard = 0;
        m.remark(chat(m, WALL.luck));
      } else m.fail(...LOST.heard);
    },
  });
  (end as (() => void) | null)?.();
  if (o.helper) void o.helper.play(null);
  ears.above = false;
  ears.remove();
  g.ui.unmark('goal');
  m.did();
}

/** The map lies over the picture; he takes one of two ways by going to it. */
async function choose<A extends Pick, B extends Pick>(m: Run, room: string, joined: string[], a: A, b: B, open: (s: number) => V3): Promise<A | B> {
  const g = m.g,
    at = (i: number) => open(i ? -1 : 1);
  g.ui.over(chart(g, joined, [a, b]));
  g.player.camera.yaw -= 0.42;
  m.goal(...GOAL.pick, { nudge: chat(m, MAP.nudge) });
  let got: A | B | null = null;
  void room;
  [a, b].forEach((p, i) => {
    const id = 'take' + i,
      pos = at(i),
      n = CELLAR[p].name;
    m.mark(id, pos, 'objective', [`${i + 1}. ${n[0]}`, `${digits(i + 1)}. ${n[1]}`]);
    g.interact.add({
      id,
      pos,
      r: 1.5,
      label: DO.take,
      priority: 5,
      run: () => {
        got = p;
      },
    });
    m.after(() => g.interact.remove(id), true);
  });
  await m.until(() => !!got);
  m.did();
  g.ui.over(null);
  g.audio.play('ui_objective');
  return got!;
}

/** Fills three sacks: half earth, never over the taxman's limit. */
async function sacks(m: Run, bal: Balance, at: V3) {
  const g = m.g,
    P = g.player,
    c = cell(m),
    G = new Gauge(g),
    slow = m.tries > 1 ? 7 : 9.5;
  let n = 0,
    kg = 0,
    on = false,
    busy = false,
    stop: (() => void) | null = null,
    t = 0;
  const goal = () => {
    m.goal(...fill(...n2(n)), { left: () => 3 - n, nudge: chat(m, SACKS.nfill) });
    m.mark('goal', at.clone().add(V(0, 1.1, 0)), 'objective', DO.sack);
  };
  goal();
  m.after(() => stop?.(), true);
  g.interact.add({ id: 'fill', pos: at, r: 2, label: DO.fill, priority: 6, enabled: () => !on && !busy, run: () => start() });
  m.after(() => g.interact.remove('fill'), true);
  const start = () => {
    on = true;
    t = 0;
    P.setControl(false);
    stop = digs(m, P as unknown as { root: THREE.Object3D }, true);
    void P.play('work_dig', { loop: true });
  };
  let loose = false;
  const off = async () => {
    on = false;
    stop?.();
    stop = null;
    void P.play(null);
    P.setControl(true);
    if (kg < 40) return;
    busy = true;
    if (kg > 50) {
      g.audio.play('ui_fail', { vol: 0.5 });
      m.remark(chat(m, SACKS.much));
      await m.wait(1.4);
      g.audio.play('load_down', { pos: at, vol: 0.7 });
      kg = 0;
      await m.wait(0.7);
      busy = false;
      return;
    }
    n++;
    m.did();
    g.audio.play('potatoes', { pos: at });
    if (n === 1) m.remark(chat(m, SACKS.good));
    await m.wait(1.2);
    thing(m, await full(m), c.spot('hawa', 0.2 - n * 0.55, -1.2 - 0.12 * (n % 2), n));
    g.audio.play('sack', { pos: at });
    kg = 0;
    if (n < 3) goal();
    await m.wait(0.5);
    busy = false;
  };
  await m.until((dt) => {
    const held = g.input.down('KeyE');
    if (!held) loose = true;
    else if (n < 3 && !on && !busy && loose && flat(P.position, at) < 1.9) start();
    if (on) {
      loose = false;
      kg = Math.min(90, kg + slow * dt);
      if ((t -= dt) <= 0) {
        t = 1.05;
        g.audio.play('spade', { pos: at, vol: 0.7 });
      }
      if (!held || kg >= 90) void off().catch(() => {});
    }
    bal.set(kg);
    G.set(kg);
    return n === 3 && !busy;
  });
  g.interact.remove('fill');
  g.ui.unmark('goal');
  g.ui.over(null);
}

/** Two men come down to count sacks. Unarmed: from behind in the dark, or with fists. */
async function fight(m: Run) {
  const g = m.g,
    P = g.player,
    c = cell(m),
    pal = m.people.get('mate')!,
    dark = () => [...c.lamps.values()].every((l) => l.room !== 'hawa' || !l.on),
    foot = c.at('hawa', -0.6, 1.2);
  m.tip = LOST.tunnel[1];
  let left = 2,
    clock = 0;
  const lamps = () => {
    m.goal(...lampsLeft(...n2(left)), { left: () => left, nudge: chat(m, FIGHT.nlamp) });
  };
  lamps();
  for (const id of ['hawa0', 'hawa1']) {
    const l = c.lamps.get(id)!;
    m.mark(id, l.pos, 'objective', DO.lamp);
    g.interact.add({
      id,
      pos: V(l.pos.x, DEEP + 1.2, l.pos.z),
      r: 1.9,
      label: DO.out,
      priority: 6,
      enabled: () => l.on,
      run: () => {
        c.light(id, false);
        g.audio.play('cloth', { pos: l.pos });
        g.ui.unmark(id);
        left--;
        if (left) lamps();
        else m.did();
      },
    });
    m.after(() => g.interact.remove(id), true);
  }
  void pal.walkTo(...xz(c.at('hawa', 3.4, 0.2)), { stop: 0.3 });
  await m.until((dt) => (clock += dt) > (m.tries ? 40 : 28) || left === 0);
  await m.wait(1);
  for (const id of ['hawa0', 'hawa1']) g.ui.unmark(id);
  const men = (
    [
      ['one', FIRST, [-1.5, -1.45], 0],
      ['two', SECOND, [1.5, -1.5], 3],
    ] as const
  ).map(([id, name, to, r], i) => ({
    id,
    i,
    to: c.at('hawa', to[0], to[1]),
    n: cast(m, id, rank('raider', r).model, name, c.spot('hawa', -0.6 + 0.4 * i, 1.1 - 0.5 * i, Math.PI), rank('raider', r).look),
  }));
  g.audio.play('door_creak', { pos: foot });
  for (let i = 0; i < 5; i++) window.setTimeout(() => m.over || g.audio.play('step_wood', { pos: foot, vol: 0.8 }), i * 420);
  m.chat([chat(m, dark() ? FIGHT.dark : FIGHT.count)]);
  if (dark()) m.chat([chat(m, FIGHT.count)]);
  const up = () => men.filter((q) => !q.n.down),
    show = () => m.goal(...menLeft(...n2(up().length)), { left: () => up().length, nudge: chat(m, FIGHT.nmen) });
  show();
  m.near('men', () => up().length);
  let hot = false,
    t = 0,
    seen = 0,
    off = false,
    help = 0;
  m.teach('creep05', TEACH.creep, { when: () => !hot, done: () => P.crouching });
  m.teach('hit05', TEACH.hit, { when: () => hot });
  const behind = (n: Npc) => {
    const x = P.position.x - n.position.x,
      z = P.position.z - n.position.z;
    return Math.sin(n.yaw) * x + Math.cos(n.yaw) * z < 0.2;
  };
  const angry = () => {
    if (hot) return;
    hot = true;
    m.tip = LOST.fists[1];
    m.warn(chat(m, FIGHT.who));
    g.audio.music('chase');
    for (const q of up()) q.n.setHostile(true, { damage: m.tries > 1 ? 4 : 7, aggro: 30 });
  };
  for (const q of men) {
    m.mark(q.id, () => q.n.position, 'enemy', DO.man);
    void q.n
      .walkTo(q.to.x, q.to.z, { stop: 0.25 })
      .then(() => {
        if (!m.over && !hot && !q.n.down) {
          q.n.faceTo(c.at('hawa', q.i ? 1.5 : -1.3, -2.6));
        }
      })
      .catch(() => {});
    g.interact.add({
      id: q.id,
      pos: () => q.n.position,
      r: 1.7,
      label: DO.down,
      priority: 7,
      enabled: () => !hot && !q.n.down && behind(q.n),
      run: () => {
        void P.play('punch_r');
        (q.n as unknown as { struck(d: number, p: V3, h: boolean): void }).struck(999, P.position, true);
        g.audio.play('body_fall', { pos: q.n.position });
      },
    });
    m.after(() => g.interact.remove(q.id), true);
  }
  await m.until((dt) => {
    t += dt;
    const live = up();
    if (live.length !== left) {
      left = live.length;
      for (const q of men) if (q.n.down) g.ui.unmark(q.id);
      if (left) show();
    }
    if (!left) return true;
    if (!hot) {
      const near = live.some((q) => {
        const d = flat(q.n.position, P.position),
          front = !behind(q.n),
          far = dark() ? 2.3 : 6;
        return (front && d < (P.crouching ? far * 0.7 : far)) || (!P.crouching && d < 2.6 && (P as unknown as { speed: number }).speed > 2.4);
      });
      seen = near ? seen + dt : Math.max(0, seen - dt);
      if (seen > (m.tries > 1 ? 1.4 : 0.8)) angry();
      if (t > 45 && !off) {
        off = true;
        const q = live[0],
          e = c.at('hawa', 4.2, 0);
        m.warn(chat(m, FIGHT.hole));
        q.n.faceTo(null);
        void q.n
          .walkTo(e.x, e.z, { stop: 0.6 })
          .then((ok) => {
            if (ok && !hot && !q.n.down && !m.over) m.fail(...LOST.tunnel);
          })
          .catch(() => {});
      }
    } else {
      /* his friend takes the other one */ const q =
        live.length > 1 ? live.reduce((a, b) => (flat(a.n.position, P.position) > flat(b.n.position, P.position) ? a : b)) : live[0];
      if (live.length > 1 || help > 14) {
        if (flat(pal.position, q.n.position) > 1.5) {
          if (((t * 2) | 0) % 2 === 0 && !m.data.run) {
            m.data.run = true;
            void pal
              .walkTo(q.n.position.x, q.n.position.z, { run: true, stop: 1.1 })
              .catch(() => {})
              .then(() => (m.data.run = false));
          }
        } else if (help > 5) {
          help = 0;
          void pal.play('punch_r');
          (q.n as unknown as { struck(d: number, p: V3, h: boolean): void }).struck(999, pal.position, true);
        }
      }
      help += dt;
    }
    return false;
  });
  m.did();
  g.audio.music('tense');
}
const xz = (v: { x: number; z: number }): [number, number] => [v.x, v.z];

/** At the side of the street before the tea house, `off` metres from its middle, looking along it. The taxman and his scale stand there, the cart behind him. */
const kerb = (m: Run, x: number, off: number): Spot => {
  const g = m.g,
    r = onRoad(g, x, -202, 5),
    y = Math.sin(r.yaw) < 0 ? r.yaw + Math.PI : r.yaw,
    a = r.x - Math.cos(y) * off,
    b = r.z + Math.sin(y) * off;
  return { x: a, z: b, y: g.world.floorAt(a, b), yaw: y };
};
const ground = (m: Run, [x, z]: readonly [number, number], yaw: number): Spot => ({ x, z, y: m.g.world.floorAt(x, z), yaw });
const MARKET = { x: 523, z: -212 };

const M: TaleMission = {
  id: 's05_cellars',
  ...TITLE,
  why: WHY,
  tale: 'sangar',
  city: 'bamyan',
  order: 5,
  needs: ['s04_road'],
  hint: HINT,
  at: 'teahouse_door',
  hour: 21,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  sky: { season: 'autumn', weather: 'storm' },
  heroes: ['jan', 'latif'],
  keys: [
    [['E'], 'Hold to dig or to fill a sack, press to use', ['Y']],
    [['C'], 'Crouch and walk quietly', ['B']],
    [['Left click'], 'Hit', ['RT']],
    [['Q'], 'Guard, or dodge while moving', ['LB']],
  ],
  warm: () => {
    const pick = heap(tuber(), tuberM(), 0.3, 0.052, 2, [0xb8926a, 0x8d6a49]);
    return [new Balance().o, platform(), shelf(), shed(), crate(), shovel(), sack(), pick];
  },
  steps: [
    {
      id: 'knock',
      back: (m) => stage(m, 'knock', () => tea(m)),
      enter: async (m) => {
        await stage(m, 'knock', () => tea(m));
        const g = m.g,
          c = cell(m),
          P = g.player,
          F = wall(m),
          k = m.people.get('kaka')!,
          T = two(
            m,
            () => P.position,
            () => k.position,
          ),
          at = F.point(0, 1.2, 0.4),
          rap = (n = 3) => {
            for (let i = 0; i < n; i++) window.setTimeout(() => m.over || g.audio.play('knock', { pos: at, vol: 1 }), i * 520);
          };
        keep(m).t0 ??= g.time;
        k.faceTo(P.position);
        await m.scene([
          say(m, KNOCK.rifles, { cam: shot(c, 'tea', [-1.0, 0.4, 1.35], [-2.75, 1.85, 0.45], 46) }),
          say(m, KNOCK.search, { cam: T.b }),
          say(m, KNOCK.hush, { cam: shot(c, 'tea', [1.5, 1.0, 1.55], [3.7, -0.35, 1.3], 44), do: () => rap() }),
          say(m, KNOCK.earth, { cam: T.b, do: () => rap() }),
        ]);
        let t = 3;
        m.each((dt) => {
          if ((t -= dt) < 0) {
            t = 6;
            rap();
          }
        });
        await m.use(...GOAL.knock, at, DO.back, 2.3, F.point(0, 1, -0.6), { name: DO.wall, nudge: chat(m, KNOCK.nudge) });
        t = 1e9;
        rap(2);
        void P.play('point', { upper: true } as never);
        await m.wait(1.6);
        rap();
        await m.wait(1);
        await m.scene([
          say(m, KNOCK.who, { cam: shot(c, 'tea', [1.3, -1.3, 1.5], [4.3, 0.2, 1.2], 42) }),
          say(m, KNOCK.tax, { cam: shot(c, 'tea', [3.6, 1.2, 1.5], [0.8, -0.2, 1.3], 46) }),
          say(m, KNOCK.dig, { cam: shot(c, 'tea', [0.9, 1.0, 1.55], [4.3, -0.1, 1.25], 40) }),
        ]);
      },
    },
    {
      id: 'wall',
      back: (m) => stage(m, 'knock', () => tea(m, true)),
      enter: async (m) => {
        await tunnel(m, { goal: GOAL.wall, covers: [thunder(m.g, SAFE.thunder, 13, [[1, 8]])], nudge: WALL.nudge, free: true, by: WALL.near });
        await m.wait(1.6);
      },
    },
    {
      id: 'map',
      back: (m) => stage(m, 'map', () => three(m)),
      enter: async (m) => {
        await stage(m, 'map', () => three(m));
        const c = cell(m),
          h = m.people.get('hawa')!,
          k = m.people.get('kaka')!,
          T = two(
            m,
            () => k.position,
            () => h.position,
          ),
          S = two(
            m,
            () => m.g.player.position,
            () => h.position,
          );
        await m.scene([say(m, MAP.hello, { cam: T.b }), say(m, MAP.seven, { cam: S.b }), say(m, MAP.day, { cam: S.both }), say(m, MAP.which, { cam: S.b })]);
        keep(m).first = await choose(m, 'hawa', ['tea', 'hawa'], 'wet', 'tin', (s) => c.at('hawa', 3.4, s * 0.95, 1.1));
      },
    },
    {
      id: 'first',
      back: (m) => stage(m, 'first', () => night(m, 'hawa', first(m))),
      enter: async (m) => {
        await stage(m, 'first', () => night(m, 'hawa', first(m)), CHART.three);
        await (first(m) === 'wet' ? wet(m) : tin(m));
      },
    },
    {
      id: 'sacks',
      back: (m) => stage(m, 'sacks', () => store(m)),
      enter: async (m) => {
        await stage(m, 'sacks', () => store(m), CHART.earth);
        const g = m.g,
          P = g.player,
          c = cell(m),
          h = m.people.get('hawa')!,
          k = m.people.get('kaka')!,
          bal = m.data.bal as Balance,
          at = c.at('hawa', 1.2, -0.5, 0.6),
          T = two(
            m,
            () => k.position,
            () => h.position,
          );
        await m.scene([
          say(m, SACKS.heap, { cam: shot(c, 'hawa', [1.5, 0.75, 1.5], [3.2, -1.2, 0.35], 50) }),
          say(m, SACKS.sacks, { cam: T.b }),
          say(m, SACKS.heavy, { cam: shot(c, 'hawa', [0.0, 0.7, 1.5], [1.4, -0.7, 0.95], 46) }),
        ]);
        await sacks(m, bal, at);
        hold(m, sack());
        await m.use(...GOAL.up, c.at('hawa', -0.6, 1.4, 1.3), DO.climb, 2.2, c.at('hawa', -0.6, 1.2, 1), { name: DO.ladder, nudge: chat(m, SACKS.nup) });
        await stage(m, 'street', () => street(m));
        const tax = m.people.get('tax')!,
          o = m.data.plate as THREE.Object3D,
          top = o.position.clone().add(V(0, 0.19, 0)),
          b = hold(m, sack());
        m.chat([chat(m, SACKS.three)]);
        await m.use(...GOAL.scale, o.position.clone().add(V(0, 1, 0)), DO.put, 2.6, o.position, { name: DO.tax, nudge: chat(m, SACKS.nscale) });
        tax.faceTo(P.position);
        await lay(m, b, { x: top.x + Math.sin(o.rotation.y) * 0.1, y: top.y + 0.16, z: top.z + Math.cos(o.rotation.y) * 0.1, yaw: o.rotation.y + 1.4 }, 'sack');
        const nd = o.getObjectByName('needle')!;
        let kg = 0,
          on = 46;
        m.each((dt) => {
          kg += (on - kg) * (1 - Math.exp(-4 * dt));
          nd.rotation.z = Math.PI * 0.75 - (kg / 90) * Math.PI * 1.5;
        });
        await m.wait(0.7);
        const S = two(
          m,
          () => P.position,
          () => tax.position,
        );
        await m.scene([
          say(m, SACKS.put, { cam: S.b }),
          say(m, SACKS.kilos, { cam: m.shot(top, o.rotation.y, { az: 0.35, d: 2.1, h: 1.15, look: 0.75, fov: 40 }) }),
          say(m, SACKS.poor, { cam: S.a }),
          say(m, SACKS.off, { cam: S.b }),
        ]);
        hold(m, b);
        on = 0;
        const cart = m.data.cart as V3;
        await m.use(...GOAL.cart, cart.clone().add(V(0, 0.9, 0)), DO.load, 2.6, cart, { name: DO.cart, nudge: chat(m, SACKS.ncart) });
        await lay(m, b, { x: cart.x, y: cart.y + 1.08, z: cart.z, yaw: 1.5 }, 'sack');
        await m.scene([
          say(m, SACKS.river, {
            cam: two(
              m,
              () => P.position,
              () => m.people.get('hawa')!.position,
            ).b,
          }),
        ]);
      },
    },
    {
      id: 'choose',
      back: (m) => stage(m, 'choose', () => meet(m)),
      enter: async (m) => {
        await stage(m, 'choose', () => meet(m));
        const c = cell(m),
          r = first(m),
          h = m.people.get('hawa')!,
          S = two(
            m,
            () => m.g.player.position,
            () => h.position,
          );
        await m.scene([say(m, MAP.next, { cam: S.b })]);
        keep(m).second = await choose(m, r, ['tea', 'hawa', r], 'post', 'road', (s) => c.at(r, 3.6, s * 0.95, 1.1));
      },
    },
    {
      id: 'second',
      back: (m) => stage(m, 'second', () => night(m, first(m), second(m))),
      enter: async (m) => {
        await stage(m, 'second', () => night(m, first(m), second(m)), CHART.two);
        const s = second(m),
          pal = m.people.get('mate')!,
          post = s === 'post',
          T = SAFE.thunder;
        if (!m.tries) m.chat([chat(m, post ? NIGHT.above : NIGHT.stone)]);
        await tunnel(m, {
          goal: digTo(s),
          covers: post ? [thunder(m.g, T, 12, [[1, 8]])] : [thunder(m.g, T, 16, [[1, 7.5]]), truck(m)],
          nudge: NIGHT.nudge,
          above: post,
          helper: pal,
        });
        m.chat([chat(m, NIGHT.through)]);
        await inside(m, s, post ? NIGHT.baker : NIGHT.driver);
      },
    },
    {
      id: 'fight',
      back: (m) => stage(m, 'fight', () => visit(m)),
      enter: async (m) => {
        await stage(m, 'fight', () => visit(m), CHART.earth);
        const g = m.g,
          c = cell(m),
          P = g.player;
        if (!m.tries)
          await m.scene([
            say(m, FIGHT.come, {
              cam: shot(c, 'hawa', [1.6, -0.5, 1.5], [-0.6, 1.9, 1.6], 46),
              do: () => g.audio.play('step_dirt', { pos: c.at('hawa', -0.6, 2, 3) }),
            }),
            say(m, FIGHT.hole, { cam: shot(c, 'hawa', [0.4, 1.3, 1.6], [4.2, -0.2, 1.1], 46) }),
          ]);
        await fight(m);
        await m.wait(1.4);
        await m.guard(g.ui.fade(1, 0.5));
        for (const id of ['hawa0', 'hawa1']) c.light(id, true);
        P.crouching = false;
        const h = hawa(m, c.spot('hawa', 0.6, 0.9, Math.PI)),
          pal = mate(m, c.spot('hawa', 1.6, -0.3, -2.4));
        m.put(c.spot('hawa', -0.9, -0.1, 0.4));
        await m.wait(0.4);
        void g.ui.fade(0, 0.6);
        await m.scene([
          say(m, FIGHT.sleep, {
            cam: two(
              m,
              () => P.position,
              () => pal.position,
            ).b,
          }),
          say(m, FIGHT.bread, {
            cam: two(
              m,
              () => P.position,
              () => h.position,
            ).b,
          }),
        ]);
      },
    },
    {
      id: 'market',
      back: (m) => stage(m, 'market', () => night(m, second(m), 'market')),
      enter: async (m) => {
        await stage(m, 'market', () => night(m, second(m), 'market'), CHART.last);
        const g = m.g,
          P = g.player,
          c = cell(m);
        if (!m.tries) m.chat([chat(m, END.last)]);
        await tunnel(m, { goal: GOAL.market, covers: [thunder(g, SAFE.thunder, 13, [[1, 8]])], nudge: NIGHT.nudge, helper: m.people.get('mate') });
        m.chat([chat(m, END.up)]);
        await m.use(...GOAL.climb, c.at('market', 3.4, 1.4, 1.3), DO.climb, 2.2, c.at('market', 3.4, 1.1, 1), { name: DO.ladder, nudge: chat(m, END.nup) });
        await stage(m, 'dawn', () => dawn(m));
        const p = P.position;
        await m.scene([
          say(m, END.here, {
            cam: {
              from: [p.x + 5.2, p.y + 1.7, p.z + 7.6],
              to: [p.x + 4.4, p.y + 1.75, p.z + 6.9],
              look: [p.x - 0.3, p.y + 1.15, p.z],
              fov: 44,
              dur: 6,
              ease: 'linear',
            },
          }),
        ]);
      },
    },
    {
      id: 'store',
      back: (m) => stage(m, 'store', () => arms(m)),
      enter: async (m) => {
        await stage(m, 'store', () => arms(m));
        const g = m.g,
          P = g.player,
          c = cell(m),
          k = m.people.get('kaka')!,
          h = m.people.get('hawa')!,
          pal = m.people.get('mate')!,
          last = c.spot('market', -0.08, 2.2, Math.PI / 2);
        m.chat([chat(m, END.bring)]);
        await m.use(...GOAL.store, V(last.x, last.y + 0.8, last.z), DO.set, 2.3, V(last.x, last.y + 0.6, last.z), {
          name: DO.crates,
          nudge: chat(m, END.nput),
        });
        await lay(m, m.data.box as THREE.Object3D, last, 'load_down');
        const S = two(
          m,
          () => P.position,
          () => pal.position,
        );
        pal.faceTo(P.position);
        await m.scene([
          say(m, END.under, { cam: shot(c, 'market', [-3.1, 0.2, 1.65], [-0.9, 2.1, 0.4], 50) }),
          say(m, END.what, { cam: S.b }),
          say(m, END.now, { cam: S.a }),
          say(m, END.tea, { cam: shot(c, 'market', [0.25, 0.35, 1.55], [1.6, -1.0, 1.42], 38) }),
        ]);
        const q = keep(m);
        m.facts = [
          [COUNT.time, took(g.time - (q.t0 ?? g.time))],
          [FACTS.rifles, num(40)],
          [FACTS.heard, num(q.heard ?? 0)],
        ];
      },
    },
  ],
};

/** The cellar of the tea house, with earth where the way to Bibi Hawa will be. */
async function tea(m: Run, near = false) {
  await below(m, plan('tea', 'hawa'), (c) => (near ? c.spot('tea', 2.2, 0.1) : c.spot('tea', -1.3, -0.3, 0.5)));
  const c = cell(m);
  await close(m, 'tea-hawa', 0.55, 2.4, 12);
  thing(m, crate(), c.spot('tea', -2.75, 1.95, Math.PI / 2));
  thing(m, crate(), { ...c.spot('tea', -2.7, 1.9, Math.PI / 2 + 0.05), y: DEEP + 0.46 });
  kaka(m, c.spot('tea', 0.5, 0.75, Math.PI));
  mate(m, c.spot('tea', near ? 2.7 : 3.0, near ? -1.9 : -0.75, near ? 0.9 : 0.35));
}
/** After the wall: everybody in Bibi Hawa's cellar. */
async function three(m: Run) {
  await below(m, plan('tea', 'hawa'), (c) => c.spot('hawa', -0.9, -0.5, 0.3));
  const c = cell(m),
    P = m.g.player.position;
  const h = hawa(m, c.spot('hawa', 1.0, 0.4, Math.PI)),
    k = kaka(m, c.spot('hawa', 0.0, 1.15, -0.4)),
    l = mate(m, c.spot('hawa', 0.5, -1.55, 0.6));
  h.faceTo(P);
  k.faceTo(h.position);
  l.faceTo(h.position);
}
/** The end of a way, late: earth before the next cellar, his friend already there. */
const BITE = { wet: [2.3, 14], tin: [2.4, 18], post: [1.7, 12], road: [2.8, 24], market: [2.4, 16] } as Record<string, [number, number]>;
async function night(m: Run, from: string, to: string) {
  const id = `${from}-${to}`,
    [depth, blows] = BITE[to],
    s = -(depth + 0.7);
  const p = plan(from, to);
  p.ways[0].lamp = depth + 1.15;
  await below(m, p, (c) => c.on(id, s - 12, 0));
  const c = cell(m);
  await close(m, id, s, depth, m.tries > 1 ? Math.round(blows * 0.75) : blows);
  mate(m, c.on(id, s - 3.6, -0.5, 0.25));
}
/** Through the earth: he is in, and somebody lives here. */
async function inside(m: Run, id: string, l: Line, name = l[0]) {
  const g = m.g,
    c = cell(m);
  await m.wait(1.3);
  await m.guard(g.ui.fade(1, 0.35));
  m.put(c.spot(id, -2.6, 0.1));
  const n = cast(m, 'host', 'man_c', name, c.spot(id, 0.2, 0.2, Math.PI), { [YUSUF]: 1, [SATTAR]: 3, [BAKER]: 5, [DRIVER]: 7 }[name] ?? 2);
  n.faceTo(g.player.position);
  mate(m, c.spot(id, -3.2, -0.9));
  await m.wait(0.3);
  void g.ui.fade(0, 0.4);
  const T = two(
    m,
    () => g.player.position,
    () => n.position,
  );
  await m.scene([say(m, l, { cam: T.b })]);
  return n;
}
/** Water comes in with every blow; when it stands too high he has to bail. */
async function wet(m: Run) {
  const g = m.g,
    P = g.player,
    c = cell(m),
    F = wall(m),
    id = 'hawa-wet',
    TOP = 0.42;
  let deep = 0.05,
    high = false;
  const set = (v: number) => c.stream(id, 11, (deep = v));
  set(0.05);
  const at = F.point(0.5, 0, -2.4),
    tub = await m.guard(g.assets.instance('props/bucket_wood.glb'));
  if (tub) thing(m, share(tub), at);
  m.each((dt) => {
    if (tub) tub.position.y = DEEP + Math.max(0, deep - 0.08) + 0.01 * Math.sin(g.time * 2);
    if (!high && !F.through) set(Math.min(TOP, deep + 0.0012 * dt));
  });
  if (!m.tries) m.chat([chat(m, NIGHT.last), chat(m, NIGHT.wet)]);
  const work = tunnel(m, {
    goal: digTo('wet'),
    covers: [thunder(g, SAFE.thunder, 13, [[1, 8]])],
    nudge: NIGHT.nudge,
    helper: m.people.get('mate'),
    held: () => high,
    blow: () => {
      set(Math.min(TOP, deep + 0.055));
      g.audio.play('splash', { pos: F.point(0, 0.2, 0), vol: 0.25 });
      if (deep >= TOP - 0.01) high = true;
    },
  });
  const bail = async () => {
    for (;;) {
      await m.until(() => high || F.through);
      if (F.through) return;
      const ears = m.data.ears as Ears;
      ears.show(false);
      m.remark(chat(m, NIGHT.deep));
      await m.use(...GOAL.bail, at.clone().add(V(0, 0.7, 0)), DO.bail, 2.2, at, { name: DO.bucket, nudge: chat(m, NIGHT.bail) });
      P.setControl(false);
      for (let i = 0; i < 4; i++) {
        void P.play('pickup');
        g.audio.play('splash', { pos: at, vol: 0.6 });
        const a = deep,
          b = Math.max(0.06, deep - 0.1);
        let t = 0;
        await m.until((dt) => {
          t += dt;
          set(a + (b - a) * Math.min(1, t / 1.2));
          return t > 1.25;
        });
        g.audio.play('pour', { pos: at, vol: 0.8 });
      }
      void P.play(null);
      P.setControl(true);
      high = false;
      ears.show(true);
      m.remark(chat(m, NIGHT.dry));
      (m.data.show as () => void)();
    }
  };
  await Promise.all([work, bail()]);
  m.chat([chat(m, NIGHT.through)]);
  await inside(m, 'wet', NIGHT.yusuf);
}
/** He takes the outer edge of a shelf with both hands and walks sideways with it. */
async function push(m: Run, o: THREE.Object3D, to: V3) {
  const g = m.g,
    P = g.player as unknown as Mover,
    from = o.position.clone(),
    d = to.clone().sub(from).setY(0).normalize(),
    f = V(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y)),
    h = new Hands(),
    left = f.x * d.z - f.z * d.x > 0 ? 0 : 1;
  let t = -0.7,
    done = false;
  const spot = (a: number, b: number, y: number) =>
      o.position
        .clone()
        .addScaledVector(d, a)
        .addScaledVector(f, b)
        .setY(DEEP + y),
    end = () => {
      P.guide = P.pose = null;
    };
  m.after(end, true);
  P.pose = (r, dt) => {
    if (t > -0.35 && !done) {
      h.stance(1);
      h.bend(0.22);
      h.world(1 - left, spot(-0.93, 0.16, 1.22), { grip: 0.6 });
      h.world(left, spot(-0.3, 0.19, 1.13), { grip: 0.7 });
    }
    h.apply(r, dt);
  };
  await m.until((dt) => {
    if (t < 0 && t + dt >= 0) g.audio.play('stone', { pos: from, vol: 0.8, rate: 0.7 });
    t += dt;
    const k = Math.max(0, Math.min(1, t / 2.4)),
      e = k * k * (3 - 2 * k);
    o.position.lerpVectors(from, to, e);
    const q = spot(-0.62, 0.62, 0);
    P.guide = { x: q.x, z: q.z, yaw: Math.atan2(-f.x, -f.z), hand: null, side: 0 };
    return k >= 1;
  });
  g.audio.play('thud', { pos: to });
  await m.wait(0.2);
  done = true;
  P.guide = null;
  await m.wait(0.7);
  end();
}
type Mover = { guide: { x: number; z: number; yaw: number; hand: V3 | null; side: number } | null; pose: ((r: Rig, dt: number) => void) | null };
/** The tinsmith is afraid of a hole in his wall: first a word, then his hammer helps, then the shelf hides the hole. */
async function tin(m: Run) {
  const g = m.g,
    P = g.player,
    c = cell(m),
    F = wall(m),
    pal = m.people.get('mate')!,
    near = c.on('hawa-tin', -(BITE.tin[0] + 0.7) - 1.7, 0.25);
  P.teleport(near.x, near.z, near.yaw, DEEP);
  const T = (s: number, u: number, d: number, k: number): CameraShot => {
    const p = F.point(u, 1.55, -s),
      q = F.point(k, 1.3, d);
    return { from: [p.x, p.y, p.z], look: [q.x, q.y, q.z], to: [p.x + (q.x - p.x) * 0.05, p.y, p.z + (q.z - p.z) * 0.05], fov: 44, dur: 6, ease: 'linear' };
  };
  if (!m.tries)
    await m.scene([
      say(m, NIGHT.last, { cam: T(4.4, 0.4, 0, 0) }),
      say(m, NIGHT.afraid, { cam: T(3.1, -0.5, 0.3, 0.1), do: () => g.audio.play('knock', { pos: F.point(0, 1.2, 1) }) }),
      say(m, NIGHT.shelf, { cam: T(0.35, -0.55, -2.2, 0.2) }),
      say(m, NIGHT.trust, { cam: T(3.1, -0.5, 0.3, 0.1) }),
    ]);
  await tunnel(m, { goal: digTo('tin'), covers: [thunder(g, SAFE.thunder, 16, [[1, 7.5]]), hammer(m, F.point(0, 1.2, 4))], nudge: NIGHT.nudge, helper: pal });
  m.chat([chat(m, NIGHT.through)]);
  const o = shelf(),
    from = c.spot('tin', -4.05, 1.75),
    to = c.at('tin', -4.05, 0);
  thing(m, o, from);
  await inside(m, 'tin', NIGHT.open);
  await m.use(...GOAL.shelf, c.at('tin', -3.8, 1.6, 1.3), DO.push, 2.4, c.at('tin', -3.6, 1.6, 1), { name: DO.shelf, nudge: chat(m, NIGHT.push) });
  await push(m, o, to);
  await m.scene([say(m, NIGHT.hidden, { cam: shot(c, 'tin', [-0.3, -0.35, 1.6], [-3.9, 0.15, 1.1], 50) })]);
}
/** Bibi Hawa's cellar full of earth, with her scale. */
async function store(m: Run) {
  await below(m, plan('tea', 'hawa'), (c) => c.spot('hawa', -0.4, 0.1, 0));
  const c = cell(m),
    M = await m.guard(materials(m.g));
  for (const [a, b, r, h] of [
    [3.1, -1.5, 0.95, 0.62],
    [3.4, -0.4, 0.7, 0.4],
  ]) {
    const o = thing(m, mound(M.earth), c.spot('hawa', a, b, a));
    o.scale.set(r, h, r);
  }
  const bal = (m.data.bal = new Balance());
  thing(m, bal.o, c.spot('hawa', 1.2, -0.5, Math.PI));
  const h = hawa(m, c.spot('hawa', 0.6, 1.0, Math.PI)),
    k = kaka(m, c.spot('hawa', 2.4, 1.1, Math.PI));
  h.faceTo(m.g.player.position);
  k.faceTo(m.g.player.position);
}
/** Dusk and rain on the street. */
async function street(m: Run) {
  const g = m.g,
    out = kerb(m, -31, 3.4),
    s = kerb(m, -15, 2.6),
    q = kerb(m, -5, 2.5);
  above(m, 17.4, 'shower', out);
  const o = thing(m, platform(), s, Math.PI + 0.35);
  m.data.plate = o;
  const t = cast(m, 'tax', 'man_b', TAX, kerb(m, -13.3, 3.2), 9);
  t.faceTo(g.player.position);
  const cart = await m.guard(g.assets.instance('props/hand_cart.glb'));
  m.data.cart = V(q.x, q.y, q.z);
  if (cart) thing(m, share(cart), q);
  for (const d of [-0.3, 0.3]) thing(m, sack(), { x: q.x + d, y: q.y + 0.86, z: q.z, yaw: q.yaw + d * 0.3 });
  hawa(m, { ...kerb(m, -3.6, 3.4), yaw: -2 });
  mate(m, { ...kerb(m, -2.8, 2.2), yaw: -1.6 });
}
/** The next cellar, joined: where to now? */
async function meet(m: Run) {
  const r = first(m);
  await below(m, plan('hawa', r), (c) => c.spot(r, -0.6, -0.3, 0.2));
  const c = cell(m),
    h = hawa(m, c.spot(r, 1.2, 0.3, Math.PI)),
    l = mate(m, c.spot(r, 0.6, -1.5, 0.6));
  h.faceTo(m.g.player.position);
  l.faceTo(h.position);
}
/** Both ways stand open behind the sacks when the two men come. */
async function visit(m: Run) {
  await below(m, plan('tea', 'hawa', first(m)), (c) => c.spot('hawa', 1.9, -0.1, Math.PI));
  const c = cell(m);
  mate(m, c.spot('hawa', 1.4, 0.8, Math.PI));
  for (let i = 0; i < 3; i++) thing(m, await full(m), c.spot('hawa', -0.35 - i * 0.55, -1.75 + 0.1 * (i % 2), i));
}
/** First light at the potato market. */
async function dawn(m: Run) {
  above(m, 6.7, 'fresh', ground(m, [MARKET.x - 0.2, MARKET.z + 2.4], 0.3));
  const o = thing(m, shed(), ground(m, [MARKET.x, MARKET.z], 0));
  o.position.y -= 0.05;
  for (let i = 0; i < 4; i++) thing(m, await full(m), ground(m, [MARKET.x - 1.6 + (i % 2) * 0.5, MARKET.z - 1.2 + (i > 1 ? 0.55 : 0)], i));
  mate(m, ground(m, [MARKET.x + 1.3, MARKET.z + 1.5], 0.4));
}
/** The market cellar becomes the store. */
async function arms(m: Run) {
  await below(m, plan(second(m), 'market'), (c) => c.spot('market', -3.1, 0.2, 0));
  const c = cell(m);
  for (const [a, up] of [
    [-2.95, 0],
    [-1.5, 0],
    [-2.2, 0.35],
  ])
    thing(m, crate(), { ...c.spot('market', a, 2.2, Math.PI / 2), y: DEEP + up });
  m.data.box = hold(m, crate());
  kaka(m, c.spot('market', 1.6, -1.0, -0.7)).faceTo(m.g.player.position);
  hawa(m, c.spot('market', 0.6, -1.5, -0.9)).faceTo(m.g.player.position);
  mate(m, c.spot('market', 2.2, 0.4, -1.4));
}
void THEM;
export default M;
