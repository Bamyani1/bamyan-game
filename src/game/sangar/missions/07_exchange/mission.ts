import type { Person } from '../../../../actors/person';
import { num, took, type Pair } from '../../../../core/read';
import type { V3 } from '../../../../core/types';
import { lamp, raise, spot, vec } from '../../../kit';
import { item } from '../../../life/things';
import type { Beat, Run, Said } from '../../../run';
import { face, two } from '../../../story';
import type { Row, TaleMission } from '../../info';
import { ExchangeRoom, ROOM, roomSamples, SPOT } from '../../pieces/exchange_room';
import { poles } from '../../pieces/lines';
import { handset, samples } from '../../props';
import { COUNT, K, MATE, type Line } from '../../words';
import { Board } from './board';
import { sneak, Watch } from './men';
import { Order } from './order';
import { CALL, DO, END, FAR, GOAL, HINT, LINES, MISSION, NOTE, ORDER, PAL, PHONES, RELIEF, ROAD, speaker, STUCK, TEA, TEACH, TIP, TRIED } from './words';
/** The wire from the bazaar road to the corner of the exchange, and the places around the house. */
const POLES: [number, number][] = [
    [-59, 178],
    [-62.4, 199],
    [-63.6, 219],
    [-54.5, 238],
  ],
  WALL = { x: -40.9, z: 248.2, up: 6.3 };
const START: [number, number] = [-62, 171],
  CORNER: [number, number] = [-64.5, 231],
  DOOR: [number, number] = [-43.4, 262],
  ROUND: [number, number][] = [
    [-45.6, 266],
    [-45.6, 242.5],
    [-22, 242.5],
    [-21, 260],
    [-22, 242.5],
    [-45.6, 242.5],
  ];
const KEYS: Row[] = [
  [['C'], 'Crouch and walk quietly', ['B']],
  [['E'], 'Talk, take, use, knock', ['Y']],
  [['W', 'A', 'S', 'D'], 'Aim, turn, choose', ['Left stick']],
];
const say = (m: Run, l: Line, o: Beat = {}): Beat => ({ who: speaker(l[0], m.data.hero), text: l[1], dari: l[2], secs: l[3], ...o });
/** The same line while the player goes on. */
const chat = (m: Run, ...l: Line[]) => m.chat(l.map((q) => [speaker(q[0], m.data.hero), q[1], q[2]]));
/** A scene during which nobody looks for him. */
const scene = async (m: Run, b: Beat[]) => {
  m.data.scene = true;
  try {
    await m.scene(b);
  } finally {
    m.data.scene = false;
  }
};
/** A soft light between two people who talk in the night, so that their faces can be seen. */
const faces = (m: Run, a: V3, b: V3) => {
  m.g.world.glow = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 3, z: (a.z + b.z) / 2 };
  return () => {
    m.g.world.glow = null;
  };
};
const ground = (m: Run, [x, z]: readonly [number, number]): V3 => vec({ x, z, y: m.g.world.floorAt(x, z, m.g.world.heightAt(x, z) + 1) });
const pal = (m: Run, p: V3, yaw: number) => {
  const jan = m.data.hero !== 'latif';
  return m.person('pal', jan ? MATE.model : 'hero', speaker(PAL, m.data.hero), { x: p.x, y: p.y, z: p.z, yaw }, jan ? { look: MATE.look } : {}) as Person;
};
/** What every part needs: quiet music and the wire outside. */
function begin(m: Run) {
  m.g.audio.music('tense');
  if (m.data.wire) return;
  m.data.wire = true;
  m.data.t0 = m.g.time;
  m.data.keep ??= {};
  m.after(poles(m.g, POLES, WALL));
}
/** Outside he may not go too far away. */
const near = (m: Run) => m.stay(ground(m, DOOR), 130, DO.back, { why: FAR, tip: TIP.far });
/** What the friend says when the player is stuck, under the friend's own name. */
const stuck = (m: Run, l: Said | Said[]): Said[] => (Array.isArray(l[0]) ? (l as Said[]) : [l as Said]).map((q) => [speaker(q[0], m.data.hero), q[1], q[2]]);
/** Puts him into the switch room, which is made the first time. */
function inside(m: Run, at: readonly [number, number], yaw: number) {
  const r: ExchangeRoom = (m.data.room ??= new ExchangeRoom(m.g, PHONES)),
    p = r.at(at);
  if (!m.data.roomed) {
    m.data.roomed = true;
    m.after(() => r.remove());
    m.each(() => {
      if (m.data.room === r) r.shine(m.g.player.position);
    }, true);
  }
  m.put({ x: p.x, y: p.y, z: p.z, yaw });
  return r;
}
/** A goal with a mark that ends with E at a place; for `sneak`, which may have to ask for it twice. */
function press(m: Run, id: string, p: V3, label: typeof DO.enter, name: typeof DO.enter, busy: () => boolean) {
  let hit = false;
  const g = m.g;
  g.interact.add({
    id,
    pos: p,
    r: 2,
    label,
    priority: 5,
    enabled: () => !busy(),
    run: () => {
      hit = true;
    },
  });
  const off = () => {
    g.interact.remove(id);
    g.ui.unmark('goal');
  };
  m.after(off, true);
  return { show: () => m.mark('goal', p, 'objective', name, !m.data.room), done: () => hit, off };
}

