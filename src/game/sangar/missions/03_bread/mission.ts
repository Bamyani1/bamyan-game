import type { Run } from '../../../run';
import { wolfKit } from '../../../team/wolf';
import { glowSample } from '../../glow';
import type { TaleMission } from '../../info';
import { trailSamples } from '../../pieces/trail';
import { crates } from './crates';
import { men } from './men';
import { BRIDGE } from './place';
import { breadSamples } from './props';
import { sheep } from './sheep';
import { bridge, fields, hill, west } from './track';
import { wolf } from './wolf';
import { HINT, KEYS, MISSION } from './words';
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
  steps: [bridge, fields, west, sheep, hill, wolf, men, crates],
};
export default BREAD;
