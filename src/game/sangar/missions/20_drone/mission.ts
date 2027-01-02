import type { Mission } from '../../../run';
import { SIGN } from '../../../team/signs';
import type { TaleMission } from '../../info';
import { GUN } from '../../keys';
import { eyeball, load } from './load';
import { samples } from './base';
import { fly, land } from './fly';
import { out } from './out';
import { inYard, STANDS } from './place';
import { choose, landSheet, yardSheet } from './plan';
import { keep, light, mate, music, stage, yard } from './stage';
import { HINT, MISSION, PLAN, TALK } from './words';
import { street, takeYard, truck } from './yard';
/** Their drone: into tonight's yard, the van's controls, the flight through the gap, the landing between two rows of lights, up onto the truck, and out of the city. */
const M: TaleMission = {
  id: 's20_drone',
  ...MISSION,
  at: [-1335, 190],
  hour: 20.6,
  traffic: 0.5,
  ambient: 0.5,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  city: 'kabul',
  order: 20,
  needs: [],
  hint: HINT,
  heroes: ['roya'],
  first: 'roya',
  wears: {},
  brings: (m) => ({ past: { drone: keep(m).end === 'camera' ? 2 : 1 } }),
  keys: [
    [['E'], 'Take a way on the sheet, hold a man from behind, pull a pin', ['Y']],
    [['W', 'S'], "The drone's engine, and its brakes on the ground", ['RT', 'LT']],
    [['Mouse'], 'Where the drone flies', ['Left stick']],
    [['V'], "Through the drone's own eye", ['D-pad up']],
    ...SIGN,
    ...GUN,
  ],
  warm: () => [...samples(), eyeball()],
  steps: [
    {
      id: 'plan',
      back: (m) => void (m.data.keep = undefined),
      enter: async (m) => {
        const k = keep(m),
          at = street(m),
          w = await stage(m, at);
        truck(m);
        light(m);
        music(m, 'tense');
        w.team.fire = 'hold';
        /* they stand round the sheet, before her */ w.team.mates.forEach((q, i) =>
          q.place(at.x + Math.sin(at.yaw) * 5 + Math.cos(at.yaw) * (i - 1.5) * 1.5, at.z + Math.cos(at.yaw) * 5 - Math.sin(at.yaw) * (i - 1.5) * 1.5, at.yaw + Math.PI),
        );
        w.team.sign('stay');
        const hum = m.g.audio.loop('drone_far', { vol: 0.5 });
        m.after(() => hum.stop(1.5), true);
        m.each(() => w.team.mates.forEach((q) => q.n.faceTo(m.g.player.position)));
        m.chat(TALK.brief);
        k.way = await choose(
          m,
          yardSheet(yard(m)),
          [1.3, -1.3].map((l) => [at.x + Math.sin(at.yaw) * 2.8 + Math.cos(at.yaw) * l, at.z + Math.cos(at.yaw) * 2.8 - Math.sin(at.yaw) * l]),
          PLAN.way.goal,
        );
        await m.wait(0.5);
      },
    },
    {
      id: 'yard',
      back: (m) => void (keep(m).loud = undefined),
      enter: async (m) => {
        const k = keep(m),
          b = await takeYard(m),
          y = yard(m),
          f = mate(m, 'farhad');
        k.land = null;
        f.place(b.door.x + 1.1, b.door.z + 0.7);
        m.each(() => f.n.faceTo(m.g.player.position));
        m.chat(TALK.where);
        k.land = await choose(m, landSheet(!!k.loud), [inYard(y, STANDS.van[0] + 3, STANDS.van[1] + 6), inYard(y, STANDS.van[0] - 1, STANDS.van[1] + 6)], PLAN.land.goal);
        m.chat([TALK[k.land]]);
        await m.wait(3.5);
      },
    },
    { id: 'fly', back: () => {}, enter: fly },
    { id: 'land', back: () => {}, enter: land },
    { id: 'load', back: () => {}, enter: load },
    { id: 'out', back: () => {}, enter: out },
  ],
} satisfies Mission as TaleMission;
export default M;