const EXCHANGE: TaleMission = {
  id: 's07_exchange',
  ...MISSION,
  at: 'teahouse_door',
  hour: 20,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'bamyan',
  order: 7,
  needs: ['s06_families'],
  hint: HINT,
  heroes: ['jan', 'latif'],
  keys: KEYS,
  warm: () => [...samples(), ...roomSamples(), lamp()],
  steps: [
    {
      id: 'tea',
      back: (m) => {
        m.data.keep = {};
        m.put('tea_seat_player');
        m.g.audio.music('tense');
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          me = spot(g, 'tea_seat_player'),
          s = spot(g, 'tea_seat_uncle'),
          k = m.person('kaka', 'elder_man', K, s, { anim: 'sit_ground' }),
          w = Math.atan2(s.x - me.x, s.z - me.z);
        P.teleport(me.x, me.z, w, me.y);
        void P.play('sit_ground', { loop: true });
        m.after(() => void P.play(null), true);
        k.faceTo(P.position);
        const x = (me.x + s.x) / 2 + Math.cos(w) * 1.15,
          z = (me.z + s.z) / 2 - Math.sin(w) * 1.15,
          r = pal(m, vec({ x, y: me.y, z }), w - Math.PI / 2);
        r.floor = me.y;
        void r.play('sit_ground', { loop: true });
        const mine = raise(P, item('tea'), true);
        m.after(() => mine.end(), true);
        const c = two(
            m,
            () => vec(me),
            () => vec(s),
            true,
            true,
          ),
          d = two(
            m,
            () => vec(me),
            () => r.position,
            true,
            false,
          ),
          latif = m.data.hero === 'latif' ? d.a : d.b;
        await m.scene([say(m, TEA.heard, { cam: c.both }), say(m, TEA.house, { cam: latif }), say(m, TEA.plan, { cam: c.both, do: () => mine.up(1.4) })]);
        await m.guard(g.ui.fade(1, 0.4));
        k.remove();
        m.people.delete('kaka');
        r.remove();
        m.people.delete('pal');
      },
    },
    {
      id: 'street',
      back: begin,
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        begin(m);
        const s = ground(m, START),
          to = ground(m, CORNER);
        m.put({ x: s.x, y: s.y, z: s.z, yaw: 0.1 });
        const r = pal(m, ground(m, [START[0] + 1.8, START[1] - 0.8]), 0.1);
        r.follow(P.position, 2);
        void g.ui.fade(0, 0.6);
        near(m);
        chat(m, ROAD.wire, ROAD.news, ROAD.spell);
        await m.reach(...GOAL.follow, to, { r: 4.5, beam: true, label: DO.corner, way: POLES.slice(0, 3).concat([CORNER]), nudge: stuck(m, STUCK.follow) });
        m.tip = TIP.door;
        r.follow(null);
        const w = new Watch(m, { far: 14, keen: m.tries > 1 ? 0.45 : 0.75 }),
          way = ROUND.map((q) => ground(m, q));
        w.add('guard', way);
        const door = ground(m, DOOR);
        r.faceTo(door);
        let dim = () => {};
        m.after(() => dim(), true);
        await scene(m, [
          {
            cam: { from: [-58, door.y + 2.2, 247], to: [-56, door.y + 2.1, 248.5], look: [-45.2, door.y + 1.5, 256.5], fov: 46, dur: 7, ease: 'linear' },
            ...say(m, ROAD.guard),
          },
          say(m, ROAD.stay, {
            do: () => {
              dim = faces(m, P.position, r.position);
            },
            cam: two(
              m,
              () => P.position,
              () => r.position,
            ).b,
          }),
        ]);
        dim();
        const e = press(m, 'xdoor', door, DO.enter, DO.door, () => w.angry);
        m.teach('creep7', TEACH.creep, { when: () => !w.angry, done: () => P.crouching });
        await sneak(
          m,
          w,
          () => {
            m.goal(...GOAL.door, { way: false, nudge: stuck(m, STUCK.door) });
            e.show();
          },
          e.done,
        );
        e.off();
        g.audio.play('door_creak', { pos: door });
        await m.guard(g.ui.fade(1, 0.4));
        w.clear();
        r.remove();
        m.people.delete('pal');
      },
    },
    {
      id: 'lines',
      back: begin,
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        begin(m);
        const r = inside(m, SPOT.in, Math.PI / 2),
          at = r.at(SPOT.map),
          eye = r.mapAt;
        void g.ui.fade(0, 0.6);
        await m.use(...GOAL.board, () => eye, DO.look, 1.7, at, { name: DO.map, nudge: stuck(m, STUCK.board) });
        const pose = () => {
            P.crouching = false;
            P.teleport(at.x, at.z, Math.PI, at.y);
          },
          wall = {
            from: [eye.x - 1.1, r.y + 1.75, eye.z + 2.6],
            to: [eye.x - 0.8, r.y + 1.72, eye.z + 2.2],
            look: [eye.x + 0.1, eye.y, eye.z],
            fov: 48,
            dur: 8,
            ease: 'linear',
          } as const,
          hold = () => {
            P.setControl(false);
            void P.camera.cinematic(
              [
                /* he stands left of the sheet, under the goal */ {
                  from: [eye.x + 2, r.y + 1.55, eye.z + 3.7],
                  look: [eye.x + 1.5, r.y + 1.3, eye.z + 0.9],
                  fov: 48,
                  dur: 1,
                },
              ],
              { hold: true },
            );
          };
        pose();
        await m.scene([say(m, LINES.torn, { cam: wall as never }), say(m, LINES.rule)]);
        hold();
        m.after(() => {
          P.setControl(true);
          P.camera.release();
        }, true);
        const b: Board = (m.data.board = new Board(m, r));
        m.goal(...GOAL.find);
        await b.play('find');
        m.did();
        m.data.keep.tries = b.tries;
        await m.wait(2.4);
        await m.say(...line(m, LINES.ours));
        m.goal(...GOAL.join);
        await b.play('join');
        m.did();
        await m.wait(1.2);
        b.close();
        m.data.board = null;
        const ear = raise(P, handset());
        ear.up(1e9, true);
        m.after(() => ear.end(), true);
        const me = () => P.position,
          near = m.shot(me, P.yaw, { az: 0.75, d: 1.7, h: 1.6, look: 1.5, fov: 38, push: 0.3 }),
          side = m.shot(me, P.yaw, { az: -0.8, d: 1.9, h: 1.5, look: 1.45, fov: 40, push: 0.3 });
        await m.scene([
          say(m, CALL.hill, { cam: near }),
          say(m, CALL.gun, { cam: wall as never }),
          say(m, CALL.charge, { cam: side }),
          say(m, CALL.both),
          say(m, CALL.word, { cam: near }),
          say(m, CALL.sum, { cam: side, do: () => ear.down() }),
          say(m, CALL.kaka),
        ]);
        g.ui.toast(...NOTE.know);
      },
    },
    {
      id: 'order',
      back: begin,
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        begin(m);
        const fresh = !m.data.room,
          r = inside(m, fresh ? SPOT.map : [P.position.x - ROOM.x, P.position.z - ROOM.z], fresh ? 0.6 : P.yaw);
        if (fresh) void g.ui.fade(0, 0.5);
        const at = r.at(SPOT.printer),
          top = r.at([5.45, 2.6], 1.2),
          hum = g.audio.loop('sewing', { pos: top, vol: 0.55 });
        let on = true;
        const quiet = () => {
          if (on) hum.stop(0.2);
          on = false;
        };
        m.after(quiet, true);
        chat(m, ORDER.types);
        await m.use(...GOAL.order, () => top, DO.order, 1.7, at, { name: DO.machine, nudge: stuck(m, STUCK.order) });
        quiet();
        P.crouching = false;
        P.teleport(at.x, at.z, Math.PI / 2, at.y);
        const sheet = {
            from: [top.x - 1.5, r.y + 1.75, top.z - 0.9],
            to: [top.x - 1.25, r.y + 1.65, top.z - 0.75],
            look: [top.x, r.y + 1.2, top.z],
            fov: 40,
            dur: 7,
            ease: 'linear',
          } as never,
          mine = m.shot(() => P.position, P.yaw, { az: 1.1, d: 1.5, h: 1.55, look: 1.5, fov: 42, push: 0.15 });
        await m.scene([say(m, ORDER.wrong, { cam: sheet }), say(m, ORDER.means, { cam: mine })]);
        P.setControl(false);
        void P.camera.cinematic([sheet], { hold: true });
        m.after(() => {
          P.setControl(true);
          P.camera.release();
        }, true);
        const o: Order = (m.data.order = new Order(m));
        m.goal(...GOAL.spell);
        await o.play();
        m.did();
        m.data.keep.misses = o.misses;
        await m.wait(2.6);
        await m.say(...line(m, ORDER.read));
        o.close();
        m.data.order = null;
        await m.scene([say(m, ORDER.forgot, { cam: mine }), say(m, ORDER.never), say(m, ORDER.lives, { cam: sheet })]);
        g.ui.toast(...NOTE.alive);
      },
    },
    {
      id: 'relief',
      back: begin,
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        begin(m);
        const fresh = !m.data.room,
          r = inside(m, fresh ? SPOT.printer : [P.position.x - ROOM.x, P.position.z - ROOM.z], fresh ? -1.6 : P.yaw);
        if (fresh) {
          r.light(true);
          void g.ui.fade(0, 0.5);
        }
        chat(m, RELIEF.come);
        let t = 0,
          dark = false;
        m.tip = TIP.room;
        m.goal(...GOAL.light, { nudge: stuck(m, STUCK.light) });
        const s = press(m, 'xlight', r.at(SPOT.light, 0.2), DO.light, DO.switch, () => false);
        s.show();
        await m.until((dt) => (t += dt) > 40 || s.done());
        s.off();
        if (s.done()) {
          dark = true;
          m.did();
          g.audio.play('switch', {});
          r.light(false);
        }
        /* the switch is two steps away: the men come in when the warning has been read */ t = 0;
        await m.until((dt) => (t += dt) > (dark ? 4 : 0.5) && (!g.ui.talking || t > 14));
        const w = new Watch(m, { far: dark ? 6 : 9, keen: m.tries > 1 ? 0.35 : 0.6 }),
          way = (
            [
              [-4.6, 2.9],
              [-4.6, -2.6],
              [3, -2.6],
              [3, 2.9],
            ] as const
          ).map((q) => r.at(q)),
          door = r.at(SPOT.door);
        g.audio.play('door_creak', { pos: door });
        const a = w.add('relief1', way),
          b = w.add('relief2', way);
        b.n.root.position.x -= 0.2;
        a.wait = 0.6;
        b.wait = 9;
        b.n.faceTo(r.at([0, 2.9], 1.4));
        chat(m, dark ? RELIEF.dark : RELIEF.bright, RELIEF.out);
        m.teach('creep7', TEACH.creep, { when: () => !w.angry, done: () => P.crouching });
        /* the lamp in the hand of the first man is the only light in the dark room */ const torch = lamp();
        torch.traverse((o) => {
          o.castShadow = false;
        });
        g.scene.add(torch);
        g.engine.adopt(torch);
        m.after(() => torch.removeFromParent(), true);
        m.each(() => {
          const n = (w.alive[0] ?? a).n,
            y = n.yaw;
          torch.position.set(n.position.x + Math.sin(y) * 0.3 + Math.cos(y) * 0.27, n.position.y + 0.62, n.position.z + Math.cos(y) * 0.3 - Math.sin(y) * 0.27);
          if (dark) r.lend(n.position.x + Math.sin(n.yaw) * 0.5, r.y + 1.3, n.position.z + Math.cos(n.yaw) * 0.5);
        });
        const e = press(m, 'xout', r.at(SPOT.door, 0.2), DO.out, DO.out, () => w.angry);
        await sneak(
          m,
          w,
          () => {
            m.goal(...GOAL.out, { nudge: stuck(m, STUCK.out) });
            e.show();
          },
          e.done,
        );
        e.off();
        g.ui.hush();
        await m.guard(g.ui.fade(1, 0.4));
        w.clear();
        r.remove();
        m.data.room = null;
        m.data.roomed = false;
      },
    },
    {
      id: 'end',
      back: begin,
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        begin(m);
        const door = ground(m, [DOOR[0] - 1.4, DOOR[1]]),
          to = ground(m, CORNER);
        m.put({ x: door.x, y: door.y, z: door.z, yaw: -2.6 });
        const r = pal(m, to, 0.6);
        face(m, r);
        void g.ui.fade(0, 0.6);
        near(m);
        await m.reach(...GOAL.friend, to, { r: 3.2, foot: true, beam: true, label: DO.friend, nudge: stuck(m, STUCK.friend) });
        P.crouching = false;
        const c = two(
            m,
            () => P.position,
            () => r.position,
          ),
          latif = m.data.hero === 'latif' ? c.a : c.b,
          jan = m.data.hero === 'latif' ? c.b : c.a;
        m.after(faces(m, P.position, r.position));
        await m.scene([say(m, END.copper, { cam: c.b }), say(m, END.know, { cam: c.a }), say(m, END.mine, { cam: latif }), say(m, END.first, { cam: jan })]);
        const k = m.data.keep;
        m.facts = [
          [COUNT.time, took(g.time - m.data.t0)],
          [TRIED, num(k.tries ?? 0)],
          [COUNT.seen, num(k.seen ?? 0)],
        ];
      },
    },
  ],
};
/** A line for `m.say`. */
function line(m: Run, l: Line): [string, string, string, number] {
  return [speaker(l[0], m.data.hero), l[1], l[2], l[3]];
}
export default EXCHANGE;
