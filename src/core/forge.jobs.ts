import { growTwigs } from '../world/twigs';
import { sew } from '../actors/sew';
import { lay } from '../actors/laid';
import type { Jobs } from './forge';
const jobs: { [K in keyof Jobs]: (d: Jobs[K][0]) => Jobs[K][1] } = { twigs: growTwigs, coat: sew, shirt: lay };
export const make = <K extends keyof Jobs>(k: K, d: Jobs[K][0]): Jobs[K][1] => jobs[k](d);
