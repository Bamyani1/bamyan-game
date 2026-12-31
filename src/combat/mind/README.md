# How enemies and friends think

One mind for both sides. It only uses what `Fighter`, `Soldier` and `Combat` in `../types.ts` offer: it decides, `soldier.ts` moves and shoots.

| File | What it does |
|---|---|
| `ground.ts` | Map of the ground around the player, 120 m across, grown in slices of 0.9 ms a frame: where one can walk (several floors too), what hides a man up to the hip or the head, what a foe sees from where he is thought to be. Answers three questions: `way`, `places`, `cover` |
| `senses.ts` | Eyes (cone, light, crouching, 0.3 to 2.5 s until he is sure) and ears (`carry`: crouched 2.6 or 3.2 m, upright 6 / 12 / 21; over the sights as walking). The ring on the screen uses the same `steps`. Light on him, a low sun, dust and wind come from `../elements.ts` through `Stage.air` |
| `squad.ts` | Up to eight men who share what they know: who goes round, who comes nearer, who goes up to somebody without a gun, who throws, when they fall back, where they search |
| `fair.ts` | How many aim at one man, and which shots may hit him |
| `mind.ts` | One man. Everything he does is a generator; one `yield` is one frame |
| `index.ts` | `minds(g)`: joining, rules of a mission, signs for the screen |

## For missions

```ts
const M = minds(g);
M.set({ most: 2, sight: 17, hot: true, quiet: (p) => (noise.covers(p) ? 0 : 1) }, m.tries); // what is not named stays as in RULES
soldier(g, person, { side: 'them', gun: 'ak' });                                            // joins by himself
M.add(s, { squad: 'post', leader: true, round: [{ x, z, wait: 4 }, { x, z }] });            // with a round and a name for the squad
M.alarm();              // everybody knows where he is
M.hear(place, 18);      // a stone fell, a dog barked
M.point(friend, foe);   // that one first
M.guard(place, 8);      // friends stay round somebody who is being helped up
```

`rest(true)`: somebody else leads him (a car, a walk beside the hero); after `rest(false)` he begins anew where he stands then. `remove()` gives the person back as he was. `combat(g).clear()` does it for all.

`m.tries` from the third on: one aims at a time, they notice later and hit less.

The player chooses easy, normal or hard (`../levels.ts`, one table for all of Sangar). A mission is made for normal and does nothing for the other two. `most` is how many may aim at him at once, not how many fight.

## The types

`../kinds.ts` has one row for each: look, gun, health, behaviour, weakness. `../foe.ts` makes men of them. A man without a type, and a `guard`, are as they always were.

| `kind` | Punishes | How | Weak against |
|---|---|---|---|
| `guard` | nothing special | AK, 90 | nothing special |
| `runner` | sitting behind one wall | MP5, 60. The squad sends him first and sooner, also alone; he keeps down until he is within 22 m, changes his cover every 4 to 7 s, and comes nearer only by the side, whether or not a guard is there already: about 6 m off, in the open if nothing covers him there, and there he stays | eyes on that side: he calls first and is in the open while he runs |
| `gunner` | the open | PKM, 120. Hits × 1.6 whose legs nothing hides, shoots for 6 s at the place where he lost him; goes near only as the last one | a new belt after 40 shots (5.6 s, he calls it), and going round him: his barrel turns 0.35 rad/s and shoots behind who runs across him close by |
| `sharp` | standing far off, the same corner twice | Dragunov, 70. A shot every 2.5 to 3 s, three in a row, 46 health each (never over 50); comes no nearer than 20 m on his own and keeps his post | a few steps after the glint; closer than 14 m; what is 23 degrees off his line he notices late |

Before each shot of the sharpshooter his glass glints for 1 s (`Fx.glint`, strong by day, faint at night). First he brings the long barrel round; until it lies on the player it neither glints nor fires (`Mind.through`). Through the glass he sees 120 m far by day, but only straight ahead and once he is awake; all others see 75. While he waits at a corner it goes on. All rules of `fair.ts` hold for him too: the first shot after the player came out goes by.

```ts
foe(m, 'gunner', 0, at, { id: 'hill_gun', post, squad: 'hill' });       // person, gun and mind, on the stage of a mission; `.person` is the person
arm(g, person, 'sharp', { post, skill: 0.5 }, { squad: 'all', round }); // somebody who is there already; what is named goes before the row
g.npcs.spawn({ ...look('runner', i), x, z, id });                       // only what he looks like
```

`by.kind` stands in every `combat:shout`. At most two special ones among fewer than six men. Gunner and sharpshooter together are nothing for a player who has only a shotgun.

## What the player can count on

