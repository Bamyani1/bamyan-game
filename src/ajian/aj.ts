// Ajian's movements (MIT, github.com/Ajian-Motion/ajian-motion), for a comparison with ours: what the rest of the game asks. Empty while ours are on.
import type { Rig } from '../actors/rig';
import type { Clip, Library } from '../actors/look/library';
import type { Store } from '../actors/steps';
import type { Edge, Climb } from '../actors/over';
import type * as THREE from 'three';

export interface Aj {
  /** theirs are chosen */ on: boolean;
  /** everything that was asked for is loaded and in use, or gone again */ ready: Promise<void>;
  /** their clip for the name of one of ours: same length, same moment */ clip?: (name: string, lib: Library) => Clip | undefined;
  /** the store of steps, ours and theirs in one */ store?: (ours: Store) => Store;
  /** a way over this wall, or null: then he climbs as ever */ climb?: (e: Edge, o: { speed: number; armed: boolean; rig: Rig; child: boolean }) => Climb | null;
  /** his legs answer a push, a bump or a blast. `dir`: where it sends him. False: nothing was done */ react?: (who: object, rig: Rig, kind: 'shove' | 'bump' | 'blast', dir: THREE.Vector3, v: number) => boolean;
  /** he may lose his step: after a landing, a shoulder in a sprint, a run downhill */ trip?: (who: object, rig: Rig, why: 'land' | 'bump' | 'slope', v: number) => boolean;
  /** pushed while he runs: he stumbles, whatever `trip` thinks of it */ stumble?: (who: object, rig: Rig, v: number) => boolean;
  /** she looks round a corner or over a wall while `held` */ corner?: (who: object, dt: number, held: boolean) => boolean;
  /** who waits crouched goes down on one knee and looks about; `waits`: he still does. Asked each picture */ knee?: (who: object, r: Rig, dt: number, waits: boolean) => void;
  /** a shoulder turned to let somebody by: side he is passed on, 0 to 1 */ pass?: (r: Rig, side: -1 | 1, k: number) => void;
  /** work on the pavement, each picture */ work?: (dt: number) => void;
}
export const aj: Aj = { on: false, ready: Promise.resolve() };
