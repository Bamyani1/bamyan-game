import * as THREE from 'three';
import { Ids, Row } from '../core/bare';
import { pause, type Steps } from '../core/steps';
/** A front door seen from the side, vehicle space: rear edge and hinge below the window; sill, window line and top; rear edge of the window at its foot and its top; front edge of the same. Read from side views of the models. */
export interface Door {
  z: [number, number];
  y: [number, number, number];
  rear: [number, number];
  front: [number, number];
  /** the wheel arch cuts its lower rear corner: from here on the sill up to this height */ arch?: [number, number];
  /** how far out its panels begin, below and beside the window, where the body is rounder than most */ skin?: [number, number];
  /** it slides back instead of turning */ slide?: boolean;
}
export const DOORS: Record<string, Door> = {
  canter: { z: [1.93, 3.2], y: [0.64, 1.36, 2.24], rear: [1.93, 1.93], front: [3.2, 2.87], arch: [2.72, 0.98] },
  hatch: { z: [-0.31, 0.755], y: [0.262, 0.985, 1.432], rear: [-0.31, -0.31], front: [0.655, -0.055] },
  corolla: { z: [-0.19, 0.8], y: [0.28, 0.855, 1.255], rear: [-0.19, -0.272], front: [0.776, 0.22] },
  wagon: { z: [-0.147, 0.874], y: [0.338, 0.95, 1.315], rear: [-0.165, -0.17], front: [0.8, 0.31] },
  hilux: { z: [0.145, 1.1], y: [0.4, 1.085, 1.49], rear: [0.14, 0.155], front: [1.08, 0.72] },
  jeep: { z: [-0.1, 0.84], y: [0.518, 1.21, 1.76], rear: [-0.1, -0.1], front: [0.76, 0.39] },
  surf: { z: [-0.19, 0.93], y: [0.47, 1.176, 1.64], rear: [-0.19, -0.19], front: [0.85, 0.48] },
  van: { z: [0.84, 1.93], y: [0.7, 1.176, 1.715], rear: [0.84, 0.865], front: [1.92, 1.49] },
  hiace: { z: [0.925, 2.0], y: [0.77, 1.3, 1.83], rear: [0.955, 0.955], front: [1.93, 1.63], skin: [0.8, 0.72] },
  minibus: { z: [1.96, 2.85], y: [0.95, 1.365, 2.18], rear: [1.96, 1.96], front: [2.83, 2.57] },
  bugatti: { z: [-0.4, 0.87], y: [0.335, 0.905, 1.15], rear: [-0.4, -0.2], front: [0.83, 0.2], arch: [-0.05, 0.66], skin: [0.72, 0.62] },
  urus: { z: [-0.195, 0.935], y: [0.47, 1.262, 1.635], rear: [-0.205, -0.306], front: [0.884, 0.236], skin: [0.76, 0.6] },
  patrol: { z: [-0.17, 0.8], y: [0.595, 1.262, 1.81], rear: [-0.17, -0.17], front: [0.8, 0.412], skin: [0.745, 0.69] },
  utopia: { z: [-0.175, 0.985], y: [0.3, 0.837, 1.08], rear: [-0.175, -0.13], front: [0.96, 0.3], skin: [0.68, 0.42] },
  cruiser: { z: [-0.295, 0.7], y: [0.5, 1.235, 1.728], rear: [-0.295, -0.295], front: [0.7, 0.205], skin: [0.745, 0.69] },
  armored: { z: [0.588, 1.592], y: [0.985, 1.79, 2.47], rear: [0.588, 0.588], front: [1.592, 1.44], skin: [0.98, 0.98] },
  ...Object.fromEntries(['truck', 'jingle', 'tanker'].map((k) => [k, { z: [2.0, 2.98], y: [1.53, 2.2, 2.8], rear: [2.0, 2.0], front: [2.98, 2.84] }])),
};
/** The doors behind them, in the same way. */
export const REAR: Record<string, Door> = {
  hatch: { z: [-1.44, -0.31], y: [0.262, 0.985, 1.432], rear: [-1.435, -1.0], front: [-0.31, -0.31], arch: [-0.86, 0.8] },
  corolla: { z: [-1.07, -0.19], y: [0.28, 0.855, 1.255], rear: [-1.05, -1], front: [-0.19, -0.272], arch: [-0.78, 0.67] },
  wagon: { z: [-1.03, -0.147], y: [0.338, 0.95, 1.315], rear: [-1.03, -0.99], front: [-0.165, -0.17], arch: [-0.73, 0.72] },
  hilux: { z: [-0.606, 0.145], y: [0.4, 1.085, 1.49], rear: [-0.6, -0.5], front: [0.14, 0.155], arch: [-0.5, 0.75] },
  jeep: { z: [-1.006, -0.1], y: [0.518, 1.21, 1.76], rear: [-1.006, -1.006], front: [-0.1, -0.1], arch: [-0.806, 0.97] },
  surf: { z: [-1.137, -0.19], y: [0.47, 1.176, 1.64], rear: [-1.12, -1], front: [-0.19, -0.19], arch: [-0.73, 0.88] },
  urus: { z: [-1.33, -0.195], y: [0.52, 1.27, 1.635], rear: [-1.164, -1.02], front: [-0.236, -0.306], arch: [-1.04, 0.9], skin: [0.76, 0.6] },
  patrol: { z: [-1.1, -0.17], y: [0.595, 1.262, 1.81], rear: [-1.1, -1.1], front: [-0.17, -0.17], arch: [-0.9, 0.98], skin: [0.745, 0.69] },
  cruiser: { z: [-1.187, -0.295], y: [0.5, 1.235, 1.728], rear: [-1.187, -1.187], front: [-0.295, -0.295], arch: [-0.9, 0.9], skin: [0.745, 0.69] },
  van: { z: [-0.425, 0.75], y: [0.31, 1.176, 1.74], rear: [-0.425, -0.425], front: [0.75, 0.75], slide: true },
  hiace: { z: [-0.508, 0.925], y: [0.42, 1.3, 1.83], rear: [-0.508, -0.508], front: [0.925, 0.925], slide: true },
};
/** Vehicles that stand open: where one steps up, lengthways, how far out the edge is and how high, what the hand holds on to, where he stands beside it, the floor if it lies lower than the edge, and a low roof. */
export interface Open {
  gap: number;
  edge: number;
  sill: number;
  grab: [number, number, number];
  stand: number;
  floor?: number;
  roof?: number;
  /** a second seat beside the first */ pair?: boolean;
}
export const OPEN: Record<string, Open> = {
  zarang: { gap: 0.56, edge: 0.6, sill: 0.21, grab: [0.55, 1.3, 0.72], stand: 0.95, roof: 1.54 },
  tractor: { gap: 0.12, edge: 0.5, sill: 0.6, grab: [0.24, 1.36, 0.06], stand: 1.35 },
  roller: { gap: 0.24, edge: 0.92, sill: 0.82, grab: [0.86, 1.62, 0.6], stand: 1.45 },
  buggy: { gap: 0, edge: 0.6, sill: 0.6, grab: [0.52, 1.45, 0.16], stand: 1.05, floor: 0.355, pair: true },
};
/** The bench of the guests behind an open driver's seat. */
export const BENCH: Record<string, Open & { seat: [number, number, number] }> = {
  zarang: { seat: [0.26, 0.67, -0.63], gap: -0.2, edge: 0.62, sill: 0.27, grab: [0.55, 1.3, 0.03], stand: 0.95, roof: 1.54 },
};
/** Widest opening, radians. */
export const SWING = 1.12;
type Corner = number[];
/** Cuts the doors out of the outer skin of a body, along their edges, so that they can move. Gives the new shape and for every corner 0 body, 1 left door, 2 right door, 3 and 4 the doors behind them, 5 and 6 if those slide. `thin`: its panels have no inner side of their own; the front doors get one, 7 and 8, and the cab, 9, drawn while a front door is open. */
export function* cutDoors(g: THREE.BufferGeometry, doors: Door[], hw: number, thin = false): Steps<{ geo: THREE.BufferGeometry; mark: Uint8Array | null }> {
  const names = Object.keys(g.attributes),
    at = names.map((n) => g.attributes[n] as THREE.BufferAttribute),
    P = at[names.indexOf('position')],
    ix = g.index!,
    /* what is new stands behind what was there; finer than the chip's numbers, else slivers stay along the cuts */ out = at.map((a) => new Row(new Float64Array(Math.ceil(a.array.length * 1.15)), a.array.length)),
    mark = new Row(new Uint8Array(Math.ceil(P.count * 1.15)), P.count),
    I = new Row(new Uint32Array(Math.ceil(ix.count * 1.1)), 0),
    seen = new Map<number, number>();
  for (const [k, a] of at.entries()) {
    out[k].a.set(a.array);
    yield;
  }
  const size = at.map((a) => a.itemSize),
    place = out[names.indexOf('position')],
    kind = g.attributes.aM,
    px = (i: number) => place.a[i * 3],
    py = (i: number) => place.a[i * 3 + 1],
    pz = (i: number) => place.a[i * 3 + 2];
  /** the same corner once more, for the door */ const twin = (i: number, side: number) => {
    const k = i * 10 + side;
    let t = seen.get(k);
    if (t === undefined) {
      t = mark.n;
      names.forEach((_, n) => {
        for (let q = 0; q < size[n]; q++) out[n].push(out[n].a[i * size[n] + q] * (side > 6 && names[n] === 'normal' ? -1 : 1));
      });
      mark.push(side);
      seen.set(k, t);
    }
    return t;
  };
  const between = (a: number, b: number, t: number) => {
    const i = mark.n;
    names.forEach((_, n) => {
      for (let q = 0; q < size[n]; q++) {
        const u = out[n].a[a * size[n] + q];
        out[n].push(names[n] === 'aM' && q === 2 ? u : u + (out[n].a[b * size[n] + q] - u) * t);
      }
    });
    mark.push(0);
    return i;
  };
  /** the part of a polygon on the inner side of an edge, and the rest */ const split = (poly: Corner, f: (i: number) => number): [Corner, Corner] => {
    const a: Corner = [],
      b: Corner = [];
    poly.forEach((i, k) => {
      const j = poly[(k + 1) % poly.length],
        di = f(i),
        dj = f(j);
      if (di >= 0) a.push(i);
      if (di <= 0) b.push(i);
      if (di * dj < 0) {
        const m = between(i, j, di / (di - dj));
        a.push(m);
        b.push(m);
      }
    });
    return [a.length > 2 ? a : [], b.length > 2 ? b : []];
  };
  /** the cab around thin doors, seen through an open one */ const cab = (p: Corner) => p.every((i) => pz(i) > doors[0].z[0] - 0.35 && py(i) > doors[0].y[0] - 0.4);
  const fan = (p: Corner, side: number) => {
    for (let i = 1; i < p.length - 1; i++) {
      for (const c of [p[0], p[i], p[i + 1]]) I.push(side ? twin(c, side) : c);
      if (thin && (side ? side < 3 : cab(p))) for (const c of [p[0], p[i + 1], p[i]]) I.push(twin(c, side ? side + 6 : 9));
    }
  };
  const cuts = doors.map((D, d) => {
    const [low, belt, top] = D.y;
    return {
      low,
      belt,
      top,
      skin: D.skin ?? [hw - 0.2, hw * 0.61],
      mark: d ? (D.slide ? 5 : 3) : 1,
      z0: Math.min(D.z[0], ...D.rear),
      z1: Math.max(D.z[1], ...D.front),
      shape: [
        D.arch
          ? [
              [D.arch[0], low],
              [D.z[1], low],
              [D.z[1], belt],
              [D.z[0], belt],
              [D.z[0], D.arch[1]],
            ]
          : [
              [D.z[0], low],
              [D.z[1], low],
              [D.z[1], belt],
              [D.z[0], belt],
            ],
        [
          [D.rear[0], belt],
          [D.front[0], belt],
          [D.front[1], top],
          [D.rear[1], top],
        ],
      ].map((q) =>
        q.map(([z0, y0], k) => {
          const [z1, y1] = q[(k + 1) % q.length],
            l = Math.hypot(z1 - z0, y1 - y0);
          return (i: number) => ((z1 - z0) * (py(i) - y0) - (y1 - y0) * (pz(i) - z0)) / l;
        }),
      ),
    };
  });
  for (let t = 0; t < ix.count; t += 3) {
    if (pause(t / 3)) yield;
    const A = ix.getX(t),
      B = ix.getX(t + 1),
      C = ix.getX(t + 2),
      z0 = Math.min(pz(A), pz(B), pz(C)),
      z1 = Math.max(pz(A), pz(B), pz(C)),
      y0 = Math.min(py(A), py(B), py(C)),
      y1 = Math.max(py(A), py(B), py(C)),
      s = Math.sign(px(A) + px(B) + px(C)),
      x0 = Math.min(px(A) * s, px(B) * s, px(C) * s);
    let hit = false;
    for (const c of cuts) hit ||= z1 > c.z0 && z0 < c.z1 && y1 > c.low && y0 < c.top && x0 >= (y1 < c.belt + 0.02 ? c.skin[0] : c.skin[1]);
    if (!hit && !thin) {
      /* most of the car is nowhere near a door */ I.push(A);
      I.push(B);
      I.push(C);
      continue;
    }
    const tri = [A, B, C];
    let rest: Corner[] = [tri];
    for (const { low, belt, top, skin, z0: from, z1: to, shape, mark } of cuts) {
      if (z1 <= from || z0 >= to || y1 <= low || y0 >= top || x0 < (y1 < belt + 0.02 ? skin[0] : skin[1])) continue;
      /* the side of a seat reaches from below the window to above it, and is no door */ if (kind.getZ(A) === 5 && tri.some((i) => px(i) * s < (py(i) < belt + 0.02 ? skin[0] : skin[1]))) continue;
      for (const q of shape) {
        const next: Corner[] = [];
        for (const o of rest) {
          const cut: Corner[] = [];
          let p = o;
          for (const f of q) {
            const [a, b] = split(p, f);
            if (b.length) cut.push(b);
            p = a;
            if (!p.length) break;
          }
          if (p.length) {
            fan(p, s > 0 ? mark : mark + 1);
            next.push(...cut);
          } else next.push(o);
        }
        rest = next;
      }
    }
    for (const p of rest) fan(p, 0);
  }
  const n = new THREE.BufferGeometry();
  for (const [i, k] of names.entries()) {
    yield;
    n.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[i].a.subarray(0, out[i].n)), size[i]));
  }
  yield;
  n.setIndex(new THREE.BufferAttribute(I.done(), 1));
  yield;
  n.computeBoundingSphere();
  n.computeBoundingBox();
  const all = mark.done();
  return { geo: n, mark: all.some((m) => m) ? all : null };
}
/** Writes side and hinge of each door corner next to the kind of its surface (aM.z), where the shader finds them. */
export function hinge(g: THREE.BufferGeometry, mark: Uint8Array, doors: Door[], hw: number) {
  const M = g.attributes.aM as THREE.BufferAttribute,
    k = doors.map(
      (D) => 100 * (Math.round((D.z[1] + 5.12) * 100) + 1024 * Math.round((hw - 0.03) * 50)),
    ); /* stays below 2^23: above that a 32-bit number has no room for the +.5 in the shader, and paint turned into lamp glass */
  for (let i = 0; i < mark.length; i++) if (mark[i]) M.setZ(i, Math.round(M.getZ(i)) + 10 * mark[i] + k[mark[i] > 2 && mark[i] < 7 ? 1 : 0]);
}
/** The openings of the four doors, 0 to 1, next to the lamp bits of iB.y: 0 to 31 for each front door, 0 to 15 for each behind. */
export const ajar = (o: number[]) => 16 * Math.round(o[0] * 31) + 512 * Math.round(o[1] * 31) + 16384 * Math.round(o[2] * 15) + 262144 * Math.round(o[3] * 15);
/** Vertex shader: a door turns on its hinge, or slides out and back. */
export const TURN_NORMAL = /* glsl */ `
  float dq=floor(aM.z+.5), dt=floor(dq/10.+.04), dk=dq-10.*dt, ds=mod(dt,10.); vec3 dh=vec3(1.,0.,0.); vec4 dp=vec4(0.);
  if(ds>.5){ float q=floor(dq/100.), s=mod(ds,2.)>.5?1.:-1., b=floor(iB.y+.5), l=ds>6.5?ds-6.:ds, o1=mod(floor(b/16.),32.)/31., o2=mod(floor(b/512.),32.)/31., o=l<1.5?o1:l<2.5?o2:s>0.?mod(floor(b/16384.),16.)/15.:mod(floor(b/262144.),16.)/15.; dp.xy=vec2(floor(q/1024.)*.02*s,mod(q,1024.)*.01-5.12); dh.z=ds>6.5&&max(o1,o2)<.01?2.:ds>8.5?0.:1.;
    if(ds>8.5) o=0.; else if(l>4.5) dp.zw=vec2(s*.085*smoothstep(0.,.3,o),-1.08*o); else { o=o*o*(3.-2.*o)*${SWING.toFixed(2)}*s; dh.xy=vec2(cos(o),sin(o)); objectNormal.xz=vec2(objectNormal.x*dh.x-objectNormal.z*dh.y,objectNormal.z*dh.x+objectNormal.x*dh.y); } }`;
export const TURN_PLACE = /* glsl */ `
  if(dh.z>1.5) transformed=vec3(0.); /* the inner side of a thin door that is shut */ else if(dh.z>.5){ vec2 q=transformed.xz-dp.xy; transformed.xz=dp.xy+dp.zw+vec2(q.x*dh.x-q.y*dh.y,q.y*dh.x+q.x*dh.y); }`;
