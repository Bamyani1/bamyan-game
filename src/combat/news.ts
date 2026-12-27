import type { V3 } from '../core/types';
import type { War } from './index';
import type { Cry, Fighter, Gun, Soldier, Struck, Stuff, Zone } from './types';
/** What a fight tells everybody who listens: `g.on('combat:shot', …)`. The sounds of the guns themselves are played where they happen. */
declare module '../core/types' {
  interface Events {
    /** Once per shot; a burst too. `loud`: metres at which it is heard. */ 'combat:shot': {
      by: Fighter | null;
      at: V3;
      gun: Partial<Gun> | null;
      loud: number;
    };
    'combat:blast': { by: Fighter | null; at: V3; radius: number };
    /** A bullet goes by the player, this close. */ 'combat:pass': { at: V3; gap: number };
    /** Where a bullet ended; no `stuff`: in the air. */ 'combat:land': { by: Fighter | null; at: V3; stuff: Stuff | null; who: Fighter | null };
    /** Somebody was hit, on either side; the player has the id 'player'. */ 'combat:hurt': {
      who: Fighter;
      by: Fighter | null;
      struck: Struck;
      zone: Zone | null;
    };
    /** One of the soldiers calls out, on either side. */ 'combat:cry': { by: Soldier; cry: Cry };
    /** What the enemies are up to now: calm, looking for him, or fighting. `seen`: one of them sees him this moment. */ 'combat:mood': {
      mood: Mood;
      seen: boolean;
      /** still standing and awake */ men: number;
    };
    /** How near they are to him, while they do not know him yet as well. `near`: metres to the nearest one, in steps of 4; 99: nobody within 40. `wary`: 0..1 in tenths, how sure the most watchful one is that somebody is there. */ 'combat:near': { near: number; wary: number };
  }
}
export type Mood = 'calm' | 'search' | 'fight';
type Watcher = { s: Fighter; senses: { traces: Map<Fighter, { sure: number }> } };
/** The state of the fight; told whenever it changes. */
export class Told {
  mood: Mood = 'calm';
  seen = false;
  men = 0;
  near = 99;
  wary = 0;
  private t = 0;
  constructor(private w: War) {}
  update(dt: number, squads: Iterable<{ side: string; phase: Mood; up: Watcher[]; known: Map<Fighter, { seen: boolean }> }>) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.2;
    let mood: Mood = 'calm',
      seen = false,
      men = 0,
      near = 99,
      wary = 0;
    const me = this.w.me,
      gap = (p: V3) => {
        const d = Math.ceil(Math.hypot(p.x - me.position.x, p.y - me.position.y, p.z - me.position.z) / 4) * 4;
        if (d <= 40) near = Math.min(near, d);
      };
    for (const q of squads) {
      if (q.side !== 'them' || !q.up.length) continue;
      for (const k of q.up) {
        gap(k.s.position);
        wary = Math.max(wary, Math.round((k.senses.traces.get(me)?.sure ?? 0) * 10) / 10);
      }
      if (q.phase === 'calm') continue;
      men += q.up.length;
      if (q.phase === 'fight') mood = 'fight';
      else if (mood === 'calm') mood = 'search';
      seen ||= !!q.known.get(me)?.seen;
    }
    for (const t of this.w.trucks)
      if (t.alive) {
        mood = 'fight';
        men++;
        seen ||= t.sees === me;
      }
    if (near !== this.near || wary !== this.wary) {
      Object.assign(this, { near, wary });
      this.w.g.emit('combat:near', { near, wary });
    }
    if (mood === this.mood && seen === this.seen && men === this.men) return;
    Object.assign(this, { mood, seen, men });
    this.w.g.emit('combat:mood', { mood, seen, men });
  }
}
