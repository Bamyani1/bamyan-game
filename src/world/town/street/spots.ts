/** Where the activities of game/life will stand. Life.stand() looks for its places when free roam starts, before the colliders of far streets exist, so the street has to stay out of the way: same search here, on the town's own data. Keep the list in step with the acts in game/life/index.ts. */
import type { Town } from '../layout';

/** Name, wished place, and whether stand() also avoids trees (then the second best place is kept free too). In the order of the acts. */
const ACTS: [string, number, number, boolean][] = [
  ['grocer_counter', 340, -240, false],
  ['bolani_stall', 300, -238, false],
  ['teahouse2_seat', 652, -260, false],
  ['bakery_oven', 120, -230, false],
  ['donkey_drop', 135, -222, false],
  ['donkey_home', -25, -232, false],
  ['yard_load', 343, -178, false],
  ['minivan_stand', 636, -208, false],
  ['home', 60, -232, false],
  ['house_guest_seat', 260, -189, false],
  ['tour_start', -376, -893, true],
  ['marble_yard', 72, -300, true],
  ['loom_place', 300, -262, true],
  ['pakhsa_site', 0, 60, true],
  ['sherd_table', -340, 105, true],
  ['tyre_bench', 742, -268, true],
  ['parcel_desk', 470, -262, true],
  ['seat_yurt', -548, 292, true],
  ['seat_park', 140, 392, true],
  ['seat_river', -262, -90, true],
  ['seat_cliff', -330, -640, true],
  ['seat_ghol', 736, 752, true],
  ['seat_field', 619, 492, true],
  ['seat_bazaar', 262, -262, true],
  ['pump_home', 64, -204, true],
  ['pump_west', -150, -64, true],
  ['pump_uni', 560, -640, true],
  ['scope_cliff', -400, -650, true],
  ['scope_yurt', -560, 300, true],
];
export interface ActSpot {
  n: string;
  x: number;
  z: number;
  /** away from the road */ nx: number;
  nz: number;
}

export function actSpots(T: Town): ActSpot[] {
  const out: ActSpot[] = [],
    taken: [number, number][] = [],
    has = new Set(T.out.anchors.map((a) => a[0])),
    roads = T.m.j.roads.filter((r) => r.w >= 6);
  for (const [n, x, z, trees] of ACTS) {
    if (has.has(n)) continue; // the town gave it a place; anchors are kept free already
    let rd: (typeof roads)[number] | null = null,
      m = 120;
    for (const r of roads)
      for (let k = 0; k < r.p.length - 3; k += 3) {
        const p = r.p,
          dx = p[k + 3] - p[k],
          dz = p[k + 5] - p[k + 2],
          t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (z - p[k + 2]) * dz) / (dx * dx + dz * dz || 1))),
          d = Math.hypot(p[k] + dx * t - x, p[k + 2] + dz * t - z);
        if (d < m) {
          m = d;
          rd = r;
        }
      }
    if (!rd) {
      out.push({ n, x, z, nx: 0, nz: 1 });
      taken.push([x, z]);
      continue;
    } // stands at the wished place itself
    const p = rd.p,
      c: [number, ActSpot][] = [];
    for (let k = 3; k < p.length - 3; k += 3) {
      const d = Math.hypot(p[k] - x, p[k + 2] - z);
      if (d > 90) continue;
      let dx = p[k + 3] - p[k - 3],
        dz = p[k + 5] - p[k - 1];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      for (const s of [1, -1])
        for (const o of [0.7, 1.4, 2.2]) {
          const nx = -dz * s,
            nz = dx * s,
            e = rd.w / 2 + o,
            X = p[k] + nx * e,
            Z = p[k + 2] + nz * e;
          if (!taken.some((t) => Math.hypot(t[0] - X, t[1] - Z) < 9)) c.push([d + o * 4, { n, x: X, z: Z, nx, nz }]);
        }
    }
    c.sort((a, b) => a[0] - b[0]);
    let got = 0,
      lx = 1e9,
      lz = 1e9;
    for (const [, q] of c) {
      if (Math.hypot(q.x - lx, q.z - lz) < 6 || !clear(T, q)) continue;
      out.push(q);
      if (!got) taken.push([q.x, q.z]);
      lx = q.x;
      lz = q.z;
      if (++got > (trees ? 1 : 0)) break;
    }
  }
  return out;
}
/** The ground test of Life.free(): 3 m wide, 2.7 m deep, level, dry, no house, off the road. */
function clear(T: Town, q: ActSpot) {
  const y = T.height(q.x, q.z);
  for (const a of [-1.5, -0.7, 0, 0.7, 1.5])
    for (const b of [-0.3, 0.6, 1.4, 2.4]) {
      const X = q.x + q.nz * a + q.nx * b,
        Z = q.z - q.nx * a + q.nz * b;
      if (T.wet(X, Z, 0.3) || Math.abs(T.height(X, Z) - y) > 0.3 || T.houseAt(X, Z) >= 0 || (b > 1.5 && T.edge(X, Z).d < 0)) return false;
    }
  return true;
}
