// What somebody feels, as the player reads it without a word: which shapes the face takes, and what eyes, lids and head do over time. The quiet ones live in time, not in the shapes.
import type { Rig } from './rig';
import { feeling, SHAPES, type Felt } from './face';

export type Mood =
  'calm' | 'recognise' | 'ashamed' | 'moved' | 'ask' | 'grief' | 'closed' | 'cold_anger' | 'shout' | 'finally' | 'long_smile' | 'complain' | 'afraid' | 'pain';
/** Somebody with a face: a Person or the player. */
type Faced = { rig?: Rig | null };
interface Way {
  /** shapes of face.ts and how much of each */ s: Record<string, number>;
  /** seconds to come and to go */ into?: number;
  out?: number;
  /** by hand, `t` seconds after it began; what it sets is faded in and out from outside */ hand?: (o: Felt, t: number, l: Layer, r: Rig) => void;
}
interface Layer {
  what: Mood;
  way: Way;
  t: number;
  /** how far it has come 0..1, how strong, when it ends */ p: number;
  power: number;
  end: number;
  /** the side he looks away to, the last word, the last jump of the eyes */ side: number;
  said: number;
  jump: number;
  y: number;
  x: number;
}
const DEG = Math.PI / 180,
  at = (n: string) => SHAPES.indexOf(n),
  smooth = (x: number) => ((x = Math.min(1, Math.max(0, x))), x * x * (3 - 2 * x)),
  /** 0..1..0 between two times */ hump = (t: number, a: number, b: number, e = 0.15) => smooth((t - a) / e) * (1 - smooth((t - b) / e)),
  look = (o: Felt, own: number, yaw: number, pitch: number) => {
    o.own = own;
    o.yaw = yaw * DEG;
    o.pitch = pitch * DEG;
  },
  WIDE = at('wide'),
  SHOUT = at('shout');

