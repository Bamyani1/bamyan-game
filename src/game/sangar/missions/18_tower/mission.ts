import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import { arm, foe, look } from '../../../../combat/foe';
import { minds } from '../../../../combat/mind';
import type { Soldier } from '../../../../combat/types';
import { num, took, type Pair } from '../../../../core/read';
import type { Mission, Run } from '../../../run';
import { SIGN } from '../../../team/signs';
import type { TaleMission } from '../../info';
import { GUN } from '../../keys';
import { COUNT, THEM } from '../../words';
import { ride } from './cradle';
import { Drone } from './drone';
import { street } from './finish';
import { CAR, CRADLE, CRADLE_TOP, END, EYE, face, FRONT, GOODS, hull, LINE, LINE_TOP, OURS, RIM, ROOF, ROOM, ROPE, round, spot, START, YARD, type P2 } from './place';
import { pass, question, sheet } from './plan';
import { rope } from './rope';
import { alive, keep, stage, W, type Way } from './stage';
import { cradle as cradleThing, goodsDoor, quad, samples } from './things';
import { build, warn, wave } from './top';
import { CRADLE as CRADLE_WORDS, DRONE, FACTS, GOAL, HINT, LABEL, MISSION, NUDGE, PASS, PLAN, TALK, type Said } from './words';
/** The Glass Tower: a drone up the front, one of three ways up, the room on the roof, Farhad's bar, and down 58 m of glass on a rope. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  music = (m: Run, n: string) => m.g.audio.music(n as 'tense'),
  /** who comes up with her on each way; the others follow by the lift when the room is theirs */ WITH: Record<Way, string[]> = { cradle: ['arman', 'omid'], lift: ['arman', 'omid', 'farhad'], line: ['arman'] },
  ARRIVE: Record<Way, { x: number; inn: number }> = { cradle: CRADLE_TOP, lift: OURS, line: LINE_TOP },
  PICK: Record<Way, P2> = { cradle: [START.x + 5.9, START.z + 4.4], lift: [START.x + 3.7, START.z + 5.4], line: [START.x + 1.5, START.z + 6.45] },
  mate = (m: Run, id: string) => W(m).team.mates.find((q) => q.id === id)!,
  eyeAt = () => {
    const s = spot(EYE.x, EYE.inn);
    return V(s.x, ROOF + EYE.up + 1.6, s.z);
  };
