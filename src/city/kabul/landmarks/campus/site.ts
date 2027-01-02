/** What a site of `tools/geo/city/campus.py` leaves out of the map and lays on the ground: for plan.ts of the campus and of every group of schools, hospitals and offices. Pure: workers read it. */
import type { ByHand } from "../../../../world/valley/byhand";
import type { Yard } from "../../../../world/valley/yard";
import { KIND } from "../../../../world/plots";
import { PINE } from "../../../../world/treekinds";
import type { Field, House } from "./house";
/** A wall, or a fence of iron on a low one: pieces of x, y, z from and to. */
export interface Ring {
  kind: string;
  h: number;
  skin: string;
  s: number[];
}
/** x, z, the way the wall runs there, metres of way through */
export interface Gate {
  x: number;
  y: number;
  z: number;
  a: number;
  w: number;
  h: number;
  kind: string;
  skin: string;
  /** its leaves stand open, to the right of the way the wall runs (1) or to the left (-1) */ open?: boolean;
  in?: number;
  sign?: string[];
}
export interface Site {
  blocks: House[];
  fields: Field[];
  pines: number[][];
  groves: number[][];
  aprons: number[][];
  tar: number[];
  foot: number[];
  lay: number[][];
  bench: number[][];
  lamp: number[][];
  sit: number[][];
  walls?: Ring[];
  gates?: Gate[];
  grounds?: number[];
  /** the map's own houses in the grounds stay */ keep?: boolean;
  /** x, z, half a side: where a house of the map goes though the others stay */ gone?: number[][];
  /** lawns; outlines of slabs and of tar that bulge outwards everywhere */ lawns?: number[][];
  slabs?: number[][];
  /** its own trees in place of the map's */ plants?: {
    p: number[];
    trees: number[];
  }[];
  tars?: number[][];
  /** who waits at the gate, and where: x, z, the way they look */ who?:
    "sick" | "boys" | "girls";
  wait?: number[][];
  /** ambulances in the yard */ cars?: [number, number, number, string][];
}
export const wide = (p: number[], by: number) => {
  const n = p.length / 2,
    [x, z] = [0, 1].map((e) =>
      p.reduce((s, v, i) => (i % 2 === e ? s + v / n : s), 0),
    );
  return p.map((v, i) =>
    i % 2 ? v + Math.sign(v - z) * by : v + Math.sign(v - x) * by,
  );
};
/** Trodden earth round every house. */
export const apronsOf = (id: string, s: Site): ByHand[] =>
  s.aprons.map((p, k) => ({
    id: `${id} ${k}`,
    p,
    walk: true,
    over: true,
    grow: 0,
  }));
export const housesOf = (id: string, s: Site, holy: string[] = []): ByHand[] =>
  s.blocks.map((b) => ({
    id: `${id} ${b.id}`,
    p: b.p,
    trees: 1.5,
    ...(holy.includes(b.id) ? { holy: 0.2 } : {}),
  }));
export const fieldsOf = (id: string, s: Site): ByHand[] =>
  s.fields.map((f, i) => {
    const [c, e] = [Math.cos(f.a), Math.sin(f.a)],
      more = f.kind === "floor" ? 2.5 : 1,
      p = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].flatMap(([u, v]) => [
        f.x + u * (f.l + more) * c - v * (f.b + more) * e,
        f.z + u * (f.l + more) * e + v * (f.b + more) * c,
      ]);
    return {
      id: `${id} ${i} ${f.kind}`,
      p,
      walk: true,
      trees: 2,
      grow: f.kind === "football" ? KIND.lawn : 0,
      ...(f.kind === "floor" ? { level: f.y, soft: 3 } : {}),
    };
  });
/** For yards.ts: ways to tar and to pave, groves, forecourts. */
export const groundsOf = (s: Site): Yard[] => [
  ...(s.tar.length ? [{ p: s.tar, roads: "asphalt" as const }] : []),
  ...(s.foot.length ? [{ p: s.foot, roads: "paved" as const, wide: 2.8 }] : []),
  ...s.groves.map((p, i) => ({
    p,
    trees: s.pines[i].flatMap((v, q, T) =>
      q % 4 === 3 ? [PINE, v] : q % 4 < 3 ? [v] : T,
    ),
  })),
  ...s.lay.map((p) => ({ p: wide(p, 1), lay: [{ s: "slab" as const, p }] })),
];
/** For byhand.ts: all of a group, `{ habibia: Site, ... }` as its site.json holds it. */
export const handsOf = (
  group: string,
  sites: Record<string, Site>,
  holy: string[] = [],
): ByHand[] =>
  Object.entries(sites).flatMap(([k, s]) => [
    ...(s.grounds && !s.keep
      ? [
          {
            id: `${group} ${k} grounds`,
            p: wide(s.grounds, 0.6),
            walk: true,
            over: true,
            grow: 0,
          },
        ]
      : []),
    ...(s.gone ?? []).map(([x, z, r], i) => ({
      id: `${group} ${k} gone ${i}`,
      p: [x - r, z - r, x + r, z - r, x + r, z + r, x - r, z + r],
      walk: true,
      touch: true,
    })),
    ...apronsOf(`${group} ${k} round`, s),
    ...housesOf(`${group} ${k}`, s, holy),
    ...fieldsOf(`${group} ${k} field`, s),
    ...(s.cars ?? []).map((c, i) => ({
      id: `${group} ${k} car ${i}`,
      p: [
        c[0] - 2,
        c[1] - 2,
        c[0] + 2,
        c[1] - 2,
        c[0] + 2,
        c[1] + 2,
        c[0] - 2,
        c[1] + 2,
      ],
      walk: true,
      over: true,
      trees: 1,
      cars: [c],
    })),
  ]);
/** For yards.ts: no walled yards by rule within the grounds, lawns, slabs, tar, then ways and forecourts. */
export const yardsOf = (sites: Record<string, Site>): Yard[] =>
  Object.values(sites).flatMap((s) => [
    ...(s.grounds ? [{ p: s.grounds }] : []),
    ...(s.plants ?? []),
    ...(s.lawns ?? []).map((p) => ({ p, lawn: "worn" as const })),
    ...(["slab", "tar"] as const).flatMap((t) =>
      (s[`${t}s`] ?? []).map((p) => ({ p: wide(p, 2), lay: [{ s: t, p }] })),
    ),
    ...groundsOf(s),
  ]);
/** What `kit()` needs for a whole group. */
export const allOf = (sites: Record<string, Site>) => {
  const l = Object.values(sites);
  return {
    houses: l.flatMap((s) => s.blocks),
    fields: l.flatMap((s) => s.fields),
    walls: l.flatMap((s) => s.walls ?? []),
    gates: l.flatMap((s) => s.gates ?? []),
  };
};
