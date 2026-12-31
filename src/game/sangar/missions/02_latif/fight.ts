import { combat } from '../../../../combat';
import { look as type } from '../../../../combat/foe';
import { gunModel } from '../../../../combat/models';
import type { GunTruck } from '../../../../combat/truck';
import { rank } from '../../../../actors/people';
import type { Run, Step } from '../../../run';
import { Fires, type Blaze } from '../../../../world/fire';
import { Man } from '../../guards';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import { HOT, KIND } from '../../pieces/aim';
import { build, Waves, type Built } from '../../pieces/cover';
import { hardy } from '../../pieces/hardy';
import { stopFor } from '../../trap';
import { begin, night } from './common';
import { desk } from './desk';
import { nearing } from './fight_before';
import { calls } from './fight_talk';
import { AIM, LOST, RUNNER, TAKE } from './fight_words';
import { CRATE, POST } from './place';
import { POST as ALL, POST_DARK, POST_NO_EAST, POST_NO_NORTH } from './post.space';
import { turns } from './stand';
import { said } from './voices';
import { DO, NOTE, TEACH } from './words';
type Look = ConstructorParameters<typeof Man>[1];
/** s from the end of the call until the first men, and after a loss */ const CALM = 20,
  AGAIN = 12,
  /** and after the first shot */ SOON = 3,
  /** and when they have found him at the desk */ CAUGHT = 6,
  /** s after a loss in which nobody counts him, until he moves or shoots */ REST = 30,
  /** s until the gun truck comes, and after a loss */ TRUCK = 45,
  TRUCK_AGAIN = 30,
  /** the gun aims at a man's chest; at one it does not see it aims so much lower, m */ LOW = 0.45,
  /** the first burst of the heavy gun, and how many of its bullets sandbags hold: two bursts at him */ BURST = 13,
  HOLD = 14,
  /** a guard this near when they have found him is in it from the first moment, m, and so many of them */ NEAR = 45,
  MOST = 3,
  /** a guard this near runs to where his group sets out, m; only while the screen is dark he is there at once */ SEEN = 75,
  /** s that a new task stands large in the middle; its bar comes after that */ CARD = 3.5,
  /** what the gun truck bears: about three magazines, a third of that counts while it drives */ PLATES = 900,
  /** above this it was the gas bottle */ BLAST = 150,
  /** of a bullet at the man behind the gun; he has 150 */ TOUGH = 0.45,
  /** down the road to where the first of them come out */ ROAD = { x: 217, z: -227 },
  /** the lamps from the far end of the road to the crate, by their place in LAMPS */ ROW = [1, 0, 3, 2, 4, 5],
  /** s that the word about the runner stands there at most */ WARNS = 12;
