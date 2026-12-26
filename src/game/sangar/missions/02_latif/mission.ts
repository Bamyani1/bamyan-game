import { mood } from '../../../../actors/moods';
import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { gunModel } from '../../../../combat/models';
import { SOLID } from '../../../../core/physics';
import type { Game } from '../../../../core/types';
import { raise, spot, vec, type Spot } from '../../../kit';
import { item } from '../../../life/things';
import type { Beat, Run } from '../../../run';
import { face, two } from '../../../story';
import { flat, V } from '../../noise';
import { DARK, Night, type Keep, type Roof } from '../../night';
import { desk, handset, rack, samples, wirebox } from '../../props';
import { glowSample } from '../../glow';
import { stopFor } from '../../trap';
import type { TaleMission } from '../../info';
import { CREEP, GUN } from '../../keys';
import { outOf, took } from '../../../../core/read';
import { COUNT, K, MATE, THEM, type Line } from '../../words';
import { AFTER, DO, LAMPS_OUT, FIGHT, GOAL, HINT, MISSION, NOTE, POST as AT, ROAD, ROOFS as SAID, STUCK, TEA, TEACH, TIP, WAY } from './words';
type V3 = THREE.Vector3;
/** The two roofs: where one stands to go up, and the house itself. */
const ROOFS: Record<Roof, { door: [number, number]; house: [number, number]; seat: [number, number] }> = {
  low: { door: [61, -210], house: [61, -200], seat: [59.6, -204.7] },
  tall: { door: [194, -236.6], house: [194, -247], seat: [199, -241.8] },
};
/** Where his friend sits: on the roof of the house at `house`, near its front, with the road before him. */
function top(g: Game, r: { house: [number, number]; seat: [number, number] }): V3 {
  const [x, z] = r.house,
    [sx, sz] = r.seat;
  let y: number | null = null,
    d = 1e9;
  for (const q of g.world.buildings as unknown as { p: number[]; y: number; h: number }[]) {
    let X = 0,
      Z = 0;
    const n = q.p.length / 2;
    for (let i = 0; i < q.p.length; i += 2) {
      X += q.p[i] / n;
      Z += q.p[i + 1] / n;
    }
    const l = Math.hypot(X - x, Z - z);
    if (l < d) {
      d = l;
      y = q.y + q.h;
    }
  }
  if (y === null) return V(sx, g.world.heightAt(sx, sz), sz);
  return V(sx, g.physics.groundY(sx, y + 1.4, sz, 1.6) ?? y, sz);
}
/** The post: where the crate, the telephone and the main wire stand, beside the hut. */
const POST = { x: 251.6, z: -235.6 },
  CRATE = { x: 253.6, z: -239.4 },
  DESK = { x: 249.6, z: -239.5 },
  BOX = { x: 248.75, z: -239.55 };
