# BAMYAN: The Light of Salsal

Third-person open-world browser game on real Bamyan map data, summer, before 2021. Three.js 0.187 (WebGL2), Rapier, postprocessing, TypeScript, Vite.

## Rules for every module
- Contract: `src/core/types.ts`. Talk to other modules only through `Game`. Each module exports `create(g): System` and sets its API on `g` inside `create` (e.g. `g.player = ...`), not in `init`.
- Metres; x east, z south, y up; yaw 0 faces +z and yaw = atan2(dx, dz). Vehicles and characters face +z at yaw 0.
- Ground height: `g.world.heightAt(x, z)`; on galleries, stairs, bridges, floors: `g.world.floorAt` or `g.physics.groundY`.
- Real data: `g.world.j` (roads, rivers, bridges, cliff), `g.world.buildings`, `g.world.trees`. Never invent a layout where real data exists.
- Colliders: `g.physics.stream(...)` for anything numerous, `trimesh`/`staticBox` for large unique pieces. Use the groups in `src/core/physics.ts`.
- Materials: normal `MeshStandardMaterial`; the engine adds cascaded shadows, fog and shared uniforms by itself. In a custom `onBeforeCompile`, `gTime`, `gWind`, `gNight` are available if you declare them; `gSunDir` and `gFogSun` are already declared. If two materials share onBeforeCompile source but differ in behaviour, give each a `customProgramCacheKey`.
- Performance budget at 1600x900 high on an M4, whole game at 60 fps: 700 draw calls, 3.5 M triangles. Merge or instance by 128-256 m cell, cull by distance, no per-frame allocation in hot paths, no `new Material` per object.
- What keeps it fast: people cast one joined shadow (`core/shade.ts`; call `rig.cast(on)`, never set `castShadow` on their pieces); far ground is drawn four pieces at a time (`world/terrain.ts`); `engine.still(root)` fixes the place of things that never move; see-through double-sided materials are drawn once; trees show about 20 in full and 130 in middle detail at most, so that reach shrinks in dense groves; High smooths edges with SMAA only, Ultra adds MSAA 4. When frames get slow the engine lowers the picture size by itself. Only what is in view is drawn: `core/view.ts` picks the parts of big meshes (cut up by `core/parts.ts`, for the town in its worker), `world/field.ts` lists plants and stones; `__game.engine.view.all = true` in `?qa` turns this off for a comparison. `core/warm.ts` builds shaders while the loading screen is up: a model that first appears later must be in the scene or come from its module's `warm()`. `core/gate.ts` shows a new thing only when its shader and pictures are on the graphics chip, and draws one triangle of each kind of surface under the loading screen, because the first drawing of a kind halts the game; kinds that are built only near the player are listed in `core/kinds.json`. Soft noise in a shader: `noise('name')` from `core/noise.ts` reads one small picture; never work out four chance numbers for each step by hand.
- The graphics chip keeps only 96 drawing recipes (a drawing program together with one form of the points). A picture that needs more makes them anew every time, which cost a third of the frame rate. So things share programs and forms: give a plain material a white picture instead of none (`white()`, `blank()`, `level()` in `core/plain.ts`), double the triangles with `twoFaced()` instead of a double-sided material, and bring the parts of a person into one form with `even()` (`src/actors/even.ts`). `node tools/qa/recipes.mjs` counts them.
- Send nothing to the graphics chip while a picture is being drawn: each piece breaks off the shadow map or picture it is working on. The poses of people go in one piece before drawing, far ones through `actors/throng.ts`, close ones through `actors/frames.ts`. So hang a mesh on a person with `frames.bind()` and take it off with `frames.strip()`.
- Whatever is painted or shaped in code for a place that is built near the player belongs in `warm()` too, or the car halts there: `node tools/qa/places.mjs` times each small place. `life/index.ts` builds one place in each picture.
- A missing asset must degrade to something plausible, never crash. Assets: `public/assets/**/manifest*.json` .
- Look for quality: PBR textures, wear, dust, variation, contact with the ground. No flat colours, no cartoon shapes, no repeated clones in a row.
- Setting: read `docs/research.md`. No flags, no real political or armed groups, no sectarian or ethnic content, no real private people. The looters are just criminals.
- UI and code comments short and plain. English text with optional Dari line in Persian script.
- Every text on the screen is a `Pair` `['English', 'دری']` (`core/read.ts`): both say the same and appear together. A text without Dari does not compile. Keys in the Dari of a hint stand in braces: `{E}`. `ui/dari.ts` puts the Dari under the English in menus and panels.
- Spoken lines (`ui/speech.ts`): `ui.say(who, pair)` waits its turn. A line stays for `readTime` (a slow reader, both languages, times the text speed of the settings), then a short pause. In a fight long lines wait, while driving a line stays longer. A third number only makes a line longer; never put a timer on one. `ui.remark(who, pair)` is for what happens right now and is dropped while somebody speaks. `scene()` lets the road talk end first. `ui.talk.past` holds the last 40 lines for the pause menu, `ui.talk.cut` lists lines that were cut off before they could be read (for the bots).
- Say it plainly: after each scene a stranger knows who these people are, what they want and why the next step matters. New texts go into `docs/dari_to_check.md`.

