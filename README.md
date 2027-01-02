# Wild East

Third-person open-world game for desktop browsers, set in Bamyan, Afghanistan, on real map data.

## Play

```
npm install
npm run play
```

Open http://localhost:5199 in Chrome. If it runs slowly, lower the quality in Settings. Needs Node 22 or newer.

For development, `npm run dev` serves the source on the same address. How to check a change: `docs/ARCHITECTURE.md`.

## Controls

| Key | On foot | Driving |
|---|---|---|
| W A S D | Move | Drive and steer |
| Mouse | Look | Look |
| Shift | Sprint | |
| Space | Jump | Handbrake |
| E | Talk, take, use, knock at a door | |
| F | Enter vehicle. In Salsal with a gun in his hands: kick a man right in front of you | Get out |
| Left / right click | Light / heavy punch | |
| Q | Block, dodge | |
| C | Crouch | |
| R | | Get a stuck vehicle back on the road |
| H | | Horn |
| N | | Radio: on, next station, off |
| V | Change the view | Change the view |
| P | Raise or lower the photo camera | |
| X | | Look back |
| T | | Taxi work, in any car |
| Enter | Next line of dialogue | |
| M / Esc | Map / pause | Map / pause |
| J | Journal: things to do, and where; call your friend Sohrab | |
| G | Guide book of real places | |
| B | Bag: eat and drink what you carry | |
| Z | Sit down anywhere | Next song of your own music |

In the lakes of Band-e Amir: walk in from the shore and he swims. Shift swims faster, Space climbs out over an edge. In the cold months nobody goes in.

Skiing: the man at the hut behind the airport, above Khawal, lends skis for three runs and sells better ones (W and S choose, E takes). A and D turn, W pushes off and then crouches for speed, S brakes, Space jumps. On the long run E takes hold of the rope lift. R races three others through the gates for prize money, T goes up again at once, X gives the skis back. When no snow lies, you ski on a winter day.

On a horse: W A S D ride, Shift canter and then gallop, Alt walk or trot, Space jump, E or F get off. On foot, F or E beside his left side gets on, and H whistles for the horse you rode last. With a controller: left stick (a little for a walk), L3 canter and gallop, A jump, Y get off, RB whistle.

In Salsal (its own entry in the title menu) the mouse aims and shoots once he carries the rifle: right click to aim, left click to shoot, R to load (R again right as the magazine clicks in, on the mark: ready sooner, and the first shots are steadier), the mouse wheel to change the gun. While aiming, V changes between shoulder and sights, and Q the shoulder. 1 and 2 are arm signs (noise, dark), hold 3 to throw a stone, or a hand grenade where he has some.

Every key can be changed under Controls, Your own keys. Your pictures (P) stay in the album in this browser, the last 60 of them.

A PS5 or Xbox controller works too; the Controls page in the menu shows the buttons. Tested with a simulated controller, not yet with a real one.

## Layout

- `src/core`: engine, physics, input, shared contract (`types.ts`)
- `src/world`: terrain, sky, roads, river, plants, `heritage` (cliff, niches, Gholghola), `town`
- `src/actors`, `src/vehicles`, `src/game` (missions; `life` holds the activities), `src/ui`, `src/audio`. Ask `Input` for standard keys (`KeyE`), never for `e.code`: `src/core/keymap.ts` knows the player's own keys, and `keyed()` in `src/ui/keys.ts` draws them in a hint
- `tools/geo`: builds `public/data` from OpenStreetMap, elevation and satellite data (`all3.sh` runs all steps)
- `tools/qa`: screenshot and playthrough scripts (`npm run replay` plays everything again)
- With `npm run dev` on port 5199, `node tools/qa/careless.mjs s01_night [runs] [--seed 3] [--step 4] [--steps]`: a robot that plays a mission with the mistakes of a hurried player. FAIL: he gets stuck or a step has no end; NOTE: something drags or looks odd; PASS: nothing found. On GitHub: `careless:s01_night`, `careless:s01_night.3` (step 3 alone, counted from 0), `.steps` (every checkpoint alone), `.seed7` (one run); a dot, never a slash
- `tools/characters`, `tools/props`, `tools/audio`: how the models and sounds were made (Blender, Python); their work files go to `work/`
- `docs`: architecture, research, asset credits, Dari texts to check

## Credits

Map data © OpenStreetMap contributors (ODbL). Some building outlines: Microsoft Global ML Building Footprints (ODbL). Elevation: Copernicus DEM GLO-30 (© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA); parts of the cliff from Terrain Tiles on AWS (Mapzen/Tilezen). Imagery: Copernicus Sentinel-2 data 2019-2020, and Sentinel-2 cloudless 2016 by EOX (CC BY 4.0, contains modified Copernicus Sentinel data). Trees: global canopy height map by Meta and World Resources Institute (CC BY 4.0). Models, textures and sounds: `docs/credits`.