/** What burns across the street at both ends while they come: whoever stands before it stands out dark. */
const BURNS: Blaze[] = [
  { x: 205, z: -227.1, yaw: -Math.PI / 2, wide: 5.5, size: 3.6, smoke: 0.6 },
  { x: 299, z: -237.8, yaw: -Math.PI / 2, wide: 6, size: 3.6, smoke: 0.6 },
];
/** Both ends of the street burn until `out` is called: then they die down, and the road is free for the gun truck. */
function burns(m: Run) {
  const f = new Fires(m.g, undefined, false);
  let k = 1,
    out = false,
    gone = false;
  for (const b of BURNS) f.add(b);
  const end = () => {
    if (!gone) f.clear();
    gone = true;
  };
  m.each((dt) => {
    if (gone) return;
    if (out) {
      k -= dt / 3;
      if (k <= 0) return end();
      for (const q of f.list) q.k = k;
      f.changed();
    }
    f.update(dt);
  }, true);
  m.after(end, true);
  return () => (out = true);
}
/** The cover and the lamps of the post: they stand there all night. */
function place(m: Run): Built {
  const b = (m.data.post ??= build(m, ALL)) as Built;
  if (!m.data.heavy) {
    m.data.heavy = true;
    b.heavy(() => (m.data.tak as Night | undefined)?.truck ?? null, HOLD);
  }
  return b;
}
/** Whoever has pulled the cable of a pickup has fewer men against him. */
const space = (n: Night) => {
  const on = (id: string) => n.lights.live.some((h) => h.p.id === id);
  return on('light2') ? (on('light3') ? ALL : POST_NO_EAST) : on('light3') ? POST_NO_NORTH : POST_DARK;
};
/** Back at the post after a loss: whole, both guns, and at least one bandage. */
function again(m: Run, men: boolean) {
  const g = m.g,
    n = begin(m, men, POST);
  if (!men) n.trucks();
  m.put({ x: POST.x, z: POST.z, y: g.world.floorAt(POST.x, POST.z), yaw: -Math.PI / 2 });
  n.rifle.take({ back: true });
  void combat(g).guns.give('ak', { spare: 90 });
  m.data.ak = m.data.fresh = true;
  n.mend.least(1);
  void n.gas();
  return n;
}
/** After the fight the post stands as he has left it: for whoever comes back to a later checkpoint. */
export function left(m: Run) {
  place(m).lamps.forEach((_, i) => m.data.post.glow(i, 1));
  night(m).trucks();
  open(night(m));
}
/** He has time to look about: nobody counts him before he does something himself. */
async function settled(m: Run) {
  if (!m.tries) return;
  const P = m.g.player.position,
    at = P.clone(),
    me = combat(m.g).me,
    r = night(m).rifle,
    shots = r.shots;
  let t = 0;
  me.safe = m.g.time + REST;
  await m.until((dt) => (t += dt) > REST || flat(P, at) > 2 || r.shots > shots);
  me.safe = 0;
}
/** Everybody knows of him now, and no light sends him elsewhere. */
function open(n: Night) {
  n.fight = n.lights.over = true;
  n.lights.onFound = () => {};
  n.clock = null;
  n.m.g.ui.timer(null);
  n.m.g.ui.meter(null);
  /* how to hide is no longer any help */ n.m.g.ui.sweep();
  /* nor where the searchlights stand: their signs would hang over the men */ for (const h of n.lights.live) n.m.g.ui.unmark(h.p.id);
}
/** One of their guns lies on the crate until he takes it. */
function spare(m: Run) {
  const g = m.g,
    guns = combat(g).guns,
    at = V(CRATE.x, g.world.floorAt(CRATE.x, CRATE.z) + 0.5, CRATE.z);
  if (m.data.ak || guns.own.some((w) => w.gun.id === 'ak')) return () => true;
  let off = () => {},
    gone = false;
  const clear = () => {
    gone = true;
    g.interact.remove('ak');
    off();
  };
  void gunModel(g, 'ak').then(({ o }) => {
    if (gone) return;
    o.position.copy(at);
    o.rotation.set(0, Math.PI / 2 + 0.13, Math.PI / 2);
    g.scene.add(o);
    g.engine.adopt(o);
    off = () => o.removeFromParent();
  });
  g.interact.add({
    id: 'ak',
    pos: () => at,
    r: 2.3,
    label: TAKE,
    priority: 5,
    enabled: () => !g.player.vehicle && !night(m).bottle?.held,
    run: () => {
      clear();
      g.audio.play('gun_ready', { pos: at });
      void guns.give('ak', { spare: 90 });
    },
  });
  m.after(clear);
  return () => gone;
}
/** Those who come, and in their places whoever of the guards still stands. */
function waves(m: Run, b: Built, kind: boolean) {
  const n = night(m),
    S = n.squad,
    P = m.g.player.position,
    foe = (k: Man) => ({ n: k.n, s: k.s, walks: !m.data.fresh && flat(k.pos, P) < SEEN }),
    s = space(n),
    places = s.waves.flatMap((w) => w.men).filter((c) => !c.kind).length,
    /* found at the desk: whoever is near is on him already. Else they fall back to their groups first */ hot = (k: Man) =>
      !!n.keep.unread && !m.tries && flat(k.pos, P) < NEAR && (!!k.head?.awake || k.sees),
    up = [...S.alive].sort((a, c) => +hot(c) - +hot(a) || flat(a.pos, P) - flat(c.pos, P)),
    awake = Math.min(up.filter(hot).length, MOST);
  /* nobody of those who talk at a pickup shoots before his turn */ n.idle.clear();
  /* the streets far away keep their guards */ for (const k of up.splice(places)) k.leave();
  S.doors = s.waves.flatMap((w) => w.men.flatMap((c) => c.from.slice(0, 1)));
  S.rally(P);
  return new Waves(m, s, {
    place: b,
    rules: kind ? KIND : HOT,
    kind,
    here: { men: up.map(foe), awake },
    man: (c, i) => {
      const [x, z] = c.from[0] ?? c.at,
        { model, look } = c.kind ? type(c.kind, i) : rank(c.rank ?? 'soldier', i),
        k = new Man(S, model as Look, look, [{ x, z }], undefined, c.kind);
      S.men.push(k);
      return foe(k);
    },
  });
}
export const fight: Step = {
  id: 'fight',
  back: (m) => {
    if (!m.data.tak) again(m, true);
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = night(m),
      b = place(m),
      kind = m.tries > 1;
    n.dismiss(true);
    open(n);
    const w = (m.data.waves = waves(m, b, kind)),
      armed = spare(m),
      calm = m.tries ? AGAIN : n.keep.unread ? CAUGHT : CALM,
      shots = n.rifle.shots;
    const die = burns(m),
      /** he has set out and still stands */ runner = () => n.squad.alive.some((k) => k.s.kind === 'runner' && (k.going || !k.s.resting));
    let ran = 0;
    m.each((dt) => {
      const on = runner();
      if (on || ran) ran += on ? dt : WARNS;
      m.tip = on ? LOST.runner : LOST.men;
    });
    g.audio.music('tense');
    void said(m)
      .once(['7.1'])
      .catch(() => {});
    m.teach('down', TEACH.down, { when: () => w.t > -8 && !ran, done: () => P.crouching });
    m.teach('shoot', TEACH.shoot, { when: () => n.squad.alive.some((q) => q.sees), done: () => n.rifle.shots > shots });
    m.teach('load', TEACH.load, { when: () => n.rifle.clip < 3 && n.rifle.spare > 0 && n.rifle.loading < 0, done: () => n.rifle.loading >= 0 });
    m.teach('runner', RUNNER, { when: () => ran > 0, done: () => ran > WARNS });
    m.goal(...(armed() ? AIM.armed : AIM.ready), { way: false });
    /* from the wall with the telephone his view goes to where he has to go, or to the road */ turns(m, armed() ? ROAD : CRATE);
    if (!armed()) m.mark('ak', V(CRATE.x, g.world.floorAt(CRATE.x, CRATE.z) + 0.6, CRATE.z), 'objective', TAKE);
    nearing(m, n, w);
    await settled(m);
    w.begin(calm);
    m.near('men', () => w.left, undefined, w.total);
    calls(m, n, w);
    let lamp = 0,
      has = armed(),
      tough = false,
      was = -1,
      shown = -1,
      here = 0;
    m.each((dt) => {
      if (!has && armed()) {
        has = true;
        g.ui.unmark('ak');
        if (w.t < 0) {
          m.goal(...AIM.armed, { way: false });
          if (!w.met) turns(m, ROAD);
        }
      }
      /* how many there are he knows from the start, and when they come */ if ((here += dt) > CARD && shown !== w.left)
        g.ui.meter(NOTE.left((shown = w.left)), shown, w.total);
      g.ui.timer(w.t < 0 ? -w.t : null);
      /* he has begun it himself */ if (w.t < -SOON && (w.met || n.rifle.shots > shots)) w.t = -SOON;
      if (!tough && w.ready) {
        tough = true;
        hardy(m, n.squad.men, kind);
      }
      while (lamp < ROW.length && w.t + calm > ((lamp + 0.4) * calm) / (ROW.length + 0.6)) b.light(ROW[lamp++]);
      if (w.t < 0 || w.left === was) return;
      if (was < 0) g.audio.music('chase');
      was = w.left;
      m.goal(...AIM.hold, { left: () => w.left });
    });
    await m.until(() => w.over);
    die();
    g.ui.unmark('ak');
    g.ui.meter(null);
    g.audio.music(null);
    m.did();
    await m.wait(3);
    if (n.keep.unread) await desk(m);
  },
};
/** Steel plates before the engine and before the man at the gun: a magazine into them while it drives stops nothing. The bottle stops it at once. */
function armour(t: GunTruck) {
  const v = t.car,
    hurt = v.damage.bind(v),
    take = t.take.bind(t);
  v.health = v.maxHealth = PLATES;
  v.damage = (k) => hurt(k > BLAST ? v.maxHealth * 9 : t.mode === 'come' ? k * 0.3 : k);
  /* with the man at the gun hit, the driver doesn't get away with it */ Object.assign(t, { go: () => {}, gone: () => {} });
  t.take = (w) => take({ ...w, damage: w.damage * (w.damage > BLAST ? 1 : TOUGH) });
}
export const truck: Step = {
  id: 'truck',
  back: (m) => {
    if (!m.data.tak) again(m, false);
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = night(m),
      b = place(m);
    open(n);
    n.squad.hot = true;
    n.mend.least(1);
    b.lamps.forEach((l, i) => l.k < 1 && b.glow(i, 1));
    m.tip = LOST.truck;
    n.squad.saw(P.position);
    n.trap = stopFor(g, POST);
    const bottle = () => (n.bottle && !n.bottle.gone ? n.bottle : null),
      laid = () => !!bottle() && !bottle()!.held && flat(bottle()!.pos, n.trap!) < 5;
    let shown = '';
    const goal = () => {
      const k = n.truck ? 'stop' : laid() || !n.bottle || n.bottle.gone ? 'wait' : 'trap';
      if (k === shown) return;
      shown = k;
      m.goal(...AIM[k], { way: false, left: k === 'stop' ? () => n.truck!.car.health : undefined });
    };
    const spot = V(n.trap.x, g.world.floorAt(n.trap.x, n.trap.z) + 1, n.trap.z);
    let marked: 'gas' | 'spot' | null = null;
    m.each(() => {
      if (!n.truck?.fate) goal();
      /* the bottle until he has it, then the place for it */ const now = !bottle() ? null : bottle()!.held ? 'spot' : 'gas';
      if (now === marked) return;
      marked = now;
      if (!now) g.ui.unmark('gas');
      else g.ui.mark({ id: 'gas', pos: now === 'gas' ? () => n.bottle!.pos : spot, kind: 'objective', label: now === 'gas' ? DO.gas : DO.here });
    });
    m.after(() => g.ui.unmark('gas'), true);
    await settled(m);
    if (!n.truck) {
      n.clock = m.tries ? TRUCK_AGAIN : TRUCK;
      await m.until(() => !!n.truck);
    }
    g.audio.music('chase');
    const t = n.truck!,
      v = t.car as typeof t.car & { fwd: { x: number; z: number }; x: { fx: { puff(...a: unknown[]): void } } };
    armour(t);
    m.near('truck', () => (t.fate ? 0 : t.car.health), undefined, t.car.maxHealth);
    const { once } = said(m);
    void m
      .until(() => !!t.fate || t.mode === 'hold' || flat(v.position, P.position) < 75)
      .then(() => once(['7.8'], () => !t.fate, { now: true }))
      .catch(() => {});
    let fired = 0,
      smoke = 0,
      here = 0,
      told = false;
    m.on('combat:shot', (e) => {
      if (e.by === t) fired++;
    });
    m.each((dt) => {
      if (t.fate) return;
      if ((here += dt) > CARD) g.ui.meter(DO.truck, v.health, v.maxHealth);
      /* the men who called it have said where he is */ if (!told && t.mode === 'hold') {
        told = true;
        t.learn(P.position);
        (t as unknown as { sure: number }).sure = 1;
      }
      /* the first burst goes into the wall above him: he sees what this gun does */ if (fired < BURST) t.known.y = P.position.y + 1.6;
      /* then it tears what he hides behind */ else if (!t.sees) t.known.y = g.world.floorAt(t.known.x, t.known.z, P.position.y + 1) - LOW;
      const hurt = 1 - v.health / v.maxHealth;
      if (hurt > 0.15 && (smoke += dt * (3 + hurt * 10)) > 1) {
        smoke = 0;
        const p = v.position;
        v.x.fx.puff('smoke', p.x + v.fwd.x * 1.7, p.y + 1.1, p.z + v.fwd.z * 1.7, Math.random() - 0.5, 0.7, Math.random() - 0.5, 0.35, 0.3 + hurt * 0.6);
      }
    });
    await m.until(() => !!t.fate);
    g.ui.meter(null);
    m.data.fate = t.fate;
    /* whichever of the two he has hit: the truck stands there and burns */ if (t.fate === 'gunner') {
      v.setAi({ mode: 'park' });
      await m.wait(0.9);
      g.vehicles.burst?.(v.position.clone(), v);
      /* the wreck stays */ Object.assign(v, { story: true });
      t.fate = 'burnt';
    }
    await m.wait(0.7);
    said(m).say('7.9', { now: true });
    await m.until(() => n.left === 0 && !g.ui.talking);
    g.audio.music(null);
    await m.wait(2.4);
    /* the burnt car stands there for the rest of the night */ n.keep.wreck = [v.position.x, v.position.z, v.yaw];
  },
};