## Checking your work
| What | Command | Time on an M4 | Without a graphics chip |
|---|---|---|---|
| Types | `npm run typecheck` | seconds | works |
| Build | `npm run build` | seconds | works |
| One mission or test | `npm run replay -- dust` (names in `tools/qa/all.mjs`) | 1 to 2 min, `light` 5 min | too slow |
| How the vehicles drive, against real ones | `node tools/qa/drive.mjs [corolla ...]` (see `docs/feel/driving.md`) | half a minute | works |
| Can every vehicle reach every place | `node tools/qa/drive-reach.mjs [corolla,truck ...] [--dry]` | 1 to 2 min | works |
| Crashes, jams and people hit in traffic | `node tools/qa/drive-traffic.mjs [--seeds 1,2,3] [--minutes 10] [--snow] [--where]` | 25 s a run | works |
| Sangar | `npm run replay -- sangar` or one folder, `02_latif`. Latif's Roof: `sangar:play` creeps past the checkpoint to the police post, `:fight` the fight alone, `:loud` a player who runs and is caught, `:title` the entry in the title menu, `:saves` old and broken saves. Every other mission: `s08_dust`, `back-s08_dust`, `fail-s08_dust` (`tools/qa/folders.mjs`) | not measured | works with `BLIND=1` |
| Everything | `npm run replay` | about 12 min | too slow |
| Speed and slowest frames | `node tools/qa/feel.mjs [load walk dusk drive area fight]`, `--against docs/feel/baseline.json` to compare, `--profile` to name the functions behind slow frames | under 1 min a scene | no |
| Fights, 60 steps a second | `node tools/qa/fight.mjs [light kick hurt block parry fell ...]`: key to movement, blow to reaction, jumps of hands and feet; `--pics` for sheets of pictures | not measured | works, 1 to 2 min |
| Does anything show up that was not prepared while loading? | `node tools/qa/first.mjs [outdir] [--learn]`: visits town, valleys and lakes, takes pictures; `--learn` adds what it finds to `core/kinds.json` | 5 min | no |
| The hero's other movements, 60 steps a second | `node tools/qa/body.mjs [jump drop over onto climb lift sit bike eat ...]`: key to movement, jumps of hands and feet, feet under the ground or sliding; `--pics` for sheets of pictures | not measured | works, 1 to 3 min |
| Where climbing leads | `node tools/qa/walls.mjs [place or x,z ...]`: searches the ground around each named place with the game's own climbing; finds spots he cannot leave, roofs and yards only a climb reaches, and holes at the edge of the map | not measured | works, about 3 min for all places |
| Getting on a swan boat | `node tools/qa/swan.mjs`: getting on at the rental of Band-e Haibat, pedalling, stepping off, in numbers and pictures | not measured | works, about 2 min |
| Flying | `node tools/qa/fly.mjs [--plane 0\|1] [--url http://localhost:5199/]`: getting in, take-off, turns, stall, controller, mouse, landing, getting out, crash, edge of the map, in numbers and pictures | 2 min | works |
| Drawing recipes in one picture (keep under 90) | `node tools/qa/recipes.mjs <built game> [--walk] [--list]` | 1 to 2 min | no |
| How long each small place takes to build | `node tools/qa/places.mjs <built game>` | half a minute | no |
| Cost of each part of the picture | `node tools/qa/cost.mjs [bazaar grove cliffroad niche gholghola]` | 1 min | no |
| One picture | `node tools/qa/shot.mjs <out.png> "<query>" [seconds] [--eval "js"] [--size 1600x900]`, with `npm run dev` running | half a minute | works, slowly |
| Animals alone, without the game | `node tools/qa/animals.mjs <outdir> side,coats,flock,loads,fowl,wild,birds,steps_<kind>,rest_<kind>` | 10 s | works |
| The wolf alone, without the game | `node tools/qa/wolf.mjs <outdir> side,head,rest,walk,trot,run,down,howl,small,leap,look,mood,slope,far` | 20 s | works |
| The wolf in the game: follows, warns, scouts, tracks, lures, pulls down, runs off, comes back | `BLIND=1 FAST=4 LONG=15 node tools/qa/gorgak.mjs <outdir> [names of single parts]` | 8 min | works; his pace and feel not |
| Small things that move: cloth, leaves, smoke, steam, kites, insects, dust | `node tools/qa/motion.mjs <outdir> [cloth,awnings,leaves,channel,flies,midges,kites,ovens,grill,steam,feet,street]`, with `npm run dev` running | 20 to 60 s a scene | works, slowly |
| Herds, riders and dogs in the real game | `node tools/qa/herds.mjs <outdir> [graze,drive,rider,yard,chase]`, with `npm run dev` running | 1 min | works, slowly |

