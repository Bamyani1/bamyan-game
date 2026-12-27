import { fireSamples } from '../../../../world/fire';
import type { Run } from '../../../run';
import { glowSample } from '../../glow';
import type { TaleMission } from '../../info';
import { wolfKit } from '../../../team/wolf';
import { samples } from '../../props';
import { HINT, MISSION, WHY } from './words';
import { wake, road, river } from './open';
import { bazaar } from './street';
import { patrol } from './patrol';
import { gate } from './lane';
import { door } from './door';
const NIGHT: TaleMission = {
  id: 's01_night',
  ...MISSION,
  why: WHY,
  quiet: true,
  guide: 'map',
  at: 'home',
  hour: 0.35,
  sky: { season: 'summer', weather: 'clear' },
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  wide: 1.5,
  next: 's02_latif',
  city: 'bamyan',
  order: 1,
  needs: [],
  hint: HINT,
  heroes: ['jan'],
  brings: { wolf: 'away' },
  keys: [
    [['Shift'], 'Run', ['L3']],
    [['C'], 'Crouch', ['B']],
    [['E'], 'Send Gorgak, knock out from behind', ['Y']],
    [['Left click'], 'Hit', ['X']],
    [['Q'], 'Guard', ['LB']],
    [['V'], 'Take the rifle, put it away', ['Y']],
    [['Right click'], 'Aim', ['LB']],
  ],
  warm: async () => {
    const g = (window as unknown as { __game: Run['g'] }).__game;
    return [...samples(), glowSample(), ...(await fireSamples(g)), ...(await wolfKit(g))];
  },
  steps: [wake, road, river, bazaar, patrol, gate, ...[door].flat()],
};
export default NIGHT;
