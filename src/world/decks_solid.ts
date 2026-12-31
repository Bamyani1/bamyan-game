/** Flyovers for the physics. They are there for good and come and go with the hero like all that is streamed. */
import { G, groups, RAPIER } from '../core/physics';
import type { Game } from '../core/types';
import { BEAM, COLUMN, KERB, ROW, blocks, lampPosts, point, type Decks } from './decks';

export function solidDecks(g: Game, D: Decks) {
  const P = g.physics,
    hull = (v: number[]) => {
      const p = new Float32Array(v);
      P.stream(v[0], v[2], 18, () => RAPIER.ColliderDesc.convexHull(p)!.setFriction(0.9).setCollisionGroups(groups(G.STATIC, 0xffff)));
    };
  for (const d of D.list) {
    const last = d.p.length / ROW - 1,
      W = d.middle + d.tar,
      /** eight corners between two stations */ bar = (i: number, j: number, u0: number, u1: number, lo: (i: number) => number, hi: (i: number) => number) =>
        hull([i, j].flatMap((q) => [u0, u1].flatMap((u) => [...point(d, q, u, lo(q)), ...point(d, q, u, hi(q))])));
    for (let i = 0; i < last; i++) {
      const over = i >= d.open[0] && i < d.open[1];
      bar(i, i + 1, -d.half, d.half, (q) => (over ? -d.slab : d.p[q * ROW + 4] - 1.5 - d.p[q * ROW + 2]), () => 0);
      const kerb = (q: number) => Math.max(0.01, KERB * D.ease(d, q));
      if (d.k === 'fly')
        for (const [a, b] of [
          [-d.half, -W],
          [-d.middle, d.middle],
          [W, d.half],
        ])
          bar(i, i + 1, a, b, () => -0.2, kerb);
      if (D.railed(d, i) && D.railed(d, i + 1)) for (const u of [-d.half + 0.22, d.half - 0.22]) bar(i, i + 1, u - 0.06, u + 0.06, () => 0, () => KERB + d.rail);
    }
    for (const b of blocks(d)) P.stream(b[0], b[2], 1, () => P.boxDesc(...b));
    for (const i of lampPosts(d)) {
      const [x, y, z] = point(d, i, 0);
      P.stream(x, z, 1, () => P.boxDesc(x, y + 4.5, z, 0.12, 4.5, 0.12, 0));
    }
    for (const r of d.rows) {
      const top = (x: number, z: number) => (D.at(x, z, 4)?.y ?? 0) - d.slab;
      for (let q = 0; q < r.length; q += 2) {
        const [x, z] = [r[q], r[q + 1]],
          y1 = top(x, z),
          y0 = g.world.heightAt(x, z) - 2,
          h = (y1 - y0) / 2;
        P.stream(x, z, 1, () => RAPIER.ColliderDesc.cylinder(h, COLUMN).setTranslation(x, y0 + h, z).setFriction(0.8).setCollisionGroups(groups(G.STATIC, 0xffff)));
      }
      const e = r.length - 2,
        [x, z] = [(r[0] + r[e]) / 2, (r[1] + r[e + 1]) / 2],
        l = Math.hypot(r[e] - r[0], r[e + 1] - r[1]);
      P.stream(x, z, l / 2, () => P.boxDesc(x, top(x, z) - BEAM / 2, z, l / 2 + 1.7, BEAM / 2, 0.8, Math.atan2(r[1] - r[e + 1], r[e] - r[0])));
    }
  }
}
