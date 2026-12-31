import * as THREE from 'three';
import { as } from '../../../../actors/cast';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import type { Kind } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import { soldier } from '../../../../combat/soldier';
import type { GunTruck } from '../../../../combat/truck';
import type { Soldier } from '../../../../combat/types';
import { num, outOf, took, type Pair } from '../../../../core/read';
import type { NpcModel } from '../../../../core/types';
import { lamp, raise } from '../../../kit';
import type { Beat, Run, Said as Line } from '../../../run';
import { two } from '../../../story';
import { SIGN as SIGNS } from '../../../team/signs';
import { wolfKit } from '../../../team/wolf';
import { glowSample } from '../../glow';
import type { TaleMission } from '../../info';
import { GUN } from '../../keys';
import { Cellars, DEEP } from '../../pieces/cellar';
import { care } from '../../pieces/mend';
import { desk, handset, samples } from '../../props';
import { B, COUNT, HERO, K, LEADS, MATE } from '../../words';
import { crate, place } from '../05_cellars/things';
import {
  at,
  DEPTH,
  DITCH,
  FALSE,
  flat,
  FOOT,
  ground,
  hill,
  JOY as ROOM,
  LAST,
  LURE,
  MARKET,
  OFFICE,
  OUT,
  SIGN,
  STREET,
  WATCH,
  type Hill,
  type P2,
} from './ground';
import { AT_ONCE, awake, HILL, lied, SQUADS, trucks, TYPES, yunus } from './numbers';
import { sheet, type Shown } from './plan';
import { bags, MEN, nest, pal, Storm, turnTo, type Choice } from './storm';
import {
  ASK,
  BEAM,
  CARPET,
  CLIMB,
  DAWN,
  END,
  FACTS,
  FOOT as WALK,
  FRIENDS,
  GOAL,
  H as HAWA,
  HINT,
  JAN,
  JOY,
  KEY,
  LATIF,
  LIGHT,
  LOST,
  MARK,
  MARZIA,
  ME,
  METER,
  MISSION,
  NUDGE,
  PAL,
  TEACH,
  TEACHER,
  TIP,
  TOP,
  TUNNEL,
  WHERE,
  WITH,
  WOLF_KEY,
  WOMAN,
  YARD,
  YUNUS,
  type Answer,
  type Light as Beam,
  type Where,
  type With,
} from './words';
type V3 = THREE.Vector3;
type Said = readonly [who: string, en: string, fa?: string];
type Past = Record<string, number> | undefined;
type Place = { x: number; z: number; yaw: number };
const { sin, cos, atan2, min, max, ceil, PI } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
interface Keep {
  where?: Where;
  light?: Beam;
  with?: With;
  /** the gate knows that somebody comes */ loud?: boolean;
  /** the light is out */ cut?: boolean;
  t: number;
  stopped: number;
  carried: number;
  asked: number;
  /** he was told once to take the magazines of the fallen */ bullets?: boolean;
}
const keep = (m: Run) => (m.data.keep ??= { t: 0, stopped: 0, carried: 0, asked: 0 }) as Keep,
  past = (m: Run) => m.data.past as Past;
const choice = (m: Run): Choice => {
  const k = keep(m);
  return { where: (k.where ??= 'west'), light: (k.light ??= 'wolf'), with: (k.with ??= 'four') };
};
const S = (m: Run) => m.data.storm as Storm,
  cell = (m: Run) => (m.data.cell ??= new Cellars(m)) as Cellars;
/** Who speaks: the one who leads, his friend, and the two of them by name. */
const who = (m: Run): Record<string, string> => {
  const l = m.data.hero === 'latif';
  return { [ME]: HERO, [PAL]: l ? LEADS.jan[0] : MATE.name, [JAN]: l ? LEADS.jan[0] : HERO, [LATIF]: l ? HERO : MATE.name };
};
const line = (m: Run, l: Said): Line => [who(m)[l[0]] ?? l[0], l[1], l[2]],
  chat = (m: Run, ...l: Said[]) => m.chat(l.map((q) => line(m, q)));
const beat = (m: Run, l: Said, o: Beat = {}): Beat => {
  const [w, text, dari] = line(m, l);
  return { who: w, text, dari, ...o };
};
const hour = (m: Run, h: number) => {
  const s = m.g.sky;
  if (Math.abs(s.time - h) > 0.35) s.set(h);
};
const theHill = async (m: Run) => {
  let h: Hill | null = null;
  await m.until(() => !!(h = hill(m.g)));
  return h as unknown as Hill;
};
/** Two by two behind him. */
const behind = (p: Place, y?: number) => (i: number) => {
  const b = 1.7 + (i >> 1) * 1.15,
    s = (i % 2 ? 1 : -1) * 0.95;
  return { x: p.x - sin(p.yaw) * b + cos(p.yaw) * s, z: p.z - cos(p.yaw) * b - sin(p.yaw) * s, yaw: p.yaw, y };
};
/** Where play goes on after the yard: its upper end, on the path. */
const S0 = { x: 797.2, z: 708.2 };
const CAST = ['kaka', 'hawa', 'mate', 'yusuf', 'sattar', 'daud', 'anwar'],
  MID: [number, number] = [-0.6, 0.2];