- At most `most` aim at him. The gun comes up 0.75 to 1.1 s before the first shot (`signs`, kind `aim`, `k` from 0 to 1).
- The first shot after he came out goes by, and they need 3.5 s until they hit as well as they can. At least 0.9 s lie between two hits, more when he crouches or cannot see the man.
- Whoever sees him first calls out, and only then do the others know.
- They say it first and do it then: 0.5 s before they go round, nearer or back, 0.4 s before they load, 1.1 s before they throw. `g.on('combat:shout', ({ by, say, to }) => …)` hears all of it: the words of `Cry`, and `near`, `close`, `run`, `hold`, `search`, `give_up`, `wolf`. `to` is the place he means. Each has an arm sign (`../signal.ts`, `Soldier.sign`) and words on the screen (`../calls.ts`), and what matters most to the player has a sound without words (`WARN` in `audio/battle.ts`, made by `tools/audio/warn.py`; no language is heard until there are real Dari voices). Few kinds, each of another stuff, never used for a second thing or for a friend: `grenade` two rings of metal and a throwing yell that ends as it flies, `seen` one open shout, `flank` and `near` a low signal whistle, short and long, `close` a war cry, `loading` magazines and a grunt, `help` a radio with its hiss and tones, `run` and `give_up` a cry of fear. `hold`, `back`, `down` and the answer of whoever covers are silent. They get quieter and duller with distance and hardly echo (`shout` in `audio/fresh.ts`, bus `open`). These four (`ATTACK`) sound even when there is no room for their words. "There he is" comes from every man who sees him for the first time or after 8 s, at most twice in 3 s.
- A bullet close by makes a man duck (`flinch.ts` `near`); with `nerve` under 0.35 he does not aim for 0.8 s.
- In a squad of three or more one of the last two may give up (`giveUp`, thought about once in a fight, every second time): gun down, hands up, he walks away. From his word on `alive` is false, so count beaten men by `alive`, not by `person.down`. Never a man with a `post`. A scene that needs the last man sets `giveUp: false`.
- A man with `fire: 'hold'` neither loads nor shoots. Sent with `take('press')` he comes up to 1.3 m, where he kicks (`src/fight/close.ts`), and he stays at it.
- `rules.warn`: for so many seconds in their sight, from the first shot on, every shot at him goes past or into the ground at his feet, and only then the 3.5 s above begin. `low` and `cover`: × the chance of a hit while he crouches (0.75), and while something hides his legs (1).
- Bullets close to a man keep his head down (`nerve`), so firing at a wall helps.
- Nobody comes nearer than 8 m on purpose as long as he shoots. Somebody who stays in one place and does not shoot back is not left there: after 9 to 18 s (20 to 29 s if he had a gun before) one of them walks up to him, and nearer after every burst, down to 3.5 m. A bullet, or 6 m more between them, and that one stops. Without a leader they do nothing new for 5 s. A third left: they fall back, and come again after a while.

## Test

`node tools/qa/minds.mjs 60` (half a minute, no browser): real walls of the bazaar, the police post and a village, a player who stands, runs, or shoots back; and the shop corner of Sohrab's Roof (`corner`), where one guard has found a man without a gun who hides badly (`hide`) or gets away (`slip`): it must end within 100 s (170 on easy and after losses), and never go 30 s without a hit or a step. `--log <seed>` tells one fight line by line. After a change here all of them must pass.

`node tools/qa/minds.mjs --kinds 60` (thirteen minutes on four cores): the types against players with a habit (`tools/qa/minds/kinds.ts`); limits at the top of `kinds.mjs`. It fails when a man called a guard is not the same shot for shot; when a scope glints or fires beside the player; when a player who stands between two of them is not shot (`Mind.shift`: whose shot one of his own has blocked three times steps aside); when the habit a type punishes does not lose 10 more fights of 100 than against guards (the sharpshooter at 90 m too; a runner with two others: 10 more within the first minute, for in the end three guards beat that player nearly always too); when what helps does not save 8 of them and a fifth of the health; when shooting back from cover, with any of five guns, wins too seldom, or takes over 2.2 times as long as the right way. `--log 7 --men sharp,guard --way zig --far 50` tells one fight.

Read for ideas, nothing copied: yuka and dive (MIT) have no cover and no squads; `@alife-sdk/ai` (MIT) wants cover points set by hand; recast (MIT) adds 340 KB for a map that knows no cover. The numbers follow talks about Uncharted 2, F.E.A.R., Halo and The Last of Us.

`node tools/qa/soldiers.mjs --place post|bazaar|village` (some minutes, a browser; three side by side ran out of 16 GB): the same in the running game with `../soldier.ts`, six against three and the hero. What each did, what it costs, and pictures from 4 m; `--bare` leaves the pictures out. It lists every call with its act and the seconds between. `--row duck,give_up,fists` draws one man in eight stills instead.

## Without shots, and at night
- `rules.miss`: seconds until a calm man misses a mate who fell without a sound. He calls, goes there, and from the moment he stands before him all of them search. 0, the default: never.
- Men who may not shoot (`fire: 'hold'`) don't queue: where one is at the player already, the next comes from the other side. Before a raised gun they run from side to side.
