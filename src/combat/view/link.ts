import * as THREE from 'three';
/** What gun and camera tell each other in the new version (core/next.ts), and the numbers both keep to. Guns write `gun`, the camera writes `cam`, nobody writes into the other's. */
export const PACE = {
  walk: 1.5,
  run: 4.2,
  sprint: 6,
  crouch: 2,
  /** over the sights: ahead, sideways, back */ sights: [3, 2.6, 2.2] as const,
  /** in his eyes without aiming: sideways, back */ hip: [3.8, 3] as const,
  lowSights: 1.4,
  /** soldiers */ foe: 4.2,
  /** m a jump lifts him */ jump: 0.5,
};
export const VIEW = {
  /** behind him: degrees high, metres back; sprinting */ walk: [50, 3.6] as const,
  sprint: [55, 3.6] as const,
  crouch: [50, 3.1] as const,
  /** top of his head from the upper edge, share of the picture, at the height the view has by itself: the far end of his way stays free above and beside him */ head: 0.4,
  /** metres the view stands to his side; with his gun low */ side: 0.66,
  sideReady: 0.5,
  /** the same with a wall right behind him */ close: 0.5,
  /** and with no room behind him at all */ beside: 0.9,
  /** × each second: how fast the view catches up; it stays speed / this behind him */ pull: 26,
  /** the same while he crouches behind a wall and there is more to see beside it */ peek: 1,
  /** seconds it looks ahead for walls */ soon: [0.14, 0.28, 0.42],
  /** version `aim`, gun in his hands and low */ ready: [48, 2.4] as const,
  /** seconds into his eyes and out again */ into: 0.4,
  out: 0.4,
  /** lens of arms and gun, degrees */ arms: 55,
};
export const link = {
  gun: {
    /** in his hands, or on its way there */ out: false,
    /** the view belongs in his eyes */ eyes: false,
    /** what he sees there are the arms of his own body, not those of arms.ts */ body: false,
    /** 0..1 over the sights */ ads: 0,
    /** angle of view of the world with the sights up, degrees */ lens: 48,
    /** × speed of the mouse */ speed: 1,
    /** radians added to where he looks, without moving the aim for good */ kick: { yaw: 0, pitch: 0, roll: 0 },
    /** seconds longer than usual the view takes into his eyes */ slow: 0,
    /** he may not sprint: he fires or aims */ still: false,
    /** m in the world he leans out from behind a wall */ lean: new THREE.Vector3(),
  },
  cam: {
    /** 0 behind him, 1 in his eyes */ into: 0,
    /** his eyes in the world, steps and landing in it */ eye: new THREE.Vector3(),
    /** 0..1 through two steps, m/s over the ground, 0..1 sprinting */ phase: 0,
    pace: 0,
    sprint: 0,
    /** seconds in the air; 0..1 weight of the last landing, fading */ air: 0,
    land: 0,
    /** rad/s the view turns */ turn: { yaw: 0, pitch: 0 },
    /** -1..1 he steps sideways, 1 right */ side: 0,
    crouch: 0,
    /** both hands are on a wall */ climb: false,
  },
  /** Set by the gun: called when the camera of this picture stands, so that arms and gun hang on it without a delay. */ placed: null as
    ((dt: number) => void) | null,
};
