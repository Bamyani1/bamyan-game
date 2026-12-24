import type * as THREE from 'three'; import type { Game } from '../../core/types';
/** May this thing be drawn yet? New things wait until their shaders are ready (core/gate.ts), so what stood in the same place before has to stay until then. */
export const through = (g: Game, m: THREE.Mesh) => !(g.engine as { gate?: { on: boolean } }).gate?.on || (m as { gateOk?: unknown }).gateOk === m.material;
