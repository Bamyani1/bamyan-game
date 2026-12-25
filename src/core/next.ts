/** The test fight at the crossroads: old and new side by side. Alive only with ?qa&try=post, never saved. */
const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
/** old: as in the game today; new: his eyes while the gun is in his hands; aim: new, but his eyes only while he aims. */
export type Version = 'old' | 'new' | 'aim';
export const VERSIONS: Version[] = ['old', 'new', 'aim'];
const first = q.get('v') as Version;
export const next = {
  /** the page was opened for the test */ can: q.has('qa') && q.get('try') === 'post',
  version: (VERSIONS.includes(first) ? first : 'old') as Version,
  /** the place and the men, switched on their own with Shift+N */ place: (q.get('place') ?? (first && first !== 'old' ? 'new' : 'old')) as 'old' | 'new',
  /** angle of view in his eyes, degrees high */ lens: Math.max(55, Math.min(75, +(q.get('lens') ?? 60) || 60)),
  /** 0..1 how much steps and shots move the view */ bob: Math.max(0, Math.min(1, +(q.get('bob') ?? 1))),
  /** camera, hand, gun, sound and light of the new version */ get on() {
    return this.can && this.version !== 'old';
  },
};
