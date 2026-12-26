import { growTwigs } from '../world/twigs';
import { sew } from '../actors/sew';
import type { Jobs } from './forge';
export function make<K extends keyof Jobs>(k: K, d: Jobs[K][0]): Jobs[K][1] {
  return (k === 'twigs' ? growTwigs(d as Jobs['twigs'][0]) : sew(d as Jobs['coat'][0])) as Jobs[K][1];
}
