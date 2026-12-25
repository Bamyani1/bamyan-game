/** Where the minivans of the road trip wait: at the road to Yakawlang where it leaves the town, and at the lakes beside the minivan stop of the open map (OpenStreetMap: bus_station, "Minivan stop"). That point lies in a gap between two walled yards, so the van stands on the road next to it. */
import type { World } from '../world';
/** x,z,yaw: the right-hand lane towards tx,tz. van: a parked minivan on the other side, which faces the other way. foot: where a passenger gets out, behind it on the verge. */
export interface Stop {
  x: number;
  z: number;
  yaw: number;
  van: { x: number; z: number; yaw: number };
  foot: { x: number; z: number; yaw: number };
}
/** The nearest road to a place, and the way it runs towards another. */
export function lane(w: World, x: number, z: number, tx: number, tz: number, minW: number) {
  const n = w.nearestRoad(x, z, 200, minW);
  if (!n) return { x, z, yaw: Math.atan2(tx - x, tz - z), w: 5 };
  const p = n.road.p,
    a = Math.max(0, n.k - 3),
    b = Math.min(p.length - 3, n.k + 3);
  let dx = p[b] - p[a],
    dz = p[b + 2] - p[a + 2];
  if (dx * (tx - x) + dz * (tz - z) < 0) {
    dx = -dx;
    dz = -dz;
  }
  const l = Math.hypot(dx, dz) || 1,
    o = n.road.w / 4;
  dx /= l;
  dz /= l;
  return { x: p[n.k] - dz * o, z: p[n.k + 2] + dx * o, yaw: Math.atan2(dx, dz), w: n.road.w };
}
/** Half a minivan and a step of room between it and the road; metres from the van back to the passenger. */
const ASIDE = 1.4,
  BACK = 14;
function stop(w: World, x: number, z: number, tx: number, tz: number, minW: number, on: number, look?: number): Stop {
  const q = lane(w, x, z, tx, tz, minW),
    s = Math.sin(q.yaw),
    c = Math.cos(q.yaw),
    at = (side: number, far: number) => ({ x: q.x - c * side + s * far, z: q.z + s * side + c * far });
  return {
    x: q.x,
    z: q.z,
    yaw: q.yaw,
    van: { ...at(-(q.w * 0.75 + ASIDE), on), yaw: q.yaw + Math.PI },
    foot: { ...at(q.w / 4 + 0.7, on - BACK), yaw: look ?? q.yaw },
  };
}
/* the number after the width: metres along the road to a place free of poles and yard walls */
export const townStop = (w: World) => stop(w, -1950, -634, 0, -300, 8, -7);
/** A second start just inside the end of the map in the west (x -2733 on this road), for whoever drove past the first one. */
export const westStop = (w: World) => stop(w, -2690, -905, 0, -300, 8, 0);
/** The passenger looks past the van at the dam of Band-e Haibat. */
export const lakeStop = (w: World) => {
  const p = w.amir?.points.find((q) => q.k === 'bus_station') ?? { x: 174, z: 18755 };
  return stop(w, p.x, p.z, 480, 18800, 4, 10, 1.75);
};
