import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { num, type Pair } from '../../../../core/read';
import type { CameraShot } from '../../../../core/types';
import { Ear } from '../../../chapter2/night';
import type { Help } from '../../../guide';
import type { Beat, Run } from '../../../run';
import { joinWolf, wolfKit, type Gorgak } from '../../../team/wolf';
import { Glow, glowSample, TONES } from '../../glow';
import type { TaleMission } from '../../info';
import { flat, V } from '../../noise';
import { crust, Trail, trailSamples, type Sign } from '../../pieces/trail';
import type { Line } from '../../words';
import { Flock } from './flock';
import {
  BARK,
  BEHIND,
  BRIDGE,
  COME,
  CRATES,
  FIELDS,
  FLOCK as HERDED,
  HERD,
  HILL,
  LOOK,
  MEET as BESIDE,
  MEN as STAND2,
  MOUTH,
  OFF,
  PASTURE,
  SMELL,
  STAND,
  START,
  STRIP,
  WEST,
  WHEELS,
  WOLF,
} from './place';
import { breadSamples, crate, net, rope } from './props';
import {
  CALL,
  count,
  END,
  FACTS,
  FLOCK,
  FOUND,
  GOAL,
  HERDER,
  HINT,
  KEYS,
  LABEL,
  LATER,
  LOST,
  lost,
  MEET,
  MEN,
  MISSION,
  ONE,
  SHEPHERD,
  STUCK,
  TALK,
  TEACH,
  TIP,
  TWO,
  WHY,
} from './words';
type V3 = THREE.Vector3;
type P2 = { x: number; z: number; yaw?: number };
const { sin, cos, atan2, min } = Math;
const say = (l: Line, o: Beat = {}): Beat => ({ who: l[0], text: l[1], dari: l[2], secs: l[3], ...o });
/** Lines while he plays on. */
const chat = (m: Run, ...ls: Line[]) => {
  for (const l of ls) void m.g.ui.say(...l);
};
/** A goal of words.ts with the line of the same name for when he is stuck. */
const goal = (m: Run, k: keyof typeof GOAL, o: Help = {}) => {
  const n = k === 'hill' ? STUCK.track : STUCK[k];
  m.goal(...(GOAL[k] as [Pair, Pair]), { nudge: n as Help['nudge'], way: false, ...o });
};
const on = (m: Run, p: P2, up = 0) => V(p.x, m.g.world.floorAt(p.x, p.z) + up, p.z);
const spot = (m: Run, p: P2) => ({ x: p.x, z: p.z, y: m.g.world.floorAt(p.x, p.z), yaw: p.yaw ?? 0 });
const near = (m: Run, p: P2, r: number) => flat(m.g.player.position, p) < r;
const face = (a: P2, b: P2) => atan2(b.x - a.x, b.z - a.z);
/** Until their bodies are there and drawn: a scene must not begin with a rope in the air or a man without a head. */
function drawn(m: Run, who: Person[]) {
  let t = 0,
    calm = 0;
  return m.until((dt) => {
    t += dt;
    calm = who.every((n) => n.rig) && !m.g.engine.gate?.busy ? calm + dt : 0;
    return calm > 0.3 || t > 8;
  });
}
/** To a checkpoint. After a loss he is there already and need not wait. */
async function arrive(m: Run, p: P2) {
  const here = near(m, p, 90);
  m.put(spot(m, p));
  if (!here) {
    await ground(m);
    m.put(spot(m, p));
  }
}
/** Things on the ground, gone with the mission. */
function lay<T extends THREE.Object3D>(m: Run, o: T, p: P2, up = 0) {
  o.position.copy(on(m, p, up));
  o.rotation.y = p.yaw ?? 0;
  m.g.scene.add(o);
  m.g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}

