import type { Mission } from '../run';
import { guest } from './guest';
import { lamb } from './lamb';
import { ledge } from './ledge';
import { photo } from './photo';
import { race } from './race';
/** Chapter two, The Second Lamp, in order. The story is in docs/chapter2.md. */
export const CHAPTER2: Mission[] = [race, photo, guest, lamb, ledge];
