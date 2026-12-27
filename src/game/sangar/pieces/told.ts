import { mood, type Mood } from '../../../actors/moods';
import type { Person } from '../../../actors/person';
import type { Spoken, V3, VoiceWay } from '../../../core/types';
import { bark } from '../../../ui/bark';
import type { Beat, Run } from '../../run';
import { V } from '../noise';
/** The spoken lines of a mission, called by their numbers: the English on the screen and the voice come from one list, so a line is changed in one place.
 *   const say = told(m, { id: 's03_bread', set: 's03', lines: LINES, who: WHO, pick });
 *   say.say('m3-12')         stands there while he plays on, as long as the voice
 *   await say.tell('m3-09')  the same, and waits for its end
 *   await say.talk('3.1', '3.2') a talk that no warning takes away from him
 *   say.beat('m3-10', { cam }) a picture of a scene
 *   say.during('m3-10', [0.4, f]) f in the middle of a line, at a share of it, so that it still fits a new recording
 *   say.shout('m3-95', man)  over his head, in a fight; false: somebody else is heard just now
 */
export interface Cast {
  /** as on the screen */ name: string;
  /** the id of this person in the mission; left out: the hero */ id?: string;
  /** somebody who changes, or only a place: a radio, a man at a searchlight */ from?: (m: Run) => Person | V3 | null;
}
/** Who, what, how it is heard; what his face shows meanwhile and how strongly, what his arms do when nothing else moves them. */
export type Row<R extends string> = [who: R, text: string, way: VoiceWay, mood?: Mood, power?: number, arms?: string];
export interface Told<K extends string, R extends string> {
  id: string;
  /** folder of its sounds */ set: string;
  lines: Record<K, Row<R>>;
  who: Record<R, Cast>;
  /** which version of this line is spoken */ pick?(k: K): K;
  /** where it stands what he has heard, for `once` */ keeps?(): { heard?: string[] }[];
}
export interface How {
  /** where it comes from, when nobody stands there */ at?: V3 | (() => V3 | null);
  /** it helps only now: before everything else that is said */ now?: boolean;
  /** a remark on what happens just now: dropped if its turn hasn't come after so many seconds */ fits?: number;
}
interface Shown {
  text: string;
  t: number;
  voice?: Spoken | null;
}
const mouth = (q: Pick<Person, 'rig' | 'position'>) => () => (q.rig ? q.rig.bone('Head', V()) : V(q.position.x, q.position.y + 1.6, q.position.z));
export function told<K extends string, R extends string>(m: Run, t: Told<K, R>) {
  const g = m.g,
    pick = t.pick ?? ((k: K) => k),
    file = (k: K) => k.replace(/^m\d-/, ''),
    rows = Object.entries(t.lines) as [K, Row<R>][],
    places = new Map<string, () => V3 | null>(),
    role = new Map(rows.map(([k, l]) => [file(k), l[0]])),
    T = (g.ui as unknown as { talk: { q: (Shown & { done(): void })[]; cut: string[]; time(l: Shown): number; first(warning: boolean): void } }).talk,
    him = g.player as unknown as Person,
    source = (r: R) => {
      const { id, from } = t.who[r];
      return from ? from(m) : id ? ((m.people.get(id) as unknown as Person | undefined) ?? null) : him;
    };
  const ready = Promise.resolve(
    g.audio.voices?.add(t.id, {
      base: `${g.assets.base}audio/voice/${t.set}/`,
      lines: rows.flatMap(([k, [r, text, way]]) =>
        /* the second one is for a shout, which has no name */ [t.who[r].name, '*'].map((who): [string, string, string, VoiceWay] => [who, text, file(k), way]),
      ),
      from: (f, who) => {
        const at = places.get(f),
          n = at ? null : source(role.get(f)!);
        if (at) return at;
        if (!n) return null;
        if (!('position' in n)) return () => n;
        if (n !== him) {
          /* his mouth moves with it, also when nobody knows his name */ for (const o of m.people.values() as unknown as Iterable<Person>)
            if (o.said === who) o.said = '';
          n.said = who;
        }
        return mouth(n);
      },
    }),
  );
  m.after(() => void g.audio.voices?.add(t.id, null));
  /* whoever speaks shows what he feels for as long as his line stands there, and a moment longer */ if (rows.some(([, l]) => l[3] || l[5])) {
    const of = new Map(rows.map(([, l]) => [l[1], l]));
    let now: Shown | null = null,
      long = false;
    m.each(() => {
      const l = T.q[0]?.t > 0 ? T.q[0] : null,
        fresh = l !== now;
      /* how long his voice takes is known a moment after it began */ if (!fresh && (long || !l || l.t < 0.4)) return;
      now = l;
      long = !fresh;
      const row = l && of.get(l.text),
        p = row && source(row[0]);
      if (!l || !row || !p || !('rig' in p)) return;
      if (row[3]) mood(p, row[3], row[4] ?? 1, T.time(l) - l.t + 0.9);
      if (fresh && row[5] && p !== him && !p.act) void p.play(row[5], { upper: true });
    }, true);
  }
  const line = (k: K, o: How = {}) => {
    const q = pick(k),
      [r, text] = t.lines[q],
      at = o.at;
    if (at) places.set(file(q), typeof at === 'function' ? at : () => at);
    else places.delete(file(q));
    return [t.who[r].name, text] as const;
  };
  const say = (k: K, o?: How) => {
      const end = g.ui.say(...line(k, o)),
        l = T.q[T.q.length - 1];
      if (o?.fits) {
        let t = 0;
        m.until((dt) => l.t > 0 || (t += dt) > o.fits! || !T.q.includes(l))
          .then(() => l.t > 0 || drop(k))
          .catch(() => {});
      }
      if (o?.now) T.first(true);
      return end;
    },
    /** Takes it back if it still waits for its turn: did it? */
    drop = (k: K) => {
      const i = T.q.findIndex((l) => l.t <= 0 && l.text === t.lines[pick(k)][1]);
      if (i < 0) return false;
      T.q.splice(i, 1)[0].done();
      return true;
    },
    /** Takes it back, whether it stands there or still waits. */
    unsay = (k: K) => {
      const i = T.q.findIndex((l) => l.text === t.lines[pick(k)][1]);
      if (i < 0) return;
      if (T.q[i].t > 0) T.q[i].t = 1e9;
      else T.q.splice(i, 1)[0].done();
    },
    heard = (k: K) => !!t.keeps?.().some((o) => o.heard?.includes(k));
  /** One line to its end, and once more if a warning broke it off. False: `on` was over before that. */
  let waits: () => boolean = () => false;
  const whole = async (k: K, on: () => boolean, o?: How) => {
    for (let i = 0; i < 2; i++) {
      const n = T.cut.length;
      let end = false;
      void say(k, o).then(() => (end = true));
      await m.until(() => end || !on());
      if (!end) return (unsay(k), false);
      if (!T.cut.slice(n).includes(t.lines[pick(k)][1])) return true;
      await m.until(() => !g.ui.talking);
    }
    return true;
  };
  return {
    /** once the sounds are there */ ready,
    say: (k: K, o?: How) => void say(k, o),
    tell: (k: K, o?: How) => m.guard(say(k, o)),
    unsay,
    drop,
    heard,
    talk: async (...l: K[]) => {
      for (const k of l) {
        await m.until(() => !waits());
        await whole(k, () => true);
      }
    },
    /** From now on no line of a talk begins as long as this is true. */
    waits: (f: () => boolean) => void (waits = f),
    /** A talk that a loss doesn't bring back: it goes on with the line he has not heard yet, for as long as `on`. True: he has heard all of it. */
    once: async (l: K[], on: () => boolean = () => true, how?: How) => {
      for (const k of l) {
        if (heard(k)) continue;
        if (!on() || !(await whole(k, on, how))) return false;
        for (const o of t.keeps?.() ?? []) o.heard = [...(o.heard ?? []), k];
      }
      return true;
    },
    shout: (k: K, man: Person | string, at?: V3) => !g.audio.voices?.busy() && bark(g, man, t.lines[pick(k)][1], { at }),
    /** What belongs to a word in the middle of the line, at these shares of it, 0 .. 1. Whoever skips the line skips it too. */
    during: (k: K, ...at: [share: number, f: () => void][]) => {
      const text = t.lines[pick(k)][1];
      let i = 0,
        begun = false;
      m.until(() => {
        const l = T.q[0];
        if (!l || l.t <= 0 || l.text !== text) return begun;
        begun = true;
        /* how long the voice takes is known a moment after it began */ if (l.voice?.on && !l.voice.secs) return false;
        while (i < at.length && l.t >= at[i][0] * (l.voice?.secs || T.time(l))) at[i++][1]();
        return i >= at.length;
      }).catch(() => {});
    },
    beat: (k: K, o: Beat = {}): Beat => {
      const [who, text] = line(k);
      return { who, text, ...o };
    },
  };
}