/** A line of words.ts as a picture of a scene. */
const say = (l: Line | readonly [string, string, string, number], o: Beat = {}): Beat => ({ who: l[0], text: l[1], dari: l[2], secs: l[3], ...o });
/** The same line while he plays on. */
const chat = (l: Line): [string, string, string] => [l[0], l[1], l[2]];
const night = (m: Run) => m.data.tak as Night;
/** Everything of this night, made anew at a checkpoint and kept from step to step. */
function begin(m: Run, all = true, free?: { x: number; z: number }) {
  const k = (m.data.keep ??= {}) as Keep;
  /* started in the middle for a test: somebody must sit up there */ if (m.step > 1) k.roof ??= 'low';
  const n = (m.data.tak = new Night(m, k));
  n.sounds();
  if (all) {
    n.trucks();
    n.guards(free);
  }
  if (k.roof) {
    const p = top(m.g, ROOFS[k.roof]);
    n.lookout(p, Math.atan2(255 - p.x, -238 - p.z));
  }
  props(m);
  return n;
}
/** The crate with the town's rifles, the field telephone and the box where all three wires end. */
function props(m: Run) {
  const g = m.g,
    set = (o: THREE.Object3D, x: number, z: number, yaw: number, up = 0) => {
      o.position.set(x, g.world.floorAt(x, z) + up, z);
      o.rotation.y = yaw;
      g.scene.add(o);
      g.engine.adopt(o);
      m.after(() => o.removeFromParent());
      return o;
    };
  const c = set(rack(), CRATE.x, CRATE.z, 0.13);
  for (let i = 0; i < 4; i++)
    void gunModel(g, 'enfield').then(({ o }) => {
      o.position.set(-0.12 + i * 0.02, 0.44 + i * 0.012, -0.15 + i * 0.09);
      o.rotation.set(0, Math.PI / 2 + (i - 1.5) * 0.05, Math.PI / 2);
      c.add(o);
      g.engine.adopt(o);
    });
  m.data.box = set(wirebox(), BOX.x, BOX.z, 0.13);
  m.data.desk = set(desk(), DESK.x, DESK.z, 0.13);
  /* the crate is full of bullets too: nobody has to end the fight with an empty rifle */ const n = night(m),
    at = V(CRATE.x, c.position.y + 0.4, CRATE.z);
  g.interact.add({
    id: 'bullets',
    pos: () => at,
    r: 2.3,
    label: DO.bullets,
    priority: 3,
    enabled: () => n.fight && !g.player.vehicle && n.rifle.low && !n.bottle?.held,
    run: () => {
      n.rifle.fill();
      g.audio.play('gun_ready', { pos: at });
    },
  });
  m.after(() => g.interact.remove('bullets'));
  m.each(() => {
    if (n.fight && n.rifle.left < 8 && n.rifle.out) n.once('few', () => g.ui.toast(...NOTE.few));
  }, true);
}
/** The hour stands still at night, and the bazaar has gone home. */
const dusk = (m: Run) => {
  m.g.audio.music('tense');
};
/** Half way, beside the generator, where nobody hears him: from here he goes on if he falls later. */
const HALF = { x: 128.6, z: -215.4 };
/** Behind the sandbags of the post. */
const COVER = { x: 251.2, z: -232.4 };
/** The nearest place behind a wall, seen from where the gun truck will stop for him; he can walk there in a straight line. */
function shelter(m: Run): THREE.Vector3 | null {
  const g = m.g,
    p = g.player.position,
    clear = (a: THREE.Vector3, b: THREE.Vector3) => {
      const u = b.clone().sub(a),
        d = u.length();
      return !g.physics.raycast(a, u.normalize(), d - 0.3, SOLID);
    };
  for (let r = 3; r < 22; r += 2)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2,
        x = p.x + Math.sin(a) * r,
        z = p.z + Math.cos(a) * r,
        y = g.world.floorAt(x, z, p.y + 0.6);
      if (Math.abs(y - p.y) > 0.8 || !clear(V(p.x, p.y + 0.7, p.z), V(x, y + 0.7, z))) continue;
      const s = stopFor(g, { x, z });
      if ([-4, 0, 4].every((k) => !clear(V(s.x + k, g.world.heightAt(s.x + k, s.z) + 2, s.z), V(x, y + 1.5, z)))) return V(x, y, z);
    }
  return null;
}
/** In front of the door his friend went up by. */
const doorstep = (m: Run) => {
  const q = ROOFS[(m.data.keep as Keep).roof ?? 'low'];
  m.put({ x: q.door[0], z: q.door[1], y: m.g.world.floorAt(...q.door), yaw: 1.7 });
};
/** What the police wrote down. */
const book = (dp: { x: number; y: number; z: number }): Beat[] => [
  {
    cam: {
      from: [dp.x - 0.75, dp.y + 1.5, dp.z + 0.75],
      to: [dp.x - 0.45, dp.y + 1.3, dp.z + 0.5],
      look: [dp.x - 0.1, dp.y + 0.74, dp.z + 0.02],
      fov: 40,
      dur: 6,
      ease: 'linear',
    },
    ...say(AT.gun),
  },
  say(AT.taken),
  say(AT.north),
];
/** What to do better next time goes by how they found him. */ const tip = (m: Run, n: Night) => m.each(() => (m.tip = TIP[n.how ?? 'hurt']));
/** The gun truck has set out, and it is nearer for every pickup that still runs. */
const arm = (n: Night) => {
  n.clock = Math.min(n.clock ?? 999, 180 - 30 * n.lights.live.length);
};
/** The road to the post, as far as `x` (then nobody may be after him) or to the hut itself. Unseen he has time for the book there; hunted he still gets to the crate. */
async function road(m: Run, x = 1e9) {
  const g = m.g,
    P = g.player,
    n = night(m),
    at = (q: { x: number; z: number }) => V(q.x, g.world.floorAt(q.x, q.z), q.z),
    p = at(POST),
    half = at(HALF),
    dark = DARK.map(at),
    first = x < 1e9,
    near = () => flat(P.position, p) < 34;
  let was = '',
    on = false,
    past = !first;
  tip(m, n);
  /* the checkpoint in steps: into the dark, wait, on to the next dark place, wait, and past the guard */ const step = () => {
    const d = n.dark;
    on = d.i < 2 && (d.open || (on && !d.at && P.position.x > dark[d.i].x - 3));
    return n.squad.angry ? 7 : d.i > 1 ? (n.squad.men.some((q) => q.no === 0 && !q.down) ? 5 : 6) : d.i * 3 + (on ? 2 : d.at ? 1 : 0);
  };
  const show = () => {
    /* hunted he cannot stay at the generator: there the way goes on to the post */ past =
      !first || (n.squad.angry && (past || flat(P.position, half) < 12 || P.position.x > x));
    const c = 3 - n.lights.live.length,
      i = step(),
      k = past ? `${c}${near()}` : `part ${i}`;
    if (k === was) return;
    if (/part [0-2]/.test(was) && i > 2 && i < 7) m.did();
    was = k;
    if (past) {
      m.goal(...NOTE.goal(c, near()), { way: false, nudge: STUCK.post });
      return m.mark('goal', p, 'objective', DO.post, true);
    }
    const [title, how] = WAY[i];
    m.goal(title, how, { way: false, nudge: STUCK.past[i < 3 ? 0 : i < 7 ? 1 : 2] });
    m.mark('goal', i > 4 ? half : dark[i < 2 ? 0 : 1], 'objective', i > 4 ? DO.past : i < 2 ? DO.hide : DO.bags, true);
  };
  show();
  m.each(show);
  const calm = () => P.state === 'foot' && !n.squad.angry;
  m.teach('creep', TEACH.creep, { when: calm, done: () => P.crouching });
  let inside = 0;
  m.each((dt) => {
    if (n.noise.cover && P.crouching) inside += dt;
  });
  m.teach('noise', TEACH.noise, { when: () => calm() && P.crouching && !!n.noise.cover, done: () => inside > 7 });
  m.teach('dark', TEACH.dark, { when: () => calm() && !n.orders.no('dark') && n.lights.live.some((l) => flat(l.pos, P.position) < 45) });
  m.teach('stone', TEACH.stone, { when: () => calm() && n.squad.alive.some((q) => flat(q.pos, P.position) < 24) });
  await m.until(() => {
    const d = flat(P.position, p),
      hot = n.squad.angry;
    if (n.lights.live.some((l) => flat(l.pos, P.position) < 13)) n.once('cable', () => g.ui.toast(...NOTE.cable));
    if (P.state !== 'foot') return false;
    if (P.position.x > x && !hot) return true;
    return d < 5.5 && (hot || !n.squad.alive.some((q) => flat(q.pos, p) < 11 && q.mind !== 'look'));
  });
}

