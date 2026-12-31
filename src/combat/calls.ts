import type { Game, V3 } from '../core/types';
import { next } from '../core/next';
import { bark } from '../ui/bark';
import { SPOKEN } from './calls_spoken';
import { minds } from './mind';
import type { Soldier } from './types';
/** What the enemies shout and when: the only gate for their voices. The mind says what a man does (`combat:shout`), here he gets words for it; `combat:call` hands them to the sound. */
type Voice = 'S' | 'Y' | 'D';
interface Call {
  v: Voice;
  /** [name] is the place he means */ text: string;
  /** -1: round the player's left */ side?: -1 | 1;
  /** nothing for a man who may not shoot */ gun?: true;
  /** the sergeant fell, or somebody else */ led?: boolean;
  /** needs others who hear it */ all?: true;
  /** only with a car near by */ car?: true;
  /** what another one answers */ back?: [Voice, string];
  /** these words have a recording of their own */ sound?: string;
}
/** Some have been spoken (calls_spoken.ts). The others get the recording of their kind (tools/audio/warn.py); where that one says words, the text begins with the same ones. */
const CALLS: Record<string, Call[]> = {
  who: [
    { v: 'Y', text: "Who's there?" },
    { v: 'D', text: 'Is that the relief?' },
    { v: 'S', text: 'Quiet. Listen.', all: true },
  ],
  seen: [
    { v: 'Y', text: 'There! By the [name]!', sound: 'warn_seen_b' },
    { v: 'D', text: 'Enemy! Right there!' },
    { v: 'S', text: 'There! Spread out!', all: true },
    { v: 'Y', text: 'Look! Over there!', sound: 'warn_seen_b' },
    { v: 'S', text: 'Look there! Spread out!', sound: 'warn_seen_c', all: true },
  ],
  lost_him: [
    { v: 'Y', text: 'Where did he go?' },
    { v: 'D', text: 'He was right there.' },
    { v: 'S', text: 'Lost him. Eyes open!' },
  ],
  loading: [
    { v: 'Y', text: 'Reloading!' },
    { v: 'D', text: 'Reloading! Cover me!', all: true },
    { v: 'S', text: 'Changing mag! Wait!', sound: 'warn_mag' },
  ],
  grenade: [
    { v: 'S', text: 'Fire in the hole!' },
  ],
  run: [
    { v: 'Y', text: 'Take cover! Grenade!' },
    { v: 'S', text: 'Take cover! Get out!', sound: 'warn_run_b' },
  ],
  down: [
    { v: 'Y', text: "He's down! He's down!", led: false },
    { v: 'D', text: 'They got the sergeant!', led: true },
    { v: 'Y', text: 'Sergeant? Sergeant!', led: true },
    { v: 'S', text: 'Leave him! Stay low!', led: false, all: true },
  ],
  flank: [
    { v: 'S', text: 'Go! Round his left!', side: -1 },
    { v: 'Y', text: 'Go! Take his left!', side: -1, sound: 'warn_flank_b' },
    { v: 'D', text: 'Go left, the [name]!', side: -1 },
    { v: 'S', text: 'Go! Round his right!', side: 1 },
    { v: 'Y', text: 'Go! Take his right!', side: 1, sound: 'warn_flank_b' },
    { v: 'D', text: 'Go right, the [name]!', side: 1 },
  ],
  cover_me: [
    { v: 'D', text: 'Hit him! Go!', gun: true },
    { v: 'S', text: 'Shoot him! Go!', gun: true, sound: 'warn_covers_b' },
    { v: 'Y', text: 'Keep firing! Go!', gun: true, sound: 'warn_covers_c' },
  ],
  near: [
    { v: 'Y', text: 'Covering fire!', gun: true },
    { v: 'S', text: "Cover me! I'm moving!", gun: true, sound: 'warn_near_b' },
  ],
  close: [
    { v: 'Y', text: "Charge! I'm going in!" },
    { v: 'D', text: 'Stop right there!', sound: 'warn_close_b' },
    { v: 'S', text: 'Charge! Watch me!', all: true },
  ],
  hold: [
    { v: 'S', text: 'Hold the line!', all: true },
    { v: 'S', text: 'Stay where you are!', all: true },
    { v: 'S', text: 'Nobody leaves this truck!', all: true, car: true },
    { v: 'D', text: 'Wait. Let him come.', all: true },
  ],
  back: [
    { v: 'S', text: 'Fall back! The [name]!' },
    { v: 'D', text: 'Fall back! Too few!', all: true },
    { v: 'Y', text: 'Fall back! Leave it!' },
  ],
  help: [{ v: 'S', text: "We're cut off! Ring the Commander!", back: ['Y', 'You ring him!'] }],
  search: [
    { v: 'Y', text: 'Where are you?' },
    { v: 'S', text: 'Where are you? Come out!' },
    { v: 'D', text: "Who's there?", sound: 'warn_search_b' },
    { v: 'D', text: 'Look under the truck.', car: true, back: ['Y', 'You look under the truck.'] },
    { v: 'D', text: 'My boots are wet, and he sits somewhere dry.' },
    { v: 'Y', text: 'They said pay comes on Thursday. Which Thursday?', all: true },
    { v: 'Y', text: "I can't feel my fingers.", back: ['S', 'Then use your eyes.'] },
    { v: 'D', text: 'Who tells the Commander we found nothing?', all: true },
    { v: 'Y', text: 'Shine it over there. Not in my face!', all: true },
  ],
  clear: [
    { v: 'S', text: 'Gone. Write down: all quiet.', all: true },
    { v: 'D', text: 'It was a dog. Write down: a dog.', all: true },
  ],
  wolf: [
    { v: 'Y', text: 'A wolf! Shoot it!', gun: true },
    { v: 'D', text: "Wolf! It's a wolf!" },
    { v: 'S', text: 'The wolf! Get it off him!', all: true },
  ],
  give_up: [
    { v: 'Y', text: "That's it! I quit!" },
    { v: 'D', text: "That's it! I'm done!" },
  ],
};
const FAR = 45,
  /** s between two voices; between two calls of one man; before one that cannot wait, and before the answer to a flank */ GAP = 1.3,
  SAME = 3,
  SOON = 0.6,
  /** searching men are heard so near and so often */ QUIET = 20,
  TALK = 9,
  /** s until the other one answers, and how near he is */ ANSWER = 1.4,
  BY = 12,
  /** rad off the middle of the picture from which on there is a left and a right */ SIDE = 0.25,
  CAR = 12;
