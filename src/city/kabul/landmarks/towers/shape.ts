/** Towers, malls and hotels: one block each, plan.ts says what is known of them. Pure: runs in the worker. */
import { Mesh, type Built, type Lod } from '../../../brick/mesh';
import { azim } from './azim';
import { ariana, kabultower, spinzar } from './centre';
import { gulbahar } from './gulbahar';
import { MID as AT } from './plan';
export const MID = AT;
const PARTS = { azim, gulbahar, kabultower, spinzar, ariana };
export const BLOCKS = Object.keys(PARTS) as (keyof typeof PARTS)[];
export function build(b: keyof typeof PARTS, lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = 'white';
  PARTS[b](m);
  return m.data();
}
