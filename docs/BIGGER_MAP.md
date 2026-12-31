# Bigger map: the valleys, loaded while you drive

The 4 x 4 km around the town stays exactly as it is: all missions depend on it. The valleys around it are **tiles** of 1 x 1 km that load when you come near and go away behind you.

- Built by `tools/geo/valley.py` from the raw data into `public/data/valley/`.
- Shown by `src/world/valley/`. Everything there is new code; the old modules only get small hooks.

## Tiles

Tile `(i, k)` covers `x0 = -2048 + 1024 i … x0 + 1024`, `z0 = -2048 + 1024 k … z0 + 1024` (metres, x east, z south). The town is tiles 0–3 in both directions and is not in the list. `valley.json` lists the 131 tiles. 69 of them are the places people come for (`work/geo2/tiles.json`): Foladi, the villages south of the town, Kakrak, and the Bamyan valley east to Shahr-e Zohak. The other 62 are their neighbours, added by `ring()` in `valley_lib.py`: the same real ground, there so that nobody sees the map end.

**The end of the map.** The game holds the player 350 m before the last tile ends, at the lakes 150 m because the road to Bamyan leaves the map there (`src/world/end.ts`): he is braked, not stopped by a wall. Names of places beyond that line are left out of `valley.json`, and routes stay on this side where they can.

**Grid of a tile:** 577 x 577 samples, 2 m apart. Sample `(a, b)` is at `x0 - 64 + 2a`, `z0 - 64 + 2b`; so 64 m of the neighbours lie around every tile. All pictures of a tile use this grid. Samples are written row by row (z), x fastest.

- Where two tiles or a tile and the town share a sample, the values are the same (heights to the centimetre). In the margin that lies in the town, the values are those of the town.
- Next to the town the tile starts at the exact height of `height.bin` and blends to its own height within about 120 m.
- Heights are in metres above 2490 m, less the curve of the earth as in the far ground (`d² · 0.87 / (2 · 6371000)`, d from the middle of the town, counted from the edge of the town on so that the edge fits).

**Outer edge.** Where a tile side touches neither a tile nor the town, the ground there must fit the far ground (`farMesh` in `terrain.ts`). Its lines are, on both axes and mirrored to the minus side: `0…2048` every 128 m, `2048…7168` every 1024/11 m, `7168…16384` every 1024/6 m, `16384…40960` every 24576/154 m. Its height at a crossing is `y = f + (h(c) - f(c)) · exp(-|p - c| / 420)`: f = `far_height.bin` (bilinear), c = the nearest point of the town square, h = the town's height. On the outer side of a tile the height is the straight line between these crossings; it blends to the real ground within about 150 m inwards.

## Files in `public/data/valley/`

### `valley.json`

| key | content |
| --- | --- |
| `tiles` | `[i, k, base, lo, hi]`: base = whole metres added to the heights, lo and hi = lowest and highest metre |
| `nodes` | road nodes `[x, y, z]`. Their numbers go on after those of `world.json`: node `n` of this list is number `world.nodes.length + n` |
| `roads` | same fields as in `world.json`; `a`, `b` are these numbers. A road that goes on from the town uses the town's node at the edge (within 4 m) and starts at that very point and height |
| `rivers`, `bridges`, `points`, `walls` | same fields as in `world.json`; a bridge may have `cut`: metres without railing at its four corners, where another road meets it |
| `places` | `{ n, d, x, z, t, src }`: name, name in Dari, spot, tags, and where the name comes from (`osm:node/123`) |
| `tracks` | the hidden race track, `tools/geo/race_track.py`: like a road, class `raceway`, last point = first point. `way`: the way there from the highway, x and z every 2 m. Not in `roads`: no traffic, no walkers, no way is found over it and the map does not draw it |

### `<i>_<k>.bin`

One stream, packed with zlib (`zlib.compress`, read with `DecompressionStream('deflate')`):

1. `u32` 0x31545642 (`BVT1`), `u32` length of the JSON, the JSON (UTF-8, filled up with spaces to a multiple of 4).
2. Heights, two planes of 577² bytes: low bytes, then high bytes of `r = (h - left - up + upleft) mod 65536`, with `h` in centimetres above `base`; samples outside the grid count as 0.
3. Nine planes of 577² bytes: field, road, wet (red, green, blue of `splat_a.png`), crop, edge, urban (`splat_b.png`), plot kind, plot direction, plot random number (`findPlots` in `terrain.ts`, worked out over all tiles at once so that a plot never changes at the edge of a tile).
4. Trees: planes x `u16`, z `u16` (1/32 m from x0, z0), kind `u8` (0 poplar, 1 willow, 2 fruit, 3 low growth at the foot of the stands), scale `u8` (1/100), rotation `u8` (1/256 turn). Low growth has no trunk to bump into and does not count as wood.
5. The colour picture (`macro.jpg` for this grid) as WebP, 577 x 577.

JSON: `{ i, k, base, trees: n, webp: length, own: Building[], near: Building[] }`. Buildings have the fields of `buildings.json`. `own` have their middle in the tile; `near` reach into the 64 m around it and are only there so that walls and poles keep clear of them.

### `light.bin`

