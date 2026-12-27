import { fireSamples } from '../../../../world/fire';
import type { Run } from '../../../run';
import { wolfKit } from '../../../team/wolf';
import { glowSample } from '../../glow';
import type { TaleMission } from '../../info';
import { trailSamples } from '../../pieces/trail';
import { around } from './around';
import { bread } from './bread';
import { saves } from './common';
import { START } from './place';
import { breadSamples } from './props';
import { search } from './search';
import { sheep } from './sheep';
import { truck } from './truck';
import { west } from './west';
import { HINT, KEYS, MISSION } from './words';
const BREAD: TaleMission = {
  id: 's03_bread',
  ...MISSION,
  quiet: true,
  guide: 'map',
  at: [START.x, START.z],
  hour: 5.4,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  sky: { season: 'summer', weather: 'fog' },
  tale: 'sangar',
  wide: 1.5,
  wears: { scarf: 'wine' },
  city: 'bamyan',
  order: 3,
  needs: ['s02_latif'],
  hint: HINT,
  heroes: ['jan'],
  brings: { wolf: 'with' },
  keys: [
    [['Shift'], 'Run', ['L3']],
    [['C'], KEYS.low, ['B']],
    [['E'], KEYS.use, ['Y']],
    [['Left click'], 'Hit', ['X']],
    [['Q'], 'Guard', ['LB']],
    [['V'], 'Take the gun, put it away', ['Y']],
    [['Right click'], 'Aim', ['LB']],
  ],
  warm: async () => {
    const g = (window as unknown as { __game: Run['g'] }).__game;
    return [glowSample(), ...trailSamples(), ...breadSamples(), ...(await fireSamples(g)), ...(await wolfKit(g))];
  },
  steps: [west, sheep, search, bread, around, truck].map(saves),
};
export default BREAD;
