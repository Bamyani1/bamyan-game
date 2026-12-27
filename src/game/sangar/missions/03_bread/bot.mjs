import { idle } from '../../../../../tools/qa/rude.mjs';
import * as around from './bot_around.mjs';
import * as bread from './bot_bread.mjs';
import * as tracks from './bot_tracks.mjs';
/** The robot of the third morning, put together from its three parts. Each of them is read in the page alone: it knows nothing outside itself. */
const id = 's03_bread',
  PARTS = [tracks, bread, around];
export const bots = new Function(PARTS.map((p) => `(${p.bots})();`).join('\n'));
export const limit = 1200,
  /* the hill is meant to be hard: a careful player may lose this often on his way */ losses = 3,
  half = 'bread',
  why = /sun has eaten/;
/** The time in the fog runs out. */
export const lose = async (t) => {
  await t.open(`qa&mission=${id}&step=1`);
  await t.until('on the meadow', () => __bot.step() === 's03_bread/sheep' && !__bot.scene(), 90);
  await t.ev(() => __bot.run().data.s03.fog.thin(15, 26, 3));
};
export const jobs = Object.assign({}, ...PARTS.map((p) => p.jobs));
const arg = (k) => process.argv[process.argv.indexOf(k) + 1],
  every = process.argv.includes('--every') ? +arg('--every') : 0;
let film = -99;
/** SHOTS=1: one picture of the whole screen for each new goal, a moment after it has come up. --every 3: one every three seconds, films too, for a computer that draws. */
export const look = async (t, s, seen) => {
  if (every) {
    const [now, at] = await t.ev(() => [__game.time, __bot.step()]);
    if (now - film < every) return;
    film = now;
    seen.add(now);
    await t.p
      .screenshot({ path: `${arg('--out')}/${String(seen.size).padStart(3, '0')}-${at.split('/').at(-1)}.jpg`, type: 'jpeg', quality: 80 })
      .catch(() => {});
    return;
  }
  if (!process.env.SHOTS || s.sc || !s.o) return;
  const k = s.s + s.o.split(' / ')[1];
  if (seen.has(k)) return;
  seen.add(k);
  await t.nap(1.5);
  await t.shot(`goal-${seen.size}-${s.s.split('/')[1]}`);
};
export const later = Object.assign({ 'idle-s03_bread': idle({ id, steps: ['west', 'sheep', 'search', 'bread', 'around'] }) }, ...PARTS.map((p) => p.later));
