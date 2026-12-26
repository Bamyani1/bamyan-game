import type { Roof } from '../../night';
/** The two roofs: where one stands to go up, and the house itself. */
export const ROOFS: Record<Roof, { door: [number, number]; house: [number, number]; seat: [number, number] }> = {
  low: { door: [61, -210], house: [61, -200], seat: [59.6, -204.7] },
  tall: { door: [194, -236.6], house: [194, -247], seat: [199, -241.8] },
};
/** The post: where the crate, the telephone and the main wire stand, beside the hut. */
export const POST = { x: 251.6, z: -235.6 },
  CRATE = { x: 253.6, z: -239.4 },
  DESK = { x: 249.6, z: -239.5 },
  BOX = { x: 248.75, z: -239.55 };
/** Half way, beside the generator, where nobody hears him: from here he goes on if he falls later. */
export const HALF = { x: 128.6, z: -215.4 };
/** Behind the sandbags of the post. */
export const COVER = { x: 251.2, z: -232.4 };
