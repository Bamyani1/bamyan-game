import type { Hero } from '../../../../actors/player';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import { elements } from '../../../../combat/elements';
import { soldier, type Man } from '../../../../combat/soldier';
import type { Kind } from '../../../../combat/kinds';
import type { Soldier } from '../../../../combat/types';
import type { Pair } from '../../../../core/read';
import type { V3 } from '../../../../core/types';
import type { Beat, Run } from '../../../run';
import { joinTeam, type Team } from '../../../team/mate';
import { giveSigns, type Signs } from '../../../team/signs';
import { NightClock, type Night } from '../../pieces/clock';
import { MATE } from '../../words';
import { fresh, IDS, on, posts, sky, T, type P2 } from './places';
import type { Post } from './post';
import { CLOCK, FIRST, HILL, ME, NABI, names, PAL, SABUR, TIP, WAY, type HillId, type Said } from './words';
/** What lives from the first step to the last, and what is kept at a checkpoint. */
export interface Keep {
  night: Night;
  mode: 'one' | 'all';
  order: HillId[];
  /** guns without a pin */ pins: HillId[];
  /** crews that saw him before their gun was silent */ loud: HillId[];
  heard: boolean;
  taught: boolean;
  /** what he was told of the special ones */ met?: string[];
  t: number;
  snap?: { step: string; was: string };
}
export interface World {
  clock: NightClock;
  team: Team;
  signs: Signs;
  posts: Map<HillId, Post>;
  light: { pos: V3; k: number } | null;
}
export const keep = (m: Run) => (m.data.keep ??= anew(m.step)) as Keep;
/** Without anything kept: the advice of Kaka was followed up to here. */
const anew = (step: number): Keep => {
  const night = fresh(),
    order: HillId[] = ['view', 'lib', 'yurt'];
  night.min = [T.start, 231, 252, 269][step] ?? 280;
  if (step > 1) night.cover = 0;
  const pins = order.slice(0, Math.max(0, Math.min(3, step - 1)));
  for (const id of pins) night.state[id] = 'silent';
  return { night, mode: 'one', order, pins, loud: [], heard: false, taught: step > 1, t: 0 };
};
/** What was true at the beginning of this step comes back after a loss; the first time it is written down. */
export function checkpoint(m: Run, step: string) {
  const k = keep(m);
  if (k.snap?.step === step) {
    if (m.data.world) return;
    Object.assign(k, JSON.parse(k.snap.was));
  } else {
    const { snap: _, ...rest } = k;
    k.snap = { step, was: JSON.stringify(rest) };
  }
}
export const W = (m: Run) => m.data.world as World;
const who = (m: Run) => names(m.data.hero);
export const line = (m: Run, l: Said): [string, string, string?] => {
  const [me, pal] = who(m);
  return [l[0] === ME ? me : l[0] === PAL ? pal : l[0], l[1], l[2]];
};
export const chat = (m: Run, ...l: Said[]) => m.chat(l.map((q) => line(m, q)));
export const beat = (m: Run, l: Said, cam?: Beat['cam'], more: Partial<Beat> = {}): Beat => {
  const [w, text, dari] = line(m, l);
  return { who: w, text, dari, cam, ...more };
};
export const hero = (m: Run) => m.g.player as unknown as Hero & { crouching: boolean };
export const mate = (m: Run, id: string) => W(m).team.mates.find((q) => q.id === id);
/** The light he carries himself, 0 to 1. */
export const lamp = (s: Soldier, k: number) => {
  (s as Man).lamp = k;
};
/** The friends: his oldest one, the driver, and a farmer of the valley. */
const FRIENDS = (m: Run) => {
  const [, pal, fa] = who(m),
    latif = m.data.hero === 'latif';
  return [
    { id: 'pal', name: [pal, fa] as [string, string], model: latif ? ('hero' as const) : MATE.model, look: latif ? 0 : MATE.look, gun: 'ak' as const },
    { id: 'sabur', name: [SABUR, 'صبور'] as [string, string], model: 'man_c' as const, look: 2, gun: 'enfield' as const },
    { id: 'nabi', name: [NABI, 'نبی'] as [string, string], model: 'man_b' as const, look: 3, gun: 'enfield' as const },
  ];
};
/** Everything that is there all night, made once; `at`: where he and his friends stand. */
export async function begin(m: Run, at: { x: number; z: number; yaw: number }): Promise<World> {
  if (m.data.world) return W(m);
  const g = m.g,
    k = keep(m),
    w = combat(g),
    list = FRIENDS(m);
  m.put(on(g, [at.x, at.z], at.yaw));
  g.ui.chart(true);
  const team = await joinTeam(
    m,
    list.map((f, i) => ({
      id: f.id,
      name: f.name,
      model: f.model,
      look: f.look,
      at: { x: at.x - Math.sin(at.yaw) * 2 + Math.cos(at.yaw) * (i - 1) * 1.9, z: at.z - Math.cos(at.yaw) * 2 - Math.sin(at.yaw) * (i - 1) * 1.9, yaw: at.yaw },
      health: 130,
    })),
    {
      bleed: 75,
      arm: (p: Person, q) => {
        return soldier(g, p, { side: 'us', gun: list.find((f) => f.id === q.id)!.gun, health: 130, spare: 400, skill: 0.45, press: 0.35 });
      },
    },
  );
  const clock = new NightClock(m, posts(), k.night, T.sun, CLOCK, sky),
    world: World = (m.data.world = { clock, team, signs: giveSigns(m, team), posts: new Map(), light: null });
  clock.hide = true;
  clock.onCall = (p, how) => {
    const id = p.id as HillId,
      post = world.posts.get(id);
    if (post?.near) post.ring();
    if (how === 'quiet') {
      if (post?.near) chat(m, WAY.allQuiet[id]);
      return;
    }
    if (how === 'covered') {
      void m.wait(1.2).then(
        () => chat(m, WAY.kaka[id], WAY.kakaAfter),
        () => {},
      );
      return;
    }
    if (!k.heard) {
      k.heard = true;
      chat(m, WAY.missed(HILL[id]));
    }
  };
  /* a shot is heard on the other hills */ m.after(
    w.onNoise((_, loud) => {
      if (loud < 60 || !clock.on || k.mode === 'all') return;
      const any = clock.wake();
      if (any && !k.heard) {
        k.heard = true;
        void m.wait(2.5).then(
          () => chat(m, WAY.heard),
          () => {},
        );
      }
    }),
  );
  g.audio.prepare?.('guns');
  let title = false;
  m.each((dt) => {
    k.t += dt;
    /* not under the title */ if (g.ui.titled !== title) {
      title = g.ui.titled;
      world.signs.off = title;
    }
    clock.note = [`${CLOCK.pins[0]}: ${k.pins.length} / 3`, `${CLOCK.pins[1]}: ${'۰۱۲۳'[k.pins.length]} از ۳`];
    for (const q of world.posts.values()) q.tick(dt);
  }, true);
  /* one real light, on the lamp of the gun he is at */ world.light = g.heritage.lantern(true);
  m.after(() => g.heritage.lantern(false));
  elements(g).ambient = () => 0.16;
  const lamps = (p: V3, from: V3) => {
    let l = 0;
    for (const q of world.posts.values()) l = Math.max(l, q.glow(p, from));
    return l;
  };
  g.world.shines.add(lamps);
  m.after(() => g.world.shines.delete(lamps));
  m.after(() => w.clear());
  return world;
}
/** His rifle, and what belongs to it. */
export async function arm(m: Run) {
  const G = combat(m.g).guns;
  if (G.own.some((q) => q.gun.id === 'enfield')) {
    for (const q of G.own) if (q.gun.id === 'enfield') q.spare = Math.max(q.spare, 40);
    return;
  }
  await m.guard(G.give('enfield', { spare: 40 }));
}
/** All friends beside him, at once. */
export function together(m: Run, at: P2, yaw: number, ids = ['pal', 'sabur', 'nabi']) {
  const t = W(m).team,
    s = Math.sin(yaw),
    c = Math.cos(yaw);
  let i = 0;
  const spots = t.spread({ x: at[0] - s * 2.6, z: at[1] - c * 2.6 }, 3);
  for (const q of t.mates) {
    const there = ids.includes(q.id),
      j = i++;
    q.rise(1);
    /* those who are elsewhere tonight stand where nobody looks */ if (there) q.place(spots[j].x, spots[j].z, yaw);
    else q.place(-971 + j * 3, -640, yaw);
    if (!there) q.order('stay');
    q.soldier?.rest(!there);
  }
}
/** The machine gunner and the sharpshooter: what to do is said when one first shoots or aims, and is the advice after a loss as long as he stands. */
export function special(m: Run, men: () => Soldier[], plain: () => Pair) {
  const met = (keep(m).met ??= []),
    up = (kind: Kind) => men().some((s) => s.alive && s.kind === kind),
    tell = (kind: keyof typeof FIRST) => {
      if (met.includes(kind)) return;
      met.push(kind);
      m.warn(line(m, FIRST[kind]));
    };
  m.after(
    m.g.on('combat:shot', ({ by }) => {
      if ((by as Soldier | null)?.kind === 'gunner') tell('gunner');
    }),
    true,
  );
  m.each(() => {
    if (men().some((s) => s.alive && s.glint)) tell('sharp');
    const mg = up('gunner'),
      far = up('sharp');
    m.tip = mg && far ? TIP.both : mg ? TIP.gunner : far ? TIP.sharp : plain();
  });
  m.after(() => {
    m.tip = null;
  }, true);
}
export const left = (m: Run) => IDS.filter((id) => !keep(m).pins.includes(id));