- Always: types, and the replay of every mission the change touches. Before a release: everything.
- Speed is measured alone: `feel.mjs` and `cost.mjs` hold `/tmp/bamyan-measuring`, and every other test browser waits while that file exists. A fanless computer gets slower as it warms up: compare two versions one right after the other, more than once.
- A visual change is proven only by a picture of the whole screen that somebody has looked at.
- Without a graphics chip (cloud machines) the game loads but draws about 1 picture a second. The bots then miss their time limits, so a mission that fails there proves nothing. With `BLIND=1` in front (`BLIND=1 npm run replay -- dust`) nothing is drawn and the game runs at its full 60 steps a second, there too: that proves the rules of a mission, never its looks, feel or speed. Two at a time need about 12 GB of memory. `SHOTS=1` draws single pictures on the way. `FAST=4` with it lets the clock of the page run faster: every game step stays 1/60 s, only the waiting gets shorter.
- Never more than 3 test browsers at once on one computer (`tools/qa/browser.mjs` keeps a queue). They also make the game stutter for somebody who is playing it on that computer.
- Bots play well, people do not: a mission needs time and room to spare beyond what the bot needs.
- Inside a command sandbox that blocks Chrome, the browser commands need permission to run outside it.

Query: `qa` (skip title), `only=a,b` / `off=a,b` (modules: ground nature heritage town valley player npcs vehicles audio ui missions), `t=16.5` (hour), `cam=x,y,z,tx,ty,tz` (y above ground), `quality=high`. `window.__game` is the Game.

## Places (x, z)
Big niche (-1004,-718), small niche (-215,-955), cliff line in `world.j.cliff`; road below the cliff z about -570..-670. Bazaar road (-46,-201) to (1274,-123) along z about -200..-290. West bridge (-267,-82), north bridge (663,-473). Gholghola hill polygon `world.j.gholghola`, summit (886,560), ticket office side is south-west (736,745), road to it from (107,71) via (502,199).

## Map data
`tools/geo/valley.py <raw/geo> <work> <public/data>` builds the valley tiles, then `valley_map.py <raw/geo> <work>` the picture for the map screen; `valley_check.py` tests the files. `valley_rock.py` holds what the 30 m heights cannot show: walls, gullies, rills and outcrops on the bare hills. Extra inputs (buildings of Overture, more of the open map, more Sentinel-2 squares) lie in the work folder `work/geo2`, not in git. The town:

