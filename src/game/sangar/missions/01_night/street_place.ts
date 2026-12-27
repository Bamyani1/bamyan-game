import * as THREE from 'three';
import type { Blaze } from '../../../../world/fire';
import { minds } from '../../../../combat/mind';
import { MADE } from '../../../../combat/stuff';
import type { Stuff } from '../../../../combat/types';
import { mats, mesh, rod, share } from '../../../life/things';
import type { Run } from '../../../run';
import type { Site } from '../../lights';
import { night } from './night';
import { TRUCK } from './place';
import { NAME } from './lane_words';
/** The lamp on the bed of their truck. It swings over the lane, from the wall of the guest house to the shops, and rests on the shops. */
export const LAMP: Site = {
  id: 'gate_truck',
  name: NAME.lamp,
  x: TRUCK.x,
  z: TRUCK.z,
  yaw: TRUCK.yaw,
  base: -2.75,
  swing: 0.3,
  round: 12,
  away: 3,
  reach: 30,
};
/** Seconds into its round at which it begins to rest beside him. */
export const RESTS = LAMP.round * 0.75;
/** Metres at which a man who suspects nothing sees him in full light, the first time and after a loss. */
export const SIGHT = 17,
  SIGHT_AGAIN = 13;
/** Burns at the opening beside the guest house, so that he sees there is a way round. */
export const OPENING: Blaze = { x: -75, z: -181, wide: 1.4, size: 1.5, smoke: 0.5 };
/** That way: round the west of the guest house and out behind the first man. */
export const ROUND: [x: number, z: number][] = [
  [-65, -182.5],
  [-72, -174.5],
  [-69, -166.5],
  [-64.5, -158.5],
  [-56.5, -157],
  [-48.5, -161.5],
];
interface Block {
  x: number;
  z: number;
  yaw: number;
  /** half of its length, height and depth */ half: [number, number, number];
  stuff: Stuff;
  parts: { file: string; at: [number, number, number]; turn?: [number, number, number] }[];
  pipes?: boolean;
}
/** What people have thrown down in the lane: 24, 18 and 12 m from the men, clear of the way of the truck. */
const BLOCKS: Block[] = [
  {
    x: -55.61,
    z: -181.73,
    yaw: 0.51,
    half: [1.14, 0.56, 0.44],
    stuff: 'wood',
    parts: [
      { file: 'hand_cart', at: [0, 0.5, 0.44], turn: [-Math.PI / 2, Math.PI / 2, 0] },
      { file: 'crate_wood', at: [-0.76, 0, 0.16], turn: [0, 0.3, 0] },
    ],
  },
  { x: -53, z: -175, yaw: 0.57, half: [1.18, 0.62, 0.8], stuff: 'wood', parts: [{ file: 'cart_wood', at: [0, 0, 0], turn: [0, Math.PI / 2, 0] }] },
  {
    x: -50.6,
    z: -169.3,
    yaw: 0.65,
    half: [0.7, 0.52, 0.34],
    stuff: 'metal',
    pipes: true,
    parts: [
      { file: 'barrel_metal', at: [-0.35, 0, 0] },
      { file: 'barrel_metal', at: [0.34, 0, 0.02], turn: [0, 1.7, 0] },
    ],
  },
];
/** Burns in the middle of the street, straight ahead of whoever comes from Kaka: the men stand dark before it. */
export const PILE: Blaze = { x: -87.5, z: -174, yaw: -0.97, wide: 4.2, size: 3, smoke: 0.5 };
const CART = BLOCKS[1],
  CRATES = BLOCKS[0],
  BARRELS = BLOCKS[2];
/** Left behind in the bazaar street when the shooting began: never more than 9 m from one to the next. */
const STALLS: Block[] = [
  { ...CART, x: -115.5, z: -162.5, yaw: 1.9 },
  { ...CRATES, x: -104.6, z: -168, yaw: 2.1 },
  { ...CART, x: -103.5, z: -162, yaw: 1.7 },
  { ...BARRELS, x: -98.5, z: -174, yaw: 2.0 },
  { ...CART, x: -91.5, z: -178.5, yaw: 2.2 },
  { ...CRATES, x: -88.5, z: -168.2, yaw: 1.8 },
  { ...BARRELS, x: -82, z: -175, yaw: 1.9 },
  { ...CRATES, x: -80, z: -184, yaw: 2.0 },
  { ...CART, x: -72, z: -181, yaw: 1.8 },
  /* what burns there. So low that nobody hides behind it */ {
    x: PILE.x,
    z: PILE.z,
    yaw: PILE.yaw!,
    half: [2.2, 0.25, 0.7],
    stuff: 'wood',
    parts: [
      { file: 'cart_wood', at: [0.2, -0.3, 0], turn: [0.35, 1.2, 0] },
      { file: 'crate_wood', at: [-1.5, 0, 0.1], turn: [0, 0.4, 0] },
      { file: 'crate_wood', at: [1.6, 0, -0.1], turn: [0, 1.1, 0] },
    ],
  },
];
/** After `begin`: one of them burns. */
export function stalls(m: Run) {
  if (m.data.stalls) return;
  m.data.stalls = true;
  blocks(m, STALLS);
  night(m).burn([PILE]);
}
/** Stands solid at once; what one sees of it comes as soon as it is loaded. */
export function blocks(m: Run, list = BLOCKS) {
  const g = m.g,
    ground = minds(g).ground;
  for (const b of list) {
    const y = g.world.floorAt(b.x, b.z),
      root = new THREE.Group(),
      [x, h, z] = b.half,
      c = g.physics.staticBox(b.x, y + h, b.z, x, h, z, b.yaw);
    MADE.set(c.handle, b.stuff);
    ground.touch(b.x, b.z, 2);
    root.position.set(b.x, y, b.z);
    root.rotation.y = b.yaw;
    g.scene.add(root);
    m.after(() => {
      MADE.delete(c.handle);
      g.physics.world.removeCollider(c, false);
      ground.touch(b.x, b.z, 2);
      root.removeFromParent();
    });
    if (b.pipes)
      for (let i = 0; i < 4; i++) {
        const p = mesh(
          rod(0.065, 1.5, 14).rotateZ(Math.PI / 2),
          mats().iron,
          (i % 2) * 0.12 - 0.06,
          0.99 + (i > 2 ? 0.11 : 0),
          i > 2 ? -0.06 : (i - 1) * 0.135,
        );
        p.rotation.y = (i - 1.5) * 0.05;
        root.add(p);
      }
    for (const q of b.parts)
      void g.assets.instance(`props/${q.file}.glb`).then((o) => {
        if (!o || m.over) return;
        o.position.set(...q.at);
        if (q.turn) o.rotation.set(...q.turn);
        root.add(share(o));
        g.engine.adopt(o);
      });
    g.engine.adopt(root);
  }
}