/** What stands below for the whole mission: Sohrab with the car, the cradle at the foot of the glass, the goods door. */
function ground(m: Run) {
  if (m.data.ground) return m.data.ground as { cradle: ReturnType<typeof cradleThing>; door: { x: number; y: number; z: number } };
  const g = m.g,
    put = (o: THREE.Object3D, p: THREE.Vector3, yaw: number) => {
      o.position.copy(p);
      o.rotation.y = yaw;
      g.scene.add(o);
      g.engine.adopt(o);
      m.after(() => o.removeFromParent());
      return o;
    },
    c = cradleThing();
  put(c, face(CRADLE.x, YARD + 0.3, 1.38), FRONT.yaw);
  for (const w of c.wires) w.scale.y = RIM + 1.2 - YARD - 0.3 - 2.1;
  /* the door stands on the wall as it is built: a ray from the street finds it */ const nx = Math.sin(GOODS.yaw),
    nz = Math.cos(GOODS.yaw),
    gy = g.world.floorAt(GOODS.x + nx * 2, GOODS.z + nz * 2),
    wall = g.physics.raycast(V(GOODS.x + nx * 4, gy + 1.2, GOODS.z + nz * 4), V(-nx, 0, -nz), 8),
    door = wall ? { x: wall.point.x, z: wall.point.z } : GOODS;
  put(goodsDoor(), V(door.x, gy, door.z), GOODS.yaw);
  m.car('getaway', 'corolla', { ...CAR, y: g.world.floorAt(CAR.x, CAR.z) }, { keep: true });
  const s = mate(m, 'sohrab');
  s.place(CAR.x - 2.2, CAR.z + 0.5, CAR.yaw);
  s.order('stay');
  return (m.data.ground = { cradle: c, door: { ...door, y: gy } });
}
/** She is on the roof at `at`; who came with her stands behind her, the others wait below. */
function upThere(m: Run, at: { x: number; inn: number }, yaw: number) {
  const k = keep(m),
    w = stage(m, { ...spot(at.x, at.inn, yaw), y: ROOF + 0.05 }),
    t = build(m);
  ground(m);
  for (const i of k.marks ?? []) if (t.men[i]?.alive) m.g.ui.mark({ id: t.men[i].person.id, pos: () => t.men[i].position, kind: 'enemy', near: 90 });
  return { w, t, k };
}
function below(m: Run, ids: string[]) {
  ids.forEach((id, i) => {
    const q = mate(m, id);
    q.place(CAR.x - 1 + i * 1.5, CAR.z + 3.2, CAR.yaw);
    q.order('stay');
  });
}
function beside(m: Run, ids: string[], at: { x: number; inn: number }, come = true) {
  ids.forEach((id, i) => {
    const q = mate(m, id),
      s = spot(at.x + 1 + i * 1.1, at.inn + 1.2);
    q.place(s.x, s.z, FRONT.yaw, ROOF + 0.6);
    if (come) q.order('come');
  });
}
/** The sheet lies over the picture; she goes to one of three marks. */
async function choose(m: Run): Promise<Way> {
  const g = m.g,
    k = keep(m),
    t = build(m);
  let got: Way | null = null;
  const men = (k.marks ?? []).map((i): [number, number] => {
    const p = FRONT.in(V().copy(t.men[i].position));
    return [p.x, -p.z];
  });
  g.ui.over(sheet({ blind: !!k.blind, men, seen: k.seen ?? 0 }));
  m.after(() => g.ui.over(null), true);
  m.goal(...PLAN.goal, { way: false });
  (Object.keys(PICK) as Way[]).forEach((w, i) => {
    const id = 'way' + i,
      at = () => V(PICK[w][0], g.world.floorAt(...PICK[w]) + 0.2, PICK[w][1]);
    m.mark(id, at, 'place', [LABEL.one, LABEL.two, LABEL.three][i]);
    g.interact.add({ id, pos: at(), r: 1.1, label: PLAN.key, priority: 5, run: () => void (got = w) });
    m.after(() => g.interact.remove(id), true);
  });
  await m.until(() => !!got);
  for (const i of [0, 1, 2]) {
    g.interact.remove('way' + i);
    g.ui.unmark('way' + i);
  }
  m.did();
  g.ui.over(null);
  g.audio.play('ui_objective');
  return got!;
}
/** The goal says how many are left, as long as anybody is there. */
async function fight(m: Run, goal: (n: number) => [Pair, Pair], left: () => number, nudge?: Said) {
  let was = -1;
  m.near('men', left);
  await m.until(() => {
    const n = left();
    if (n !== was && n) {
      was = n;
      m.goal(...goal(n), { left, way: false, nudge });
    }
    return !n;
  });
  m.did();
}
/** Way 1: into the cradle with Arman and Omid, and up. */
async function byCradle(m: Run) {
  const g = m.g,
    k = keep(m),
    c = ground(m).cradle,
    foot = face(CRADLE.x, YARD + 0.1, 2.7);
  await m.use(...GOAL.cradle, foot, LABEL.in, 2.6, foot, { name: LABEL.cradle });
  c.visible = false;
  m.goal(...GOAL.crank, { way: false });
  let told = 0;
  const r = await ride(m, W(m).team, WITH.cradle.map((id) => mate(m, id)), CRADLE_WORDS, {
    knock: () => void (told++ || m.warn(TALK.knock)),
    lamp: () => m.warn(TALK.lamp),
    seen: () => {
      k.warned = true;
      m.warn(TALK.seen);
    },
  });
  if (m.over) return;
  m.data.rode = r;
  m.did();
  const s = spot(CRADLE_TOP.x, CRADLE_TOP.inn, FRONT.yaw + Math.PI);
  g.player.teleport(s.x, s.z, s.yaw, ROOF + 0.05);
  beside(m, WITH.cradle, CRADLE_TOP);
}
/** Way 2: the forged pass at the goods door, one question, then the lift. */
async function byLift(m: Run) {
  const g = m.g,
    k = keep(m),
    w = W(m),
    n = GOODS.yaw,
    D = ground(m).door,
    out = (d: number, side = 0) => ({ x: D.x + Math.sin(n) * d + Math.cos(n) * side, z: D.z + Math.cos(n) * d - Math.sin(n) * side }),
    L = look('guard', 5),
    man = m.person('checker', L.model, THEM.one, { ...out(1.1, 1.7), y: D.y, yaw: n }, { look: L.look }),
    card = pass();
  g.ui.over(card);
  m.after(() => g.ui.over(null), true);
  w.team.sign('come');
  await m.use(...PASS.read, () => man.position, PASS.show, 2.6, () => man.position, { name: LABEL.goods });
  /* he takes it out of her hand: from now on she has to know what stood on it */ const ask = PASS.asks[(m.tries + Math.floor(keep(m).t)) % PASS.asks.length],
    order = [0, 1, 2].sort((a, b) => ((a * 7 + m.tries * 3 + 1) % 3) - ((b * 7 + m.tries * 3 + 1) % 3)),
    box = question(
      ask.q,
      order.map((i) => ask.a[i]),
    );
  g.ui.over(box);
  man.faceTo(g.player.position);
  m.goal(...PASS.answer, { way: false });
  let pick = -1;
  await m.until(() => (pick = ['Digit1', 'Digit2', 'Digit3'].findIndex((c) => g.input.pressed(c))) >= 0);
  g.ui.over(null);
  m.did();
  m.data.asked = { right: order[pick] === 0 };
  if (order[pick] === 0) m.chat([TALK.passed]);
  else {
    k.warned = true;
    m.warn(TALK.failed);
    w.team.fire = 'free';
    const at = out(1.3, -3),
      men: Soldier[] = [
        arm(g, man as unknown as Person, 'guard', {}, { squad: 'door', leader: true }),
        foe(m, 'guard', 31, { ...at, y: D.y, yaw: n }, { id: 'door1', name: THEM.one, squad: 'door' }),
      ];
    m.data.door = men;
    minds(g).alarm(combat(g).me, 'them');
    music(m, 'chase');
    await fight(m, GOAL.door, () => alive(men));
    music(m, 'tense');
  }
  const d = out(1.1),
    door = V(d.x, D.y, d.z);
  await m.use(...GOAL.lift, door, LABEL.lift, 2.4, door, { name: LABEL.goods });
  await m.guard(g.ui.fade(1, 0.5));
  g.audio.play('lift_ride', { vol: 0.7 });
  await m.wait(4.2);
  const s = spot(OURS.x, OURS.inn, FRONT.yaw - Math.PI / 2);
  g.player.teleport(s.x, s.z, s.yaw, ROOF + 0.05);
  beside(m, WITH.lift, OURS);
  void g.ui.fade(0, 0.6);
}
/** Way 3: the drone has carried a thin line over the south end; she pulls the rope through and goes up with Arman. */
async function byLine(m: Run) {
  const g = m.g,
    foot = END.out(V(LINE.x, LINE.foot, 1.4)),
    d = quad(),
    from = V(START.x + 1.5, YARD + 1.4, START.z + 2),
    to = END.out(V(LINE.x, RIM + 1.2, -1.5));
  /* the drone takes the line up while they walk round the corner */ let t = 0;
  g.scene.add(d);
  g.engine.adopt(d);
  m.after(() => d.removeFromParent());
  m.each((dt) => {
    t = Math.min(1, t + dt / 14);
    const e = t * t * (3 - 2 * t);
    d.position.lerpVectors(from, foot, Math.min(1, e * 2.2));
    if (e > 0.45) d.position.lerpVectors(foot, to, (e - 0.45) / 0.55);
    d.position.y += 2.4 * Math.sin(Math.min(1, e * 2.2) * Math.PI) * (e < 0.45 ? 1 : 0);
    for (const r of d.spin) r.rotation.y += dt * 70;
  }, true);
  W(m).team.sign('come');
  await m.reach(...GOAL.foot, foot, { r: 3, label: LABEL.foot });
  m.chat([TALK.pull]);
  await m.until(() => t >= 1);
  await m.use(...GOAL.foot, foot, LABEL.pull, 2.6, foot, { name: LABEL.foot });
  for (let i = 0; i < 3; i++) {
    g.audio.play('cloth', { pos: foot, vol: 0.9, rate: 0.8 });
    await m.wait(0.9);
  }
  d.removeFromParent();
  m.goal(...GOAL.haul, { way: false });
  const land = spot(LINE_TOP.x, LINE_TOP.inn, END.yaw + Math.PI);
  m.data.hauled = await rope(m, { front: END, x: LINE.x, top: RIM, foot: LINE.foot, sides: LINE.sides, haul: 1.7 }, { out: RIM - LINE.foot - 0.05, up: true, land: { ...land, y: ROOF } });
  if (m.over) return;
  m.did();
  beside(m, WITH.line, LINE_TOP);
}
const M: TaleMission = {
  id: 's18_tower',
  ...MISSION,
  at: [START.x, START.z],
  hour: 18.2,
  traffic: 0.5,
  ambient: 0.6,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'kabul',
  order: 18,
  needs: [],
  hint: HINT,
  heroes: ['roya'],
  first: 'roya',
  wears: {},
  brings: (m) => ({ past: { watched: 100 - (keep(m).share ?? 0) } }),
  keys: [[['E'], 'Take a way on the sheet, end the drone flight', ['Y']], [['T'], 'Radio: one false order', ['D-pad up']], ...SIGN, ...GUN],
  warm: () => samples(),
  steps: [
    {
      id: 'drone',
      back: (m) => void (m.data.keep = undefined),
      enter: async (m) => {
        const g = m.g,
          w = stage(m, START),
          t = build(m),
          k = keep(m);
        ground(m);
        combat(g).calm(3);
        music(m, 'tense');
        w.team.fire = 'hold';
        w.team.sign('stay');
        m.chat(TALK.brief);
        await m.until(() => !g.ui.titled);
        const d = new Drone(m, { x: START.x + 1.5, y: g.world.floorAt(START.x + 1.5, START.z + 2) + 1.3, z: START.z + 2, yaw: START.yaw }, 90, { at: eyeAt(), o: t.eye }, () => t.men, DRONE);
        m.data.drone = d;
        m.mark('cam', eyeAt, 'objective', LABEL.cam);
        m.goal(...GOAL.fly, { way: false, nudge: NUDGE.fly });
        d.onHeard = () => m.warn(TALK.heard);
        let phase = 0,
          age = 0;
        await m.until((dt) => {
          age += dt;
          d.tick(dt);
          if (phase === 0 && d.p.y > ROOF + 1.5) {
            phase = 1;
            m.did();
            m.goal(...GOAL.spray, { way: false, nudge: NUDGE.fly });
          }
          if (phase < 2 && d.blind) {
            phase = 2;
            m.did();
            g.ui.unmark('cam');
            m.chat([TALK.blind]);
            m.goal(...GOAL.scout, { way: false, left: () => Math.max(0, Math.ceil(d.battery)) });
          }
          if (d.lost) return d.fallT > 1.8;
          return age > 2 && g.input.pressed('KeyE');
        });
        k.blind = d.blind;
        k.seen = d.seen.size;
        k.marks = t.men.map((s, i) => (d.seen.has(s) ? i : -1)).filter((i) => i >= 0);
        if (d.lost === 'shot') k.warned = true;
        const lost = d.lost;
        d.end();
        m.data.drone = undefined;
        g.ui.unmark('cam');
        m.did();
        m.chat([...(lost === 'shot' ? [TALK.shot] : lost === 'empty' ? [TALK.empty] : []), TALK.back(k.seen, !!k.blind)]);
        await m.wait(1);
      },
    },
    {
      id: 'way',
      back: () => {},
      enter: async (m) => {
        const w = stage(m, START),
          k = keep(m);
        build(m);
        ground(m);
        w.team.fire = 'hold';
        music(m, 'tense');
        m.chat([TALK.ways]);
        k.way = await choose(m);
        m.chat([TALK[k.way]]);
      },
    },
    {
      id: 'up',
      back: () => {},
      enter: async (m) => {
        const w = stage(m, START),
          k = keep(m),
          way = (k.way ??= 'cradle');
        build(m);
        ground(m);
        w.team.fire = 'hold';
        for (const q of w.team.mates) if (q.id !== 'sohrab') q.order(WITH[way].includes(q.id) ? 'come' : 'stay');
        music(m, 'tense');
        await { cradle: byCradle, lift: byLift, line: byLine }[way](m);
        if (m.over) return;
        if (k.warned) warn(m);
        m.chat([k.warned ? TALK.topWarned : TALK.top]);
      },
    },
    {
      id: 'room',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          way = (keep(m).way ??= 'cradle'),
          first = !m.data.world,
          { w, t, k } = upThere(m, ARRIVE[way], FRONT.yaw + Math.PI);
        if (first) {
          beside(m, WITH[way], ARRIVE[way]);
          below(m, ['omid', 'farhad'].filter((id) => !WITH[way].includes(id)));
        }
        if (k.warned) warn(m, true);
        w.team.fire = k.warned ? 'free' : 'hold';
        let loud = !!k.warned;
        if (loud) music(m, 'chase');
        m.each(() => {
          if (loud || !minds(g).squads.some((q) => q.side === 'them' && q.phase === 'fight' && q.up.length)) return;
          loud = true;
          w.team.fire = 'free';
          music(m, 'chase');
        });
        const mid = spot(ROOM.x, ROOM.inn);
        m.mark('room', () => V(mid.x, ROOF + 1.2, mid.z), 'objective', ['Room']);
        await fight(m, GOAL.room, () => alive(t.men), NUDGE.room);
        g.ui.unmark('room');
        w.team.fire = 'free';
        music(m, 'tense');
        m.chat(TALK.taken);
        await m.wait(2);
      },
    },
    {
      id: 'bar',
      back: (m) => void (keep(m).share = 0),
      enter: async (m) => {
        const g = m.g,
          way = (keep(m).way ??= 'cradle'),
          { w, t, k } = upThere(m, { x: ROOM.x, inn: ROOM.inn - 5.2 }, FRONT.yaw + Math.PI),
          far = ['arman', 'omid', 'farhad'].filter((id) => mate(m, id).pos.y < ROOF - 5),
          F = mate(m, 'farhad'),
          seat = t.room.localToWorld(t.room.seat.clone());
        /* who waited below comes out of the lift house now */ beside(m, far, OURS);
        w.team.fire = 'free';
        F.order('go', { x: seat.x, z: seat.z });
        m.goal(...GOAL.desk, { way: false });
        m.mark('desk', () => seat, 'objective', LABEL.desk);
        let wait = 0;
        await m.until((dt) => (wait += dt) > 16 || Math.hypot(F.pos.x - seat.x, F.pos.z - seat.z) < 1.6);
        if (Math.hypot(F.pos.x - seat.x, F.pos.z - seat.z) > 1.6) F.place(seat.x, seat.z, FRONT.yaw, ROOF + 0.6);
        F.order('stay');
        g.ui.unmark('desk');
        m.did();
        m.chat([TALK.start]);
        music(m, 'chase');
        const plan: { at: number; from: 'stairs' | 'lift'; n: number; told?: boolean; here?: boolean }[] = [
          { at: 14, from: 'stairs', n: 3 },
          { at: 52, from: 'lift', n: 3 },
          { at: 92, from: 'stairs', n: 4 },
          { at: 132, from: 'lift', n: 4 },
        ];
        const FULL = 170,
          men: Soldier[] = [],
          at = face(ROPE.x, ROOF + 0.6, -1.6);
        let pct = 0,
          T = 0,
          shown = -1,
          sure = 0,
          left = false,
          said = 0;
        const leave = {
          id: 'rope',
          pos: at,
          r: 2.2,
          label: LABEL.leave,
          priority: 5,
          enabled: () => pct > 3,
          run: () => {
            if (pct >= 100 || g.time < sure) return void (left = true);
            sure = g.time + 7;
            m.warn(TALK.early(Math.round(pct)));
          },
        };
        g.interact.add(leave);
        m.data.waves = men;
        m.after(() => g.interact.remove('rope'), true);
        m.after(() => g.ui.meter(null), true);
        m.mark('rope', () => at, 'place', LABEL.rope);
        await m.until((dt) => {
          T += dt;
          const works = F.able && Math.hypot(F.pos.x - seat.x, F.pos.z - seat.z) < 3;
          if (works && pct < 100) pct = Math.min(100, pct + (dt / FULL) * 100);
          if (!F.able && g.time - said > 12) {
            said = g.time;
            m.warn(TALK.down);
          }
          const n = Math.floor(pct / 5) * 5;
          if (n !== shown) {
            if (shown < 50 && n >= 50) m.chat([TALK.half]);
            if (shown < 80 && n >= 80) m.chat([TALK.most]);
            shown = n;
            if (n < 100) m.goal(...GOAL.hold(n), { way: false, nudge: NUDGE.hold });
            else {
              m.did();
              m.chat([TALK.full, TALK.go]);
              m.goal(...GOAL.rope, { way: false, nudge: NUDGE.rope });
              leave.label = LABEL.take;
              g.ui.unmark('rope');
              m.mark('rope', () => at, 'objective', LABEL.rope);
            }
            t.room.show(pct / 100);
          }
          k.share = Math.round(pct);
          g.ui.meter(F.able ? LABEL.bar : LABEL.stop, pct, 100);
          for (const p of plan) {
            if (p.here || pct >= 100) continue;
            if (!p.told && T > p.at - 9) {
              p.told = true;
              m.warn(TALK.soon[p.from]);
            }
            /* her one false order: the group that is on its way goes to the wrong floor and comes much later */ if (p.told && !k.lied && g.input.pressed('KeyT')) {
              k.lied = true;
              p.at += 40;
              p.told = false;
              g.audio.play('ui_click', { vol: 0.6 });
              m.warn(TALK.lied);
              break;
            }
            if (T > p.at) {
              p.here = true;
              men.push(...wave(m, p.from, p.n, plan.indexOf(p)));
              minds(g).alarm(combat(g).me, 'them');
              m.warn(TALK.wave[p.from]);
            }
          }
          return left;
        });
        g.interact.remove('rope');
        g.ui.unmark('rope');
        g.ui.meter(null);
        k.share = Math.round(pct);
        m.did();
      },
    },
    {
      id: 'down',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          { w, t, k } = upThere(m, { x: ROPE.x, inn: 2.6 }, FRONT.yaw),
          share = (k.share ??= 100) / 100;
        w.team.fire = 'free';
        w.team.sign('stay');
        music(m, 'chase');
        m.goal(...GOAL.down, { way: false });
        const foot = face(ROPE.x, YARD + 0.3, 1.5);
        m.mark('foot', () => foot, 'objective', LABEL.yard);
        let below: ReturnType<typeof street> | null = null;
        const s = await rope(
          m,
          { front: FRONT, x: ROPE.x, top: RIM, foot: YARD + 0.15, sides: ROPE.sides, hull, round, sound: 'step_glass', wind: () => Math.sin(g.time * 0.6) * 0.5 + Math.sin(g.time * 1.7) * 0.3 },
          {
            each: (h) => {
              if (below || share <= 0.02 || h.high() > 48) return;
              below = street(m, share);
              m.data.street = below;
              m.chat([TALK.lights]);
            },
          },
        );
        if (m.over) return;
        g.ui.unmark('foot');
        m.data.hung = { secs: s.secs, pushes: s.pushes };
        m.did();
        /* the others have come down the ropes beside hers */ await m.guard(g.ui.fade(1, 0.35));
        ['arman', 'omid', 'farhad'].forEach((id, i) => {
          const q = mate(m, id);
          if (q.able) q.place(CAR.x - 2.5 + i * 1.5, CAR.z + 3.4, CAR.yaw + Math.PI);
          q.order('come');
        });
        for (const s of [...t.men]) s.remove();
        (below as ReturnType<typeof street> | null)?.go();
        void g.ui.fade(0, 0.5);
        music(m, 'explore');
        m.chat([TALK.hang]);
        const car = V(CAR.x - 1.2, g.world.floorAt(CAR.x, CAR.z), CAR.z + 1.8);
        await m.reach(...GOAL.car, car, { r: 3.5, label: LABEL.car, nudge: NUDGE.car });
        for (const l of share >= 0.995 ? TALK.over : TALK.overPart(Math.round(share * 100))) await m.say(...l);
        await m.wait(1);
        m.facts = [
          [COUNT.time, took(k.t)],
          [FACTS.plan, PLAN.ways[k.way ?? 'cradle'].name],
          [FACTS.share, [`${Math.round(share * 100)}%`]],
          [FACTS.blind, num(k.blind ? 1 : 0)],
          [FACTS.seen, num(k.seen ?? 0)],
          [FACTS.lied, num(k.lied ? 1 : 0)],
        ];
      },
    },
  ],
} satisfies Mission as TaleMission;
export default M;
