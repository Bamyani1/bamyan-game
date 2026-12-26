/** The new view, hands, gun and sound beside the old ones. Alive only with ?qa and the test fight (try=post) or the first mission of Sangar; never saved. */
const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
/** old: as in the game today; new: his eyes while the gun is in his hands; aim: new, but his eyes only while he aims. */
export type Version = 'old' | 'new' | 'aim';
export const VERSIONS: Version[] = ['old', 'new', 'aim'];
const first = q.get('v') as Version,
  post = q.has('qa') && q.get('try') === 'post',
  night = q.has('qa') && q.get('mission') === 's01_night';
export const next = {
  /** the page was opened for the test fight */ post,
  /** arms, sounds and camera of the new version are loaded */ can: post || night,
  version: (VERSIONS.includes(first) ? first : night ? 'new' : 'old') as Version,
  /** the place and the men, switched on their own with Shift+N */ place: (post ? (q.get('place') ?? (first && first !== 'old' ? 'new' : 'old')) : 'old') as
    'old' | 'new',
  /** angle of view in his eyes, degrees high */ lens: Math.max(55, Math.min(75, +(q.get('lens') ?? 60) || 60)),
  /** 0..1 how much steps and shots move the view */ bob: Math.max(0, Math.min(1, +(q.get('bob') ?? 1))),
  /** camera, hand, gun, sound and light of the new version */ get on() {
    return this.can && this.version !== 'old';
  },
};
