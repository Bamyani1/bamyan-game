import type { Mission, Run } from '../../../run';
import { SIGN } from '../../../team/signs';
import type { TaleMission } from '../../info';
import { GUN } from '../../keys';
import { face, FRONT, hull, RIM, ROPE, roof, ROOF, round, YARD } from './place';
import { rope } from './rope';
import { keep, stage } from './stage';
import { GOAL, HINT, MISSION } from './words';
/** The Glass Tower: a drone up the front, one of three ways up, the room on the roof, Farhad's bar, and down 58 m of glass on a rope. */
const music = (m: Run, n: string) => m.g.audio.music(n as 'tense');
const M: TaleMission = {
  id: 's18_tower',
  ...MISSION,
  at: [3062, -868],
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
  keys: [[['T'], 'Radio: one false order in a fight', ['D-pad up']], ...SIGN, ...GUN],
  warm: () => [],
  steps: [
    {
      id: 'down',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          [x, z] = roof(ROPE.x, 2),
          w = stage(m, { x, z, yaw: FRONT.yaw, y: ROOF });
        w.team.sign('stay');
        music(m, 'chase');
        m.goal(...GOAL.down, { way: false });
        const at = face(ROPE.x, YARD, 1);
        m.mark('foot', () => at, 'objective', ['Yard']);
        const s = await rope(m, { front: FRONT, x: ROPE.x, top: RIM, foot: YARD + 0.15, sides: ROPE.sides, hull, round });
        g.ui.unmark('foot');
        m.data.hung = { secs: s.secs, pushes: s.pushes };
        m.did();
        await m.wait(2);
      },
    },
  ],
} satisfies Mission as TaleMission;
export default M;