const ROOF: TaleMission = {
  id: 's02_latif',
  ...MISSION,
  at: 'teahouse_door',
  hour: 21.6,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'bamyan',
  order: 2,
  needs: ['s01_night'],
  hint: HINT,
  heroes: ['jan'],
  keys: [...GUN, ...CREEP],
  warm: () => [...samples(), glowSample()],
  steps: [
    {
      id: 'tea',
      back: (m) => {
        m.data.keep = {};
        m.put('tea_seat_player');
        dusk(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          me = spot(g, 'tea_seat_player'),
          s = spot(g, 'tea_seat_uncle'),
          n = begin(m, false);
        n.busy = true;
        const k = m.person('kaka', 'elder_man', K, s, { anim: 'sit_ground' });
        P.teleport(me.x, me.z, Math.atan2(s.x - me.x, s.z - me.z), me.y);
        void P.play('sit_ground', { loop: true });
        m.after(() => void P.play(null), true);
        k.faceTo(P.position);
        const ax = (me.x + s.x) / 2,
          az = (me.z + s.z) / 2,
          w = Math.atan2(s.x - me.x, s.z - me.z),
          side = 1.15,
          rx = ax + Math.cos(w) * side,
          rz = az - Math.sin(w) * side;
        const r = n.friend('mate', { x: rx, y: me.y, z: rz, yaw: w - Math.PI / 2 });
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
          );
        await m.scene([
          say(TEA.came, { cam: c.b, mood: [k, 'grief', 1] }),
          say(TEA.took, { cam: d.b, mood: [r, 'grief', 1] }),
          say(TEA.where, { cam: d.b, mood: [r, 'cold_anger', 1] }),
          say(TEA.tonight, { cam: c.a, mood: [P, 'ask', 0.5], do: () => mood(r, 'closed', 1) }),
          say(TEA.teapot, {
            cam: c.b,
            mood: [k, 'complain', 1],
            do: () => {
              mine.up(1.4);
              mood(P, 'finally', 0.4);
            },
          }),
        ]);
        await m.guard(g.ui.fade(1, 0.4));
        mood(P, 'calm', 0);
        k.remove();
        m.people.delete('kaka');
        r.remove();
        m.people.delete('mate');
        n.busy = false;
        n.trucks();
        n.guards();
      },
    },
    {
      id: 'roof',
      back: (m) => {
        if (!m.data.tak) begin(m);
        start(m);
        m.data.street = true;
        dusk(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = night(m);
        if (!m.data.street) start(m);
        m.data.street = true;
        const [d0] = DARK,
          dark = V(d0.x, g.world.floorAt(d0.x, d0.z), d0.z);
        g.ui.mark({ id: 'dark', pos: () => dark, kind: 'place', label: DO.hide, near: 30 });
        m.after(() => g.ui.unmark('dark'), true);
        const s = beside(m),
          r = n.friend('mate', s);
        r.follow(P.position, 1.9);
        m.after(() => {
          if (!r.gone) r.follow(null);
        }, true);
        void g.ui.fade(0, 0.6);
        tip(m, n);
        let t = 0,
          a = 0;
        m.each((dt) => {
          t += dt;
          if (a === 0 && t > 1.5) {
            a = 1;
            m.chat([chat(ROAD.roof), chat(ROAD.radio), chat(ROAD.book)]);
          }
          if (a < 4 && flat(P.position, n.lights.list[0]?.pos ?? P.position) < 62) {
            a = 4;
            m.chat([chat(ROAD.pass)]);
            n.hud.orders = true;
          }
        });
        m.teach('creep', TEACH.creep, { when: () => flat(P.position, n.lights.list[0]?.pos ?? P.position) < 75, done: () => P.crouching });
        m.goal(...GOAL.roof, { nudge: STUCK.roof });
        let pick: Roof | null = null;
        const off: (() => void)[] = [];
        for (const k of ['low', 'tall'] as Roof[]) {
          const q = ROOFS[k],
            p = V(q.door[0], g.world.heightAt(...q.door), q.door[1]);
          /* one place at a time: the far house is shown when he stands at the near one */ const show = (near?: number) => {
            g.ui.mark({ id: 'roof-' + k, pos: p, kind: 'objective', label: SAID[k].name, beam: true, near });
          };
          show(k === 'tall' ? 60 : undefined);
          m.after(() => g.ui.unmark('roof-' + k), true);
          g.interact.add({
            id: 'roof-' + k,
            pos: p,
            r: 2.6,
            label: SAID[k].send,
            priority: 5,
            enabled: () => !n.squad.angry && P.state === 'foot' && flat(r.position, p) < 9,
            run: () => {
              pick = k;
            },
          });
          off.push(() => g.interact.remove('roof-' + k));
          if (k === 'tall')
            m.each(() => {
              if (flat(P.position, { x: ROOFS.low.door[0], z: ROOFS.low.door[1] }) < 9)
                n.once('both', () => {
                  show();
                  m.goal(...GOAL.choose, { nudge: STUCK.choose, way: false });
                });
            });
        }
        off.forEach((f) => m.after(f, true));
        await m.until(() => !!pick);
        off.forEach((f) => f());
        const k = pick! as Roof,
          q = ROOFS[k];
        n.keep.roof = k;
        n.busy = true;
        await m.guard(g.ui.fade(1, 0.4));
        r.remove();
        m.people.delete('mate');
        const p = top(g, q),
          y = Math.atan2(255 - p.x, -238 - p.z);
        n.lookout(p, y);
        await m.wait(0.35);
        void g.ui.fade(0, 0.5);
        await m.scene([
          { cam: m.shot(p, y, { az: 0.75, d: 3.4, h: 1.5, look: 0.75, fov: 42, push: 0.5 }), ...say(ROAD.see) },
          { cam: m.shot(p, y + Math.PI, { az: 0.35, d: 2.6, h: 1.35, look: 1.0, fov: 50, push: 0.4 }), ...say(ROAD[k]) },
        ]);
        n.busy = false;
      },
    },
    {
      id: 'cross',
      back: (m) => {
        dusk(m);
        if (!m.data.tak) {
          begin(m);
          doorstep(m);
        }
      },
      enter: (m) => road(m, 124),
    },
    {
      id: 'half',
      back: (m) => {
        dusk(m);
        if (!m.data.tak) {
          const low = (m.data.keep as Keep | undefined)?.roof !== 'tall';
          begin(m, true, low ? HALF : undefined);
          if (low) m.put({ x: HALF.x, z: HALF.z, y: m.g.world.floorAt(HALF.x, HALF.z), yaw: 1.7 });
          else doorstep(m);
        }
      },
      enter: (m) => road(m),
    },
    {
      id: 'post',
      back: (m) => {
        dusk(m);
        if (!m.data.tak) {
          begin(m, true, POST);
          m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI });
        }
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = night(m),
          c = V(CRATE.x, g.world.floorAt(CRATE.x, CRATE.z), CRATE.z),
          table = m.data.desk as THREE.Object3D,
          ear = table.getObjectByName('ear')!;
        const dp = table.position;
        void n.gas();
        tip(m, n);
        await m.use(
          ...GOAL.rifle,
          () => V(c.x, c.y + 0.4, c.z),
          DO.rifle,
          2.3,
          () => V(c.x, c.y + 0.4, c.z),
          { name: DO.crate, nudge: STUCK.rifle },
        );
        g.audio.play('bolt', { pos: c });
        if (n.squad.angry) {
          /* no time to read: the fight begins with the Commander on the guards' own radio, and the book waits */ n.keep.unread = true;
          n.rifle.take();
          arm(n);
          g.audio.play('line_ring', { pos: dp });
          m.warn(chat(AT.all));
          return;
        }
        n.busy = true;
        const sx = table.position.x + 0.12,
          sz = table.position.z + 0.85;
        await m.guard(g.ui.fade(1, 0.3));
        n.dismiss(true);
        P.crouching = false;
        P.teleport(sx, sz, Math.PI + 0.05, g.world.floorAt(sx, sz));
        /* the rifle leans on the table while he reads and speaks */ const lean = (await m.guard(gunModel(g, 'enfield'))).o;
        lean.position.set(dp.x + 0.5, dp.y + 0.34, dp.z + 0.32);
        lean.rotation.set(-1.36, 0, 0, 'YXZ');
        g.scene.add(lean);
        g.engine.adopt(lean);
        const call = raise(P, handset());
        let on = true;
        const armed = () => {
          if (!on) return;
          on = false;
          call.end();
          ear.visible = true;
          lean.removeFromParent();
        };
        m.after(armed);
        await m.wait(0.25);
        void g.ui.fade(0, 0.35);
        const at = () => P.position;
        const ring = () => g.audio.play('line_ring', { pos: dp });
        await m.scene([
          ...book(dp),
          { cam: m.shot(at, P.yaw, { az: 0.5, d: 2.2, h: 1.55, fov: 40 }), secs: 2.3, do: ring },
          {
            cam: m.shot(at, P.yaw, { az: 0.32, d: 1.7, h: 1.58, look: 1.52, fov: 36 }),
            ...say(AT.call),
            do: () => {
              ear.visible = false;
              call.up(1e9, true);
            },
          },
          say(AT.asleep),
          say(AT.mine),
          { cam: m.shot(at, P.yaw, { az: -0.6, d: 2.5, h: 1.3, fov: 42 }), ...say(AT.truck) },
          {
            secs: 1.5,
            do: () => {
              g.audio.play('wire_cut', { pos: dp });
              call.down();
            },
          },
          say(AT.wrong),
        ]);
        armed();
        n.rifle.take();
        n.busy = false;
        arm(n);
        n.squad.saw(P.position);
      },
    },
    {
      id: 'fight',
      back: (m) => {
        if (!m.data.tak) {
          const n = begin(m, true, POST);
          m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI / 2 });
          n.rifle.take();
          void n.gas();
          n.clock = 180 - 30 * n.lights.live.length;
          n.squad.saw(m.g.player.position);
        }
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = night(m),
          bags = V(COVER.x, g.world.floorAt(COVER.x, COVER.z), COVER.z),
          safe = () => flat(P.position, bags) < 3.2,
          shots = n.rifle.shots;
        m.tip = TIP.fight;
        g.audio.music('chase');
        if (!n.keep.unread) m.chat([chat(FIGHT.stay)]);
        m.teach('down', TEACH.down, { when: safe, done: () => P.crouching && safe() });
        m.teach('shoot', TEACH.shoot, { when: () => n.squad.alive.some((q) => q.sees), done: () => n.rifle.shots > shots });
        m.teach('load', TEACH.load, { when: () => n.rifle.clip < 3 && n.rifle.spare > 0 && n.rifle.loading < 0, done: () => n.rifle.loading >= 0 });
        /* he is to go to the sandbags: no light sends him elsewhere now */ n.lights.over = true;
        n.lights.onFound = () => {};
        m.goal(...GOAL.cover, { way: false });
        m.mark('cover', bags, 'objective', DO.bags, true);
        /* a moment to get there before they know: longer after a loss */ let run = 0;
        await m.until((dt) => !g.ui.titled && ((run += dt) > (m.tries ? 7 : 5) || (run > (m.tries ? 4 : 2) && safe())));
        if (safe()) {
          g.ui.unmark('cover');
          m.did();
        }
        n.wake(P.position);
        if (m.tries > 1) for (const q of n.squad.alive.slice(-Math.min(2, m.tries - 1))) q.leave();
        g.ui.toast(...NOTE.fight(n.left, n.lights.live.length));
        let was = -1,
          t = 0,
          a = 0;
        m.each((dt) => {
          t += dt;
          if (safe() || t > 25) g.ui.unmark('cover');
          const l = n.left;
          if (l !== was) {
            was = l;
            g.ui.meter(NOTE.left(l), l, n.total);
            m.goal(...GOAL.hold, { left: () => n.left, nudge: STUCK.hold });
          }
          if (a === 0 && t > 6) {
            a = 1;
            m.warn(chat(n.sees(P.position) ? FIGHT.seen : FIGHT.alone));
          }
          if (a === 1 && t > 40) {
            a = 2;
            g.ui.toast(...NOTE.bottle);
            g.ui.mark({ id: 'gas', pos: () => n.bottle?.pos ?? P.position, kind: 'place', label: DO.gas });
          }
        });
        m.after(() => g.ui.unmark('gas'));
        await m.until(() => n.left === 0 || !!n.truck);
        g.ui.meter(null);
      },
    },
    {
      id: 'truck',
      back: (m) => {
        if (!m.data.tak) {
          const n = begin(m, false);
          n.trucks();
          m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI / 2 });
          n.rifle.take();
          n.fight = n.squad.hot = n.lights.over = true;
          void n.gas();
          n.clock = 40;
          n.squad.saw(m.g.player.position);
        }
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = night(m);
        g.audio.music('chase');
        m.each(() => (m.tip = n.struck === 'man' ? TIP.fight : TIP.truck));
        if (!n.truck) {
          n.clock = Math.min(n.clock ?? 45, 60);
          m.goal(...GOAL.ready, { way: false });
          const w = shelter(m);
          if (w) m.mark('cover', w, 'objective', DO.wall, true);
          g.ui.mark({ id: 'gas', pos: () => n.bottle?.pos ?? P.position, kind: 'place', label: DO.gas });
          m.after(() => g.ui.unmark('gas'));
          n.squad.saw(P.position);
          if (n.sees(P.position)) m.warn(chat(FIGHT.heavy));
          m.each(() => {
            if (!n.truck && !n.trap) n.squad.saw(P.position);
          });
          await m.until(() => !!n.truck);
        }
        g.ui.unmark('gas');
        g.ui.unmark('cover');
        m.goal(...GOAL.stop, { left: () => n.truck!.car.health, nudge: STUCK.stop });
        g.ui.toast(...NOTE.truck);
        m.each(() => {
          const v = n.truck!.car;
          if (!n.truck!.fate) g.ui.meter(DO.truck, v.health, v.maxHealth);
        });
        await m.until(() => !!n.truck!.fate);
        g.ui.meter(null);
        m.data.fate = n.truck!.fate;
        await m.until(() => n.left === 0 || n.squad.alive.every((q) => flat(q.pos, P.position) > 45));
        for (const q of n.squad.alive) q.leave();
        g.audio.music(null);
        await m.wait(2.4);
      },
    },
    {
      id: 'quiet',
      back: (m) => {
        if (!m.data.tak) {
          begin(m, false);
          m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI });
        }
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          n = night(m);
        n.busy = true;
        await m.guard(g.ui.fade(1, 0.6));
        P.crouching = false;
        n.rifle.take();
        P.carry(null);
        n.rifle.sling(true);
        const dp = (m.data.desk as THREE.Object3D).position,
          x = dp.x + 0.75,
          z = dp.z + 1.25;
        P.teleport(x, z, Math.PI + 0.7, g.world.floorAt(x, z));
        m.people.get('mate')?.remove();
        m.people.delete('mate');
        const rx = dp.x - 0.6,
          rz = dp.z + 0.95,
          r = n.friend('mate', { x: rx, y: g.world.floorAt(rx, rz), z: rz, yaw: 2.6 }) as Person;
        const kx = dp.x + 2.2,
          kz = dp.z + 1.9,
          k = m.person('kaka', 'elder_man', K, { x: kx, y: g.world.floorAt(kx, kz), z: kz, yaw: -1.9 });
        face(m, k);
        await m.wait(0.5);
        void g.ui.fade(0, 0.7);
        const c = two(
            m,
            () => P.position,
            () => r.position,
          ),
          d = two(
            m,
            () => P.position,
            () => k.position,
          );
        await m.scene([
          ...(n.keep.unread ? book(dp) : []),
          { cam: c.both, secs: 2.4, do: () => g.audio.play('line_ring', { pos: dp }) },
          say(AFTER.bamyan, { cam: d.b }),
          say(AFTER.quiet),
          say(AFTER.like, { cam: d.a }),
          say(AFTER.voice, { cam: d.b }),
          say(AFTER.scratch),
          say(AFTER.late, { cam: c.a }),
          say(AFTER.alive, { cam: c.b }),
          say(AFTER.road),
          say(AFTER.every, { cam: c.a }),
          say(AFTER.who, { cam: d.b }),
          say(AFTER.wolf, { cam: d.a }),
        ]);
        n.busy = true;
        const k2 = n.keep;
        m.facts = [
          [COUNT.time, took(n.time)],
          [LAMPS_OUT, outOf(k2.cut?.length ?? 0, 3)],
          [COUNT.hit, outOf(k2.hits ?? 0, k2.shots ?? 0)],
        ];
      },
    },
  ],
};
/** On the street before the tea house, out of the light. */
function start(m: Run) {
  const g = m.g,
    d = spot(g, 'teahouse_door'),
    x = d.x + Math.sin(d.yaw) * 1.8,
    z = d.z + Math.cos(d.yaw) * 1.8;
  m.put({ x, z, y: g.world.floorAt(x, z), yaw: 1.62 });
}
function beside(m: Run): Spot {
  const g = m.g,
    P = g.player.position,
    x = P.x - 1.6,
    z = P.z + 0.7;
  return { x, z, y: g.world.floorAt(x, z, P.y + 0.6), yaw: 1.6 };
}
export default ROOF;
