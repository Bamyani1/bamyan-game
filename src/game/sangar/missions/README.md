# A mission of Sangar

One folder per mission: `<nn>_<name>`, for example `08_dust`. The game finds it by itself. No list, menu, test or document has to be edited.

| File | What is in it |
|---|---|
| `mission.ts` | the mission, as default export of type `TaleMission` (`../../info.ts`, steps from `src/game/run.ts`) |
| `words.ts` | every text: `[who, english]` or `[english]`. The Dari comes at the end, as the next entry: `[who, english, dari]`, `[english, dari]`. Where a number of seconds follows, put `''` for the Dari |
| `bot.mjs` | how the robot plays it |
| `sounds.json` | sounds that only this mission has; may be missing |

```ts
import type { TaleMission } from '../../info';
import { CREEP, GUN } from '../../keys';
import { ROAD, TITLE } from './words';
const M: TaleMission = {
  id: 's08_dust', ...TITLE,        // s + the folder's name. title, sub
  tale: 'sangar', city: 'bamyan', order: 8, needs: ['s07_name'],
  hint: ['One line for the menu.', 'یک خط برای مینو.'],
  at: [120, -340], hour: 21, traffic: 0, ambient: 0, heat: false, kids: false,
  keys: [...GUN, ...CREEP], heroes: ['jan', 'latif'],
  warm: () => [/* things seen for the first time in play, drawn once while the game loads */],
  brings: { team: { roya: 'with' }, city: 'mazar', towns: { bamyan: 'free' } },
  steps: [{ id: 'road', back: (m) => m.put('teahouse_door'), enter: (m) => m.reach(['Go to the wall', 'به دیوار برو'], undefined, 'depot', { label: ['Wall', 'دیوار'] }) }],
};
export default M;
```

- **id**: the game stops with an error when it is not `s` + the folder's name, or when a field is missing.
- **needs**: missions that must be passed first. One without a folder counts as passed, so each mission can be tried alone.
- **at**: a place name from `src/game/kit.ts`, or `[x, z]`. An unknown name is an error in the console.
- **places**: `m.put`, `m.reach`, `m.person` and the like take the same: a name, `[x, z]` or a spot with a height.
- **kids: false**: no boys or girls in the street and in the houses. Every mission with a fight needs it.
- **city**: the page of that city plays it. Started from another city's menu, the game loads that page with a note (`leave()` in `ui/front.ts`), the rug says which mission waits, and it begins by itself; `cityOf(id)` in `game/missions.ts` says whether a page load is needed. In a city of tiles alone, such as Kabul, guns and soldiers are inside missions only: leaving one lands in that city's peaceful free play, at the city's own place. There `m.put`, `m.person` and `on()` take a height, so that somebody can stand up on a flyover's deck (`g.world.decks.at(x, z)?.y`); `floorAt(x, z)` without a height is the ground under it. A gun pickup begins up there with `from: { x, z, y }` and keeps to the deck's roads. Places for posts: `game/town/places.ts`. The example with all of it is `15_flyover`; its robot names `city` in `bot.mjs`. A whole job is `16_truck` (the money truck): a convoy followed by car, a sheet with three plans, a car taken from a guarded yard, the convoy stopped in three ways, a getaway with gun pickups behind her truck, and two ends. A later step of it is tested with `&plan=deck|jam|escort` in the address, its last one with `&hunt=0` for nobody behind her.
- **heroes**: who may lead it. When more than one of them has joined (`team` in the saved game), the player is asked before it starts; `m.data.hero` says who it is. As speaker or inside a line take `HERO` and `HERO_DARI` from `../../words`: the game puts the name in. `N` is always Arman Mohsen. The friend who comes along is the other one: `const mate = m.data.hero === 'latif' ? 'jan' : 'latif'`, his name `LEADS[mate]`, never `HERO`. Work on wires and engines goes faster for Latif: multiply the seconds of an `m.wait` or of a held key by `haste(m.data.hero)` from `src/game/team/heroes.ts` (the number in `m.use` is a distance). `LEAD=latif` in front of a replay lets him lead it, and reports a line in which he speaks to himself.
- **brings**: what passing it changes in the saved game, the first time only. It may be a function: `brings: (m) => ({ past: { trucks: m.data.keep.through } })`.
- **wears**: clothes that Arman keeps on from its end, such as `{ scarf: 'wine' }`. The missions after it dress him so; one before it, played again, does not.
- **past**: numbers that a later mission asks for. It reads them as `m.data.past.trucks ?? 0`. Less is better: played again, a mission makes its number smaller, never bigger. Names are shared by all missions.
- **steps**: a step with `back` is a checkpoint. `back` puts everything in order when play goes on there, also after loading. What must be remembered goes into `m.data.keep` (plain data).
- **leaving**: the player can leave at any moment. Whatever you make has to go again: `m.after(() => ...)`. `m.person()` and `m.car()` clean up by themselves.
- **wounds**: they stay, in every mission (`../pieces/mend.ts`). Never set `player.mends` or heal over time. He carries two bandages at most; more come from men beaten by hand, from behind or with a shot to the head, and from gun trucks he stopped. One bandage heals him or gets a hurt friend up. For a long fight lay one where it takes courage to fetch it: `care(m).lay({ x, z })`. Test: `node tools/qa/mend.mjs`.
- **keys**: ask `g.input`, never `e.code`.

