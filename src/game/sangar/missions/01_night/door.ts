import type { Person } from '../../../../actors/person';
import type { CameraShot } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { V } from '../../noise';
import { COUNT, MATE, TAKEN } from '../../words';
import { AWAY, DOOR, DOWN, SAT, TRUCK } from './place';
import { num } from '../../../../core/read';
import { END, LATER, TAKE } from './words';
import { at, begin, night, say, soon, there, truck } from './night';
export const door: Step = {
  id: 'taken',
  back: async (m) => {
    at(m, { ...DOWN, yaw: 3.6 });
    await begin(m);
  },
  enter: (m) => taken(m),
};
/** He came in time for the two at the gate, and too late for the others. Nothing here can be won, so nothing here is asked of the player. */
async function taken(m: Run) {
  const g = m.g,
    P = g.player,
    n = night(m),
    v = truck(m),
    D = n.dog;
  g.ui.unmark('goal');
  m.goal(null);
  n.busy = true;
  await m.guard(g.ui.fade(1, 0.35));
  g.audio.music('tense');
  for (const q of n.guards.splice(0)) {
    q.n.remove();
    m.people.delete(q.n.id);
    g.ui.unmark(q.n.id);
  }
  n.eyes.list = [];
  const back = V(TRUCK.x - Math.sin(TRUCK.yaw) * 3.4, 0, TRUCK.z - Math.cos(TRUCK.yaw) * 3.4),
    d = DOOR,
    me = DOWN;
  at(m, { ...me, yaw: Math.atan2(back.x - me.x, back.z - me.z) });
  P.setControl(false);
  /* places as he sees them: so far towards what happens, so far to the side; and the same from the door */
  const ux = (d.x + back.x) / 2 - me.x,
    uz = (d.z + back.z) / 2 - me.z,
    ul = Math.hypot(ux, uz),
    by = (f: number, s: number) => ({ x: me.x + (ux * f + uz * s) / ul, z: me.z + (uz * f - ux * s) / ul }),
    out = (f: number, s: number) => ({ x: d.x + Math.sin(d.yaw) * f + Math.cos(d.yaw) * s, z: d.z + Math.cos(d.yaw) * f - Math.sin(d.yaw) * s }),
    eye = (f: number, s: number, up: number): [number, number, number] => {
      const q = by(f, s);
      return [q.x, P.position.y + up, q.z];
    };
  const dog = by(0.3, 1.5);
  D.place(dog.x, dog.z, Math.atan2(ux, uz));
  const man = (id: string, i: number, q: { x: number; z: number }, yaw: number) => n.guard(id, i, [{ ...q, yaw }], 1).n,
    o = out(0.4, 0),
    en = m.person('enayat', 'man_b', TAKEN.name, { ...o, y: g.world.floorAt(o.x, o.z), yaw: d.yaw }, { look: 61 }) as unknown as Person,
    a = man('take0', 2, out(0.9, -1), d.yaw),
    b = man('take1', 3, out(0.3, 0.95), d.yaw),
    c = man('take2', 4, by(-2, -1.2), Math.atan2(ux, uz));
  const go = (q: Person, s: number) => void q.walkTo(back.x + Math.cos(TRUCK.yaw) * s, back.z - Math.sin(TRUCK.yaw) * s, { stop: 0.5 });
  const E = () => en.position,
    bed = V();
  await m.wait(0.3);
  await there(m, en, a, b, c);
  void g.ui.fade(0, 0.4);
  const wide = (): CameraShot => ({
      from: eye(-1.9, -0.75, 1.75),
      to: eye(-1.6, -0.7, 1.7),
      look: [(d.x + back.x) / 2, P.position.y + 1.1, (d.z + back.z) / 2],
      fov: 46,
      dur: 6,
      ease: 'linear',
    }),
    low = (): CameraShot => ({
      from: eye(0.6, -0.7, 0.4),
      to: eye(0.7, -0.65, 0.42),
      look: [back.x, P.position.y + 1.5, back.z],
      fov: 40,
      dur: 8,
      ease: 'linear',
    });
  await m.scene([
    say(TAKE.hands, {
      cam: wide,
      do: () => {
        go(en, 0);
        go(a, -0.8);
        go(b, 0.8);
      },
    }),
    say(TAKE.spelled, { cam: () => m.shot(E, en.yaw, { az: 0.4, d: 2.4, h: 1.6, fov: 38 }) }),
    say(TAKE.jan, {
      cam: wide,
      do: () => {
        void P.play('scared_run', { speed: 0.6 });
        const q = by(-0.4, -0.4);
        void c.walkTo(q.x, q.z, { run: true, stop: 0.6 });
      },
    }),
    {
      secs: 1.5,
      cam: () => m.shot(() => P.position, P.yaw, { az: 0.7, d: 3.1, h: 1.3, look: 1, fov: 42 }),
      do: () => {
        soon(m, 0.7, () => {
          void en.play('sit_ground', { loop: true });
          en.aboard = (p) => {
            bed.set(0, 0.95, -1.5).applyQuaternion(v.root.quaternion);
            p.copy(v.position).add(bed);
            return v.yaw + Math.PI;
          };
        });
        void c.play('punch_r');
        soon(m, 0.26, () => {
          g.audio.play('hit_hard', { pos: P.position });
          void P.play('knockdown');
          P.camera.shake(0.6, 0.4);
        });
      },
    },
    say(TAKE.stay, { cam: low, do: () => a.faceTo(P.position) }),
    {
      secs: 2.6,
      cam: low,
      do: () => {
        for (const q of [a, b, c]) {
          q.remove();
          m.people.delete(q.id);
          g.ui.unmark(q.id);
        }
        v.setAi({ mode: 'path', points: AWAY, speed: 9 });
        g.audio.play('van_close', { pos: v.position });
        D.freeze(false);
        D.act('growl');
        void D.goTo(...AWAY[2], { run: true });
      },
    },
    say(TAKE.wolf, {
      cam: () => m.shot(() => D.position, 0.6, { az: 0.9, d: 4.2, h: 0.9, look: 0.5, fov: 40 }),
      do: () => {
        const p = v.position.clone().setY(v.position.y + 1.6);
        for (let i = 0; i < 4; i++) soon(m, i * 0.11, () => g.audio.play('gun_auto', { pos: p }));
        soon(m, 0.42, () => D.hurt(p));
      },
    }),
    { secs: 2.2, cam: low },
  ]);
  await m.guard(g.ui.fade(1, 0.9));
  en.aboard = null;
  en.remove();
  m.people.delete('enayat');
  m.cars.delete('taken');
  v.remove();
  void P.play(null);
  /* beside the fire, so that one sees their faces */ const lx = SAT.x + 1.1,
    lz = SAT.z + 0.9,
    l = m.person(
      'mate',
      MATE.model,
      MATE.name,
      { x: lx, z: lz, y: g.world.floorAt(lx, lz), yaw: Math.atan2(SAT.x - lx, SAT.z - lz) },
      { look: MATE.look },
    ) as unknown as Person;
  P.teleport(SAT.x, SAT.z, Math.atan2(lx - SAT.x, lz - SAT.z), g.world.floorAt(SAT.x, SAT.z));
  void P.play('sit_ground', { loop: true });
  void l.play('sit_ground', { loop: true });
  m.after(() => void P.play(null));
  D.remove();
  await m.wait(0.6);
  await there(m, l);
  void g.ui.fade(0, 1);
  const both = () => m.shot(() => P.position, P.yaw, { az: 1.35, d: 3.2, h: 1.25, look: 0.75, fov: 40, side: -0.65 });
  await m.scene([
    say(TAKE.sorry, { cam: both }),
    say(TAKE.why, { cam: () => m.shot(() => l.position, l.yaw, { az: -0.7, d: 2.1, h: 1.15, look: 0.85, fov: 38 }) }),
    say(TAKE.gone, { cam: both }),
    say(TAKE.glasses, { cam: () => m.shot(() => l.position, l.yaw, { az: -0.55, d: 1.9, h: 1.1, look: 0.85, fov: 36 }) }),
    say(TAKE.back, { cam: () => m.shot(() => P.position, P.yaw, { az: 0.9, d: 1.9, h: 1.1, look: 0.85, fov: 36 }) }),
    say(END, {
      cam: {
        from: [-90, g.world.heightAt(-90, -120) + 34, -110],
        to: [-88, g.world.heightAt(-90, -120) + 38, -108],
        look: [-90, 14, -175],
        fov: 46,
        dur: 6,
        ease: 'linear',
      },
    }),
    say(LATER),
  ]);
  m.facts = [[COUNT.seen, num(n.eyes.found)]];
}
