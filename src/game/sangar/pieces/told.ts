import type { Person } from '../../../actors/person';
import type { V3, VoiceWay } from '../../../core/types';
import { bark } from '../../../ui/bark';
import type { Beat, Run } from '../../run';
import { V } from '../noise';
/** The spoken lines of a mission, called by their numbers: the English on the screen and the voice come from one list, so a line is changed in one place.
 *   const say = told(m, { id: 's03_bread', set: 's03', lines: LINES, who: WHO, pick });
 *   say.say('m3-12')         stands there while he plays on, as long as the voice
 *   await say.tell('m3-09')  the same, and waits for its end
 *   say.beat('m3-10', { cam }) a picture of a scene
 *   say.shout('m3-95', man)  over his head, in a fight; false: somebody else is heard just now
 */
export interface Cast {
  /** as on the screen */ name: string;
  /** the id of this person in the mission; left out: the hero */ id?: string;
}
export interface Told<K extends string, R extends string> {
  id: string;
  /** folder of its sounds */ set: string;
  lines: Record<K, [R, string, VoiceWay]>;
  who: Record<R, Cast>;
  /** which version of this line is spoken */ pick(k: K): K;
}
export interface How {
  /** where it comes from, when nobody stands there */ at?: V3 | (() => V3 | null);
  /** it helps only now: before everything else that is said */ now?: boolean;
}
const mouth = (q: Pick<Person, 'rig' | 'position'>) => () => (q.rig ? q.rig.bone('Head', V()) : V(q.position.x, q.position.y + 1.6, q.position.z));
export function told<K extends string, R extends string>(m: Run, t: Told<K, R>) {
  const g = m.g,
    file = (k: K) => k.replace(/^m\d-/, ''),
    places = new Map<string, () => V3 | null>(),
    role = new Map<string, R>();
  for (const k in t.lines) role.set(file(k), t.lines[k][0]);
  void g.audio.voices?.add(t.id, {
    base: `${g.assets.base}audio/voice/${t.set}/`,
    lines: (Object.entries(t.lines) as [K, [R, string, VoiceWay]][]).flatMap(([k, [r, text, way]]) =>
      /* the second one is for a shout, which has no name */ [t.who[r].name, '*'].map((who): [string, string, string, VoiceWay] => [who, text, file(k), way]),
    ),
    from: (f, who) => {
      const at = places.get(f),
        id = t.who[role.get(f)!].id,
        n = id ? (m.people.get(id) as unknown as Person | undefined) : (g.player as unknown as Person);
      if (at) return at;
      if (!n) return null;
      if (id) {
        /* his mouth moves with it, also when nobody knows his name */ for (const o of m.people.values() as unknown as Iterable<Person>)
          if (o.said === who) o.said = '';
        n.said = who;
      }
      return mouth(n);
    },
  });
  m.after(() => void g.audio.voices?.add(t.id, null));
  const line = (k: K, o: How = {}) => {
    const q = t.pick(k),
      [r, text] = t.lines[q],
      at = o.at;
    if (at) places.set(file(q), typeof at === 'function' ? at : () => at);
    else places.delete(file(q));
    return [t.who[r].name, text] as const;
  };
  const say = (k: K, o?: How) => {
    const [who, text] = line(k, o);
    if (!o?.now) return g.ui.say(who, text);
    g.ui.warn(who, [text]);
    return Promise.resolve();
  };
  return {
    say: (k: K, o?: How) => void say(k, o),
    tell: (k: K, o?: How) => m.guard(say(k, o)),
    shout: (k: K, man: Person) => !g.audio.voices?.busy() && bark(g, man, t.lines[t.pick(k)][1]),
    beat: (k: K, o: Beat = {}): Beat => {
      const [who, text] = line(k);
      return { who, text, ...o };
    },
  };
}