/** What can hurt him next: these are heard always, also when there is no room for the words. */
export const ATTACK = ['grenade', 'flank', 'near', 'close'];
const URGENT = [...ATTACK, 'run', 'wolf'],
  HOT = [...ATTACK, 'seen', 'wolf', 'run', 'help'],
  LONGER = ['search', 'help', 'clear'];
interface Named {
  at: [number, number];
  r: number;
  name: string;
}
let named: Named[] = [];
/** The places they may name, with one or two words each. Give an empty list when the fight is over. */
export function places(l: Named[]): void {
  named = l;
}
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  flat = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.z - b.z),
  words = (t: string) => t.split(/\s+/).length;
/** Which side of the picture this place is on: -1 left, 1 right, 0 in the middle. */
export function sideOf(from: V3, yaw: number, to: V3): -1 | 0 | 1 {
  const a = turn(Math.atan2(to.x - from.x, to.z - from.z) - yaw);
  return a > SIDE ? -1 : a < -SIDE ? 1 : 0;
}
class Voices {
  private fetched = false;
  private lastT = -99;
  private spoke = new Map<string, number>();
  /** which words were called in this fight, and when */ private used = new Map<string, number>();
  private talkT = -99;
  private flankT = -99;
  private flanker = '';
  private seen = false;
  private due: { t: number; by: Soldier; cry: string; text: string }[] = [];
  constructor(private g: Game) {
    g.on('combat:mood', ({ mood, seen }) => {
      this.seen = seen;
      if (mood === 'calm') this.used.clear();
    });
    g.on('combat:shout', (q) => {
      if (!next.post) this.shout(q.by, q.say, q.to);
    });
    g.engine.before.push(() => this.answer());
  }
  private voice(by: Soldier): Voice {
    if (minds(this.g).of(by)?.squad.leader?.s === by) return 'S';
    let h = 0;
    for (const c of by.id) h = (h * 31 + c.charCodeAt(0)) | 0;
    return h & 1 ? 'Y' : 'D';
  }
  private place(at: V3) {
    return named.filter((n) => Math.hypot(n.at[0] - at.x, n.at[1] - at.z) < n.r).sort((a, b) => a.r - b.r)[0]?.name;
  }
  /** One who stands near enough to hear him. */
  private other(by: Soldier, v?: Voice) {
    const l = minds(this.g)
      .men.map((m) => m.s)
      .filter((s) => s !== by && s.side === 'them' && s.alive && !s.resting && flat(s.position, by.position) < BY);
    return l.find((s) => this.voice(s) === v) ?? l[0];
  }
  private shout(by: Soldier, cry: string, to?: V3) {
    const g = this.g,
      P = g.player,
      t = g.time,
      l = by.position.distanceTo(P.position);
    if (t < this.lastT) this.reset();
    if (by.side !== 'them' || !by.alive || l > FAR) return;
    if (!this.speech(by, cry, t, l, to) && ATTACK.includes(cry)) {
      const v = this.voice(by);
      g.emit('combat:call', { by, cry, text: '', hot: true, sound: CALLS[cry].find((c) => c.v === v)?.sound });
    }
  }
  /** Whether he got words. */
  private speech(by: Soldier, cry: string, t: number, l: number, to?: V3): boolean {
    const P = this.g.player,
      answer = cry === 'cover_me';
    /* the same cry also means "cover me, I go": only as an answer has it words */ if (answer && (t - this.flankT > 2 || by.id === this.flanker)) return false;
    if (t - this.lastT < (answer || URGENT.includes(cry) ? SOON : GAP) || t - (this.spoke.get(by.id) ?? -99) < SAME) return false;
    if (cry === 'search' && (this.seen || l > QUIET || t - this.talkT < TALK)) return false;
    if (cry === 'clear' && (P.state === 'dead' || P.health <= 0)) return false;
    const c = this.choose(by, cry, to);
    if (!c || !this.speak(by, cry, c.text, c.call.sound)) return false;
    this.used.set(c.call.text, t);
    if (cry === 'search') this.talkT = t;
    if (cry === 'flank') {
      this.flankT = t;
      this.flanker = by.id;
    }
    const b = c.call.back,
      o = b && this.other(by, b[0]);
    if (b && o) this.due.push({ t: t + ANSWER, by: o, cry, text: b[1] });
    return true;
  }
  private choose(by: Soldier, cry: string, to?: V3) {
    const g = this.g,
      v = this.voice(by),
      q = minds(g).of(by)?.squad,
      led = (q?.shaken ?? -9) > g.time,
      others = q ? q.up.length > 1 : false,
      name = this.place(to ?? by.position),
      P = g.player;
    let side = 0;
    if (cry === 'flank') {
      if (!to) return null;
      side = sideOf(P.position, P.camera.yaw, to);
      if (!side && !name) return null;
    }
    const near = Math.sign(-turn(Math.atan2((to?.x ?? 0) - P.position.x, (to?.z ?? 0) - P.position.z) - P.camera.yaw)) || 1,
      fits = (CALLS[cry] ?? []).flatMap((call) => {
        const here = call.text.includes('[name]');
        if (here && (!name || (cry === 'back' && !to))) return [];
        if (call.side && (side ? call.side !== side : !here || call.side !== near)) return [];
        if (call.gun && by.fire === 'hold') return [];
        if (call.led !== undefined && call.led !== led) return [];
        if (call.all && !others) return [];
        if (call.car && !g.vehicles.list.some((c) => flat(c.position, by.position) < CAR)) return [];
        const text = call.text.replace('[name]', name ?? '');
        return !LONGER.includes(cry) && words(text) > 4 ? [] : [{ call, text }];
      }),
      last = (c: (typeof fits)[0]) => this.used.get(c.call.text) ?? -1,
      /* what was not called yet, else what was called longest ago */ first = Math.min(...fits.map(last)),
      some = fits.filter((c) => last(c) === first),
      own = some.filter((c) => c.call.v === v),
      from = own.length ? own : some;
    return from[Math.floor(Math.random() * from.length)] ?? null;
  }
  private speak(by: Soldier, cry: string, text: string, sound?: string) {
    const g = this.g;
    if (!bark(g, by.person, text)) return false;
    this.lastT = g.time;
    this.spoke.set(by.id, g.time);
    if (this.spoke.size > 80) this.spoke.clear();
    g.emit('combat:call', { by, cry, text, hot: HOT.includes(cry), sound });
    return true;
  }
  /** The spoken calls: the fight is there before the sound is. */
  private fetch() {
    const g = this.g;
    if (this.fetched || !g.audio?.voices) return;
    this.fetched = true;
    void g.audio.voices.add('calls', {
      base: g.assets.base + 'audio/voice/s01/',
      lines: SPOKEN.map(([t, file, way]) => ['*', t, file, way]),
      from: () => null,
      lazy: true,
    });
  }
  /** The second man of a talk. */
  private answer() {
    this.fetch();
    const t = this.g.time;
    if (!this.due.length) return;
    this.due = this.due.filter((d) => {
      if (t < d.t) return t > d.t - ANSWER - 1;
      if (d.by.alive && (d.cry !== 'search' || !this.seen) && d.by.position.distanceTo(this.g.player.position) < FAR) this.speak(d.by, d.cry, d.text, 'call');
      return false;
    });
  }
  private reset() {
    this.lastT = this.talkT = this.flankT = -99;
    this.spoke.clear();
    this.due = [];
  }
}
const running = new WeakSet<Game>();
/** Gives the enemies their words; called once. */
export function calls(g: Game): void {
  if (running.has(g)) return;
  running.add(g);
  new Voices(g);
}
