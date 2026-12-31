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

## What the player can count on

- At most `most` aim at him. The gun comes up 0.75 to 1.1 s before the first shot (`signs`, kind `aim`, `k` from 0 to 1).
- The first shot after he came out goes by, and they need 3.5 s until they hit as well as they can. At least 0.9 s lie between two hits, more when he crouches or cannot see the man.
- Whoever sees him first calls out, and only then do the others know.
- They say it first and do it then: 0.5 s before they go round, nearer or back, 0.4 s before they load, 1.1 s before they throw. `g.on('combat:shout', ({ by, say, to }) => …)` hears all of it: the words of `Cry`, and `near`, `close`, `run`, `hold`, `search`, `give_up`, `wolf`. `to` is the place he means. Each has a recording of its own (some calls whole sentences, `../calls_spoken.ts`; the rest `WARN` in `audio/battle.ts`, made by `tools/audio/warn.py`), an arm sign (`../signal.ts`, `Soldier.sign`) and words (`../calls.ts`), and none is used for a second thing or for a friend. The busy ones exist in two or three voices (`_b`, `_c`, picked with `sound` beside the words), and a man keeps his. They get quieter and duller with distance and hardly echo (`shout` in `audio/fresh.ts`, bus `open`): `flank` "Go, go, go!" and an arm out to that side, `near` "Covering fire!" and a chopping hand, `close` "Charge!", upright, the arm swept ahead, `grenade` "Fire in the hole!" and the grenade held up. These four (`ATTACK`) sound even when there is no room for their words. "There he is" comes from every man who sees him for the first time or after 8 s, at most twice in 3 s.
- A bullet close by makes a man duck (`flinch.ts` `near`); with `nerve` under 0.35 he does not aim for 0.8 s.
- In a squad of three or more one of the last two may give up (`giveUp`, thought about once in a fight, every second time): gun down, hands up, he walks away. From his word on `alive` is false, so count beaten men by `alive`, not by `person.down`. Never a man with a `post`. A scene that needs the last man sets `giveUp: false`.
- A man with `fire: 'hold'` neither loads nor shoots. Sent with `take('press')` he comes up to 1.3 m, where he kicks (`src/fight/close.ts`), and he stays at it.
- `rules.warn`: for so many seconds in their sight, from the first shot on, every shot at him goes past or into the ground at his feet, and only then the 3.5 s above begin. `low` and `cover`: × the chance of a hit while he crouches (0.75), and while something hides his legs (1).
- Bullets close to a man keep his head down (`nerve`), so firing at a wall helps.
- Nobody comes nearer than 8 m on purpose as long as he shoots. Somebody who stays in one place and does not shoot back is not left there: after 9 to 18 s (20 to 29 s if he had a gun before) one of them walks up to him, and nearer after every burst, down to 3.5 m. A bullet, or 6 m more between them, and that one stops. Without a leader they do nothing new for 5 s. A third left: they fall back, and come again after a while.

## Test

`node tools/qa/minds.mjs 60` (half a minute, no browser): real walls of the bazaar, the police post and a village, a player who stands, runs, or shoots back; and the shop corner of Sohrab's Roof (`corner`), where one guard has found a man without a gun who hides badly (`hide`) or gets away (`slip`): it must end within 100 s (170 on easy and after losses), and never go 30 s without a hit or a step. `--log <seed>` tells one fight line by line. After a change here all of them must pass.

Read for ideas, nothing copied: yuka and dive (MIT) have no cover and no squads; `@alife-sdk/ai` (MIT) wants cover points set by hand; recast (MIT) adds 340 KB for a map that knows no cover. The numbers follow talks about Uncharted 2, F.E.A.R., Halo and The Last of Us.

`node tools/qa/soldiers.mjs --place post|bazaar|village` (some minutes, a browser; three side by side ran out of 16 GB): the same in the running game with `../soldier.ts`, six against three and the hero. What each did, what it costs, and pictures from 4 m; `--bare` leaves the pictures out. It lists every call with its act and the seconds between. `--row duck,give_up,fists` draws one man in eight stills instead.

## Without shots, and at night
- `rules.miss`: seconds until a calm man misses a mate who fell without a sound. He calls, goes there, and from the moment he stands before him all of them search. 0, the default: never.
- Men who may not shoot (`fire: 'hold'`) don't queue: where one is at the player already, the next comes from the other side. Before a raised gun they run from side to side.
