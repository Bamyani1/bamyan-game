/** The numbers of the storm, all in this one place. "Make enemies fight smart" measures on the Mac what the game holds; whoever changes them changes them here. */
export const AT_ONCE = {
  /** enemies who are fighters at the same moment: a body, a gun and a mind. The others wait further up as plain people */ foes: 8,
  /** friends with a gun and a mind, besides the hero */ friends: 5,
  /** who may aim at the hero at the same moment: the rule `most` of the minds, not a number of men */ aim: 2,
  /** gun trucks that drive and shoot at the same moment */ trucks: 1,
};
/** His men on the hill in all: at the gate and in the yard, and in the two sangars on the path. */
export const HILL = { gate: 10, low: 4, high: 5 };
/** Who of them is no guard: the how manieth of his place, counted from 0. `up`: points further up the path than the middle of the sangar, `side`: metres beside it, `to`: the point his sandbags face. */
export const TYPES = {
  /** from the last row of the yard; they come round its walls */ gate: { runners: [2, 5] },
  /** he sees the open path from the yard to the sangar. Behind the ruins west of it one gets to his side */ low: { gunner: 1, up: 6, side: -2.4, to: -30 },
  /** at the last bend, 27 m behind the sandbags of the others, he looks down on the path; ruins stand east of it. With few men, and after losses, the runner is not there */ high: {
    sharp: 0,
    runner: 4,
    up: 26,
    side: -2,
    to: -7,
  },
};
/** Squads of six on the carpet. Three to eight, by the trust the valley has in them; until the saved game knows trust, five. */
export const SQUADS = 5,
  SQUAD = 6;
type Past = Record<string, number> | undefined;
/** Gun trucks on Gholghola: two, and one more for each that got through at Zuhak (mission 13 writes `past.trucks`, 0 to 2). */
export const trucks = (p: Past) => 2 + Math.max(0, Math.min(2, Math.round(p?.trucks ?? 0)));
/** Mission 12 writes `past.musa`: 1 when Musa carried one last lie to Qader. Then two of the gate's men stand on the wrong side of the hill. */
export const lied = (p: Past) => p?.musa === 1;
/** And whether it was played at all: then his son Yunus stands in the yard and goes home. */
export const yunus = (p: Past) => p?.musa === 1 || p?.musa === 2;
/** Mission 10 writes `past.hills`, 0 to 2: gun crews that noticed the hero before their gun was silent. A loud night there made this hill watchful: they see so many metres further. */
export const awake = (p: Past) => 6 * Math.max(0, Math.min(2, Math.round(p?.hills ?? 0)));
