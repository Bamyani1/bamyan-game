import type { Pair } from '../../core/read';
import type { Stand } from '../chapter2/print';
/** The old pictures and where each was taken: real places of the valley, facts from the guide book (ui/places.ts). After a change here: node tools/props/old_photos.mjs */
export interface Old {
  id: string;
  t: Pair;
  /** where to look for it */ hint: Pair;
  /** what the photographer tells when he sees it again */ now: Pair;
  pay: number;
  s: Stand;
}
const at = (x: number, z: number, tx: number, tz: number, pitch: number, zoom: number, near = 4, share = 0.66, shape = 1.36): Stand => ({
  x,
  z,
  yaw: Math.atan2(tx - x, tz - z),
  pitch,
  zoom,
  near,
  share,
  shape,
});
export const OLD: Old[] = [
  {
    id: 'shahmama',
    t: ['Shahmama and the fields'],
    hint: ['From a field below the smaller niche. She still stands in the picture.'],
    now: ['There she stood, 38 metres high. My father said good morning to her every day.'],
    pay: 150,
    s: at(-364, -772, -230, -955, 0.07, 1.5, 5),
  },
  {
    id: 'salsal',
    t: ['The great niche'],
    hint: ['From the dirt track below Salsal, a little to one side.'],
    now: ['Salsal, 55 metres high. People came from the whole world to stand where you stand now.'],
    pay: 150,
    s: at(-1000, -545, -992, -718, 0.17, 1.6, 4, 0.76, 0.9),
  },
  {
    id: 'caves',
    t: ['The cliff of the caves'],
    hint: ['From the potato fields between the two niches.'],
    now: ['Monks cut hundreds of rooms into that rock. As a boy I knew every one of them.'],
    pay: 150,
    s: at(-560, -700, -640, -880, 0.15, 1.3, 5),
  },
  {
    id: 'river',
    t: ['The Bamyan river'],
    hint: ['From the bank of the river, east of the town. You look upstream.'],
    now: ['The river has not changed. In spring it is brown and wild, in autumn you can count the stones.'],
    pay: 200,
    s: at(1240, -352, 1020, -440, -0.03, 1.3),
  },
  {
    id: 'gholghola',
    t: ['Gholghola above the wheat'],
    hint: ['From the edge of a wheat field, west of the hill.'],
    now: ['Eight hundred years in ruins, and still it looks down on all of us.'],
    pay: 200,
    s: at(582, 805, 886, 560, 0.06, 1.5),
  },
  {
    id: 'baba',
    t: ['The Koh-e Baba'],
    hint: ['From the high fields south of the bazaar. Look at the mountains in the south.'],
    now: ['The snow on those peaks waters every field in the valley.'],
    pay: 200,
    s: at(125, 402, -200, 2600, 0.078, 2.3, 6),
  },
  {
    id: 'top',
    t: ['The valley from Gholghola'],
    hint: ['From the top of the ruined city. Look for the cliff on the other side of the valley.'],
    now: ['He carried this heavy box all the way up there. My mother called him a donkey.'],
    pay: 250,
    s: at(880, 545, -600, -820, 0.004, 2.8, 3),
  },
  {
    id: 'kakrak',
    t: ['The niche of Kakrak'],
    hint: ['In the side valley south-east of the town. Stand on the other side from the caves.'],
    now: ['More than a hundred caves, and in the niche stood a smaller Buddha. Few people ever went there.'],
    pay: 300,
    s: at(1996, 1762, 2071, 1735, 0.125, 1.15),
  },
  {
    id: 'foladi',
    t: ['The Foladi Valley'],
    hint: ['Up the side valley in the west, where the poplars stand by the stream.'],
    now: ['My mother was born in that valley. She kept this picture beside her bed.'],
    pay: 300,
    s: at(-3667, 2231, -3846, 2405, 0.02, 1.2),
  },
  {
    id: 'zuhak',
    t: ['The Red City'],
    hint: ['Fifteen kilometres down the river, from the road below the fortress.'],
    now: ['Shahr-e Zuhak! It took him a whole day on a donkey to get there, and a whole day back.'],
    pay: 400,
    s: at(14370, -388, 14061, -271, 0.225, 1.15, 5),
  },
];
