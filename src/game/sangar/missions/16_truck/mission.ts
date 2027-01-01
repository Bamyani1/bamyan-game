import { combat } from '../../../../combat';
import type { Mission, Run } from '../../../run';
import { SIGN } from '../../../team/signs';
import type { TaleMission } from '../../info';
import { GUN } from '../../keys';
import { generator, mount, rack, sandbags } from '../../props';
import { away, vanish } from './away';
import { COURT } from './place';
import { choose } from './plan';
import { arm, keep, stage } from './stage';
import { steal } from './steal';
import { stop } from './stop';
import { tail } from './tail';
import { HINT, KEYS, MISSION, PLAN } from './words';
/** The money truck: follow the convoy once, choose where to stop it, steal what that needs, stop it, drive it away with their pickups behind, and vanish. */
const music = (m: Run, n: string) => m.g.audio.music(n as 'tense');
/** In the court, over the sheet. */
const MEET = { x: COURT.mid[0], z: COURT.mid[1], yaw: -Math.PI / 2 };
const M: TaleMission = {
  id: 's16_truck',
  ...MISSION,
  at: [-1075, 300],
  hour: 15.5,
  traffic: 0.8,
  ambient: 0.7,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'kabul',
  order: 16,
  needs: [],
  hint: HINT,
  heroes: ['roya'],
  first: 'roya',
  wears: {},
  brings: (m) => ({ past: { truck_lost: 12 - keep(m).bags, truck_loud: keep(m).gone ? 0 : 1 } }),
  keys: [[['E'], KEYS.plan, ['Y']], [['G'], KEYS.drop], [['T'], 'Radio: one false order in a fight', ['D-pad up']], ...SIGN, ...GUN],
  warm: () => [sandbags(6), rack(), generator(), mount()],
  steps: [
    {
      id: 'tail',
      back: (m) => void (m.data.keep = undefined),
      enter: async (m) => {
        music(m, 'explore');
        combat(m.g).calm(3);
        await tail(m);
      },
    },
    {
      id: 'plan',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          k = keep(m);
        if (m.data.world) {
          await m.guard(g.ui.fade(1, 0.5));
          m.put({ ...MEET, y: g.world.floorAt(MEET.x, MEET.z) });
          const w = stage(m, MEET);
          w.team.mates.forEach((q, i) => q.place(MEET.x + 2.4 - i * 0.4, MEET.z + (i - 1) * 1.9, MEET.yaw));
          m.cars.get('corolla')?.remove();
          void g.ui.fade(0, 0.7);
        }
        const w = stage(m, MEET);
        arm(m);
        music(m, 'tense');
        w.team.fire = 'hold';
        w.team.sign('stay');
        m.chat(PLAN.talk);
        k.plan = await choose(
          m,
          k.way,
          [-2.5, 0, 2.5].map((d) => [MEET.x - 3.2, MEET.z + d]),
        );
        m.chat([PLAN.said[k.plan]]);
        await m.wait(3);
      },
    },
    { id: 'steal', back: () => {}, enter: steal },
    { id: 'stop', back: () => {}, enter: stop },
    { id: 'away', back: (m) => void ((m.data.chase = undefined), (keep(m).bags = 12)), enter: away },
    { id: 'vanish', back: (m) => void (m.data.chase = undefined), enter: vanish },
  ],
} satisfies Mission as TaleMission;
export default M;
