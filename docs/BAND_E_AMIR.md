# Band-e Amir

The blue lakes are the second place of the game. The way there is a road trip: from the road to Yakawlang at the west end of the town, or from the bus station (docs/BIGGER_MAP.md), by car or in a minivan, about 75 km. A card covers the drive while the lakes load.

## What is real

| What | Source |
|---|---|
| Five lakes, dams, streams, roads, houses, yurts, view points, minivan stop, boat rental | OpenStreetMap (ODbL). Lakes: ways 101201532 Zulfiqar, 1446876871 Pudina, 1446876870 Panir, 101201528 Haibat, 101201530 Ghulaman; 1446876880 Qanbar is wet ground |
| Heights | Copernicus DEM GLO-30, made finer with the Sentinel-2 pictures |
| Colours of ground and fields | Sentinel-2 L2A, 23 July, 18 September and 21 October 2020 |
| Trees | Canopy height map of Meta and WRI (CC BY 4.0) |
| Names and their order | Encyclopaedia Iranica, "Band-e Amir"; Wikipedia, "Band-e Amir National Park" |
| 75 km, frozen lakes in winter, first national park (2009) | Wikipedia, the same page |
| Largest lake 28 m deep, water mills, dams built up by plants | Encyclopaedia Iranica |
| Swan pedal boats | Euronews, 8 October 2021 |

| Table mountains and slopes up to 5 km off | Copernicus DEM GLO-30 and Sentinel-2 L2A, made finer to 8 m (`tools/geo/amir_ring.py`) |
| Night sky | Milky Way panorama of ESO/S. Brunier (CC BY 4.0, `docs/credits/v3_stars.json`), turned to the place and the hour |
| Old building on the north shore | Outline of OpenStreetMap way 827681929; front, terrace and flagstones follow photos of 2019 to 2024. It has no dome and no minaret |

Photos of Wikimedia Commons (category Band-e Amir National Park) were used to look at only. None is in the game.

## What is a guess

- Depth between the shore and the middle: only the greatest depth is known.
- Height profile of the dams, the number of their waterfalls and the willow bushes on them, which stand in belts with gaps to walk through. They follow photos of the Haibat dam.
- Four thin runs of water between the mapped falls of the Haibat dam (`THIN` in `dam.ts`).
- The upright walls with their buttresses, the straight rills and pale chutes on the slopes, and the tongues of rust: the 30 m heights only show steep ramps and plain slopes there (`tools/geo/amir_shape.py`). Which slopes are steep enough for a wall comes from the heights.
- The rock itself: all dams and walls wear one scanned cliff from a coast ("Coastal Cliff 02", Poly Haven, CC0), in several sizes and in the colours of the photos.
- Where each of the 896 willow bushes below the dam of Haibat stands. That there is a belt at its foot and hundreds in clumps over the flat shows on satellite pictures.
- The boulders of the cascade beside the quay (`cascade.ts`). That the water froths down a broad slope there show photos of 2026.
- 26 boats and their paint. Photos show 25 to 60 in red, yellow, blue, white, pink, green and orange.
- Look of the yurts, the boat man, the price of a boat ride and the road signs. The boats lie at the bank nearest to the mapped rental, 11 m from it.
- The start of the road trip in the town (x -1950), the second one just inside the end of the map (x -2690), their parked minivans and the four blue signs beside the road.
- The level terrace of lime along the water (2 to 11 m wide, up to 20 m at the boats): the photos show it, the 30 m heights do not. `amir.py` lowers the ground there, never raises it.
- Houses on ground that drops 2 m or more under them stand on a level shelf in the slope, up to 13 m wide around them. The 30 m heights show no such shelves.
- Bright water counts as a shoal only 45 m or more from the shore: nearer than that, the lake outline and the satellite picture do not lie exactly on each other.
- The bare lime, the shallow streams and the islands of grass below the dams (`flats.ts`), and where reeds stand in the meadows. They follow photos.
- Grey-green and rust slopes and the red-brown wall under the ridges: colours and place on the slope follow photos, the hills themselves are data.
- The Dari spelling of Pudina, Panir, Haibat and Qanbar (see `dari_to_check.md`).

## How it is built