export const MOODS: Record<Mood, Way> = {
  calm: { s: {} },
  /** he knows that face: everything stops, one slow blink, and it is still true */
  recognise: {
    s: { raise: 0.8, outer: 0.75, wide: 1, part: 0.55 },
    into: 0.22,
    hand(o, t, _l, r) {
      o.still = 1;
      o.stare = t < 0.8 || t > 1.3;
      o.slow = 2.2;
      if (t > 0.8 && t < 0.86) r.blink();
      o.w[WIDE] *= 1 - 0.45 * smooth((t - 1) / 0.6);
      o.nod = -2 * DEG * hump(t, 0, 0.9, 0.2);
    },
  },
  /** eyes down and aside; once in a while up to the other one, half a second, and down again */
  ashamed: {
    s: { raise: 0.45, corner: 0.6, press: 0.5, droop: 0.05 },
    into: 0.5,
    hand(o, t, l) {
      const up = hump(t % 5.5, 2.4, 2.9, 0.12);
      look(o, 1 - up, 8 * l.side, -15);
      o.nod = (8 - 3 * up) * DEG;
      o.turn = 4 * l.side * (1 - up) * DEG;
      o.still = 1;
    },
  },
  moved: {
    s: { raise: 0.75, chin: 0.45, press: 0.35, droop: 0.2, tight: 0.25 },
    into: 0.7,
    hand(o, t, _l, r) {
      o.still = 1;
      o.stare = !(t > 0.8 && t < 1.7);
      if ((t > 0.8 && t < 0.84) || (t > 1.2 && t < 1.24)) r.blink();
      o.jaw = 0.17 * hump(t, 2.1, 2.35, 0.14);
      o.nod = 2 * DEG * hump(t, 2.1, 2.4, 0.2);
    },
  },
  ask: {
    s: { raise: 0.9, outer: 0.35, part: 0.25, lower: 0.12 },
    hand(o, t, l) {
      o.tilt = 7 * l.side * DEG;
      o.nod = -3 * DEG;
      o.still = 1;
      o.stare = t < 1.6;
    },
  },
  grief: {
    s: { inner: 0.95, corner: 0.6, chin: 0.3, tight: 0.3 },
    into: 0.8,
    hand(o, t, l) {
      const away = hump(t % 9, 5.2, 7, 0.5);
      look(o, 0.85, 5 * l.side * away, -12 + 4 * away);
      o.nod = 10 * DEG;
      o.still = 0.9;
      o.slow = 2.4;
      o.stare = t % 6 > 0.5;
    },
  },
  /** the eyes go, the head does not follow, and nothing else moves any more */
  closed: {
    s: { droop: 0.45, press: 0.6, corner: 0.35, lower: 0.2 },
    into: 0.45,
    hand(o, t, l) {
      look(o, 1, 15 * l.side, -5);
      o.still = 1;
      o.stare = t % 5 > 0.4;
      o.slow = 1.5;
    },
  },
  cold_anger: {
    s: { lower: 0.45, tight: 0.75, press: 0.7, squint: 0.4 },
    hand(o, t) {
      o.nod = 2 * DEG;
      o.still = 1;
      o.stare = t < 3 || t % 5 > 0.4;
    },
  },
  /** as long as his voice is heard; without a voice of his own, as long as it was asked for */
  shout: {
    s: { lower: 0.9, nose: 0.9, shout: 1 },
    into: 0.12,
    out: 0.25,
    hand(o, t, l, r) {
      const loud = l.end < 1e8 ? Math.max(r.talk, 0.9) : r.talk,
        open = r.words ? Math.min(1, r.words.open * 1.4) : 0.55 + 0.45 * Math.sin(t * 13 + Math.sin(t * 4));
      for (let k = 0; k < o.w.length; k++) o.w[k] *= loud;
      o.w[SHOUT] *= 0.12 + 0.88 * open;
      o.nod = -3 * DEG * loud;
      o.stare = true;
    },
  },
  /** the breath goes out first, then the smile comes slowly */
  finally: {
    s: { raise: 0.4 },
    hand(o, t) {
      const out = hump(t, 0, 0.55, 0.25);
      o.jaw = 0.16 * out;
      o.smile = 0.6 * smooth((t - 0.6) / 1.2);
      o.eyes = 1;
      o.nod = 3 * DEG * out;
    },
  },
  /** a smile that does not reach the eyes and stays two and a half seconds after the last word */
  long_smile: {
    s: { tight: 0.12 },
    into: 0.5,
    out: 0.3,
    hand(o, t, l, r) {
      if (r.talk > 0.15) l.said = t;
      if (l.end > 1e8 && t > l.said + 2.5) l.end = t;
      o.smile = 1.15;
      o.eyes = 0;
      o.still = 1;
      o.stare = t % 4 > 0.3;
    },
  },
  complain: {
    s: { raise: 0.75, lower: 0.3, lip: 1.8, corner: 0.6, nose: 0.25 },
    hand(o, t, l) {
      const u = t % 6;
      o.turn = 5 * l.side * DEG * Math.sin(((u - 0.4) / 0.8) * Math.PI * 2) * hump(u, 0.4, 1.9, 0.15);
      const up = hump(t, 2.2, 3, 0.15);
      look(o, up, 4 * l.side, 8);
    },
  },
  afraid: {
    s: { inner: 1.05, lower: 0.25, wide: 2.6, stretch: 0.8, corner: -0.3, part: 0.7 },
    into: 0.2,
    hand(o, t, l) {
      if (t > l.jump) {
        l.jump = t + 0.3 + Math.random() * 0.2;
        const back = Math.random() < 0.35;
        l.y = back ? 0 : (Math.random() - 0.5) * 34;
        l.x = back ? 0 : (Math.random() - 0.6) * 10;
      }
      look(o, l.y || l.x ? 1 : 0, l.y, l.x);
      o.jaw = 0.26;
      o.nod = -2 * DEG;
      o.turn = 5 * l.side * DEG;
      o.still = 1;
      o.stare = t % 3 > 0.2;
    },
  },
  /** the body does its part by `vital.pain`, which whoever hurts him sets */
  pain: {
    s: { lower: 0.9, nose: 0.6, tight: 1, stretch: 0.7 },
    into: 0.12,
    hand(o) {
      o.nod = 4 * DEG;
      o.still = 1;
    },
  },
};

