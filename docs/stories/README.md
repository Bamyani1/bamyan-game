# Three stories to choose from

This folder holds three candidate stories for turning BAMYAN into an action game, and a visual plan that shows them side by side.

**Nothing here is built.** The game, its missions and its present story are unchanged. This is a plan to choose from.

## The idea all three share

Jan Mohsen, 22, comes home from abroad. With friends who share the mission he frees Bamyan from armed men who hold the country. Then an army grows, and it moves on to the next city, and the next.

Rules that hold in all three:

- The hero is 22. No child is harmed, and no child is near any fight.
- Guns and real fighting are allowed. Fights are between adults.
- The enemy is invented: its own name, its own look, its own strange rule. It is no real group, and it carries no flag.
- Every place is real. The niches, the shrines and the ruins are never damaged and never a place of fighting.
- Bamyan teaches the hero. He does not save it alone.

## The three stories

| | Story | Road | The enemy | The one idea |
|---|---|---|---|---|
| A | [The Nineteen](1_the_nineteen.md) | East to Kabul, 230 km | The Countless: 312 paid gunmen who seem ninety thousand | You beat a number by looking. Your false army of coats and lamps fills with real people. |
| B | [Door to Door](2_door_to_door.md) | West to Herat, 680 km, in winter | The Column: workshop trucks that take each town's skilled people | You win by stopping trucks, never by blowing them up. Every person taken home sends a truck. |
| C | [Tak Tak (Knock, Knock)](3_tak_tak.md) | North to Mazar-e Sharif, 429 km | The Listeners: they hear every shot and every engine after dark | You fight inside noise. The town has dug a second town under itself. |

Each story file starts with the story in plain words, in two paragraphs, as told to a player. After that come the writers' short notes, about 850 words: the hero and his friends, the enemy, the first ten minutes as played, how Bamyan is freed, how the army grows, four missions, the ending, and what the game already has for it.

## The team's pick

**C, Tak Tak.** The critic and the game designer both put it first (critic 8.5 of 10, designer 8 of 10).

- Its enemy frightens in the first ten minutes.
- One clear rule drives every fight.
- The people of Bamyan are the clever ones.
- Six of its twelve missions play on today's map, so it is the cheapest to try.

One honest doubt: it shows the fewest fighters on screen. If the feeling of a big army matters most, The Nineteen gives a growing crowd and Door to Door gives a convoy of trucks. Second place is split: the critic says Door to Door, the designer says The Nineteen.

A first step that would show whether it is fun: today's bazaar at night, no guns yet. Sound rings on the ground, three horn trucks, six guards. Cross 400 metres inside the noise of the hammer and the shutters, and cut the horn wire. One mistake starts the 3:00 clock.

## The visual plan

`plan/` is a small web page with no build tools. It shows:

- a compare view: the three stories told simply, the pick, the three roads on one map, the new work each needs, and questions for the owner;
- for each story: the story as you play it, six storyboard pictures, the road with its stops, a flow chart of twelve missions, a map of Bamyan with the missions at their real places, the people, how it plays, and the work.

To build and open it:

```
cd docs/stories/plan
node build.mjs
```

Then open `dist/index.html` in a browser. `dist` is not committed.

To take a picture of a view (needs Playwright):

```
node tools/shot.mjs dist/index.html out.png 1280 900 --full --hash=#c
```

Where things are:

| Path | What |
|---|---|
| `plan/data/plan_A.json`, `plan_B.json`, `plan_C.json` | All the text of each story's plan. Edit these, then build. |
| `plan/data/pick.json` | The team's pick and the first step. |
| `plan/boards/A.js`, `B.js`, `C.js` | The six storyboard pictures of each story. |
| `plan/src/board.js` | The drawing kit for storyboard pictures. |
| `plan/src/maps.js`, `plan/data/geo.js` | The road map and the town map. |
| `plan/src/flow.js` | The mission flow chart. |
| `plan/src/app.js`, `plan/src/style.css` | The page. |
| `plan/tools/prep_geo.py` | Rebuilds `data/geo.js` from the road lines and the game's own map data. |

## How the stories were made

A writers' room: two researchers, three writers, a critic and a game designer.

1. Research on action games that lead friends and squads, and on the real roads out of Bamyan.
2. Nine ideas. The critic and the designer each chose three, and they chose the same three.
3. Three full drafts, then critique, then a rewrite.
4. A last check by a jury against the rules above, and fixes.

## Not checked

These come from memory or from one source. Somebody who knows should confirm them before anything is built.

- Weather: thunder at harvest on the north road, first autumn snow on the Shibar pass, rain at Herat at the end of winter.
- Roads in their season: Yakawlang to Chaghcharan to Herat in winter, the unpaved road north to Doshi.
- Places: the shape of the Ghorband valley, a road and houses on Koh-e Asmai in Kabul, the rail yard east of Mazar-e Sharif, the distance to the Karkar coal mine, Chehel Burj near Yakawlang.
- Words: whether "tak tak" is what people say for a knock, and whether "Tamasha" and "the Countless" carry a meaning the team cannot see.
- Feeling: whether any picture touches a real pain. In A people must face a wall. In B skilled people are taken away in trucks. In C a town digs under itself.

The road line shows that the road north to Doshi leaves the Shibar road about 26 km east of Bamyan and does not cross the Shibar pass. The plan follows the road line.

## Data and credits

- Road lines and distances: OSRM routes on OpenStreetMap data, © OpenStreetMap contributors, ODbL.
- Country outline: OpenStreetMap relation 303427 through Nominatim, © OpenStreetMap contributors, ODbL.
- Town map: the game's own `public/data/world.json` and `public/data/buildings.json`.
- The page loads the typefaces Reem Kufi and Alegreya Sans from Google Fonts, as the game does.

They are recorded in `credits.json` in this folder. The file is kept out of `docs/credits` on purpose: the game's credits screen shows every file in that folder, and this data is not in the game.
