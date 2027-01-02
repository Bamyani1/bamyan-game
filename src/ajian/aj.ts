// Ajian's movements (MIT, github.com/Ajian-Motion/ajian-motion), for a comparison with ours: what the rest of the game asks. Empty while ours are on.
import type { Rig } from '../actors/rig';
import type { Clip, Library } from '../actors/look/library';
import type { Edge, Climb } from '../actors/over';
import type { Hands } from '../game/life/hands';
import type * as THREE from 'three';

/** A way down to a thing and up again: the clip, seconds in it at which the hand is there, from and to which he comes up, and how fast. */
export interface Bend {
  name: string;
  down: number;
  from: number;
  to: number;
  speed: number;
  rises: boolean;
  short: number;
  /** how far ahead of him it lies best, 0: where he would stand anyway */ far: number;
  secs: number;
  /** theirs: pace, back and eyes are right as they are in it */ whole?: boolean;
}
export interface Aj {
  /** theirs are chosen */ on: boolean;
  /** everything that was asked for is loaded and in use, or gone again */ ready: Promise<void>;
  /** their clip for the name of one of ours: same length, same moment */ clip?: (name: string, lib: Library) => Clip | undefined;
  /** the clip for a call that moves the arms alone, where ours bends the knees too */ upper?: (name: string, lib: Library) => Clip | undefined;
  /** how he takes a thing with one hand that lies so high, in parts of his own size */ take?: (r: Rig, left: boolean, h: number) => Bend | undefined;
  /** a way over this wall, or null: then he climbs as ever */ climb?: (e: Edge, o: { speed: number; armed: boolean; rig: Rig; child: boolean }) => Climb | null;
  /** his legs answer a push, a bump or a blast. `dir`: where it sends him. False: nothing was done */ react?: (who: object, rig: Rig, kind: 'shove' | 'bump' | 'blast', dir: THREE.Vector3, v: number) => boolean;
  /** he may lose his step: after a landing, a shoulder in a sprint, a run downhill */ trip?: (who: object, rig: Rig, why: 'land' | 'bump' | 'slope', v: number) => boolean;
  /** pushed while he runs: he stumbles, whatever `trip` thinks of it */ stumble?: (who: object, rig: Rig, v: number) => boolean;
  /** she looks round a corner or over a wall while `held` */ corner?: (who: object, dt: number, held: boolean) => boolean;
  /** who waits crouched goes down on one knee and looks about; `waits`: he still does. Asked each picture */ knee?: (who: object, r: Rig, dt: number, waits: boolean) => void;
  /** a shoulder turned to let somebody by: side he is passed on, 0 to 1 */ pass?: (r: Rig, side: -1 | 1, k: number) => void;
  /** the arm with a bag in its hand, each picture */ bag?: (r: Rig, h: Hands) => void;
  /** work on the pavement, each picture */ work?: (dt: number) => void;
}
export const aj: Aj = { on: false, ready: Promise.resolve() };
