# A mission of Sangar

One folder per mission: `<nn>_<name>`, for example `08_dust`. The game finds it by itself. No list, menu, test or document has to be edited.

| File | What is in it |
|---|---|
| `mission.ts` | the mission, as default export of type `TaleMission` (`../../info.ts`, steps from `src/game/run.ts`) |
| `words.ts` | every text, English and Dari side by side: `[who, english, dari, seconds]` or `[english, dari]` |
| `bot.mjs` | how the robot plays it |
| `sounds.json` | sounds that only this mission has; may be missing |

```ts
import type { TaleMission } from '../../info';
import { CREEP, GUN } from '../../keys';
import { ROAD, TITLE } from './words';
const M: TaleMission = {
  id: 's08_dust', ...TITLE,        // s + the folder's name. title, dari, sub
  tale: 'sangar', city: 'bamyan', order: 8, needs: ['s07_name'],
  hint: ['One line for the menu.', 'یک خط برای مینو.'],
  at: [120, -340], hour: 21, traffic: 0, ambient: 0, heat: false, kids: false,
  keys: [...GUN, ...CREEP], heroes: ['jan', 'latif'],
  warm: () => [/* things seen for the first time in play, drawn once while the game loads */],
  brings: { team: { roya: 'with' }, city: 'mazar', towns: { bamyan: 'free' } },
  steps: [{ id: 'road', back: (m) => m.put('teahouse_door'), enter: (m) => m.reach('Go to the wall', undefined, 'depot') }],
};
export default M;
```

- **id**: the game stops with an error when it is not `s` + the folder's name, or when a field is missing.
- **needs**: missions that must be passed first. One without a folder counts as passed, so each mission can be tried alone.
- **at**: a place name from `src/game/kit.ts`, or `[x, z]`. An unknown name is an error in the console.
- **places**: `m.put`, `m.reach`, `m.person` and the like take the same: a name, `[x, z]` or a spot with a height.
- **kids: false**: no boys or girls in the street and in the houses. Every mission with a fight needs it.
- **heroes**: who may lead it. When more than one of them has joined (`team` in the saved game), the player is asked before it starts; `m.data.hero` says who it is. As speaker or inside a line take `HERO` and `HERO_DARI` from `../../words`: the game puts the name in. `N` is always Jan Mohsen.
- **brings**: what passing it changes in the saved game, the first time only.
- **steps**: a step with `back` is a checkpoint. `back` puts everything in order when play goes on there, also after loading. What must be remembered goes into `m.data.keep` (plain data).
- **leaving**: the player can leave at any moment. Whatever you make has to go again: `m.after(() => ...)`. `m.person()` and `m.car()` clean up by themselves.
- **keys**: ask `g.input`, never `e.code`.

## Sounds

`sounds.json` has the form of the entries in `public/assets/audio/manifest.json`; the files are `public/assets/sangar/<folder>/<sound>.m4a`. Every name must be new in the whole game. They are loaded when the mission starts and dropped when another one does.

## The robot

`bot.mjs` exports `bots()`, which runs in the page and fills `window.__ch2['s08_dust/road']` with one function per step, as in `tools/qa/chapter2.mjs`. It may also export `limit`, `half`, `lose` and `why`, `look` and `jobs`; the head of `tools/qa/folders.mjs` explains them.

```
BLIND=1 LONG=30 npm run replay -- s08_dust        from start to end
BLIND=1 LONG=30 npm run replay -- back-s08_dust   left half way, then Continue
BLIND=1 LONG=30 npm run replay -- fail-s08_dust   lost on purpose (needs lose)
BLIND=1 LONG=30 npm run replay -- 08_dust         all of them
```

One game at a time in the cloud: each takes about 8 GB.