## Telling the player what to do

The same calls guide him in every mission, old and new (`src/game/run.ts`, `src/game/guide.ts`). A goal is a verb and a thing he can see. All texts are pairs.

```ts
why: ['They took Farhad. The book at the police post says where he is.', '...'],   // field of the mission: under the title and in the pause menu
await m.reach(goal, how, place, { label: ['Bakery', 'نانوایی'], nudge: [L, 'Come to the bakery, on the left.', '...'] });
await m.use(goal, how, place, prompt, 2.4, place, { name, nudge });
m.goal(goal, how, { left: () => men.length, nudge });   // no place to go: say how much is left
m.teach('crouch', ['{C} to crouch', '...'], { when: () => near(), done: () => P.crouching });
m.stay(post, 25, ['Go back to the post', '...'], { why, tip });
m.fail(why, tip);   m.tip = tip;   m.tries;   m.did();
```

- **Short**: the goal has to be clear from its first line alone, in seven words at most. The second line comes only with the reminder and in the pause menu; at once only a key or a number in it.
- **Stuck**: after 35 seconds without getting nearer, or 30 m in the wrong direction, goal and marker light up, the hint comes back and `nudge` is said. It waits while somebody speaks. Several nudges come one after the other.
- **Way**: arrows on the ground lead to a goal more than 45 m away, along the roads. `way: false` draws none, also on the small map; `way: [[x, z], ...]` is a way of your own, for example from cover to cover.
- **Dark places**: before a searchlight or a guard the first time, lead him from cover to cover: a marker behind something, "stay down here until ...", and "now go" only when somebody who creeps really gets through (`Light.open`, `Man.rest`, see `road` in 02_latif). `away` lets a light rest at one side. Lights and guards do not see through cars.
- **Hunted**: a marker half way must not hold him while guards are after him: tell him to get away, or send him on.
- **On the screen**: one hint box at a time, the others wait. Names of markers move or give way by themselves, the goal comes first; nothing lies over the hero.
- **Done**: `reach`, `use`, `ride`, `leave` and the end of a step give the tick. After a goal that you wait for yourself, call `m.did()`.
- **Buttons** stand in braces in both languages: `{E}`, `{Click}`, `{RightClick}`, `{Mouse}`, `{W}{A}{S}{D}`, `{1}`. A controller shows its own. `teach` shows one at a time in the middle, until `done`, or until one of its keys was used.
- **Time**: the title hides the goal while it stands (`g.ui.titled`). No danger and no clock begins before it has gone, also when he comes back to a checkpoint from a saved game.
- **Losing**: `tip` says what to do next time. `m.tip` is the advice for dying in this step. `m.tries` counts the losses at this checkpoint.
- **How near he was**: the card after a loss has one bar: where he lost, his best try since the checkpoint, the goal. `m.near('men', () => S.left)` says what decides a part of a step and how much of it is still to do (units in `src/game/near.ts`; third the name of the bar's end, fourth the whole). `m.nearTo(place, name)` and `m.nearBy(points, name)` count metres; `reach` and `use` do it by themselves. Only true numbers: men who are still to come count as left, and where nothing can be counted there is no bar. `node tools/qa/near.mjs s08_dust` shows what it says at every checkpoint.
- **See it as a newcomer**: `BLIND=1 node tools/qa/guide.mjs s08_dust --act idle` (also `away`, `fail`, `--pad xbox`) writes down every word on the screen, second by second.

## Sounds

`sounds.json` has the form of the entries in `public/assets/audio/manifest.json`; the files are `public/assets/sangar/<folder>/<sound>.m4a`. Every name must be new in the whole game. They are loaded when the mission starts and dropped when another one does.

## The robot

`bot.mjs` exports `bots()`, which runs in the page and fills `window.__ch2['s08_dust/road']` with one function per step, as in `tools/qa/chapter2.mjs`. It may also export `limit`, `half`, `lose` and `why`, `look` and `jobs`; the head of `tools/qa/folders.mjs` explains them.

```
BLIND=1 DARK=1 FAST=1 npm run replay -- s08_dust        from start to end
BLIND=1 DARK=1 FAST=1 npm run replay -- back-s08_dust   left half way, then Continue
BLIND=1 DARK=1 FAST=1 npm run replay -- fail-s08_dust   lost on purpose (needs lose)
BLIND=1 DARK=1 FAST=1 npm run replay -- 08_dust         all of them
```

One game at a time in the cloud: each takes about 8 GB. With `SHOTS=1` it also takes pictures. The first picture after a jump to another place may lack the houses, because nothing was drawn before it: take a second one before you look for a fault.
