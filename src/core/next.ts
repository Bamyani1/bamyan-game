import type { Game } from './types';
/** The new view, hands, gun and sound. A mission that is made for them switches them on while it runs (`use`); everywhere else the game is as before. The test fight (?qa&try=post) has them all the time. */
const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
/** old: as in the game today; new: his eyes while the gun is in his hands; aim: new, but his eyes only while he aims. */
export type Version = 'old' | 'new' | 'aim';
export const VERSIONS: Version[] = ['old', 'new', 'aim'];
const first = q.get('v') as Version,
  test = q.has('qa'),
  post = test && q.get('try') === 'post';
export const next = {
  /** the page was opened for tests: only there N changes the version */ test,
  /** the page was opened for the test fight */ post,
  /** arms and gun of the new version are loaded */ can: true,
  /** the mission that runs is made for the new version */ here: post,
  version: (test && VERSIONS.includes(first) ? first : post ? 'old' : 'new') as Version,
  /** the place and the men, switched on their own with Shift+N */ place: (post ? (q.get('place') ?? (first && first !== 'old' ? 'new' : 'old')) : 'old') as
    'old' | 'new',
  /** angle of view in his eyes, degrees high */ lens: Math.max(55, Math.min(75, +(q.get('lens') ?? 60) || 60)),
  /** 0..1 how much steps and shots move the view */ bob: Math.max(0, Math.min(1, +(q.get('bob') ?? 1))),
  /** camera, hand, gun, sound and light of the new version */ get on() {
    return this.here && this.version !== 'old';
  },
  /** Switched on or off, his guns are away: before he gets one, after they are taken. */ use(g: Game, on: boolean) {
    if (this.post || on === this.here) return;
    this.here = on;
    if (!first) this.version = g.settings.gunView ?? 'aim';
    g.emit('next:change', {});
    /* the mouse is asked for again, as the new version wants it */ if (g.input.locked) g.input.lock();
  },
};