/** One picture of the night: built behind the black when play comes from the picture before, or by the checkpoint when it begins here. `title`: how much later it is. */
async function stage(m: Run, id: string, make: () => Promise<void>, title?: Pair) {
  const g = m.g;
  if (m.data.stage === id) return;
  const go = !!m.data.stage;
  if (go) {
    g.player.setControl(false);
    /* what is being said is said to its end before the dark */ let t = 0;
    await m.until((dt) => (t += dt) > 12 || !g.ui.talking);
    await m.guard(g.ui.fade(1, 0.6));
    g.ui.hush();
    g.ui.letterbox(false);
    g.ui.hud(true);
  }
  m.data.stage = id;
  g.ui.over(null);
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
/** The market cellar of mission 5: the carpet, a glass for every squad, the crates with the forty rifles. */
async function carpet(m: Run) {
  const g = m.g,
    c = cell(m);
  await c.dig({ rooms: [MARKET], ways: [] });
  c.down(true);
  g.sky.scene({ season: 'autumn', weather: 'fair' });
  g.sky.time = 20;
  g.audio.music('tense');
  m.put(c.spot('market', -0.5, -2, PI / 2));
  await c.prop('carpet_flat', 'market', MID[0], MID[1], 0, { up: 0.012 });
  for (let i = 0; i < SQUADS; i++) await c.prop('tea_glass', 'market', -1.4 + i * 0.4, 0.55, i * 1.3, { up: 0.03 });
  await c.prop('teapot', 'market', 0.8, 0.7, 0.7, { up: 0.03 });
  for (const a of [-1.75, 0.55]) await c.prop('tea_glass', 'market', a, -0.35, a, { up: 0.03 });
  for (const [a, up] of [
    [2.1, 0],
    [3.3, 0],
    [2.7, 0.35],
  ]) {
    const o = place(m, crate(), { ...c.spot('market', a, -2.6, PI / 2), y: DEEP + up });
    m.after(() => o.removeFromParent());
  }
  const mid = c.at('market', ...MID),
    sit = (id: string, model: NpcModel, name: string, a: number, b: number, look: number, anim?: string) => {
      const p = c.at('market', a, b);
      return m.person(id, model, name, { x: p.x, y: DEEP, z: p.z, yaw: atan2(mid.x - p.x, mid.z - p.z) }, { look, anim });
    };
  sit('kaka', 'elder_man', K, -0.6, 1.75, 0, 'sit_ground');
  sit('hawa', 'woman_a', HAWA, 1.0, 1.6, 5, 'sit_ground');
  const q = pal(m);
  sit('mate', q.model, q.name[0], -2.45, 0.9, q.look, 'sit_ground');
  ['yusuf', 'sattar', 'daud', 'anwar'].forEach((id, i) => sit(id, MEN[id].model, FRIENDS[id][0], -4.1, 2.1 - i * 1.35, MEN[id].look));
}
/** One of the three open things: he goes to one of two glasses. */
async function ask<T extends string>(m: Run, H: Hill, q: Pair, a: T, b: T, set: Record<T, Answer>, done: Pair[], show: Shown): Promise<T> {
  const g = m.g,
    c = cell(m),
    spot = (i: number) => c.at('market', i ? 0.55 : -1.75, -0.35, 0.45);
  let got: T | null = null;
  g.ui.over(sheet(g, H, done, q, [set[a], set[b]], show));
  m.goal(...ASK.goal, { nudge: line(m, ASK.nudge), way: false });
  [a, b].forEach((p, i) => {
    const id = 'take' + i;
    m.mark(id, spot(i), 'objective', i ? MARK.two : MARK.one);
    g.interact.add({
      id,
      pos: spot(i),
      r: 1.15,
      label: ASK.key,
      priority: 5,
      run: () => {
        got = p;
      },
    });
    m.after(() => g.interact.remove(id), true);
  });
  await m.until(() => !!got);
  for (const i of [0, 1]) {
    g.interact.remove('take' + i);
    g.ui.unmark('take' + i);
  }
  m.did();
  g.ui.over(null);
  g.audio.play('ui_objective');
  return got!;
}
/** The friends, Gorgak's master and the rifle: once for the night, wherever play begins. */
async function storm(m: Run, spots: (i: number) => { x: number; z: number; yaw?: number; y?: number }): Promise<Storm> {
  const g = m.g,
    W = combat(g);
  let s = m.data.storm as Storm | undefined;
  if (s) {
    s.place(spots);
    return s;
  }
  const H = await theHill(m);
  s = m.data.storm = new Storm(m, H, choice(m));
  void g.audio.prepare?.('guns');
  for (const id of CAST) {
    m.people.get(id)?.remove();
    m.people.delete(id);
  }
  s.join(spots);
  s.bandages = past(m)?.musa === 2;
  const rate = g.sky.rate,
    css = document.createElement('style');
  /* a title card and the list of friends share a corner: the list waits */ css.textContent = '#ui.titled .s-team{visibility:hidden}';
  document.head.append(css);
  g.sky.rate = 0.1;
  m.after(() => {
    g.sky.rate = rate;
    css.remove();
    W.guns.clear();
  });
  let dry = 0;
  m.each((dt) => {
    keep(m).t += dt;
    /* nobody storms a hill with an empty rifle: a friend hands him two magazines */ const w = W.guns.own.find((q) => q.gun.id === 'ak');
    if (w && !w.rounds && !w.spare && S(m)?.hot && m.data.stage !== 'end' && !m.over) {
      if ((dry += dt) > 2.5) {
        dry = 0;
        void W.guns.give('ak', { spare: 60 });
        chat(m, CLIMB.empty);
      }
    } else dry = 0;
  }, true);
  if (!W.guns.own.some((w) => w.gun.id === 'ak')) await m.guard(W.guns.give('ak', { rounds: 30, spare: 180, draw: true }));
  return s;
}
/** The last piece of the tunnel, and the cellar under the house. */
async function tunnel(m: Run) {
  const g = m.g,
    c = cell(m);
  await c.dig({ rooms: [ROOM], ways: [LAST] });
  c.down(true);
  g.sky.scene({ season: 'autumn', weather: 'fair' });
  g.sky.time = 22;
  g.audio.music('tense');
  m.put(c.on(LAST.id, -DEPTH));
  await storm(m, (i) => ({ ...c.on(LAST.id, -DEPTH - 2.4 - i * 1.5, i % 2 ? 0.28 : -0.28), y: DEEP + 1 }));
}
/** Above the ground: the first snow, and the night as far as it has come. */
async function night(m: Run, p: Place, h: number, o: { wolf?: 'heel' | 'far' | null; far?: boolean } = {}) {
  const g = m.g;
  (m.data.cell as Cellars | undefined)?.down(false);
  g.sky.scene({ season: 'autumn', weather: 'snow' });
  hour(m, h);
  m.put({ ...p, y: g.world.floorAt(p.x, p.z) });
  const s = await storm(m, behind(p));
  s.far.on = o.far ?? true;
  g.audio.music('tense');
  if (o.wolf !== null) {
    const w = await s.gorgak({ x: p.x + cos(p.yaw) * 1.6, z: p.z - sin(p.yaw) * 1.6, yaw: p.yaw });
    if (o.wolf === 'far') void w.stay(LURE[3][0] - 26, LURE[3][1] + 6, 0);
  }
  return s;
}
/** Play goes on at a checkpoint on the hill: built only when the night is not there yet. */
const resume = async (m: Run, p: Place, h: number, wolf: 'heel' | 'far' = 'heel') => {
  if (m.data.storm) return;
  m.data.stage = 'hill';
  await night(m, p, h, { wolf });
  light(m);
};
/** The searchlight on its pickup at the gate. It looks over the bare shoulder that they have to cross. */
function light(m: Run) {
  const s = S(m),
    H = s.H,
    K = keep(m);
  if (s.light) return s.light;
  const k = H.near(H.gate) - 3,
    p = H.on(k),
    L = s.beam({ id: 'gate-light', name: MARK.light, x: p.x, z: p.z, yaw: H.yaw(k) + PI, base: turnTo(p, at(DITCH)) + 0.3, swing: 0.5, round: 11, reach: 100 });
  if (K.cut) L.silence();
  s.lights!.onFound = () => {
    if (K.loud) return;
    K.loud = true;
    chat(m, BEAM.found);
  };
  s.lights!.onCut = () => {
    K.cut = true;
  };
  return L;
}
/** The flatter side of the path there: the sandbags lie beside the path, and the path itself stays open. */
const beside = (H: Hill, k: number) => (Math.abs(H.on(k, 3).y - H.on(k).y) <= Math.abs(H.on(k, -3).y - H.on(k).y) ? 1 : -1);
/** Whom he puts among the guards of a sangar: a runner has no place of his own, the others have one with sandbags. */
interface Extra {
  kind: Kind;
  up?: number;
  side?: number;
  to?: number;
}
/** His men at one row of sandbags. Far away they wait; near, they are soldiers. */
function sangar(m: Run, squad: string, k: number, n: number, extra: Record<number, Extra>) {
  const s = S(m),
    H = s.H,
    c = H.on(k),
    men: Soldier[] = [],
    e = beside(H, k - 2);
  bags(m, H.on(k - 2, e * 2.7), H.yaw(k - 2), 7);
  for (let i = 0; i < n; i++) {
    const { kind, up, side, to } = extra[i] ?? ({} as Partial<Extra>),
      own = up === undefined ? null : H.on(k + up, side),
      p = own ?? H.on(k + 0.6 + (i % 2) * 1.4, (((i * 3) % 5) - 2) * 0.95 + e * 2.5),
      post = own ? { x: p.x, z: p.z, r: 2.5 } : kind === 'runner' ? null : { x: c.x, z: c.z, r: 8 };
    if (own) nest(m, own, H.on(k + (to ?? 0)));
    men.push(s.foe({ x: p.x, z: p.z, y: p.y, yaw: H.yaw(k) + PI }, { kind, squad, post, rest: true }));
  }
  return men;
}
/** What to say when he falls: about the types that still stand there. */
const advice = (men: Soldier[], plain: Pair) => {
  const on = (k: Kind) => men.some((q) => q.alive && q.kind === k);
  return on('gunner') ? TIP.gunner : on('sharp') ? (on('runner') ? TIP.pair : TIP.sharp) : on('runner') ? TIP.runner : plain;
};
/** A goal that ends when none of these men stands. */
async function clear(m: Run, men: Soldier[], goal: (left: number) => [Pair, Pair], label: Pair, spot: V3, way: P2[], nudge: Said) {
  const g = m.g,
    s = S(m),
    P = g.player,
    up = () => men.filter((q) => q.alive).length,
    /* the last of them may stand far from the sangar: the sharpshooter above it, or a runner */ last = () => {
      const l = men.filter((q) => q.alive);
      return l.length && l.every((q) => flat(q.position, spot) > 15) ? l[0].position : spot;
    };
  let shown = -1,
    woke = false,
    quiet = 0,
    pushed = false;
  m.mark('goal', last, 'objective', label, true);
  m.near('men', up, label);
  // when the last of them sit behind their bags and nothing happens, the friends go in by themselves
  const push = () => {
    pushed = true;
    chat(m, CLIMB.push);
    const to = last();
    let i = 0;
    for (const q of s.team.mates)
      if (q.able) {
        const a = i++ * 2.1;
        q.order('go', { x: to.x + Math.sin(a) * 3.5, z: to.z + Math.cos(a) * 3.5 });
      }
  };
  await m.until((dt) => {
    if (!woke && (flat(P.position, spot) < 48 || minds(g).angry)) {
      woke = true;
      s.wake(men);
    }
    m.tip = advice(men, TIP.climb);
    const l = up();
    if (l !== shown) {
      shown = l;
      quiet = 0;
      m.goal(...goal(l), { left: up, way, nudge: line(m, nudge) });
    }
    if (woke && !pushed && (quiet += dt) > (l > 2 ? 45 : 24)) push();
    return l === 0;
  });
  if (pushed) for (const q of s.team.mates) if (q.able) q.order('come');
  g.ui.unmark('goal');
  m.did();
  void combat(g).guns.give('ak');
  if (!keep(m).bullets) {
    keep(m).bullets = true;
    chat(m, CLIMB.bullets);
  }
}
const rules = (m: Run, o: Parameters<ReturnType<typeof minds>['set']>[0] = {}) =>
  minds(m.g).set({ most: AT_ONCE.aim, sight: 42 + awake(past(m)), grenades: false, ...o }, m.tries);

const M: TaleMission = {
  id: 's14_screams',
  ...MISSION,
  at: [MARKET.x, MARKET.z],
  hour: 20,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  sky: { season: 'autumn', weather: 'snow' },
  tale: 'sangar',
  city: 'bamyan',
  order: 14,
  needs: ['s12_evenings', 's13_zuhak'],
  hint: HINT,
  heroes: ['jan', 'latif'],
  keys: [[['1'], WOLF_KEY, ['D-pad left']], ...SIGNS, ...GUN],
  warm: async () => {
    const g = (window as unknown as { __game: Run['g'] }).__game;
    return [...samples(), glowSample(), lamp(true), crate(), ...(await wolfKit(g))];
  },
  brings: { towns: { bamyan: 'free' } },
  steps: [
    {
      id: 'carpet',
      back: async (m) => {
        m.data.keep = { t: 0, stopped: 0, carried: 0, asked: 0 };
        await stage(m, 'carpet', () => carpet(m));
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          c = cell(m),
          k = m.people.get('kaka')!,
          h = m.people.get('hawa')!,
          l = m.people.get('mate')!,
          mid = c.at('market', ...MID),
          sat = (n: { position: V3 }, az = 0.5) =>
            m.shot(() => n.position, atan2(mid.x - n.position.x, mid.z - n.position.z), { az, d: 2.1, h: 1.05, look: 0.85, fov: 38 }),
          all = (az: number) => m.shot(() => mid, PI, { az, d: 4.6, h: 2.2, look: 0.45, fov: 50 });
        await m.scene([
          beat(m, CARPET.sit, { cam: all(2.5) }),
          beat(m, CARPET.cliff, { cam: sat(k) }),
          beat(m, CARPET.guns, { cam: sat(k, -0.45) }),
          beat(m, CARPET.road, { cam: all(-2.4) }),
          beat(m, CARPET.alone, { cam: m.shot(() => P.position, P.yaw, { az: 0.5, d: 1.9, h: 1.6, look: 1.5, fov: 38 }) }),
          beat(m, CARPET.paths, { cam: sat(l) }),
          beat(m, CARPET.tunnel, { cam: sat(h, -0.5) }),
          beat(m, CARPET.glasses, { cam: m.shot(() => mid, PI, { az: 3.0, d: 2.3, h: 1.5, look: 0.1, fov: 42 }) }),
        ]);
      },
    },
    {
      id: 'plan',
      back: (m) => stage(m, 'carpet', () => carpet(m)),
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          c = cell(m),
          H = await theHill(m),
          Q = keep(m),
          k = m.people.get('kaka')!,
          mid = c.at('market', ...MID),
          done: Pair[] = [];
        Q.where = await ask(m, H, ASK.where, 'west', 'south', WHERE, done, { where: ['west', 'south'], ask: true });
        done.push(WHERE[Q.where].name);
        Q.light = await ask(m, H, ASK.light, 'wolf', 'shot', LIGHT, done, { where: [Q.where], ask: false });
        done.push(LIGHT[Q.light].name);
        Q.with = await ask(m, H, ASK.with, 'four', 'two', WITH, done, { where: [Q.where], ask: false });
        await m.scene([
          beat(m, CARPET.said, {
            cam: m.shot(() => k.position, atan2(mid.x - k.position.x, mid.z - k.position.z), { az: 0.4, d: 2.2, h: 1.05, look: 0.85, fov: 38 }),
          }),
          beat(m, CARPET.alive, { cam: m.shot(() => P.position, P.yaw, { az: -0.5, d: 1.9, h: 1.6, look: 1.5, fov: 38 }) }),
          beat(m, CARPET.joke, { cam: m.shot(() => mid, PI, { az: 2.6, d: 4.4, h: 2, look: 0.6, fov: 48 }) }),
        ]);
        m.still();
      },
    },
    {
      id: 'tunnel',
      back: (m) => stage(m, 'tunnel', () => tunnel(m)),
      enter: async (m) => {
        await stage(m, 'tunnel', () => tunnel(m), TUNNEL.later);
        const g = m.g,
          P = g.player,
          c = cell(m),
          end = c.at('joy', -ROOM.L + 1.4, 0, 1),
          hatch = c.at('joy', ROOM.hatch[0], ROOM.hatch[1], 2.5);
        chat(m, TUNNEL.long);
        m.goal(...GOAL.tunnel, { nudge: line(m, NUDGE.tunnel), way: false, left: () => flat(P.position, end) });
        m.mark('goal', end, 'objective', MARK.cellar, true);
        let quiet = false,
          back = false;
        await m.until(() => {
          const l = flat(P.position, end);
          if (!quiet && l < DEPTH * 0.55) {
            quiet = true;
            chat(m, TUNNEL.quiet);
          }
          if (!back && l > DEPTH + 16) {
            back = true;
            chat(m, TUNNEL.back);
          }
          return c.where === 'joy';
        });
        g.ui.unmark('goal');
        m.did();
        for (let i = 0; i < 5; i++)
          void m.wait(0.3 + i * 0.38).then(
            () => g.audio.play('scuff', { pos: hatch, vol: 0.9 }),
            () => {},
          );
        chat(m, TUNNEL.scratch, TUNNEL.wolf);
        {
          let t = 0;
          await m.until((dt) => (t += dt) > 12 || !g.ui.talking);
        }
        await m.use(...GOAL.ladder, c.at('joy', ROOM.hatch[0], ROOM.hatch[1] + 0.5, 1.3), KEY.climb, 2.2, c.at('joy', ROOM.hatch[0], ROOM.hatch[1] + 0.8, 1), {
          name: MARK.ladder,
          nudge: line(m, NUDGE.ladder),
          way: false,
        });
      },
    },
    {
      id: 'joy',
      back: (m) => stage(m, 'joy', async () => void (await night(m, OUT, 22.2, { far: false }))),
      enter: async (m) => {
        await stage(m, 'joy', async () => void (await night(m, OUT, 22.2, { far: false })));
        const g = m.g,
          P = g.player,
          s = S(m),
          c = s.c,
          spot = ground(g, ...SIGN);
        s.wolf?.act('bark');
        chat(m, JOY.snow, JOY.good);
        if (s.bandages) {
          const w = m.person('door', 'woman_b', WOMAN, { x: OUT.x + 3.4, z: OUT.z - 3.2, y: g.world.floorAt(OUT.x + 3.4, OUT.z - 3.2), yaw: 0 }, { look: 3 });
          w.faceTo(P.position);
          chat(m, JOY.door, JOY.bandage);
          m.after(() => w.faceTo(null), true);
        }
        await m.use(...GOAL.sign, spot.clone().setY(spot.y + 1.1), KEY.lamp, 2.6, undefined, { name: MARK.lamp, nudge: line(m, NUDGE.sign), way: false });
        /* the lamp goes up, the roofs pass it on, and far away Kaka begins */ const G = combat(g).guns,
          gun = G.now;
        G.draw(null);
        await m.wait(0.6);
        const o = lamp(true),
          hand = raise(P as never, o),
          flame = V();
        s.lamp(flame);
        m.each(() => o.getWorldPosition(flame));
        hand.up(4.2, true);
        g.audio.play('switch', { pos: P.position });
        const to = at(FALSE[c.where].at),
          from = at(SIGN),
          l = flat(from, to),
          ux = (to.x - from.x) / l,
          uz = (to.z - from.z) / l,
          roofs = g.world.buildings
            .map((b) => ({ x: b.p[0], z: b.p[1], y: b.y + b.h + 0.4 }))
            .map((b) => ({ ...b, a: (b.x - from.x) * ux + (b.z - from.z) * uz, o: Math.abs((b.x - from.x) * uz - (b.z - from.z) * ux) }))
            .filter((b) => b.a > 25 && b.a < l && b.o < 150)
            .sort((p, q) => p.a - q.a),
          n = min(7, roofs.length);
        await m.wait(1.6);
        for (let i = 0; i < n; i++) {
          const b = roofs[Math.floor(((i + 0.5) / n) * roofs.length)];
          s.lamp(V(b.x, b.y, b.z));
          g.audio.play('switch', { vol: 0.25 });
          await m.wait(0.55);
        }
        if (n) chat(m, JOY.roofs);
        await m.wait(1.2);
        hand.end();
        s.lamps.splice(s.lamps.indexOf(flame), 1);
        o.removeFromParent();
        G.draw(gun);
        s.far.on = true;
        chat(m, JOY.lamps);
        if (c.where === 'south') chat(m, JOY.south);
      },
    },
    {
      id: 'foot',
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          s = S(m);
        light(m);
        let told = s.c.where !== 'west';
        m.each(() => {
          if (told || P.position.z < 425) return;
          told = true;
          const n = trucks(past(m));
          for (let i = 0; i < n; i++) s.far.drive([...STREET.slice(0, 6), WATCH.west], 1 + i * 4.5);
          chat(m, JOY.west);
        });
        await m.reach(...GOAL.foot, ground(g, ...DITCH), { r: 5, label: MARK.ditch, way: FOOT, nudge: line(m, NUDGE.foot) });
      },
    },
    {
      id: 'light',
      back: (m) => resume(m, { x: DITCH[0], z: DITCH[1], yaw: turnTo(at(DITCH), at(OFFICE)) }, 22.6),
      enter: async (m) => {
        const g = m.g,
          s = S(m),
          Q = keep(m),
          L = light(m),
          off = ground(g, ...OFFICE),
          there = { r: 4, label: MARK.office, way: [DITCH, OFFICE] as P2[], nudge: line(m, NUDGE.cross) };
        let on = true;
        m.tip = TIP.foot;
        m.after(() => {
          on = false;
          m.tip = null;
          g.ui.meter(null);
        }, true);
        chat(m, WALK.ditch);
        if (L.cut) return m.reach(...GOAL.office, off, there);
        if (s.c.light === 'wolf') {
          const w = s.wolf!,
            T = m.tries > 2 ? 55 : 36;
          let t = 0,
            k = 0;
          const run = () => {
            const [x, z] = LURE[k++ % LURE.length];
            void w.goTo(x, z, { run: true, stop: 1 }).then(
              () => {
                if (on && t < T && !m.over) run();
              },
              () => {},
            );
          };
          run();
          chat(m, BEAM.go);
          void m.wait(2.5).then(
            () => chat(m, BEAM.follows),
            () => {},
          );
          m.each((dt) => {
            if (!on) return;
            t += dt;
            if (t < T && !L.cut) {
              L.turn(w.position, 1.2);
              g.ui.meter(METER.light, T - t, T);
            } else g.ui.meter(null);
          });
          await m.reach(...GOAL.cross, off, there);
          void w.stay(LURE[3][0] - 26, LURE[3][1] + 6, 0);
          return;
        }
        const p = s.pal,
          T = 7;
        let t = 0;
        m.goal(...GOAL.wait, { way: false });
        chat(m, BEAM.still);
        p.order('go', { x: DITCH[0] + 2.5, z: DITCH[1] + 3.5 });
        await m.until((dt) => {
          t += dt;
          g.ui.meter(METER.aim, t, T);
          return t >= T || L.cut;
        });
        g.ui.meter(null);
        if (!L.cut) {
          g.audio.play('gun_long', { pos: p.pos.clone().setY(p.pos.y + 1.4) });
          L.hit(L.lens.clone());
        }
        Q.loud = true;
        m.did();
        chat(m, BEAM.out);
        p.order('come');
        await m.reach(...GOAL.office, off, there);
      },
    },
    {
      id: 'yard',
      back: (m) => resume(m, { x: OFFICE[0], z: OFFICE[1], yaw: 1.1 }, 22.8, keep(m).light === 'wolf' ? 'far' : 'heel'),
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          s = S(m),
          H = s.H,
          Q = keep(m),
          W = combat(g),
          L = light(m),
          I = [0, 1, 2].map((i) => H.near(H.guards[i])),
          all = trucks(past(m)),
          west = s.c.where === 'west';
        rules(m);
        m.tip = TIP.yard;
        m.after(() => {
          m.tip = null;
        }, true);
        const E = I.map((k) => beside(H, k - 1));
        I.forEach((k, j) => bags(m, H.on(k - 1, E[j] * 2.4), H.yaw(k - 1), 6));
        /* behind their second wall of sacks */ care(m).lay(H.on(I[1] + 1, E[1] * 2.4));
        let n = HILL.gate;
        if (!west) n = ceil(n / 2);
        if (lied(past(m))) n = max(3, n - 2);
        if (m.tries > 2) n = max(3, n - 2);
        let made = 0,
          woke = false,
          t = 0,
          sent = 0,
          due = west ? 40 : 8,
          shown = -1,
          was: GunTruck | null = null;
        const live: { t: GunTruck | null } = { t: null };
        const one = (late = false) => {
          const i = made++,
            k = I[late ? 2 : i % 3],
            side = (((i * 7) % 5) - 2) * 0.7 + (late ? 0 : E[i % 3] * 2.2),
            p = late ? H.on(I[2] + 16 + (i % 3) * 2, side) : H.on(k + 1 + (i % 2), side),
            c = H.on(k),
            runs = TYPES.gate.runners.includes(i);
          return s.foe(
            { x: p.x, z: p.z, y: p.y, yaw: H.yaw(k) + PI },
            { kind: runs ? 'runner' : 'guard', squad: 'gate', post: runs ? null : { x: c.x, z: c.z, r: 10 }, rest: !late },
          );
        };
        for (let i = 0; i < min(n, AT_ONCE.foes); i++) one();
        const left = () => s.up.length + (n - made),
          show = () =>
            live.t
              ? m.goal(...GOAL.truck(sent, all), { left: () => live.t?.car.health ?? 0, nudge: line(m, NUDGE.truck), way: false })
              : m.goal(...GOAL.yard(left()), { left, nudge: line(m, NUDGE.yard), way: false });
        const wake = () => {
          if (woke) return;
          woke = true;
          Q.loud = true;
          s.hot = true;
          s.wake();
          s.sends = !!s.wolf && s.wolf.deed === 'heel';
          g.audio.music('chase');
          if (!L.cut)
            void m.wait(3).then(
              () => {
                if (!L.cut) {
                  L.hit(L.lens.clone());
                  chat(m, BEAM.out);
                }
              },
              () => {},
            );
        };
        m.after(
          W.onNoise((p, _l, by) => {
            if (by && by.side === 'us' && flat(p, H.gate) < 160) wake();
          }),
          true,
        );
        chat(m, YARD.gate);
        if (lied(past(m))) chat(m, YARD.lie);
        m.mark('goal', V(H.gate.x, H.gate.y + 1.6, H.gate.z), 'objective', MARK.gate, true);
        show();
        m.near('men', left);
        m.teach('m14-cover', TEACH.cover, { when: () => woke, done: () => (P as unknown as { crouching: boolean }).crouching });
        if (s.sends || (s.wolf && s.c.light === 'shot')) m.teach('m14-guard', TEACH.guard, { when: () => woke && t > 12 });
        await m.until((dt) => {
          if (!woke) {
            if (Q.loud || s.up.some((q) => flat(q.position, P.position) < 13)) wake();
            return false;
          }
          t += dt;
          m.tip = live.t ? TIP.yard : advice(s.men, TIP.yard);
          while (made < n && s.up.length < AT_ONCE.foes - 2) one(true);
          if (!live.t && sent < all && t > due) {
            sent++;
            live.t = s.truck(WATCH[s.c.where], [H.parking.x, H.parking.z], () => {
              live.t = null;
              Q.stopped++;
              void W.guns.give('ak');
              due = t + (west ? 20 : 12);
              if (sent >= all) chat(m, YARD.last);
            });
            m.warn(line(m, sent === 1 ? YARD.truck : YARD.more));
          }
          const l = left();
          if (l !== shown || live.t !== was) {
            shown = l;
            was = live.t;
            show();
          }
          return l === 0 && !live.t && sent >= all;
        });
        g.ui.unmark('goal');
        m.did();
        g.audio.music('tense');
        chat(m, YARD.ours);
        await m.wait(2.5);
        if (yunus(past(m))) {
          const y = H.on(I[2] + 9, 1.5),
            n = m.person('yunus', 'looter_a', YUNUS, { x: y.x, y: y.y, z: y.z, yaw: turnTo(y, P.position) }, { look: 54, anim: 'hands' }),
            T = two(
              m,
              () => P.position,
              () => n.position,
            );
          n.faceTo(P.position);
          await m.reach(...GOAL.yunus, () => n.position, { r: 5, label: [YUNUS, 'یونس'], way: false, nudge: line(m, NUDGE.yunus) });
          s.team.held = true;
          await m.scene([beat(m, YARD.yunus, { cam: T.b }), beat(m, YARD.home, { cam: T.a })]);
          s.team.held = false;
          n.faceTo(null);
          void n.play(null);
          void n.walkTo(H.gate.x, H.gate.z, {}).then(
            () => n.remove(),
            () => {},
          );
        }
      },
    },
    {
      id: 'climb',
      back: (m) => resume(m, { x: S0.x, z: S0.z, yaw: 0.6 }, 23.1, keep(m).light === 'wolf' ? 'far' : 'heel'),
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          s = S(m),
          H = s.H,
          i3 = H.near(H.guards[2]),
          i4 = H.near(H.guards[3]),
          i5 = H.near(H.guards[4]),
          easy = m.tries > 2 ? 1 : 0,
          few = s.c.with === 'two';
        rules(m);
        s.hot = true;
        m.tip = TIP.climb;
        m.after(() => {
          m.tip = null;
        }, true);
        g.audio.music('chase');
        chat(m, CLIMB.path);
        m.teach('m14-sign', TEACH.sign, { when: () => minds(g).angry });
        const L = TYPES.low,
          U = TYPES.high;
        await clear(m, sangar(m, 'low', i4, HILL.low - easy, { [L.gunner]: { kind: 'gunner', ...L } }), GOAL.low, MARK.low, H.on(i4), H.way(i3, i4), NUDGE.path);
        chat(m, CLIMB.low);
        if (s.wolf && s.wolf.deed !== 'heel') {
          const p = H.on(i4 - 8, 1.5);
          s.wolf.place(p.x, p.z, H.yaw(i4));
          s.wolf.heel();
          s.wolf.act('bark');
          chat(m, CLIMB.wolf);
        }
        s.sends = true;
        m.teach('m14-guard', TEACH.guard, { when: () => minds(g).angry });
        const high = sangar(m, 'high', i5, few ? 2 : HILL.high - easy, { [U.sharp]: { kind: 'sharp', ...U }, [U.runner]: { kind: 'runner' } });
        if (few) {
          const p = H.on(i5 + 10);
          let fired = false;
          m.each(() => {
            if (fired || flat(P.position, H.on(i5)) > 46) return;
            fired = true;
            for (let i = 0; i < 7; i++)
              void m.wait(i * 0.33).then(
                () => g.audio.play('gun_rifle_far', { pos: p, vol: 0.9 }),
                () => {},
              );
            chat(m, CLIMB.back);
          });
        }
        await clear(m, high, GOAL.high, MARK.high, H.on(i5), H.way(i4, i5), NUDGE.path);
        if (few)
          for (const [i, id] of ['yusuf', 'sattar'].entries()) {
            const p = H.on(i5 + 5 + i * 2, i ? 1.6 : -1.6);
            m.person(id, MEN[id].model, FRIENDS[id][0], { x: p.x, y: p.y, z: p.z, yaw: H.yaw(i5) + PI }, { look: MEN[id].look, anim: 'wave' });
          }
        g.audio.music('tense');
        chat(m, CLIMB.high);
        await m.wait(2);
      },
    },
    {
      id: 'top',
      back: async (m) => {
        if (m.data.storm) return;
        const H = await theHill(m),
          k = H.near(H.guards[4]) + 5,
          p = H.on(k);
        await resume(m, { x: p.x, z: p.z, yaw: H.yaw(k) }, 23.4);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          s = S(m),
          H = s.H,
          Q = keep(m),
          W = combat(g),
          N = minds(g),
          n = H.pts.length - 1,
          post = H.on(n - 1),
          flank = H.on(n - 6, 15),
          p0 = s.pal;
        rules(m, { most: 1, sight: 70, flank: false });
        s.hot = true;
        m.tip = TIP.top;
        m.after(() => {
          m.tip = null;
          g.ui.meter(null);
        }, true);
        s.sends = false;
        s.wolf?.heel();
        bags(m, H.on(n - 4), H.yaw(n - 4), 7);
        bags(m, V(flank.x, flank.y, flank.z), turnTo(flank, post), 5);
        /* his lamp stands on the sandbags: it shows where he is */ const lit = H.on(n - 4, 1.1),
          oil = lamp();
        oil.position.set(lit.x, lit.y + 0.92, lit.z);
        g.scene.add(oil);
        const flame = V(lit.x, lit.y + 1.1, lit.z);
        s.lamp(flame);
        m.after(() => {
          oil.removeFromParent();
          const i = s.lamps.indexOf(flame);
          if (i >= 0) s.lamps.splice(i, 1);
        }, true);
        const role = as('qader'),
          boss = m.person(
            'qader',
            role.model,
            B,
            { x: post.x, y: post.y, z: post.z, yaw: H.yaw(n - 3) + PI },
            { look: role.look, health: 400 },
          ) as unknown as Person,
          q = soldier(g, boss, { side: 'them', gun: 'svd', post: { x: post.x, z: post.z, r: 3.5 }, skill: 0.85, press: 0, grenades: 0, health: 400 });
        s.enlist(q);
        /* bullets stay in his sandbags: only Gorgak's weight brings him down, and he lives */ let down = false,
          hits = 0;
        const take = q.take.bind(q);
        q.take = (b) => {
          if (b.damage < 9000) {
            if (b.by === W.me && ++hits === 3) chat(m, TOP.safe);
            return null;
          }
          return take(b);
        };
        q.onDown = () => {
          down = true;
        };
        m.each(() => {
          if (!down && !m.over && flat(P.position, post) < 3.2) m.fail(LOST.alone, TIP.top);
        });
        const head = () => V(boss.position.x, boss.position.y + 2.1, boss.position.z);
        m.goal(...GOAL.qader, { way: H.way(H.near(P.position), n), nudge: line(m, NUDGE.path) });
        m.nearTo(post, MARK.top);
        m.mark('goal', head, 'objective', MARK.boss, true);
        const hp = P.health;
        let t = 0;
        await m.until((dt) => {
          t += dt;
          const d = flat(P.position, post);
          return d < 36 || (t > 30 && d < 70) || P.health < hp - 30;
        });
        m.nearness.end();
        q.rest(true);
        s.team.held = true;
        s.signs.off = true;
        const feet = () => boss.position,
          up = m.shot(feet, H.yaw(n - 3) + PI, { az: 0.25, d: 4.2, h: 1.5, look: 1.0, fov: 34 }),
          T = two(
            m,
            () => P.position,
            () => p0.pos,
          );
        await m.scene([
          beat(m, TOP.taught, { cam: up }),
          beat(m, TOP.left, { cam: m.shot(feet, H.yaw(n - 3) + PI, { az: -0.5, d: 2.7, h: 1.5, look: 1.15, fov: 36 }) }),
          beat(m, TOP.knows, { cam: T.b }),
          beat(m, TOP.never, { cam: T.a }),
          beat(m, TOP.ask, { cam: T.b }),
        ]);
        q.rest(false);
        s.team.held = false;
        s.signs.off = false;
        N.point(q, W.me);
        /* he asks: the friend goes to the empty sangar */ const given = s.signs.given,
          own = m.tries > 2,
          away = Math.hypot(flank.x - post.x, flank.z - post.z) || 1,
          lie = { x: flank.x + ((flank.x - post.x) / away) * 1.5, z: flank.z + ((flank.z - post.z) / away) * 1.5 };
        let sent = false,
          there = false,
          since = 0,
          again = 0;
        t = 0;
        m.goal(...GOAL.send, { way: false, nudge: line(m, NUDGE.send) });
        m.mark('goal', V(flank.x, flank.y + 1.3, flank.z), 'objective', MARK.wall, true);
        m.teach('m14-send', TEACH.sign, { done: () => sent });
        s.signs.marked = V(flank.x, flank.y, flank.z);
        await m.until((dt) => {
          t += dt;
          if (!sent && ((s.signs.given > given && s.signs.last?.sign === 'go') || (own && t > 6))) {
            sent = true;
            Q.asked++;
            chat(m, TOP.going);
          }
          if (sent && !there) {
            /* only he goes, and to the sandbags, wherever the hero pointed */ if (!p0.able || flat(p0.pos, lie) < 2.5 || (since += dt) > 30) there = true;
            else if ((again -= dt) < 0) {
              again = 1.5;
              p0.order('go', lie);
              for (const o of s.team.mates) if (o !== p0 && o.able && o.deed === 'go') o.order('come');
            }
          }
          return there;
        });
        s.signs.marked = null;
        m.did();
        N.point(q, p0.soldier);
        chat(m, TOP.turns, TOP.now);
        let went = false,
          cried = false;
        t = 0;
        m.goal(...GOAL.wolf, { way: false, nudge: line(m, NUDGE.wolf) });
        m.mark('goal', head, 'objective', MARK.boss, true);
        m.teach('m14-wolf', TEACH.wolf, { done: () => went });
        await m.until((dt) => {
          t += dt;
          if (!went && ((g.input.pressed('Digit1') && !g.ui.blocking) || (own && t > 8)) && s.send(q)) {
            went = true;
            t = 0;
          }
          if (went && !down && t > 14) {
            went = false;
            s.wolf?.heel();
          }
          if (!cried && went && !down && s.wolf && flat(s.wolf.position, post) < 3.5 && t > 0.3) {
            cried = true;
            chat(m, TOP.off);
          }
          return down;
        });
        g.ui.unmark('goal');
        m.did();
        N.point(q, null);
        g.audio.music('tense');
        s.wolf?.heel();
        await m.use(...GOAL.take, () => V(boss.position.x, boss.position.y + 0.7, boss.position.z), KEY.rifle, 2.6, undefined, {
          name: MARK.boss,
          nudge: line(m, NUDGE.take),
          way: false,
        });
        void P.play('pickup', { speed: 0.8 });
        g.audio.play('gun_down', { pos: boss.position });
        q.remove();
        Q.carried = s.carried;
        const lies = () => boss.position;
        await m.scene([
          beat(m, TOP.over, { cam: m.shot(() => P.position, P.yaw, { az: 0.5, d: 2.2, h: 1.7, look: 1.45, fov: 38 }) }),
          beat(m, TOP.clever, { cam: m.shot(lies, P.yaw + PI, { az: 0.4, d: 2.4, h: 0.9, look: 0.3, fov: 40 }) }),
          beat(m, TOP.alone, { cam: m.shot(() => P.position, P.yaw, { az: -0.4, d: 3.4, h: 1.9, look: 1.3, fov: 44 }) }),
        ]);
        m.still();
      },
    },
    {
      id: 'end',
      back: async (m) => {
        if (m.data.storm) return;
        const H = await theHill(m),
          p = H.on(H.pts.length - 6);
        await resume(m, { x: p.x, z: p.z, yaw: H.yaw(H.pts.length - 6) }, 23.6);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          s = S(m),
          H = s.H,
          Q = keep(m),
          n = H.pts.length - 1,
          c = H.on(n - 2),
          jan = m.data.hero !== 'latif',
          spot = (dx: number, dz: number) => {
            const x = c.x + dx,
              z = c.z + dz;
            return { x, z, y: g.world.floorAt(x, z, c.y + 2) };
          },
          to = (p: { x: number; z: number }, q: { x: number; z: number }) => atan2(q.x - p.x, q.z - p.z);
        await stage(
          m,
          'end',
          async () => {
            s.sweep();
            minds(g).clear();
            combat(g).guns.draw(null);
            m.people.get('qader')?.remove();
            g.sky.scene({ season: 'autumn', weather: 'fair' });
            hour(m, 6.2);
            s.far.on = false;
            s.team.held = true;
            s.signs.off = true;
            s.sends = false;
            const me = spot(2.6, 1.2),
              qd = spot(0, 0);
            P.teleport(me.x, me.z, to(me, qd), me.y);
            s.place((i) => {
              const p = spot(4.2 + (i % 3) * 1.2, -0.6 + i * 1.1);
              return { ...p, yaw: to(p, qd) };
            });
            s.wolf?.place(me.x + 0.9, me.z + 1.4, to(me, qd));
            void s.wolf?.stay(me.x + 0.9, me.z + 1.4, to(me, qd));
            const stand = (id: string, model: NpcModel, name: string, dx: number, dz: number, look: number, anim?: string) => {
              const p = spot(dx, dz);
              return m.person(id, model, name, { ...p, yaw: to(p, qd) }, { look, anim });
            };
            const role = as('qader');
            stand('qader', role.model, B, 0, 0, role.look, 'sit_ground').faceTo(null);
            stand('kaka', 'elder_man', K, 1.2, 2.6, 0);
            stand('marzia', 'woman_a', MARZIA, -0.6, 2.9, 2);
            stand('teacher', 'woman_a', TEACHER, -2.1, 2.2, 1);
            const d = desk(),
              t = spot(-2.2, -1.6);
            d.position.set(t.x, t.y, t.z);
            d.rotation.y = to(t, qd) + PI;
            g.scene.add(d);
            g.engine.adopt(d);
            m.data.desk = d;
            m.after(() => d.removeFromParent());
          },
          DAWN,
        );
        const boss = m.people.get('qader')!,
          k = m.people.get('kaka')!,
          mz = m.people.get('marzia')!,
          te = m.people.get('teacher')!,
          p0 = s.pal,
          lat = () => (jan ? p0.pos : P.position),
          d = m.data.desk as THREE.Object3D,
          bell = V(d.position.x, d.position.y + 0.9, d.position.z),
          face = (n: { position: V3 }, az = 0.4, dist = 2) =>
            m.shot(() => n.position, to(n.position, boss.position), { az, d: dist, h: 1.6, look: 1.5, fov: 38 });
        g.audio.music('explore');
        await m.scene([
          beat(m, END.cliff, { cam: m.shot(() => boss.position, to(boss.position, k.position), { az: 0.9, d: 6.5, h: 2.3, look: 0.9, fov: 46 }) }),
          beat(m, END.flour, { cam: face(mz) }),
          beat(m, END.list, { cam: face(te, -0.4) }),
          beat(m, END.brother, { cam: m.shot(lat, to(lat(), boss.position), { az: 0.4, d: 1.9, h: 1.6, look: 1.5, fov: 36 }) }),
          beat(m, END.north, { cam: m.shot(() => boss.position, to(boss.position, lat()), { az: 0.35, d: 2.2, h: 1.0, look: 0.8, fov: 38 }) }),
          beat(m, END.receipt, { cam: face(mz, -0.3, 2.4), do: () => g.audio.play('paper', { pos: mz.position }) }),
          beat(m, END.judge, { cam: face(k, 0.3) }),
        ]);
        /* his telephone rings, and nobody answers Kabul */ let ring = 0,
          on = true;
        m.each((dt) => {
          if (on && (ring -= dt) < 0) {
            ring = 3.2;
            g.audio.play('line_ring', { pos: bell });
          }
        });
        chat(m, END.rings);
        await m.use(...GOAL.phone, () => bell, KEY.answer, 2.6, undefined, { name: MARK.phone, nudge: line(m, NUDGE.phone), way: false });
        on = false;
        const ear = d.getObjectByName('ear'),
          call = raise(P as never, handset());
        m.after(() => call.end(), true);
        const me = () => P.position;
        /* a lamp on every roof, from the hill outwards */ const R = s.light_roofs(c),
          view = V(c.x + 4, c.y + 2.6, c.z + 5),
          over = {
            from: view.toArray(),
            to: [view.x + 1.5, view.y + 0.8, view.z + 1] as [number, number, number],
            look: [c.x - 420, c.y - 95, c.z - 520] as [number, number, number],
            fov: 44,
            dur: 9,
            ease: 'linear' as const,
          };
        let lit = false;
        m.each((dt) => {
          if (lit) R.shown = min(R.all, R.shown + dt * max(6, R.all / 11));
        });
        const J = two(m, () => (jan ? P.position : p0.pos), lat);
        await m.scene([
          beat(m, END.bamyan, {
            cam: m.shot(me, P.yaw, { az: 0.5, d: 2.1, h: 1.6, look: 1.5, fov: 38 }),
            do: () => {
              if (ear) ear.visible = false;
              call.up(1e9, true);
            },
          }),
          beat(m, END.nobody, { cam: m.shot(me, P.yaw, { az: -0.4, d: 1.7, h: 1.6, look: 1.5, fov: 34 }) }),
          beat(m, END.roofs, {
            cam: over,
            do: () => {
              call.down();
              lit = true;
              g.audio.music('finale');
            },
          }),
          { secs: 4, cam: over },
          beat(m, END.key, { cam: J.b }),
          beat(m, END.where, { cam: J.a }),
          { secs: 3, cam: over },
        ]);
        const all = trucks(past(m));
        m.facts = [
          [COUNT.time, took(Q.t)],
          [COUNT.trucks, outOf(min(all, Q.stopped), all)],
          [FACTS.carried, num(max(Q.carried, s.carried))],
          [FACTS.help, num(Q.asked)],
        ];
      },
    },
  ],
};
export default M;
