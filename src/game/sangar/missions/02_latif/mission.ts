import { fireSamples } from '../../../../world/fire';
import type { Run } from '../../../run';
import type { TaleMission } from '../../info';
import { glowSample } from '../../glow';
import { CREEP, GUN } from '../../keys';
import { samples as cover } from '../../pieces/cover';
import { samples } from '../../props';
import { saves } from './common';
import { fight, truck } from './fight';
import { post } from './post';
import { quiet } from './quiet';
import { home } from './home';
import { roof } from './street';
import { tea } from './tea';
import { cross, half, look } from './way';
import { glasses } from './way_bench';
import { HINT, MISSION } from './words';
const ROOF: TaleMission = {
  id: 's02_latif',
  ...MISSION,
  quiet: true,
  guide: 'map',
  at: 'teahouse_door',
  hour: 21.6,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  tale: 'sangar',
  wide: 1.5,
  city: 'bamyan',
  order: 2,
  needs: ['s01_night'],
  hint: HINT,
  heroes: ['jan'],
  keys: [...GUN, ...CREEP.slice(1)],
  warm: async () => {
    const g = (window as unknown as { __game: Run['g'] }).__game;
    return [...samples(), ...cover(), glowSample(), ...(await fireSamples(g)), ...(await glasses(g))];
  },
  steps: [tea, roof, cross, half, look, post, fight, truck, quiet, home].map(saves),
};
export default ROOF;