/** What this morning is made of. Made anew when he comes back to a checkpoint. */
class Morning {
  glow: Glow;
  trail: Trail | null = null;
  flock: Flock | null = null;
  dog: Gorgak | null = null;
  men: Person[] = [];
  /** more light on the ground, drawn each frame */ extra: ((l: Glow) => void) | null = null;
  found = 0;
  constructor(public m: Run) {
    const g = m.g;
    this.glow = new Glow(g);
    g.scene.add(this.glow.mesh);
    g.engine.adopt(this.glow.mesh);
    m.each((dt) => {
      const l = this.glow;
      l.begin();
      if (g.player.state !== 'scripted') {
        this.trail?.update(dt);
        this.trail?.draw(l);
        this.extra?.(l);
      }
      l.end();
    }, true);
    m.after(() => {
      this.glow.mesh.removeFromParent();
      this.glow.mesh.geometry.dispose();
    });
  }
  sheep(at: P2 = HERDED) {
    return (this.flock ??= new Flock(this.m, at));
  }
  async wolf(at: P2) {
    if (this.dog) {
      this.dog.place(at.x, at.z, at.yaw);
      return this.dog;
    }
    return (this.dog = await joinWolf(this.m, at, { foes: () => this.men, marks: false }));
  }
  /** The two of them: nets and ropes, no guns. */
  hunters(at: P2[]) {
    const m = this.m;
    this.men = at.map((p, i) => {
      const n = m.person('hunter' + i, i ? 'looter_b' : 'looter_a', i ? TWO : ONE, spot(m, p), { look: 51 + i, health: 60 }) as unknown as Person,
        o = i ? net() : rope();
      n.held = { o, k: 'Spine2', off: i ? NET : ROPE };
      n.root.add(o);
      m.g.engine.adopt(o);
      return n;
    });
    return this.men;
  }
  part() {
    for (const n of this.men.splice(0)) {
      this.m.people.delete(n.id);
      n.remove();
    }
  }
}
const back = (x: number, y: number, z: number, e: THREE.Euler) =>
  new THREE.Matrix4()
    .makeRotationFromQuaternion(new THREE.Quaternion(-0.49, -0.51, -0.49, 0.51).normalize())
    .multiply(new THREE.Matrix4().makeRotationFromEuler(e).setPosition(x, y, z));
const NET = back(0, 0.02, -0.24, new THREE.Euler(0, 0, 0.45)),
  ROPE = back(0.02, -0.02, -0.17, new THREE.Euler(0, Math.PI / 2, 0));
const day = (m: Run) => (m.data.s03 ??= new Morning(m)) as Morning;
/** A cut to another place, a little later, once the ground there has loaded. */
async function cut(m: Run, p: P2, f?: () => unknown) {
  const g = m.g;
  await m.guard(g.ui.fade(1, 0.8));
  g.ui.hush();
  m.put(spot(m, p));
  await ground(m);
  m.put(spot(m, p));
  await m.guard(f?.());
  await m.wait(0.4);
}
function ground(m: Run) {
  let t = 0,
    calm = 0;
  const W = window as unknown as { __valley?: { busy: number } };
  return m.until((dt) => {
    t += dt;
    calm = W.__valley?.busy ? 0 : calm + dt;
    return calm > 0.6 || t > 14;
  });
}

/** Follows signs to the last one. A marker stands on the first sign, and on the next whenever he has lost the way. */
async function follow(m: Run, signs: Sign[], g0: 'track' | 'hill', said: Record<number, Line>) {
  const g = m.g,
    d = day(m),
    t: Trail = (d.trail = new Trail(m, signs, {
      onFind: (i) => {
        d.found++;
        g.audio.play('ui_objective', { vol: 0.35 });
        g.ui.unmark('goal');
        if (said[i]) chat(m, said[i]);
      },
      onLost: (w, n) => {
        const l = lost(w, n);
        g.ui.remark(l[0], [l[1], l[2]]);
      },
    }));
  goal(m, g0, { left: () => signs.length - t.next });
  let shown = false;
  m.each(() => {
    const want = !t.done && (t.next === 0 || t.lost);
    if (want && !shown) g.ui.mark({ id: 'goal', pos: () => t.at(), kind: 'objective', label: LABEL.track, beam: true });
    shown = want;
  });
  m.after(() => g.ui.unmark('goal'), true);
  await m.until(() => t.done);
  m.did();
}