`tools/geo/all3.sh <geo dir> [public/data]` builds the whole map in this order, each step from the same fixed inputs, so a second run gives the same files:
1. `height3.py`: heights (Copernicus DEM), gullies, terraces, river banks, far mountains and their colour. The cliff and Gholghola zones keep their older, finer heights.
2. `roads3.py`: roads, bridges, rivers, walls, areas and named places from the open map.
3. `buildings3.py`: houses from the open map, then Microsoft outlines where the map has none; outlines on ground that was green in summer 2020 are left out.
4. `cover3.py`: fields, crops and ground colour from Sentinel-2; then `plots4.py`: cuts the farmland into strips and oblongs, each with the crop the satellite saw there. `channels5.py` runs last: small channels from the mapped streams downhill along the plot borders (`channels` in `world.json`; worked out, not mapped).
5. `trees3.py`: trees where the 1 m canopy height map has them.
The inputs (`cop/`, `s2/`, `fixed/`, `build/osm`, `chm/`, about 800 MB) are not in git. They are in `raw/geo` on the computer where the game was made: `tools/geo/all3.sh raw/geo`.
The town then fits its shop rows and hand-built places (`world/town/places`) into that map: `fitHouses` in `world/town/layout.ts` decides what happens to a mapped house that touches one.

### The older steps, kept because `fixed/` came from them
`tools/geo` in this order: `build_world.py` (everything from the open data), then small tools that run once each and stop if already done: `add_buildings.py` (houses missing from the open map), `clear_fields.py`, `level_pitch.py`, `level_runway.py`, `deepen_rivers.py`, `grade_roads.py` (lumps out of the paved roads), `step_houses.py` (natural slope under houses, long houses on slopes split into steps), `clear_places.py` (no crops under the fuel stations), `plant_park.py` (lawns and trees of the park), `tree_belts.py` (poplar blocks and belts along plot edges, fewer loose trees). A new `build_world.py` run needs all of them again.