The whole valley in one small file, shown wherever a tile is not loaded. zlib of `u32` JSON length, the JSON `{ tiles: [{ i, k, houses: n, trees: m }] }`, then for each tile: 33 x 33 heights `u16` (32 m apart, centimetres above `base`), houses `n` x 7 `i16` (x, z in 1/16 m from the middle of the tile, half length and half width in 1/16 m, turn in 1/10000 turn, ground and height in 1/16 m, ground above `base`; where the head of the tile says `"roof": 1`, an eighth number holds the colour of the roof, 5 bits each of red, green and blue), and all trees of the tile in the order of its own file, as planes: x `u16`, z `u16` (1/32 m from x0, z0), y `i16` (1/16 m above `base`), kind, scale, rotation `u8` as there. The far trees are always drawn from this file, so nothing changes when a tile is loaded.

## In the game

- `world.ts`: `heightAt`, `fieldAt`, `roadAt` and the others look into the loaded tile outside the town square, and into the light layer where no tile is loaded.
- A worker unpacks a tile and builds its ground; a second one plans its houses with the same code as the town (`town/layout.ts`) and builds their meshes. The main thread only hands finished arrays to the graphics card, a little in each frame.
- A tile is asked for within 1400 m of the camera, or 12 s before it gets that near, and dropped beyond 1800 m. Its ground pictures (about 10 MB) serve the next tile. 20 s after the last new tile the graphics chip forgets the spare ones: four stay while tiles are loaded, one in the town (`tidy` in `tile.ts`).
- The worker also places the sheaves and straw stacks of the cut fields (`world/sheaves.ts`, the same rule as in the town); `harvest.ts` draws them.
- Tiles are asked for by where the player will be in some seconds, so a fast car finds them ready.

## The bus station

The mapped bus station of the town (OpenStreetMap, `bus_station`) is the place where long drives are saved: at its big board (`world/amir/board.ts`) E opens a list (`choice.ts`), and a minivan takes him to the ski hill, Band-e Amir, Shahr-e Zuhak, the Foladi Valley, Du Abi, the Kakrak caves, the airport, Shahr-e Gholghola or Kabul. A driver takes his own car along. A minivan and a sign at each place bring him back.

- The list is `RIDES` in `world/amir/rides.ts`: name, km, hours on the clock, the line of the list, and where the minivan stands. A new line there is all a new place needs: gate, minivan, sign, board and map follow.
- km are measured along the roads of the map from the station; 75 and 15 km are what is told of Band-e Amir and Shahr-e Zuhak. That the minivans stand exactly there is a guess.
- Card and rules (not during a mission, a job, or while somebody is after him) are those of the road trip to Band-e Amir (`trip.ts`). Only that one shows and hides a land; for the others the picture stays dark until tiles and houses are there.
- The hidden track is not on the list and nothing says a word about it.
- The shelter is `busshelter` in `world/town/places/kit.ts`.
- Kabul is another city (`Ride.city`): the list hands it to `game/journey` (docs/ARCHITECTURE.md, Cities). Its 200 km and nine hours are what travel guides tell ([distance](https://travel2unlimited.com/afghanistan-road-from-kabul-to-bamyan), [hours](https://en.wikivoyage.org/wiki/Bamiyan)); the road over the Hajigak begins at Kote Sangi ([route](https://en.wikipedia.org/wiki/Hajigak_Pass)). That the minivans stop just before that crossing is a guess.
- Test: `node tools/qa/trip.mjs station` (or `station ski,red`), and `node tools/qa/journey.mjs foot`, `car` or `hurt` for Kabul.

## The mountains around it

`far_height.bin` holds the measured heights. The game makes them taller while it loads (`src/world/range.ts`): 32 % of all that stands above 200 m is added, from 400 m outside the tiles on, in full from 4.2 km on. The crest behind the cliff rises from 1,660 to about 2,120 m over the town (8 to 10 degrees above the bazaar), Koh-e Baba from 2,510 to 3,250 m. Town, tiles, roads and the edges of the tiles keep their ground.

- `tools/geo/far_marks.py <public/data>` marks what can be seen of the taller mountains. Run it after `height3.py` and `valley.py`; it has the same numbers as `range.ts`.
- `tools/geo/race_track.py <public/data>` levels the ground of the race track around the mountain north of the Red City, once, after `valley.py`. Its line is `race_track.json`; for another line take the tiles, `light.bin` and `valley.json` from before it first. It stops when a yard wall of the map is in the way. `world/racetrack.ts` answers where on it a spot is (`world.tracks`).
- What is seen between 4.2 and 30 km is drawn every 40 to 50 m (80 m beyond 17 km), but only along the lines they make against the sky and each other (`crests` in `range.ts`), and only where a bump is over 0.0024 rad seen from the town (`BUMP` and `need` in `terrain.ts`). Everywhere else the picture of the slopes gives the shape. Keep the count low: 45,000 more triangles in view made the Mac miss single pictures on the plateau, although the mean cost was the same. The camera draws as far as 60 km: ridges south of the town stand 26 to 42 km away.
- `range.avif`: the range behind the cliff (upper half) and Koh-e Baba (lower half) from Sentinel-2 pictures of 2020 (`tools/geo/range_detail.py`). Red is light and shade of the crags on 18 October, green is how long the snow lies (31 May, 15 June, 5 July). `RANGE` in `terrain.ts` holds the same two boxes.
- Past 4 km the air of a clear day thickens more slowly on these mountains (`AIR` in `core/engine.ts`); in rain, fog and dust it is as thick as elsewhere.
