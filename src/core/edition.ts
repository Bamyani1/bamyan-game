/** What this version of the game shows. 'kabul': Kabul alone, its free life and the jobs that come next. Bamyan, its stories and the questions where and as whom are hidden, not removed, and a start fetches nothing of them. null: everything, as before.
 * The one switch is the word after the colon below. `?all` in the address shows everything once more; a test (`qa`, `cam`) and the version for testers always see everything. Light: the first file of the page reads this. */
const q = new URLSearchParams(location.search);
export const ONLY: 'kabul' | null = q.has('all') || q.has('qa') || q.has('cam') || q.has('testers') || import.meta.env.MODE === 'testers' ? null : 'kabul';
/** Kabul's big jobs, in the order the title names them. One that is built gets the id of the Salsal mission that plays it (`mission`): the title then has a line that starts it, and it leaves the list of what comes next. */
export const JOBS: { id: string; t: string; mission?: string }[] = [
  { id: 'truck', t: 'The money truck', mission: 's16_truck' },
  { id: 'fortress', t: 'The guns in the fortress', mission: 's17_fortress' },
  { id: 'tower', t: 'The glass tower', mission: 's18_tower' },
  { id: 'drone', t: 'Their drone', mission: 's20_drone' },
  { id: 'wedding', t: 'The wedding cars', mission: 's19_wedding' },
];
/** Jobs he left half way, out of the saved game of Salsal (game/sangar/save.ts). */
const half = (): Record<string, unknown> => {
  try {
    return JSON.parse(localStorage.getItem('bamyan.sangar') ?? '{}')?.jobs ?? {};
  } catch {
    return {};
  }
};
/** The title of that version, as both menus draw it (ui/front.ts before the game is there, ui/menus.ts after): Play, a line for each job that can be played, and the names of those that come next. */
export const lines = (): { id: string; t: string; s?: string; off?: boolean; mission?: string }[] => {
  const soon = JOBS.filter((j) => !j.mission),
    left = half();
  return [
    { id: 'play', t: 'Play', s: 'Kabul' },
    ...JOBS.filter((j) => j.mission).map((j) => ({ id: 'job-' + j.id, t: j.t, s: left[j.mission!] ? 'Continue where you left it' : undefined, mission: j.mission })),
    ...(soon.length ? [{ id: 'next', t: 'Coming next', s: soon.map((j) => j.t).join('\n'), off: true }] : []),
  ];
};
