/** The roof his friend watches from: where one stands to go up, the house itself, and his seat near its front. */
export const ROOF: { door: [number, number]; house: [number, number]; seat: [number, number] } = { door: [61, -210], house: [61, -200], seat: [59.6, -204.7] };
/** The one roof further than 110 m that he can see from the desk: from there somebody watches the post, and telephones. */
export const LAMP: { house: [number, number]; seat: [number, number] } = { house: [140, -210], seat: [140, -210] };
/** The post: where the crate, the telephone and the main wire stand, beside the hut. */
export const POST = { x: 251.6, z: -235.6 },
  CRATE = { x: 253.6, z: -239.4 },
  DESK = { x: 249.6, z: -239.5 },
  BOX = { x: 248.75, z: -239.55 };
/** Half way, beside the generator, where nobody hears him: from here he goes on if he falls later. */
export const HALF = { x: 128.6, z: -215.4 },
  /** the corner from which he sees the whole post */ LOOK = { x: 205, z: -230 };
/** Behind the sandbags of the post. */
export const COVER = { x: 251.2, z: -232.4 };
/** A bandage beside the generator. The second one lies on the desk of the post. */
export const CLOTH = { x: 127.3, z: -216.6 };
/** Past the dead checkpoint, 35 m of the way back. */
export const HOME = { from: { x: 112, z: -213, yaw: -1.57 }, to: { x: 77, z: -212.4 } };
