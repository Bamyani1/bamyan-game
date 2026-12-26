import type { Run } from '../../../run';
import { TONES } from '../../glow';
import { flat } from '../../noise';
import { show } from '../01_night/night';
import { signal } from '../01_night/open_place';
import { night, top } from './common';
import { LAMP } from './place';
/** On a roof far off a lamp blinks as it did on the first night, and his view turns there. Nobody says what it means. */
export function blink(m: Run) {
  const p = top(m.g, LAMP);
  let t = -0.6;
  p.y += 1.5;
  show(m, p);
  m.each((dt) => (t += dt), true);
  night(m).more.push((l) => {
    if (signal(t)) l.lamp(p, 2 + flat(p, m.g.camera.position) * 0.012, TONES.fire, 1.7);
  });
}