/** The sheep over the tracks, before the hunters come to the first one that is still to be seen. */
async function cover(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    f = d.sheep(),
    t = (d.trail = new Trail(m, STRIP, { from: STRIP.length })),
    all = STRIP.length,
    slow = 1 + min(3, m.tries) * 0.3,
    done = () => STRIP.filter((_, i) => t.covered(i) >= 1).length;
  if (!m.tries) {
    let q = 0;
    await m.until((dt) => (q += dt) > 7 || !g.ui.talking);
    const y = (x: number, z: number) => g.world.heightAt(x, z),
      eye: CameraShot = {
        from: [-2430, y(-2430, -76.5) + 1.7, -76.5],
        to: [-2431.5, y(-2431.5, -77.2) + 1.5, -77.2],
        look: [-2438.5, y(-2438.5, -81.3) + 0.35, -81.3],
        fov: 46,
        dur: 8,
      };
    await m.scene([say(FLOCK.voices, { cam: () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 2.4, h: 1.6, fov: 40 }) }), say(FLOCK.idea, { cam: eye })]);
  }
  const men = d.hunters([
    { x: COME[0][0], z: COME[0][1], yaw: -1.2 },
    { x: COME[0][0] + 1.6, z: COME[0][1] + 1.4, yaw: -1.2 },
  ]);
  chat(m, FLOCK.how);
  goal(m, 'behind');
  m.tip = LOST[1];
  g.audio.music('tense');
  let gone = -14 * slow,
    round = false,
    n = 0,
    told = 0;
  men.forEach(
    (q, i) =>
      void (async () => {
        await m.until(() => gone > i * 0.7);
        for (const [x, z] of COME) await m.guard(q.walkTo(x + i * 1.2, z + i * 1.3, { stop: 1 }));
      })().catch(() => {}),
  );
  g.ui.mark({ id: 'hunters', pos: () => men[0].position, kind: 'enemy', label: LABEL.hunters });
  m.after(() => {
    g.ui.unmark('hunters');
    g.ui.unmark('goal');
    g.ui.meter(null);
    d.extra = null;
  }, true);
  const next = () =>
    STRIP.map((s, i) => ({ s, i }))
      .filter(({ i }) => t.covered(i) < 1)
      .sort((a, b) => flat(a.s, f.middle) - flat(b.s, f.middle))[0]?.s;
  m.mark('goal', () => (round ? on(m, next() ?? STRIP[0]) : on(m, BEHIND)), 'objective', LABEL.here, true);
  d.extra = (l) => {
    if (round)
      STRIP.forEach((s, i) => {
        if (t.covered(i) < 1) l.ring(s.x, s.z, 1.3, 0.5, TONES.lamp, 0.35 + 0.25 * sin(g.time * 2.4 + i));
      });
  };
  await m.until((dt) => {
    gone += dt;
    if (!round) {
      f.shy = !near(m, BEHIND, 11) || near(m, BEHIND, 2.6);
      if (near(m, BEHIND, 2.6)) {
        round = true;
        f.shy = true;
        m.did();
        goal(m, 'sheep', { left: () => STRIP.reduce((s, _, i) => s + 1 - Math.floor(t.covered(i) * 4) / 4, 0) });
        m.teach('sheep', TEACH.shout, { when: () => near(m, f.middle, 14) });
        m.mark('goal', () => on(m, next() ?? STRIP[0]), 'objective', LABEL.over, true);
      }
    }
    f.lean = next() ?? null;
    if (P.state === 'foot' && g.input.pressed('KeyE') && f.call() && !g.ui.talking) chat(m, FLOCK.hey);
    STRIP.forEach((s, i) => {
      if (t.covered(i) < 1) t.cover(i, t.covered(i) + f.over(s) * dt * 0.75);
    });
    const c = done();
    if (c !== n) {
      n = c;
      g.audio.play('ui_objective', { vol: 0.35 });
      if (c === 2 && told < 1) {
        told = 1;
        g.ui.remark(FLOCK.good[0], [FLOCK.good[1], FLOCK.good[2]]);
      }
    }
    g.ui.meter(count(c, all), c, all);
    const seen = STRIP.find((s, i) => t.covered(i) < 1 && men.some((q) => flat(q.position, s) < 4)),
      gap = min(...STRIP.filter((_, i) => t.covered(i) < 1).map((s) => flat(men[0].position, s)));
    if (gap < 45 && told < 2) {
      told = 2;
      chat(m, FLOCK.close);
    }
    if (seen) {
      m.fail(...LOST);
    }
    return c === all;
  });
}
/** They come and ask him, as if the sheep were his. */
async function asked(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    f = d.sheep(),
    A = { x: STAND.x + 3.4, z: STAND.z + 0.6 },
    B = { x: STAND.x + 3.1, z: STAND.z - 1.3 };
  g.ui.unmark('hunters');
  g.ui.unmark('goal');
  g.ui.meter(null);
  m.goal(null);
  await m.guard(g.ui.fade(1, 0.5));
  g.ui.hush();
  P.crouching = false;
  m.put(spot(m, STAND));
  P.setControl(false);
  f.shy = false;
  f.place({ x: STAND.x - 3.6, z: STAND.z - 3 });
  d.part();
  const [a, b] = d.hunters([
    { ...A, yaw: face(A, STAND) },
    { ...B, yaw: face(B, STAND) },
  ]);
  a.faceTo(P.position);
  b.faceTo(P.position);
  await drawn(m, d.men);
  await m.wait(0.5);
  void g.ui.fade(0, 0.6);
  const him = () => m.shot(() => P.position, P.yaw, { az: -0.45, d: 2.1, h: 1.6, fov: 38 }),
    them = () => m.shot(() => a.position.clone().lerp(b.position, 0.5), a.yaw, { az: 0.35, d: 3, h: 1.6, look: 1.35, fov: 42 }),
    all = (): CameraShot =>
      m.shot(() => P.position.clone().lerp(a.position, 0.3), P.yaw + Math.PI / 2, { az: 0.2, d: 6.8, h: 1.9, look: 0.9, fov: 46, dur: 7 });
  await m.scene([
    say(TALK.end, { cam: all, do: () => void a.play('point') }),
    say(TALK.you, { cam: them }),
    say(TALK.no, { cam: him }),
    say(TALK.caves, { cam: them }),
    say(TALK.crates, {
      do: () => {
        a.faceTo(null);
        b.faceTo(null);
        void a.walkTo(A.x + 6, A.z - 16);
        void b.walkTo(B.x + 7, B.z - 15);
      },
    }),
    say(TALK.first, { cam: him }),
  ]);
  m.still();
  await m.guard(g.ui.fade(1, 0.6));
  d.part();
  g.ui.letterbox(false);
  g.ui.hud(true);
  d.trail = null;
}

