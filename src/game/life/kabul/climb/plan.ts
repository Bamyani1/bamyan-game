import { CRAGS, world } from '../../../../city/kabul/landmarks/crags/plan';
import type { One } from '../people';
import type { Pitch } from './holds';
/** A face of rock or wall: where it stands, which drawn shapes it is made of, and what part of it is used (x0, x1, y0, y1 in metres on it). */
export interface Side {
  at: [number, number, number];
  yaw: number;
  mesh: string;
  box: [number, number, number, number];
  /** from the lowest step up */ steps: Pitch[][];
  /** where the rope hangs, and how far he may swing to both sides */ rope: { x: number; sides: [number, number] };
}
export interface Rock {
  id: string;
  title: string;
  note: string;
  /** names of its ways, easiest first */ ways: string[];
  /** where the map's sign stands */ at: [number, number, number];
  sides: Side[];
  /** the thermos: place, height to look for the floor from, way he looks */ tea: [number, number, number, number];
  guide: One & { at: [number, number, number, number] };
}
const side = (i: number, mesh: string, box: Side['box'], steps: Pitch[][], rope: Side['rope']): Side => {
  const c = CRAGS[i];
  return { at: [c.at[0], c.foot, c.at[1]], yaw: c.yaw, mesh, box, steps, rope };
};
const on = (i: number, x: number, z: number, y: number): [number, number, number] => {
  const c = CRAGS[i],
    p = world(c, x, z);
  return [p[0], p[1], c.foot + y];
};
/** The two rocks are a guess (city/kabul/landmarks/crags), so are their ways and the people there. */
export const ROCKS: Rock[] = [
  {
    id: 'climb_asmai',
    title: 'Climb on Koh-e Asmai',
    note: 'Three ways up a rock over the city, a rope down and tea at the top.',
    ways: ['The ladder, easy', 'The chimney, hard', 'The bare wall, very hard'],
    at: on(0, 9, -7, 24),
    sides: [
      side(
        0,
        'crags asmai 0',
        [-14, 15, -3, 26],
        [
          [
            { ways: [0], hard: 1, p: [[-9, 0], [-8, 3.5], [-9, 7.6]] },
            { ways: [1], hard: 2, p: [[-3.5, 0], [-4.2, 4], [-3.2, 7.6]], gaps: [[2.4, 3.6]] },
            { ways: [2], hard: 2, p: [[2.5, 0], [3.4, 3], [3, 7.6]], gaps: [[3, 4.3]], rests: [1.8] },
          ],
          [
            { ways: [0], hard: 1, p: [[-9.5, 7.6], [-10, 11], [-9, 15.4]] },
            { ways: [1], hard: 2, p: [[-0.5, 7.9], [-0.5, 15.3]], flue: 0.55 },
            { ways: [2], hard: 3, p: [[4, 7.6], [4.6, 11], [3.6, 15.4]], gaps: [[2.6, 4]], rests: [1.6, 4.2], loose: [0.9] },
          ],
          [
            { ways: [0], hard: 1, p: [[-7.5, 15.4], [-8, 19], [-7, 23.4]], rests: [3] },
            { ways: [1], hard: 2, p: [[-2, 15.4], [-2.8, 19], [-2, 23.4]], gaps: [[2.8, 4.1]], rests: [1.6] },
            { ways: [2], hard: 3, p: [[2.5, 15.4], [3.6, 18], [3, 23.4]], gaps: [[1.6, 2.9]], rests: [3], loose: [0.6, 4] },
          ],
        ],
        { x: 9.5, sides: [7.8, 11.5] },
      ),
    ],
    tea: [...on(0, -0.5, -8.2, 25), CRAGS[0].yaw],
    guide: {
      id: 'meet_asmai',
      who: 'Yusuf, who climbs',
      title: 'Yusuf on Koh-e Asmai',
      note: 'He tied the rope there and knows every hold.',
      model: 'man_b',
      look: 2,
      at: [...on(0, 5.5, -10, 25), CRAGS[0].yaw],
      hello: ['You came for the rock? Good. The rope is mine, use it. It holds two of me.', 'Back again? The rock has not moved. I checked.'],
      asks: [
        { q: 'How do I get to the foot?', a: 'Down the rope, past the smooth part on the right. Let it out, and push off with your feet if you like to fly.' },
        { q: 'Which way is easy?', a: 'The left one, we call it the ladder. In the middle is a chimney: back on one side, feet on the other. On the right you have to leap.' },
        { q: 'And if I fall?', a: 'Then you land on the ledge below and your pride goes on to the river. Rest your hands on the big white holds.' },
        { q: 'What is at the top?', a: 'All of Kabul, and my thermos. Take a glass.' },
      ],
    },
  },
  {
    id: 'climb_darwaza',
    title: 'Climb to the old city wall',
    note: 'Up a rock on Koh-e Sher Darwaza and over the old wall itself, with a rope to come down.',
    ways: ['The left side, easy', 'The chimney, hard', 'The bare wall, very hard'],
    at: on(1, -7.5, 2, 1),
    sides: [
      side(
        1,
        'crags darwaza 0',
        [-12, 13, -3, 19],
        [
          [
            { ways: [0], hard: 1, p: [[-8, 0], [-8.6, 4], [-7.8, 8]], rests: [3] },
            { ways: [1], hard: 2, p: [[-4, 0], [-4, 7.9]], flue: 0.55 },
            { ways: [2], hard: 3, p: [[2, 0], [3, 3.4], [2.4, 8]], gaps: [[2.8, 4.2]], rests: [1.5, 4.7], loose: [0.7] },
          ],
          [
            { ways: [0], hard: 1, p: [[-7.5, 8], [-8.2, 12], [-7, 16.2]] },
            { ways: [1], hard: 2, p: [[-2, 8], [-2.8, 12], [-2, 16.2]], gaps: [[2.6, 3.9]], rests: [1.5] },
            { ways: [2], hard: 3, p: [[3, 8], [4, 11], [3.2, 16.2]], gaps: [[2.4, 3.8]], rests: [1.3, 4], loose: [4.3] },
          ],
        ],
        { x: 8.3, sides: [6.8, 10] },
      ),
      {
        at: [2918.7, 183.7, 1768.15],
        yaw: -0.925,
        mesh: 'oldwall 0 0',
        box: [-7, 7, -5, 10],
        steps: [[{ ways: [0, 1, 2], hard: 2, p: [[3.6, 2], [3.8, 4], [3.6, 6.8]], rests: [1.5] }]],
        rope: { x: 5.5, sides: [4.5, 6.3] },
      },
    ],
    tea: [2923.9, 1772.2, 192, 2.217],
    guide: {
      id: 'meet_darwaza',
      who: 'Parwin, who climbs',
      title: 'Parwin under the old wall',
      note: 'She climbs the rock below the wall every week.',
      model: 'woman_c',
      look: 0,
      at: [...on(1, -5.5, 2.8, 1), CRAGS[1].yaw + Math.PI],
      hello: ['They built that wall to keep climbers like us out. Come, we go over it.', 'You again! Race you to the wall. No? Then slowly.'],
      asks: [
        { q: 'Where do I start?', a: 'On the left, if it is your first time. The chimney is in the middle, and the bare wall on the right is for strong fingers.' },
        { q: 'My hands get tired', a: 'Everybody has the same two hands. Stop at the big white holds and hang there until they are good again.' },
        { q: 'How do I come down?', a: 'There are two ropes, one on the wall and one on the rock. Or you climb down the way you came.' },
      ],
    },
  },
];
