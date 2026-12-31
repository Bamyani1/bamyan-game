/** Flyovers for the physics. They are there for good and come and go with the hero like all that is streamed. */
import { G, groups, RAPIER } from '../core/physics';
import type { Game } from '../core/types';
import { BEAM, COLUMN, KERB, PIER, POST, ROW, beamOut, blocks, lampPosts, point, treads, type Deck, type Decks } from './decks';

export function solidDecks(g: Game, D: Decks) {
  const P = g.physics,
    hull = (v: number[]) => {
      const p = new Float32Array(v);
      P.stream(v[0], v[2], 18, () => RAPIER.ColliderDesc.convexHull(p)!.setFriction(0.9).setCollisionGroups(groups(G.STATIC, 0xffff)));
    };
  /** a footbridge: its beam or its steps, railings, posts */ const foot = (d: Deck) => {
    const p = d.p,
      e = p.length - ROW,
      l = Math.hypot(p[e] - p[0], p[e + 1] - p[1]),
      [tx, tz] = [(p[e] - p[0]) / l, (p[e + 1] - p[1]) / l],
      bar = (s0: number, s1: number, lo: number, hi: number) =>
        hull([s0, s1].flatMap((s) => [-d.half, d.half].flatMap((u) => [lo, hi].flatMap((y) => [p[0] + tx * s - tz * u, y, p[1] + tz * s + tx * u]))));
    if (!d.steps) for (let i = 0; i < e; i += ROW) bar((l * i) / e, (l * (i + ROW)) / e, p[2] - d.slab, p[2]);
    const [a, b] = d.open.map((i) => Math.hypot(p[i * ROW] - p[0], p[i * ROW + 1] - p[1]));
    for (const { s0, s1, y } of treads(d)) bar(s0, s1 + 0.01, s0 >= a && s1 <= b ? y - d.slab : p[e + 4] - 1, y);
    for (const [x0, y0, z0, x1, y1, z1] of d.fence ?? []) {
      const f = 0.04 / Math.hypot(x1 - x0, z1 - z0),
        [ax, az] = [(z1 - z0) * f, (x0 - x1) * f],
        n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 12);
      for (let q = 0; q < n; q++) hull([q / n, (q + 1) / n].flatMap((t) => [-1, 1].flatMap((g) => [0, d.rail].flatMap((h) => [x0 + (x1 - x0) * t + ax * g, y0 + (y1 - y0) * t + h, z0 + (z1 - z0) * t + az * g]))));
    }
    for (const r of d.rows)
      for (let q = 0; q < r.length; q += 2) {
        const [x, z] = [r[q], r[q + 1]],
          y0 = g.world.heightAt(x, z) - 1,
          h = (p[2] - d.slab - y0) / 2;
        P.stream(x, z, 1, () => P.boxDesc(x, y0 + h, z, POST * 0.9, h, POST * 0.9, 0));
      }
  };
  for (const d of D.list) {
    if (d.k === 'foot') {
      foot(d);
      continue;
    }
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
          if (b > a && (a + b === 0 || !D.gap(d, a + b, i))) bar(i, i + 1, a, b, () => -0.2, kerb);
      if (D.railed(d, i) && D.railed(d, i + 1)) for (const e of [-1, 1]) if (!D.gap(d, e, i)) bar(i, i + 1, e * (d.half - 0.28), e * (d.half - (d.look ? 0 : 0.16)), () => 0, () => KERB + d.rail);
    }
    for (const b of blocks(d)) P.stream(b[0], b[2], 1, () => P.boxDesc(...b));
    for (const i of lampPosts(d)) {
      const [x, y, z] = point(d, i, 0);
      P.stream(x, z, 1, () => P.boxDesc(x, y + 4.5, z, 0.12, 4.5, 0.12, 0));
    }
    for (const r of d.rows) {
      const top = (x: number, z: number) => (D.at(x, z, 4)?.y ?? 0) - d.slab,
        yaw = Math.atan2(r[1] - r[r.length - 1], r[r.length - 2] - r[0]);
      for (let q = 0; q < r.length; q += 2) {
        const [x, z] = [r[q], r[q + 1]],
          y1 = top(x, z),
          y0 = g.world.heightAt(x, z) - 2,
          h = (y1 - y0) / 2;
        P.stream(x, z, d.look ? 2 : 1, () => (d.look ? P.boxDesc(x, y0 + h, z, PIER[0], h, PIER[1], yaw) : RAPIER.ColliderDesc.cylinder(h, COLUMN).setTranslation(x, y0 + h, z).setFriction(0.8).setCollisionGroups(groups(G.STATIC, 0xffff))));
      }
      const e = r.length - 2,
        [x, z] = [(r[0] + r[e]) / 2, (r[1] + r[e + 1]) / 2],
        l = Math.hypot(r[e] - r[0], r[e + 1] - r[1]);
      P.stream(x, z, l / 2, () => P.boxDesc(x, top(x, z) - BEAM / 2, z, l / 2 + beamOut(d), BEAM / 2, 0.8, yaw));
    }
  }
}
