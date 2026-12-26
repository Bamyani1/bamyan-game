/** A gun in his own view: numbers only. Every gun moves the same 49 joints, on which his arms (jan.glb) hang. */
export type V3 = [x: number, y: number, z: number];
/** The rear sight in the space of the camera (right, up, ahead; m), then muzzle up, muzzle to the left, tilt to the left, degrees. */
export type Pose = [x: number, y: number, z: number, up: number, left: number, tilt: number];
export type Clip = 'rest' | 'idle' | 'shot' | 'bolt' | 'load' | 'empty' | 'draw' | 'up' | 'away' | 'blow';
/** From, to in the recording, seconds; then stretches that run faster: from, to, how much. A `to` before `from` runs backwards. */
export type Cut = [from: number, to: number, ...fast: [number, number, number][]];
/** At this second of the recording a sound is heard and something happens: the rounds are in, a case flies. */
export type Beat = [at: number, sound: string, does?: 'fill' | 'eject'];
export interface GunView {
  model: string;
  /** m */ unit: number;
  /** in units of the model, in the space of `base`: +z ahead, +x to his left */ rear: V3;
  front: V3;
  muzzle: V3;
  eject: V3;
  /** pale front sight: from z on, |x| under half, above y */ tip: { z: number; half: number; y: number };
  poses: Record<'hip' | 'sights' | 'crouch' | 'sprint' | 'load' | 'wall', Pose>;
  /** over the sights he takes it from the eye to work the bolt; from, to: that movement in the recording */ work?: { pose: Pose; from: number; to: number };
  /** the blow: so much is added at the second it hits, and as much the other way right before */ blow?: { add: Pose; hit: number };
  cut: Record<Exclude<Clip, 'bolt'>, Cut> & { bolt?: Cut };
  beats: Partial<Record<Clip, Beat[]>>;
  /** from here on he can shoot again */ free: Partial<Record<Clip, number>>;
  /** a round shows in the magazine from, to; it is hidden while the empty one is out */ bare?: [from: number, to: number];
  /** rounds that go in with one strip; `empty` is two strips. Without it: a full magazine */ strip?: number;
  /** begin of the names of its sounds */ sound: string;
  /** the recording is smoothed so many times */ soft: number;
  /** s to the sights */ up: number;
  /** × the kick of the AK */ kick: number;
  /** × the time it takes to come home after a shot */ heavy: number;
  /** degrees, the world over the sights */ lens: number;
  /** m, a wall nearer than this turns the barrel away */ long: number;
  /** how much duller its steel is than in the file */ dull: number;
  /** how far its wood is turned from red to brown */ wood: number;
}
