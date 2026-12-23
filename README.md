# BAMYAN: The Light of Salsal

Third-person open-world game for desktop browsers, set in Bamyan, Afghanistan, on real map data.

## Play

```
npm install
npm run dev
```

Open http://localhost:5199 in Chrome. If it runs slowly, lower the quality in Settings.

## Controls

| Key | On foot | Driving |
|---|---|---|
| W A S D | Move | Drive and steer |
| Mouse | Look | Look |
| Shift | Sprint | |
| Space | Jump | Handbrake |
| E | Talk, take, use | |
| F | Enter vehicle | Get out |
| Left / right click | Light / heavy punch | |
| Q | Block, dodge | |
| C | Crouch | |
| R | | Get a stuck vehicle back on the road |
| H | | Horn |
| V | Change the view | Change the view |
| P | Raise or lower the photo camera | |
| X | | Look back |
| T | | Taxi work, in any car |
| Enter | Next line of dialogue | |
| M / Esc | Map / pause | Map / pause |
| J | Journal: things to do, and where | |
| B | Bag: eat and drink what you carry | |
| Z | Sit down anywhere | |

Gamepad support is written but has not been tested with a real gamepad.

## Layout

- `src/core`: engine, physics, input, shared contract (`types.ts`)
- `src/world`: terrain, sky, roads, river, plants, `heritage` (cliff, niches, Gholghola), `town`
- `src/actors`, `src/vehicles`, `src/game` (missions; `life` holds the activities), `src/ui`, `src/audio`
- `tools/geo`: builds `public/data` from OpenStreetMap, elevation and satellite data
- `tools/qa`: screenshot and playthrough scripts
- `docs`: architecture, research, asset credits

## Credits

Map data © OpenStreetMap contributors (ODbL). Some building outlines: Microsoft Global ML Building Footprints (ODbL). Imagery: Sentinel-2 cloudless 2016 by EOX (CC BY 4.0, contains modified Copernicus Sentinel data). Elevation: Terrain Tiles on AWS (Mapzen/Tilezen). Models, textures and sounds: `docs/credits`.
