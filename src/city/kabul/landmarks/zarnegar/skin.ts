import type * as THREE from 'three';
import { paint } from '../khishti/art';
import { look } from '../khishti/look';
import { KIT, PAINT } from './art';
let m: Promise<THREE.Material> | undefined;
/** The material of Zarnegar park, painted once for every park that has its benches and lamps. */
export const skin = () => (m ??= paint(PAINT).then((t) => look(t, KIT)));