const blank = (): Felt => ({
  on: 0,
  w: new Float32Array(SHAPES.length),
  smile: 0,
  eyes: 0,
  own: 0,
  yaw: 0,
  pitch: 0,
  still: 0,
  nod: 0,
  tilt: 0,
  turn: 0,
  jaw: 0,
  stare: false,
  slow: 1,
});
const clear = (o: Felt) => {
  o.w.fill(0);
  o.on = o.smile = o.eyes = o.own = o.yaw = o.pitch = o.still = o.nod = o.tilt = o.turn = o.jaw = 0;
  o.stare = false;
  o.slow = 1;
};
/** Those who feel something now. A figure that is not loaded yet waits here until it is. */
const now = new Map<Faced, Layer[]>(),
  sum = blank(),
  one = blank();

/** `person` (or the player) feels `what` until the next call or for `secs`. `power` 0..1; `mood(who, 'calm', 0)` gives back the everyday face. The same feeling again goes on, it does not begin anew. */
export function mood(person: object, what: Mood, power = 1, secs = Infinity) {
  const who = person as Faced;
  const L = now.get(who) ?? [],
    top = L[L.length - 1];
  if (top?.what === what && power > 0 && top.t < top.end) {
    top.power = power;
    top.end = top.t + secs;
    return;
  }
  for (const l of L) l.end = Math.min(l.end, l.t);
  if (power > 0) {
    // away from whoever he looks at
    const yaw = who.rig?.lookYaw ?? 0;
    L.push({ what, way: MOODS[what], t: 0, p: 0, power, end: secs, side: yaw > 0.05 ? -1 : 1, said: 0, jump: 0, y: 0, x: 0 });
  }
  if (L.length) now.set(who, L);
  feeling.of = of;
}

function of(r: Rig, dt: number): Felt | null {
  if (!now.size) return null;
  for (const [who, L] of now) if (who.rig === r) return add(who, L, r, dt);
  return null;
}
function add(who: Faced, L: Layer[], r: Rig, dt: number) {
  clear(sum);
  for (let i = L.length - 1; i >= 0; i--) {
    const l = L[i],
      W = l.way;
    l.t += dt;
    const live = l.t < l.end;
    l.p = live ? Math.min(1, l.p + dt / (W.into ?? 0.35)) : l.p - dt / (W.out ?? 0.5);
    if (l.p <= 0 && !live) {
      L.splice(i, 1);
      continue;
    }
    clear(one);
    for (const k in W.s) one.w[at(k)] = W.s[k];
    W.hand?.(one, l.t, l, r);
    const a = smooth(l.p) * l.power,
      breath = 1 + 0.05 * Math.sin(l.t * 1.1 + l.side);
    for (let k = 0; k < one.w.length; k++) sum.w[k] += one.w[k] * a * breath;
    for (const k of ['smile', 'nod', 'tilt', 'turn', 'jaw'] as const) sum[k] += one[k] * a;
    const g = one.own * smooth(l.p);
    if (g > 0) {
      sum.yaw += one.yaw * g;
      sum.pitch += one.pitch * g;
      sum.own += g;
    }
    sum.eyes += one.eyes * one.smile * a;
    sum.still = Math.max(sum.still, one.still * smooth(l.p));
    sum.on = Math.min(1, sum.on + a);
    if (live) {
      sum.stare ||= one.stare;
      sum.slow = Math.max(sum.slow, one.slow);
    }
  }
  if (!L.length) now.delete(who);
  if (sum.own > 0) {
    sum.yaw /= sum.own;
    sum.pitch /= sum.own;
    sum.own = Math.min(1, sum.own);
  }
  sum.eyes = sum.smile > 0.001 ? sum.eyes / sum.smile : 0;
  return sum;
}