1. `tools/geo/amir_fetch.py <work>` gets the open data, `tools/geo/amir.py <work> <out>` makes the tiles, `tools/geo/amir_map.py <work>` the picture for the map screen. The files lie in `public/data/amir`.
   `tools/geo/amir_shape.py <work>/raw <tiles of amir.py> <out>` then gives the slopes their shape and colour and adds the willow bushes; run it on fresh tiles of `amir.py`, never on its own.
   `tools/geo/amir_rock.py` makes the pictures of the scanned rock (`rock_*`). `tools/geo/amir_ring.py <work>/raw <out>` makes the mountains around them, `tools/geo/stars.py` the night sky.
2. The lakes are tiles 0..8, 16..21 of the valley loader, on the same plane as Bamyan, 12 km and more to the south. The land between the two is not there. `w.atLakes` says which of the two is shown.
3. At the start only `amir.json` and `light.bin` load (370 kB). Hills, depth map and walls come with the first trip, ground tiles with the distance.

| File in `src/world/amir` | What |
|---|---|
| `index.ts` | shows one of the two places, ice, lets go of the far hills after the trip home |
| `sound.ts` | tells the sound part where falls, shore and boat are (`g.world.lakeSound`); it plays nothing itself |
| `data.ts` | lists of the lakes, joined with those of the valley |
| `trip.ts` | the road trip and where it starts |
| `far.ts` | the mountains round the lakes (`ring_*`, 16 km square, a dot every 8 m; `tools/geo/amir_ring_sight.py` picks where the ground is fine: at lines against the sky) and the hills up to the horizon |
| `shrine.ts` | the old building on the north shore, its terrace and the quay |
| `water.ts` | lakes, ice, the line where wading ends |
| `rock.ts` | the scanned rock: its depth for the shape of the dams, its colour and fine relief for the shaders |
| `ground.ts` | the part of the ground shader that only the lakes use: walls, debris, reeds, shallow water. The tiles at the lakes have the scanned rock in the place of the gully picture |
| `dam.ts` | travertine walls, waterfalls, lime flats |
| `cascade.ts` | the slope of boulders beside the quay with its white water |
| `boats.ts` | swan boats |
| `camp.ts` | yurts |
| `edge.ts` | who goes into the deep: a wall at the shore that opens for the hero on foot in free play while it is not cold (it stays shut near the dams), a way out for whoever else lands in deep water, and ice that carries in winter |
| `wash.ts` | rings, foam and drops round a swimmer, two drawings for all of them |
| `flats.ts` | lime crust, streams and grass islands painted into the ground tiles below the dams |
| `signs.ts` | road signs |

The water mirrors the shores with `mirror_h.png` (heights) and `mirror.webp` (colours), one dot every 12 m: the shader follows the mirrored ray over them in at most 24 steps and then closes in on the place it meets. Whoever dies at the lakes wakes at the minivan stop there. In Sangar's free play of the occupied town the trip works as well: no soldiers and no curfew at the lakes, but it waits while soldiers are after him, and whoever goes down there is taken to a post in the town. A trip that is called off on the way gives back picture and control itself if nobody else does (`Trip.update`); `node tools/qa/trip.mjs tale` tries all of it.

The mapped minivan stop (174, 18755) lies in a gap between two walled yards. So the parked minivan, its prompt and the place of arrival are at the road beside it, 18 m away; `src/world/amir/stops.ts` holds both stops, and that the vans stand exactly there is a guess. The camera never goes below a lake (`lakeLevel` in `world.ts`), because the surface can only be seen from above.

There is no moon at the lakes (`g.sky.moonless`), so the Milky Way (`src/world/stars.ts`) is out every clear night and mirrors in the water. Early, in the evening and at night the wind drops and the lakes lie still (`calm` in `water.ts`).

Swimming is `src/actors/swim.ts`: from 1.36 m of water on he floats, below 1.2 m he stands again. `src/actors/sunk.ts` draws his body once more over the lake, because the lake covers what lies in the deep. His clothes stay wet for about two minutes (`SOAKED` in `jan.ts`). Gorgak and Sohrab stay where he went in (`swim.stays`) and come again when he is ashore. Swan boats have no solid, so he keeps beside them. Test: `node tools/qa/swim.mjs`.

In winter the lakes freeze as soon as the weather gives the cold (`g.sky.look.cold`). Snow lies on the ice, the walls, the tents and the boats, no boats are rented out, and the boat man stays at home.

For pictures from fixed places: `node tools/qa/lakes.mjs <out> [names|all] [--t 22] [--season winter]`. For tests: `__amir.trip.go(true)` drives there, `go(false)` back.