/** He calls, stands still and hears where Gorgak is. */
async function call(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    D = await d.wolf(WOLF),
    ear = new Ear(m);
  void D.stay(WOLF.x, WOLF.z, WOLF.yaw, 'lie');
  goal(m, 'call');
  m.teach('call', TEACH.call);
  let cool = 0,
    wait = -1,
    moved = false,
    heard = false,
    idle = 0;
  await m.until((dt) => {
    const v = Math.hypot(P.velocity.x, P.velocity.z);
    cool -= dt;
    if (g.input.pressed('KeyH') && cool <= 0 && P.state === 'foot') {
      cool = 4;
      wait = 2.6;
      moved = false;
      idle = 0;
      chat(m, CALL.shout);
      g.audio.play('whistle', { pos: P.position, vol: 0.7 });
      void P.play('wave', { upper: true });
    }
    if (wait > 0) {
      if (v > 0.6 && wait < 1.7) moved = true;
      if ((wait -= dt) <= 0) {
        if (moved) chat(m, CALL.still);
        else {
          heard = true;
          D.act('howl');
          ear.show(face(P.position, D.position), 0.3, 4);
        }
      }
    } else if ((idle += dt) > 12) {
      idle = 0;
      D.act('howl');
      ear.show(face(P.position, D.position), 0.3, 3);
    }
    return heard;
  });
  m.did();
  await m.wait(1.6);
  chat(m, CALL.there);
  goal(m, 'come');
  m.mark('goal', () => D.position, 'objective', LABEL.wolf, true);
  await m.until(() => near(m, D.position, 5));
}
/** The bread, and the two are together again. */
async function meet(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    D = d.dog!;
  let gave = false;
  goal(m, 'give');
  m.mark('goal', () => D.position, 'objective', LABEL.wolf);
  g.interact.add({
    id: 'bread',
    pos: () => D.position,
    r: 2.8,
    label: LABEL.bread,
    priority: 9,
    enabled: () => !gave && P.state === 'foot',
    run: () => {
      gave = true;
    },
  });
  m.after(() => g.interact.remove('bread'), true);
  await m.until(() => gave);
  m.did();
  g.ui.unmark('goal');
  g.interact.remove('bread');
  m.goal(null);
  P.crouching = false;
  P.setControl(false);
  const a = on(m, WOLF),
    b = { ...BESIDE, yaw: face(BESIDE, WOLF) },
    food = { x: a.x + sin(WOLF.yaw) * 0.72, z: a.z + cos(WOLF.yaw) * 0.72 };
  P.teleport(b.x, b.z, b.yaw, g.world.floorAt(b.x, b.z));
  D.place(WOLF.x, WOLF.z, WOLF.yaw);
  D.freeze(true);
  const loaf = crust();
  void P.play('pickup');
  g.audio.play('cloth', { pos: P.position, vol: 0.6 });
  const both =
      (dur = 6) =>
      () =>
        m.shot(() => a.clone().lerp(P.position, 0.5), b.yaw + Math.PI / 2, { az: 0.35, d: 3.3, h: 1.05, look: 0.75, fov: 42, dur }),
    wolf = () => m.shot(() => D.position, WOLF.yaw, { az: 0.55, d: 2.1, h: 0.75, look: 0.55, fov: 38 }),
    him = () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 1.9, h: 1.3, look: 1.2, fov: 38 });
  await m.scene([
    say(MEET.hello, {
      cam: both(),
      do: () => {
        lay(m, loaf, food, 0.02);
        D.body.do('sniff');
      },
    }),
    say(MEET.leg, {
      cam: wolf,
      do: () => {
        D.body.do('tug');
        g.audio.play('bite', { pos: D.position });
        void P.play('squat', { loop: true });
      },
    }),
    say(MEET.why, {
      cam: him,
      do: () => {
        loaf.visible = false;
        D.look(P.position.clone().setY(P.position.y + 0.9), 5);
      },
    }),
    say(MEET.growl, {
      cam: wolf,
      do: () => {
        D.look(on(m, STAND2[0], 1), 6);
        D.act('growl');
      },
    }),
  ]);
  void P.play(null);
  m.put(spot(m, { ...BESIDE, yaw: face(BESIDE, STAND2[0]) }));
  D.freeze(false);
  D.heel();
}
/** Two men between him and the crates. He may fight with Gorgak or have him lure them away. When the guns of this story know a fight without shots, this is theirs. */
async function past(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    D = d.dog!,
    men = d.hunters(STAND2);
  let open = false;
  g.audio.music('tense');
  men.forEach((n, i) => {
    g.ui.mark({ id: 'foe' + i, pos: () => n.position, kind: 'enemy', label: LABEL.hunter, near: 90 });
    g.interact.add({
      id: 'knock' + i,
      pos: () => n.position,
      r: 1.8,
      label: LABEL.knock,
      priority: 6,
      enabled: () => !n.down && !open && P.state === 'foot' && cos(n.yaw) * (P.position.z - n.position.z) + sin(n.yaw) * (P.position.x - n.position.x) < 0.2,
      run: () => {
        void P.play('punch_r', { upper: true });
        g.audio.play('thud', { pos: n.position });
        n.struck(999, P.position, true);
      },
    });
  });
  m.after(
    () =>
      men.forEach((_, i) => {
        g.ui.unmark('foe' + i);
        g.interact.remove('knock' + i);
      }),
    true,
  );
  goal(m, 'look');
  m.teach('scout', TEACH.look);
  m.tip = TIP;
  g.input.use = 'gun';
  const free = () => {
    if (g.input.use === 'gun') g.input.use = '';
  };
  m.after(free, true);
  let asked = false,
    seen = false;
  const alarm = (l?: Line) => {
    if (open) return;
    open = true;
    free();
    g.audio.music('chase');
    if (l) m.warn([l[0], l[1], l[2]]);
    goal(m, 'fight', { left: () => men.filter((n) => !n.down).length });
    g.ui.unmark('goal');
    for (const n of men) if (!n.down) n.faceTo(null);
  };
  /* they run to him from wherever they stand, and strike when they are there */ let step = 0;
  const rush = (dt: number) => {
    const now = (step -= dt) <= 0;
    if (now) step = 0.8;
    for (const n of up())
      if (!n.hostile) {
        if (flat(n.position, P.position) < 9) n.setHostile(true, { damage: 7, aggro: 70 });
        else if (now) void n.walkTo(P.position.x, P.position.z, { run: true, stop: 3 });
      }
    men.forEach((n, i) => {
      if (n.down) g.ui.unmark('foe' + i);
    });
  };
  m.on('npc:hit', ({ npc }) => {
    if (men.some((n) => (n as unknown) === npc)) alarm();
  });
  const spotted = (r = 9) =>
      men.some(
        (n) =>
          !n.down &&
          flat(n.position, P.position) < (P.crouching ? r * 0.45 : r) &&
          cos(n.yaw) * (P.position.z - n.position.z) + sin(n.yaw) * (P.position.x - n.position.x) > 0,
      ),
    up = () => men.filter((n) => !n.down),
    key = (k: string) => P.state === 'foot' && g.input.pressed(k);
  await m.until(() => {
    if (spotted()) alarm(MEN.seen);
    if (!asked && key('Digit1')) {
      asked = true;
      void P.play('point', { upper: true });
      void D.scout(...LOOK).then(() => (seen = true));
    }
    return open || up().length < 2 || seen || (asked && D.known.size > 1);
  });
  let way: 'none' | 'lure' | 'seize' = open ? 'seize' : 'none',
    t = 0,
    bit = false;
  if (!open) {
    m.did();
    chat(m, MEN.two);
    goal(m, 'choose');
  }
  const seize = async (first?: Person) => {
    bit = true;
    const q = first && !first.down ? first : up().sort((a, b) => flat(b.position, P.position) - flat(a.position, P.position))[0];
    if (q) await D.seize(q);
    D.heel();
  };
  await m.until((dt) => {
    if (way === 'none') {
      if (key('Digit2')) {
        way = 'lure';
        void P.play('point', { upper: true });
        chat(m, MEN.go);
        void D.lure(...BARK, OFF).then(() => D.heel());
      } else if (key('Digit3')) {
        way = 'seize';
        void P.play('point', { upper: true });
        chat(m, MEN.go);
        void seize().then(() => alarm());
      } else if (spotted()) alarm(MEN.seen);
    }
    if (way === 'lure' && !open) {
      const b = D.deed === 'lure' && flat(D.position, { x: BARK[0], z: BARK[1] }) < 2.5;
      if (b && t === 0) {
        t = 0.01;
      }
      if (t > 0) {
        t += dt;
        if (t > 0.9 && t - dt <= 0.9) {
          chat(m, MEN.bark);
          men.forEach((n, i) => {
            n.faceTo(null);
            void n.walkTo(BARK[0] + 2 + i * 1.6, BARK[1] - 1 + i, { run: true, stop: 1 }).then(() => n.faceTo(on(m, { x: BARK[0] - 8, z: BARK[1] - 2 }, 1.4)));
          });
        }
        if (t > 5 && t - dt <= 5) {
          chat(m, MEN.away);
          goal(m, 'slip');
          m.mark('goal', on(m, WHEELS), 'objective', LABEL.wheels, true);
        }
        if (t > 5 && spotted(6)) alarm(MEN.seen);
        if (t > 5 && near(m, WHEELS, 4)) return true;
      }
    }
    if (open) {
      rush(dt);
      way = 'seize';
      if (!bit) {
        t += dt;
        if (t > 1) void seize();
      }
    }
    return !up().length;
  });
  m.did();
  if (!up().length) {
    D.heel();
    await m.wait(1);
    chat(m, MEN.down);
  }
  g.audio.music('explore');
  (m.data.keep ??= {}).fought = way === 'seize';
}
/** The wheels, the crates, and the two numbers. */
async function numbers(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    D = d.dog!;
  boxes(m);
  if (flat(D.position, P.position) > 16) D.place(P.position.x - 1.5, P.position.z + 1);
  D.heel();
  await m.use(...(GOAL.smell as [Pair, Pair]), on(m, WHEELS), LABEL.smell, 3.2, undefined, {
    name: LABEL.wheels,
    nudge: STUCK.smell as Help['nudge'],
    way: false,
  });
  chat(m, MEN.wheels);
  goal(m, 'follow');
  m.mark('goal', () => D.position, 'objective', LABEL.wolf);
  void D.track(SMELL, { wait: 9 });
  await m.until(() => near(m, CRATES, 5));
  m.did();
  m.goal(null);
  g.ui.unmark('goal');
  await m.guard(g.ui.fade(1, 0.35));
  g.ui.hush();
  d.part();
  const s = { x: CRATES.x - 0.7, z: CRATES.z + 2.6 },
    w = { x: CRATES.x - 2.2, z: CRATES.z + 1.9 };
  P.crouching = false;
  m.put(spot(m, { ...s, yaw: face(s, CRATES) }));
  P.setControl(false);
  D.place(w.x, w.z, face(w, CRATES));
  D.freeze(true);
  D.body.rest = 'sit';
  await m.wait(0.5);
  void g.ui.fade(0, 0.5);
  const c = on(m, CRATES),
    y = CRATES.yaw,
    close = (dx: number): CameraShot => {
      const X = c.x + cos(y) * dx,
        Z = c.z - sin(y) * dx;
      return {
        from: [X + sin(y) * 2.5 + 0.5, c.y + 1.25, Z + cos(y) * 2.5],
        to: [X + sin(y) * 2.1 + 0.3, c.y + 1.1, Z + cos(y) * 2.1],
        look: [X, c.y + 0.42, Z],
        fov: 44,
        dur: 6,
        ease: 'linear',
      };
    },
    wide = () => m.shot(() => P.position, P.yaw, { az: 2.5, d: 4.6, h: 2, look: 0.9, fov: 46, dur: 7 }),
    him = () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 2, h: 1.6, fov: 38 });
  await m.scene([
    say(END.empty, { cam: close(0) }),
    say(END.know, { cam: him }),
    say(END.cliff, { cam: wide }),
    say(END.home, {
      cam: () => m.shot(() => D.position, D.body.yaw, { az: 0.6, d: 2.6, h: 0.9, look: 0.6, fov: 40 }),
      do: () => {
        D.freeze(false);
        D.act('howl');
      },
    }),
  ]);
  m.facts = [
    [FACTS.tracks, num(d.found)],
    [FACTS.men, m.data.keep?.fought ? FACTS.out : FACTS.tricked],
  ];
}
function boxes(m: Run) {
  if (m.data.boxes) return;
  m.data.boxes = true;
  const { x, z, yaw } = CRATES,
    c = cos(yaw),
    s = sin(yaw);
  lay(m, crate(0), { x: x - c * 0.98, z: z + s * 0.98, yaw });
  lay(m, crate(1), { x: x + c * 0.98, z: z - s * 0.98, yaw: yaw - 0.1 });
}

