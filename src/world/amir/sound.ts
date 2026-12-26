/** What the lakes tell the sound of the game: where water falls, where it laps at a bank and what the swan boat does. One object for good, changed in place. */
import type { Lake } from './data';
import { ice } from './water';
export interface LakeSound {
  /** x, y, z of the foot and width in metres of every fall whose dam is loaded */ falls: number[][];
  /** the nearest bank and how far its lake is frozen, 0..1. The same object every time. */ shore(
    x: number,
    z: number,
  ): { x: number; y: number; z: number; frozen: number } | null;
  /** the ridden swan boat; speed in m/s, below 0 backwards */ boat: { on: boolean; speed: number; x: number; y: number; z: number };
}
export function lakeSound(lakes: Lake[]): LakeSound {
  const at = { x: 0, y: 0, z: 0, frozen: 0 };
  return {
    falls: [],
    boat: { on: false, speed: 0, x: 0, y: 0, z: 0 },
    shore(x, z) {
      let best = Infinity;
      for (const L of lakes) {
        const P = L.p,
          n = P.length;
        for (let i = 0; i < n; i += 2) {
          const ax = P[i],
            az = P[i + 1],
            dx = P[(i + 2) % n] - ax,
            dz = P[(i + 3) % n] - az,
            t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
            qx = ax + dx * t,
            qz = az + dz * t,
            d = (qx - x) ** 2 + (qz - z) ** 2;
          if (d < best) {
            best = d;
            at.x = qx;
            at.y = L.y;
            at.z = qz;
          }
        }
      }
      if (best === Infinity) return null;
      at.frozen = ice.value;
      return at;
    },
  };
}
