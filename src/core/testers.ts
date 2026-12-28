/** The version for testers: mission one, the bazaar and the cliff, with an end and a few questions. Built with `npm run build:testers`, or `?testers` in the address of the full game, which stays whole. */
export const TESTERS = import.meta.env.MODE === 'testers' || new URLSearchParams(location.search).has('testers');
/** The free part of Bamyan, in metres: the bazaar, the river and the cliff with both niches. */
export const AREA = { x0: -1250, x1: 560, z0: -1050, z1: 80 };
export const inArea = (q: { x: number; z: number }) => !TESTERS || (q.x > AREA.x0 && q.x < AREA.x1 && q.z > AREA.z0 && q.z < AREA.z1);
export const MISSIONS = ['s01_night'];
/** What there is to do beside the small things along the way (the ids of src/game/life). */
export const WORK = ['bakery', 'tour', 'donkey', 'run_cliff', 'tea', 'fruit', 'bolani', 'home', 'gorgak', 'sohrab'];
/** Its own saved games: whoever tries this version keeps those of the full game. */
export const store = (key: string) => (TESTERS ? key + '.testers' : key);
