/** Paint, metal and earth tones; a file of its own because houses, rooms and shops all need them while loading. */
import { hex } from '../mb';
export const FRAMES = [0x7fb4d0, 0x3f7fae, 0x3f8f6b, 0x4fa39c, 0xe2e0d6, 0xe2e0d6, 0xd8d4c4, 0x7a5a3c, 0x5a8fb4, 0x3b7d5a].map(hex);
export const PAINT = [0xeadfc6, 0xe6d3b0, 0xd9c7a8, 0xdfe0d8, 0xc9d6d2, 0xe3c9b4, 0xcfd8c0, 0xd8b98c, 0xbfd0d8].map(hex);
export const METALS = [0x2f6f9c, 0x2e7a56, 0x8f2f28, 0x6e7478, 0x3d8f8a, 0x3a4f86, 0xa88a3c, 0x7c4a2e, 0x4a7f3e, 0xb9bcba].map(hex);
export const EARTH = [0xffffff, 0xf4ead9, 0xe9dcc6, 0xfff3df, 0xe4d2b8, 0xf6e2c4, 0xd9cab2, 0xd2c6b4, 0xe2d8ca, 0xfbe4c6, 0xcdb99c].map(hex);
/** Paint of the houses on Kabul's hills, the common ones first (sangar/kabul/photo_notes.md, T04). */
export const HILL = [0xeee6d0, 0xeadfc2, 0xf2efe6, 0xeceadf, 0xe8b183, 0xe9b9b4, 0x9cc4be, 0xe3cf8a, 0x9a5f58].map(hex);
/** Cement on the new houses of Kabul's Old City, most of it never painted. */
export const CEMENT = [0xbdb6aa, 0xaaa59b, 0xc9bfae, 0xb3aa98].map(hex);
/** Render of the offices round the Arg of Kabul. */
export const PALE = [0xf2efe7, 0xe9e5db, 0xefe8d8, 0xdfddd6, 0xf4f1ea].map(hex);
/** Burnt brick of Herat (layer BUFF), paler and darker. */
export const BURNT = [0xffffff, 0xf6ead8, 0xe8d8c0, 0xfff2dc].map(hex);
/** Lower part of the walls inside: oil paint as in photos of homes and tea houses. */
export const DADO = [0x9fb9c4, 0x86a9b8, 0xb9a06a, 0xa9b89a, 0xc2ad88, 0x8fb0a4, 0xbf9d84].map(hex);