## Who draws what
- `world/valley` everything outside the 4 km square: tiles of 1 km that load ahead of the player (`docs/BIGGER_MAP.md`). `light.ts` shows the whole valley from the first picture on, `tile.ts` ground, roads and water of a loaded tile, `village.ts` its houses, `boards.ts` the name boards, `plots.ts` its houses as plots for the animals beside them.
- The graphics chip keeps every number that a shader hands from the points to the dots, for each point of each piece and for several pictures at once. So hand on as few as possible: work out place, distance and haze for each dot, share one place on the picture between colour, relief and roughness, and give a value that is equal for a whole piece as `flat`. `core/engine.ts` tells the chip to take `flat` numbers from the first corner of a triangle (`WEBGL_provoking_vertex`); without that a Mac writes a new list of corners for every piece of every such draw.
- `core/press.ts` packs colour pictures to a quarter of their size (BC7) when they arrive on the graphics chip. Leaves, glass, reliefs, drawn boards and pictures under 512 px or with sides that are not a power of two stay whole. A test picture goes through first; if it comes back wrong, all stay whole.
- `core/spare.ts` gives memory back: 20 s after a picture has reached the graphics chip, the full-size original leaves the page and a 256 px copy takes its place. Under the loading screen they are shrunk at once (`rush`). Who hands a picture to the chip has to `note` it. So never read or draw from `texture.image` later, and set `needsUpdate` only on a texture that you fill yourself. After a lost graphics context the page must be loaded again.
- `world/amir` the lakes of Band-e Amir, a second place reached by a road trip (`docs/BAND_E_AMIR.md`). `g.world.atLakes` tells which place is shown.
- `core/lost.ts` a lost graphics chip: it saves, says so, loads the page again and leads back to the same spot (`tools/qa/lost.mjs`).
- Lists for town and valleys together: `g.world.roads`, `nodes`, `rivers`, `bridges`, `places`. The lists in `g.world.j` are those of the town alone. `g.world.known(x, z)` tells whether the ground is there in full detail; `heightAt` always answers. `g.world.end` (`world/end.ts`) knows where the map ends: `room(x, z)` metres to the line that holds the player, `near(x, z)` the nearest spot he can reach. Events `valley:enter` and `valley:leave` tell when a tile appears and goes. `window.__valley.busy` is 0 when all tiles near the camera are there. `tools/qa/valley.mjs` visits every tile and looks for holes and steps in the ground.
- `world/ground.ts` roads and rivers, `world/nature.ts` plants and stones, `world/harvest.ts` sheaves and straw stacks seen from afar, `world/trees.ts` trees, `world/air.ts` smoke, dust, doves and raptors (smoke stands on `g.world.flues` and, at the hours people cook, on the yard ovens of `g.world.fires`, both filled by the town), `world/loose.ts` leaves in the air, on the ground and on the channels, scraps, butterflies, midges and kites: one mesh, one material, moved on the graphics chip. It also keeps `g.world.stirring`, the moving things a person near could hear.
- Cloth moves by `blow` in `town/material.ts`. A maker says how loose a point is with `m.slack` (see `town/mb.ts`); only the CLOTH layer moves, and it uses the wind of the trees.
- `world/animals`: `index.ts` flocks, yards, donkey trains and riders; `crowd.ts` draws them; `clips.ts` their movements; `chase.ts` horns and dogs that run beside cars; `loads.ts` what donkeys carry; `wild.ts` fox, pikas and ibex, placed by the shape of the land; `small.ts` where small birds live and what they do, `birds.ts` their one body with a table of plumages (a new kind is a new row, no new material). Bodies and coats come from `python3 tools/props/beasts.py sheep goat donkey cow dog horse cat fox pika ibex`. Pictures in the game: `node tools/qa/herds.mjs <outdir> graze,drive,day,rider,yard,hens,oxen,stroke,wild,birds,cliff,winter,night` beside a dev server on port 5199.
- `world/animals/wolf.ts`: Gorgak has a body of his own, not one of the crowd: 38 joints, 52,000 triangles of hair near by and 8,800 further off, no baked movements. Hair is drawn with soft edges, so `wolf.py` writes the lower strips first and those that lie over them after. Each paw is put down in the world and stays there; the trunk, neck and tail follow from pace, slope and turning. `go()` moves him, `rest` says how he sits or lies, `do()` starts a howl or a bite, `ground` is the one place that gives him his height. `tools/props/wolf.py` makes `wolf.bin` and its pictures from the free model.
- `vehicles/parked.ts` rows of parked cars: copies far away, real cars within about 27 m. `g.vehicles.parkedAt(x, z, pad)` tells whether a spot is taken; `g.vehicles.keepClear(x, z, r)` keeps a circle free of them for good.
- `vehicles/beam.ts` the dipped beam of the player's headlights. `vehicles/cabin.ts` hands on the wheel, gauges, how people lean. `vehicles/fuel.ts` the tank and the fuel stations (anchors `pump_0`, `pump_1` ...).
- `vehicles/links.ts` arms and springs that go along with the wheels (`link_*` parts of a model, made by `tools/props/v_buggy.py`): one drawing for each form, at rest baked into the far versions.
- `world/sky.ts` sky, clouds, cloud shadows and the colour of the haze; `core/engine.ts` exposure and post effects. After sunset `glow` in `sky.ts` lights the sky, haze and ground until the moon takes over. `gNight` is for lamps: it rises from sunset, earlier than `sky.night`.
- `game/life` the activities (J opens the journal). Each has a test player: `node tools/qa/missions.mjs life-<name>` (food, football, donkey, porter, minivan, quiet, views, street, herd, kite, farm, wheat, water, bakery, own, trade, shops, fare, yard, again); the missions run with `story` or one mission id.
- `tools/qa/bugs.mjs` plays every fault that was found once more (`npm run replay -- bugs:play bugs:leave bugs:more bugs:lakes bugs:saves bugs:title`). A new fix adds its test there.
- `game/own` what the hero owns, kept in the save under `own`: `list.ts` all goods and prices (the game's own, scaled to its wages; only the bag prices follow real ones, sources in `market.ts`), `clothes.ts` the shop and the chest, `wheels.ts` own vehicles, the seller and the workshop, `home.ts` the house. `actors/outfits.ts` puts the hero's head on the clothes of the other characters; `hero.wear(...)` swaps them. `market.ts` prices of the bag trade by season, place, day and the player's own trade, `trade.ts` the four traders, `yard.ts` cellar, hens and travellers at the house. `own.clock` counts played days: offers and prices hang on it; eggs and rent come with played minutes, not with sleep. `Act.news` puts today's offer into the journal. Goods, extras and wear act on the vehicle itself: `wheels.fit` sets `Car.carry(kg, springs)`, `bar` (knocks at the nose) and `chains`; `dents` and `mud` go into the save. The travellers' bed stands in the store room of the house. `world.glow` holds a lamp up while clothes are tried on. Own vehicles have the ids `own-1`…, are real only within 260 m, and are taken off the street while a mission runs.

## Anchors (`g.world.setAnchor`, set in `init`; read with `g.world.anchor(name, fallbackX, fallbackZ)`)
- heritage: big_base, big_stairs (entry at the foot), big_head (gallery above the head), dig_site, evidence_1..3, projector, crowd_centre, small_base, ghol_parking, ghol_gate, ghol_yard, ghol_top, ghol_guard_1..6, relic_spot, kakrak (before the empty niche of Kakrak; only while its tile is loaded)
- town: home, home_bike, teahouse_door, tea_seat_player, tea_seat_uncle, depot, potato_field, sack_1..6, hilux_spot, police_post, garage, walk<plan>_<x>_<z> (doorstep of a walk-in house) and the same with _living, _kitchen, _store

## Story
Hero: Jan Mohsen, about 25, driver. Kaka Qurban: his uncle, tea-house owner and potato grower. Ustad Zahra: archaeologist. Basir: 12, cave-side boy who sees everything. The Broker (Dalal): buys looted pieces.
1. **Green Tea**: morning, home near the cliff road. Walk, take the motorbike, ride to the tea house, tea with Kaka Qurban. Teaches walking, camera, interacting, driving.
2. **Potatoes**: load potato sacks on the Hilux, drive them to the bazaar depot in time; hard knocks lose sacks.
3. **The Empty Niche**: Zahra at the big niche. Climb the stairs inside the cliff to the gallery above the head, find the fresh dig, photograph three pieces of evidence. The looters arrive, take the relic, run.
4. **Dust**: chase their pickup east along the cliff road, over the north bridge, through the bazaar, to Gholghola. Ram it or keep up.
5. **City of Screams**: up the ruins at sunset. Sneak or fight through the crew, beat Dalal, take the relic back.
6. **The Light of Salsal**: drive the relic home at dusk with their cars behind you. The village gathers at the niche, lamps, dambura; Salsal returns as light. Credits, then free roam.
Free roam: tea, taxi-style rides, 12 hidden pottery sherds, police heat for bad driving and brawls.

## Sangar (the second story)
A story of its own beside the first one, with its own entry in the title menu and its own save (`bamyan.sangar`); it never touches `bamyan.save`. Four friends, Gorg-e Khakestari (the Grey Wolf), led by Jan Mohsen, against the Dark Army, an invented armed movement that has taken the country. Everything about it is in `game/sangar`; a mission that has `tale: 'sangar'` belongs to it.
- `missions/<nn>_<name>/` one folder per mission with its texts, sounds and robot, found by itself; `missions/README.md` says how to write one. `02_latif` is Latif's Roof, eight steps, each with a `back` that sets the night up again.
- `words.ts` every name (story, team, enemy, friend). A name that changes is changed there and nowhere else. After new Dari: `node tools/qa/dari.mjs --write`, which lists all texts of Sangar in `docs/dari_to_check.md`.
- `index.ts` finds the missions, checks their fields and holds the story (`Tale`: what is passed, open and next). `save.ts` the saved game: passed missions, team, wolf, city, towns, and the checkpoint with what was done on the way, so dark searchlights and men who are down stay so. Older saves are mended when they load; what a build does not know stays in them. `info.ts` the fields of a mission, `keys.ts` shared rows of the key help.
- `night.ts` holds one night together: noises, searchlights, guards, sandbags and the barrier, the fight, the gun truck, what the friend on the roof sees and says. `noise.ts` how far the hero is heard and what covers his steps: a source has a round and spans in which it sounds.
- `lights.ts` the searchlights on the pickups. The beam swings; standing in it he is found in about a second, crouching and still only after five, behind anything solid never. Found once, two men come to look; found again within 22 s starts the clock of the gun truck. Pulling the battery cable behind the pickup, or a bullet in the glass, puts it out.
- `guards.ts` the men: they walk rounds, look, hunt, fight from shelter, two shoot at a time; one who is stuck behind the houses in the fight comes round by a door (`Squad.wayRound`). `rifle.ts` the hero's rifle, `hold.ts` hands on a gun and things worn on the back or breast, `guntruck.ts` the truck and the gas bottle, `orders.ts` arm signs and the stone, `glow.ts` all rings, fields, beams and streaks in one draw, `hud.ts` what stands on the screen, `props.ts` its things, made in code from the shared materials.
- `game/team/wolf.ts` Gorgak's mind. A mission calls `joinWolf(m, place, { foes })`; by himself he follows, rests and warns, and each order (`scout`, `track`, `lure`, `seize`, `stay`, `goTo`, `heel`) is a promise. An order is a generator: one `yield` is one picture. Behind walls he takes the hero's footsteps, then `Nav`. Hurt (`hurt()`) he runs off, and comes back where nobody looks.
- `player.gun` switches fists to a gun; `person.foe`, `person.aboard` and `NpcSpawn.look` are for its enemies and friends; `world.blackout` puts out every lamp.

## Daily lives (free roam)
`sky.time` is the only clock: 24 hours take 48 minutes. In a mission every shop stands open and nobody follows a day.
- `world/town/hours.ts`: when each shop opens and closes, from its trade. `world/town/fronts.ts`: shutters and night covers of every shop (two draws), solid only near the player. The clothes shop is left out; it belongs to `game/wardrobe`.
- `world/town/street/goes.ts` (worker) numbers the stalls, `world/town/stalls.ts` takes them away at night when nobody looks; row 1 of the `takenIn` texture hides them, `physics.away` takes their boxes and those of folded door leaves out. The man at a stall is a `Soul` with `stall` and a key of his own.
- `actors/folk.ts`: keepers. A keeper is always the same man for the same shop. Plans are lists of steps (`Step`): come along the street or out of a house, roll the shutter up, uncover the goods, eat at noon, lock up, go home. A shutter that jams or a dropped load gives the player a chance to help.
- `actors/doors.ts`: house doors near the player that open for people going home. `actors/meals.ts`: small groups round a cloth at noon.
- `actors/day.ts`: who is born when, greetings, and what people remember of the player: `mem` (-4 to 6) and `deeds` (what it was), kept in the save as `faces` and `deeds`. Small grudges fade overnight; at -3 a keeper shuts before the player.
- Checks: `npm run replay -- life-folk`, `life-folk-home`, `life-folk-deeds`, `life-folk-break`, `life-folk-stalls`, `life-folk-year`, `life-folk-guests`, `life-street`.

## Rooms one can walk into
- `world/town/yards/rooms.ts` (homes), `world/town/rooms/tearoom.ts` (tea houses), `world/town/sites_build.ts` (bakery, grocer, tinsmith, guest house) and `world/town/rooms/trades.ts` (bazaar shops) build them; furniture is in `rooms/furn.ts`.
- Daylight: `rooms/daylight.ts` works out for every vertex how much sky the windows and the door show it. It is baked into the mesh (`MB.day`) and the town material adds it by day; no lamp is needed for it.
- `rooms/halls.ts` tells the game about every room (`world.halls`: size, door, fire) and the places of people in it (`world.seats`). Change a room's furniture and its places together.
- `world/town/leaves.ts`: front doors that swing open (`world.leaves`). `near(x, z)` says where a hand pushes.
- `audio/mixer.ts`: `play('gun_auto', { pos })` once per shot (or any `gun_`, `bullet_`, `blast` name in `sounds.ts`): near, far, delay and echo happen inside. Call `g.audio.prepare?.('guns')` before a fight; those files are not loaded otherwise. `tools/audio/layers.py` builds the layered sounds, `fetch_real.py` fetches their recordings.
- `audio/radio.ts`: stations that go on whether anyone listens or not, heard from the car (N) and from small sets in the bazaar; files are streamed. A recording is one line in `docs/credits/radio.json`, its credit and its place on the air at once: `node tools/audio/radio_add.mjs` converts the file and writes the line, `--check` tests them all. A station without recordings is not on the dial.
- `actors/indoors.ts`: who sits, cooks or works in which room at which hour, and `world.roomSound`, the room the player is in (for sound and camera). One cushion in each room stays free for the player: `game/life/guest.ts`.
- For people who come in from the street: `indoors.free(group)` reserves an empty place, `take(place, soul)` starts the pose there, `leave(place)` ends it.
- `layout.ts` `walkIns()` chooses the homes, `House.walk` is the plan (4 the hero's home, 5 one room for everything, 6 well-off). `rooms/means.ts` holds what tells them apart. At night the family sleeps under quilts (`way: 'sleep'`).
- `rooms/back.ts` and `rooms/back_draw.ts`: rooms behind the shops of the bazaar (looms, sewing, tin workshop, store), groups `back_*`. `rooms/wear.ts` puts grime, fallen plaster and wires on walls.
- `npm run replay -- life-rooms` walks into every home and every back room.

## Shared machine queue (required)
The machine also runs the owner's own work. Every QA browser must come from `import { launch } from './browser.mjs'` (tools/qa); close it in `finally`. Every heavy job (Blender, long Python, ffmpeg batches) runs as `node tools/qa/heavy.mjs <command> args`. Never start parallel copies of a job; stop your own leftovers before starting a new run, and never touch processes you did not start.

## Planes
`src/planes`: two planes stand on the apron of the airport, a small one with four seats and a passenger plane with two engines. `g.interact` offers "Get in" beside the pilot's door.
- Space of a plane: x left, y up, z nose, metres, y = 0 under the wheels. Yaw is `atan2(x, z)`, more is to the left. A new plane is a file from `tools/props/planes.py`, a `Kind` in `flight.ts` (weight, wing, power, wheels) and a `Type` in `index.ts` (seat, door, solid parts).
- `flight.ts` moves it, 120 steps a second, with true weight, lift, drag, thrust, wind and wheels. The pilot asks for a bank and a climb, or for a direction (`aim`, the mouse), and the plane answers as fast as the air over its tail allows. Pulled too slow it stalls and drops its nose. Close to the ground it settles softly, which is kinder than the real thing.
- `terrain.ts` draws the far sides of the mountains (`farBack`) only while the camera is more than 45 m above the ground: nobody on foot sees them.
- `body.ts` moves the parts one sees, `air.ts` tells wind, ground and what is in the way, `dials.ts` speed, height and power on the screen, `sound.ts` engine, wind and stall horn.
- `index.ts`: `Pilot` gets him in and out, reads keys, mouse and controller, holds the three cameras (V). He is carried with `P.aboard` and posed with `P.pose`, like on the swan boats. A mission that starts takes him out.
- A crash (harder than 6.2 m/s, a wing or something solid) makes the screen dark; he stands at the airport again, unhurt, and so does the plane. More than 1,100 m past the last tile the plane turns back by itself. People run from a plane on the ground, and it stops for them.
- Tiles keep up at 350 km/h: more than 1.3 km of finished ground around the plane, measured in the cloud with the files on the same computer.

## The week in the bazaar
All of it is in the table `DAYS` at the top of `actors/week.ts`; change a number there and shops, stalls, crowd and school follow.
- **Known:** Friday is the day off in Afghanistan, and schools are shut on it.
- **Assumed, no source for Bamyan found:** Thursday afternoon is the fullest time (a quarter more people, shops open half an hour longer); 60 % of the shops stay shut on Friday while bakers, butchers, tea houses, pharmacies and food stalls open; the others open 1.4 hours later and shut earlier; how empty Friday is around noon.
- **Assumed:** the exact weeks of the winter break and of the potato harvest (`school`, `digging`).
- **Open question:** does Bamyan have a weekly market day, and which day is it? None is built. To add one, give that day its own line in `DAYS`.

## From the street to a cushion
`actors/guests.ts` walks people between the street and their places in the tea houses and the bakery; `actors/indoors.ts` says who sits where and at which hour (`free`, `take`, `leave`, `release`). Only trips the player could see are walked; all other places fill and empty unseen.
