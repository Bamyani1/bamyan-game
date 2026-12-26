/** Kaka's rifle in his own view: numbers only. Model and movement: tools/props/kaka.py; its rest and its joints are those of demo_ak.glb. */
type V = [x: number, y: number, z: number];
type Pose = [x: number, y: number, z: number, up: number, left: number, tilt: number];
/** Goes to arms.ts together with the job `gun`. */
export interface GunView {
  model: string;
  /** m */ unit: number;
  /** in units of the model, in the space of `base` */ rear: V;
  front: V;
  muzzle: V;
  eject: V;
  /** pale front sight: from z on, |x| under half, above y */ tip: { z: number; half: number; y: number } | null;
  poses: Record<'hip' | 'sights' | 'crouch' | 'sprint' | 'load' | 'wall', Pose>;
  /** seconds of the recording */ cut: Record<string, [from: number, to: number, speed?: number]>;
  moment: Record<string, Record<string, number>>;
  sounds: Record<string, string>;
  /** s to the sights */ up: number;
  /** × that of the AK */ kick: number;
}
export const KAKA: GunView = {
  model: 'assets/arms/kaka.glb',
  unit: 0.943 / 110.354,
  rear: [0, 10.66, 43.7],
  front: [0, 10.09, 92.5],
  muzzle: [0, 7.26, 96],
  eject: [-1.2, 8.8, 19.9],
  tip: { z: 92, half: 0.32, y: 9.65 },
  poses: {
    hip: [0.1, -0.1, 0.65, 1, 2.5, -2],
    sights: [0, 0, 0.47, 0, 0, 0],
    crouch: [0.085, -0.11, 0.62, 0.5, 5, 7],
    sprint: [0.1, -0.15, 0.55, 0, 42, 13],
    load: [0.055, -0.095, 0.7, -1, 7, 9],
    wall: [0.1, -0.2, 0.42, 38, 12, 6],
  },
  cut: {
    rest: [0, 0],
    shot: [0, 0.3],
    bolt: [0.4, 1.35],
    load: [1.5, 4],
    empty: [4.15, 7.45],
    away: [7.6, 8],
    draw: [8.1, 8.85],
    idle: [8.95, 9.95],
    blow: [10.1, 11],
  },
  /* `bolt` begins 0.12 s after the shot by itself: free is 0.92 s after it */ moment: {
    bolt: { up: 0.62, eject: 0.72, back: 0.74, shut: 1, free: 1.2 },
    load: { back: 1.91, in: 2.77, full: 3.08, strip: 3.5, shut: 3.65, free: 3.95 },
    empty: { back: 4.52, in: 5.25, half: 5.52, strip: 5.55, in2: 6.26, full: 6.53, strip2: 6.91, shut: 7.06, free: 7.38 },
    draw: { up: 8.6 },
    blow: { hit: 10.22 },
  },
  sounds: { shot: 'gun_rifle', back: 'bolt_back', shut: 'bolt_fwd', in: 'clip_in', full: 'strip_press', strip: 'strip_fall' },
  up: 0.27,
  kick: 1.6,
};