const BREAD: TaleMission = {
  id: 's03_bread',
  ...MISSION,
  at: [BRIDGE.x, BRIDGE.z],
  hour: 5.5,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  sky: { season: 'summer', weather: 'fog' },
  tale: 'sangar',
  city: 'bamyan',
  order: 3,
  needs: ['s02_latif'],
  hint: HINT,
  heroes: ['jan'],
  brings: { wolf: 'with' },
  keys: [
    [['Shift'], 'Run', ['L3']],
    [['E'], KEYS.shout, ['Y']],
    [['H'], KEYS.call, ['RB']],
    [['1'], KEYS.look, ['D-pad left']],
    [['2'], KEYS.bark, ['D-pad up']],
    [['3'], KEYS.seize, ['D-pad right']],
    [['Left click'], 'Hit', ['X']],
    [['Q'], 'Guard', ['LB']],
  ],
  warm: async () => {
    const g = (window as unknown as { __game: Run['g'] }).__game;
    return [glowSample(), ...trailSamples(), ...breadSamples(), ...(await wolfKit(g))];
  },
  steps: [
    {
      id: 'bridge',
      back: (m) => {
        m.put(spot(m, BRIDGE));
        day(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          old = m.person('herder', 'elder_man', SHEPHERD, spot(m, HERD), { look: 3 });
        day(m);
        g.audio.music('explore');
        void g.audio.prepare?.('wolf');
        const him = (az: number, d: number) => () => m.shot(() => P.position, P.yaw, { az, d, h: 1.65, fov: 40, dur: 7 });
        await m.scene([say(WHY.hurt, { cam: him(-0.6, 3.4) }), say(WHY.bread, { cam: him(0.5, 2.3) })]);
        goal(m, 'talk', { way: undefined });
        m.mark('goal', () => old.position, 'objective', LABEL.herder, true);
        let hit = false;
        g.interact.add({
          id: 'herder',
          pos: () => old.position,
          r: 2.6,
          label: LABEL.ask,
          priority: 5,
          enabled: () => !hit,
          run: () => {
            hit = true;
          },
        });
        m.after(() => g.interact.remove('herder'), true);
        await m.until(() => hit);
        m.did();
        g.ui.unmark('goal');
        g.interact.remove('herder');
        m.goal(null);
        const a = { x: HERD.x + sin(HERD.yaw) * 1.7, z: HERD.z + cos(HERD.yaw) * 1.7 };
        P.teleport(a.x, a.z, face(a, HERD), g.world.floorAt(a.x, a.z));
        old.faceTo(P.position);
        const his = () => m.shot(() => old.position, HERD.yaw, { az: 0.42, d: 2.3, h: 1.6, fov: 38 }),
          mine = () => m.shot(() => P.position, P.yaw, { az: -0.42, d: 2.2, h: 1.6, fov: 38 });
        await m.scene([
          say(HERDER.thief, { cam: his, do: () => void old.play('talk_a', { loop: true }) }),
          say(HERDER.mine, { cam: mine }),
          say(HERDER.nets, { cam: his }),
          say(HERDER.where, { do: () => void old.play('point') }),
          say(HERDER.take, {
            cam: () => m.shot(() => P.position.clone().lerp(old.position, 0.5), P.yaw + Math.PI / 2, { az: 0.2, d: 3.6, h: 1.6, look: 1.2, fov: 40 }),
            do: () => {
              void P.play('pickup');
              g.audio.play('cloth', { pos: P.position });
            },
          }),
        ]);
        void old.play(null);
        old.faceTo(null);
      },
    },
    {
      id: 'fields',
      back: (m) => {
        m.put(spot(m, { x: HERD.x - 3, z: HERD.z + 1, yaw: -1.4 }));
        day(m);
      },
      enter: (m) => {
        m.g.audio.music('explore');
        return follow(m, FIELDS, 'track', { 0: FOUND.first, 2: FOUND.wool, 5: FOUND.crumbs, 7: FOUND.west });
      },
    },
    {
      id: 'west',
      back: async (m) => {
        await arrive(m, WEST);
        day(m).sheep();
      },
      enter: async (m) => {
        const g = m.g;
        if (!near(m, WEST, 60)) {
          let t = 0;
          await m.until((dt) => (t += dt) > 2.6 && (t > 10 || !g.ui.talking));
          await cut(m, WEST, () => {
            day(m).trail = null;
            day(m).sheep();
          });
          void g.ui.fade(0, 0.8);
        }
        chat(m, LATER);
        await follow(m, PASTURE, 'track', { 1: FOUND.fresh, 4: FOUND.bed });
      },
    },
    {
      id: 'sheep',
      back: async (m) => {
        await arrive(m, { x: -2392, z: -66, yaw: -1.4 });
        day(m).sheep();
      },
      enter: async (m) => {
        await cover(m);
        await m.wait(0.8);
        await asked(m);
      },
    },
    {
      id: 'hill',
      back: async (m) => {
        await arrive(m, START);
        day(m);
      },
      enter: async (m) => {
        const g = m.g;
        m.put(spot(m, START));
        const f = day(m).sheep();
        f.place(HERDED);
        f.shy = true;
        f.lean = null;
        g.audio.music('explore');
        await m.wait(0.3);
        void g.ui.fade(0, 0.7);
        await follow(m, HILL, 'hill', { 2: FOUND.wool, 5: FOUND.fresh, 8: FOUND.caves });
      },
    },
    {
      id: 'call',
      back: async (m) => {
        await arrive(m, MOUTH);
      },
      enter: async (m) => {
        boxes(m);
        await call(m);
        await meet(m);
      },
    },
    {
      id: 'men',
      back: async (m) => {
        await arrive(m, { ...BESIDE, yaw: face(BESIDE, STAND2[0]) });
        await day(m).wolf({ x: BESIDE.x - 1.4, z: BESIDE.z + 0.6, yaw: 1 });
        boxes(m);
      },
      enter: past,
    },
    {
      id: 'crates',
      back: async (m) => {
        const p = { x: -2813, z: -42, yaw: 0.9 };
        await arrive(m, p);
        await day(m).wolf({ x: p.x - 1.4, z: p.z + 0.6, yaw: 1 });
      },
      enter: numbers,
    },
  ],
};
export default BREAD;
