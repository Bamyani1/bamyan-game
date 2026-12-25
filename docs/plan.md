# Look: the 50 biggest differences from the real Bamyan

Most visible first. Made from `main` at b9f5cd7: pictures of the game (high quality, 1600x900) against photos, satellite imagery and written sources. Camera positions to retake the game pictures: `docs/look_views.md`.

**Before you fix an entry**
- The game pictures come from a cloud machine that draws in software. Entries marked **check on the Mac** look like drawing faults and may not show on a real graphics chip.
- Photos are from 1974 to 2021 and from all seasons. The satellite imagery ([SAT]) has no known date and may be newer than 2021. The game is summer, before 2021.
- The linked photos are for looking only. Most may not be shipped. Never copy a real person's face.
- **(estimate)** means part of the entry rests on judgement or on something not being there, not on a photo that shows it.
- Size: S is hours, M is a day or so, L is several days.
- [wayback] is Esri's archive of old imagery. Pick release 2021-07-21 (taken 2018-10-21).

## Who can take what

| Area | Entries | Main files |
|---|---|---|
| Fields, trees, crops | 1-3, 18, 19, 47 | `tools/geo/cover3.py`, `tree_belts.py`, `src/world/terrain.ts`, `trees.ts`, `nature.ts` |
| Cliff and niches | 4, 5, 11-13, 38-41 | `src/world/heritage/` |
| Bazaar and town | 9, 10, 15, 26, 28, 37, 49 | `src/world/town/` |
| Villages | 16, 17, 32 | `src/world/town/house.ts`, `yards/`, `layout.ts` |
| Roads, water, ground | 6, 22-25, 27, 48 | `src/world/ground.ts`, `terrain.ts` |
| People and animals | 7, 8, 14, 20, 33, 34, 42-44 | `tools/characters/`, `src/actors/`, `src/world/animals/` |
| Sky and light | 21, 35, 36 | `src/world/sky.ts`, `rock.ts` |
| Gholghola | 29-31 | `src/world/heritage/citadel.ts`, `ruin.ts` |
| Named places | 45, 46, 50 | `src/world/town/sites.ts`, `airfield.ts` |

`terrain.ts` is shared by several rows. Do those one after another.

## The list

### 1. The valley floor is pale and washed out
- **Done:** deep green crops, darker leaf crops, clearer summer air. The green is still lighter than in the satellite picture.
- **Where:** the whole valley, seen from every road, the cliff and Gholghola.
- **Game:** mint and khaki fields under thick haze. Green covers about 21 to 32% of the top-down views (median about #8b9c7a).
- **Real:** deep saturated green, about 41 to 56% of the satellite views even with town and cliff counted (median about #35482a). Rough pixel counts that include trees.
- **Source:** [valley 2012][p2012], [town 2007][p2007], [panorama][pano], [SAT] at (0,0).
- **Fix:** S-M. Crop colours in `terrain.ts`, haze in `sky.ts`, `cover3.py`.

### 2. Far too few trees, and no solid belts
- **Done:** low growth closes the belts at the foot, wider crowns, darker trunks. The mapped trees are the same; none were invented.
- **Where:** river, roads, ditches, field edges; `13_fields_potato`, `22_south_mountains`.
- **Game:** a few solid groves by the river; elsewhere single poplars or thin, evenly spaced rows that visibly repeat.
- **Real:** near-continuous belts and blocks of poplar and willow with young stems and scrub below. From the cliff the valley reads as wooded. A thick grove runs along Gholghola's east foot (x 1080..1170, z 510..740).
- **Source:** [panorama][pano], [field 2019][field], [world heritage view][whc], [SAT] at (-210,-560).
- **Fix:** M. `tree_belts.py`, `trees3.py` (capped at 31,000 trees), `trees.ts`. Needs cheap far clumps or shrubs, not just more trees (estimate).

### 3. Fields are round blobs with no banks or paths
- **Done:** about 5,200 plots, strips and oblongs side by side with thin shared banks and footpaths (`tools/geo/plots4.py`). The cuts between plots are made up, the crops follow the satellite picture. The trees along them were checked against the open canopy map: 97.5 % of the real tall trees already have one in the game within 6 m, so none were added.
- **Where:** all fields; top-down views.
- **Game:** soft-edged rounded cells with wide grey-green borders, slate-blue plots, and pale ovals that look painted on.
- **Real:** small straight-sided plots and strips with thin crisp earth or stone banks, visible rows, and paths or channels along the edges. No blue crop.
- **Source:** [SAT] at (-620,-450), (250,300) and (850,600); [valley 2012][p2012]; [fields](https://www.flickr.com/photo.gne?id=5618614145).
- **Fix:** M. `cover3.py` (`merge`, `split`, `straighten`), `terrain.ts` (`findPlots`). The slate-blue is a deliberate alfalfa flower tint (`kd==6`): tone it down.

### 4. The cliff is a row of equal, round ribs
- **Done:** uneven buttresses, gullies and a broken crest. Still softer than the photos.
- **Where:** the whole cliff; `01_cliff_wide`, `05_caves_close`.
- **Game:** evenly spaced smooth organ pipes and a soft, level crest. From far it reads as a retaining wall.
- **Real:** ragged: deep irregular gullies with black shadow, free pillars, bulging buttresses, collapse scars, rubble fans, a jagged skyline.
- **Source:** [cliff 2012](https://www.flickr.com/photos/sputnikboy/8635046832/), [cliff a](https://www.flickr.com/photo.gne?id=16608658002), [cliff b](https://www.flickr.com/photo.gne?id=15913768878).
- **Fix:** L. `heritage/layout.ts`, `sdf.ts`, `bake.ts`.

### 5. Caves look like black tiles in ruled rows
- **Done:** more caves, in groups of mixed size and shape, with broken rooms and ledges. Some lips show thin white lines close up.
- **Where:** the whole face; `05_caves_close`, `11_home_road`.
- **Game:** from a distance, flat dark rounded tiles of nearly one size in ruled lines. Close up they are holes with real depth, but plain, alike and widely spaced.
- **Real:** an irregular honeycomb, densest round the niches: arches, framed windows, broken-open rooms, ledges, shadowed edges.
- **Source:** [caves](https://commons.wikimedia.org/wiki/File:Caves_near_the_Buddhas_of_Bamiyan.jpg), [honeycomb](https://www.flickr.com/photo.gne?id=10617282035), [face](https://www.flickr.com/photo.gne?id=16426789149).
- **Fix:** M. `heritage/caves.ts` (`row()`), `bake.ts`. More caves, more shapes, frames and broken rooms. Rows along the rock beds are right, but not this even.

### 6. Pale discs in rows all over roads and verges (check on the Mac)
- **Where:** bazaar and town ground; `06_bazaar_west`, `09_bazaar_front`.
- **Game:** round pale stones of one size in regular rows on the dusty verges, like polka dots. On the tar the pale dots are scattered and may be a second thing.
- **Real:** dust with irregular stones, stains and tyre arcs.
- **Source:** [street a](https://www.flickr.com/photos/crosroadz/11772064645/), [street b](https://www.flickr.com/photos/141515516@N07/26033599983/).
- **Fix:** S. Probably `pebble()` in `terrain.ts` or `ground.ts` (estimate: number precision far from the origin).

### 7. Everyone dresses the same way
- **Where:** all crowds; `06_bazaar_west`, `27_people_group`.
- **Game:** men and boys in perahan tunban, often with a waistcoat, in flat, pale, clean cloth. No jeans, work shirts, suit jackets, sweaters, caps or sneakers were seen.
- **Real:** a mix of that with jackets, shirts, dark trousers, jeans, sneakers, black caps, and muddy farmers in khaki, bright blue and red.
- **Source:** [boys 2012][boys], [people 2012][people4], [farmers](https://commons.wikimedia.org/wiki/File:Afghan_farmers_in_Bamyan-2.jpg).
- **Fix:** M-L. `tools/characters/{chars,cast,textures}.py`, `actors/person.ts` (LOOKS).

### 8. Faces are smooth and doll-like
- **Where:** any close view; `26_person_single`.
- **Game:** waxy even skin, painted eyebrows, mask-like elders. Girls who look like small adults and faces going nearly black in shade are estimates.
- **Real:** sunburnt red cheeks, uneven skin, round child faces, clear eyes.
- **Source:** [schoolgirls](https://commons.wikimedia.org/wiki/File:Hazara_schoolgirls_in_Bamyan,_Afghanistan.jpg), [farmers](https://commons.wikimedia.org/wiki/File:Afghan_farmers_in_Bamyan-2.jpg).
- **Fix:** M-L. Skin shader in `actors/rig.ts`, `tools/characters/{textures,mats}.py`.

### 9. Stalls and awnings are one straight line
- **Done:** roofs, cloths, brushwood and posts of uneven depth and height; cloth lies on its beams.
- **Where:** about 1.3 km of bazaar; `06_bazaar_west` to `08_bazaar_east`.
- **Game:** flat awnings at one height on straight posts, with wide bare pavement, over and over.
- **Real:** ragged pole stalls with sagging tarps (orange, tan, green, blue, white) at different heights and depths, brush and bundles on top, stalls standing out from the buildings.
- **Source:** [RFE/RL](https://www.rferl.org/a/31386805.html), [street a](https://www.flickr.com/photos/crosroadz/11772064645/), [street c](https://www.flickr.com/photos/141515516@N07/26610645886/).
- **Fix:** L. `town/shop.ts` (`awning`), `town/street/lay.ts`.

### 10. Too few goods, and many fronts are flat green panels
- **Done:** piled and hanging goods, no flat green panels. Some buckets and red motorbikes still repeat.
- **Where:** all shopfronts; `09_bazaar_front`, `33_bazaar_dusk`.
- **Game:** neat shelves set back, pavements mostly empty, large plain green door leaves, a nearly empty tinsmith.
- **Real:** goods spill into the road: fruit pyramids, stacked cartons and bottles, sacks, things hung from awnings, clothes rails, solar panels, plastic chairs, snack carts. Inside, shelves are full to the ceiling.
- **Source:** [shop a](https://www.flickr.com/photos/141515516@N07/26033597223/), [shop b](https://www.flickr.com/photos/141515516@N07/26544112002/), [shop c](https://www.flickr.com/photos/141515516@N07/26637428605/), [shop d](https://www.flickr.com/photos/afghancamera/2586926026/).
- **Fix:** L. `town/shop.ts`, `town/rooms/trades.ts`, `rooms/piles.ts`.

### 11. The lower cliff is zebra-striped
- **Done:** faint, broken beds in an even tan.
- **Where:** the whole cliff base; `03_bigniche_foot`, `05_caves_close`.
- **Game:** high-contrast, evenly spaced brown and cream bands, like layer cake.
- **Real:** faint broken beds cut by rain rills and pebbly bulges, in a more even warm tan.
- **Source:** [niche 2006][niche], [cliff a](https://www.flickr.com/photo.gne?id=16608658002).
- **Fix:** M. `heritage/rock.ts`, `bake.ts`.

### 12. The big niche reads as a hooded figure, not a hollow
- **Done in part:** a plain round arch. Inside it is still dim, without a crisp bright rim.
- **Where:** (-1004,-718); `02_bigniche_road`, `03_bigniche_foot`, `30_niche_inside_up`.
- **Game:** dim and even inside. At 11:00 the head alcove looks like a helmet with a slot, bulging towards the viewer.
- **Real:** an empty round-headed vault cut into the face, with a hard diagonal sun shadow, a bright sharp rim and a clearly receding head arch.
- **Source:** [niche 2006][niche], [shadows 2012][shadow], [niche](https://www.flickr.com/photo.gne?id=8744501514).
- **Fix:** M. `heritage/sdf.ts`, sun and soot terms in `rock.ts`.

### 13. Smooth sand dunes at the cliff foot hide the niche bases
- **Where:** between road and cliff; `02_bigniche_road`, `04_smallniche`.
- **Game:** soft mounds with few small stones. From about 60 m the crest hides the foot of the big niche and its boulders, and most of the small niche.
- **Real:** broken rocky ground, fallen blocks, outcrops, footpaths and tracks. Both niches show down to the base.
- **Source:** [shadows 2012][shadow], [foot](https://www.flickr.com/photo.gne?id=10617282035), [foot b](https://www.flickr.com/photo.gne?id=8744488778).
- **Fix:** M. `terrain.ts`, `ground.ts`, rubble in `heritage/index.ts`.

### 14. Hardly any motorbikes or bicycles, and nobody rides a donkey
- **Done for the donkey:** a man rides through town on one, sometimes with a loaded one behind him.
- **Where:** all streets and roads.
- **Game:** one or two parked bikes in a view. Traffic has no bicycle, and no townsperson rides a donkey.
- **Real:** rows of bicycles and mostly red 125 cc motorbikes by the stalls, repair shops with bikes outside, boys riding loaded bicycles, men riding donkeys.
- **Source:** [bazaar](https://www.flickr.com/photos/rics-pics/2511321051/), [bikes](https://www.flickr.com/photos/scott_in_kabul/8039749627/), [boys 2012][boys], [people 2012][people4].
- **Fix:** M. `vehicles/{parked,traffic,riders}.ts`, `s_motos` in `street/lay.ts`, `animals/index.ts`. A pedal rider pose already exists.

### 15. Signs all look like one template
- **Done:** boards of different sizes with pictures of the goods. No new Dari text.
- **Where:** all shopfronts.
- **Game:** one layout: Dari headline, small line, tiny generic icon, short English on some, light wear. No pictures of goods and little variety of size.
- **Real:** painted and printed boards of very different sizes, pictures of the goods, some English with spelling slips, phone numbers, rust and fading.
- **Source:** [World Bank 2012](https://www.flickr.com/photos/sasdcwb/37095325363/), [signs](https://www.flickr.com/photos/scott_in_kabul/8039747992/).
- **Fix:** M. `town/signs.ts`. Keep names invented or already sourced. New Dari goes into `docs/dari_to_check.md`.

### 16. Village houses are blank brown boxes
- **Done:** windows and doors show from far, walls are closer to the tan of the ground. Few trees.
- **Where:** villages across the floor, for example (-640,-160); `14_north_bridge`.
- **Game:** identical flat blocks, many with no door or window, empty roofs, few trees. From far they are darker and redder than the ground.
- **Real:** courtyards, rows of windows, roof timbers, straw on roofs, trees inside, and mud close to the ground's tan.
- **Source:** [compounds](https://www.flickr.com/photo.gne?id=41632261765), [village](https://www.flickr.com/photo.gne?id=5415882064).
- **Fix:** M. `town/house.ts` (far detail), `town/yards/`.

### 17. No mud walls around plots and yards
- **Done:** nearly every plot is closed with a mud wall and a gate, and holds yard things.
- **Where:** villages; clearest south of the airport (x 0..300, z 850..1060).
- **Game:** open L and U shaped houses on bare ground, hardly any enclosed yard or field wall.
- **Real:** every plot in that grid is walled, with a garden and trees inside, some roofs blue-grey metal. Long walls also enclose orchards.
- **Source:** [SAT] at (150,960), [valley 2012][p2012], [town 2007][p2007].
- **Fix:** M. Generate walls in `town/layout.ts`, `house.ts` (the map holds only 19).

### 18. The plots south of home are pale and bare
- **Done:** the plots carry crops and banks like the rest of the valley.
- **Where:** around home and south of the cliff road, (-644,-568); `11_home_road`, `37_home_yard`.
- **Game:** the plots south of home are pale, with no big trees or walls. The bare ground north of the road is right.
- **Real:** south of the road, dense dark plots run up to the compound walls, with big tree clumps just east of home. North of the road is bare in reality too: keep it that way.
- **Source:** [SAT] at (-620,-450), [fields](https://www.flickr.com/photo.gne?id=5618614145).
- **Fix:** M-L. `cover3.py`, `terrain.ts`, `nature.ts`.

### 19. Beyond 50 m the fields turn into flat pastel paint
- **Done:** field colours from afar match the plants close by. Crops are uneven: strips of irrigation, thin yellow corners, pressed patches. Potato and vegetable fields stay green past the last single plant. Bare soil has clods and hollows, and most ploughed plots are dark in autumn.
- **Where:** every open view; `13_fields_potato`.
- **Game:** crop plants are drawn only close by (46 m at high). Past that the ground is smooth pale green or cream.
- **Real:** strong contrast far away: deep green leaf cover, gold stubble, rows of cut straw, dark bank lines.
- **Source:** [fields a](https://www.flickr.com/photo.gne?id=5415882064), [fields b](https://www.flickr.com/photo.gne?id=4210244947).
- **Fix:** S-M. Far field colour and pattern in `terrain.ts`, reach in `field.ts`.

### 20. The crowd visibly repeats
- **Where:** bazaar and schools.
- **Game:** about 104 people share about 36 looks, one seen 7 times (counted once, not rechecked). Boys share one outfit and schoolgirls one face. One body build, height within 3%.
- **Real:** clearly different faces, heights, builds and clothes, also between two children side by side.
- **Source:** [boys 2012][boys], [schoolgirls](https://commons.wikimedia.org/wiki/File:Hazara_schoolgirls_in_Bamyan,_Afghanistan.jpg).
- **Fix:** M. `actors/person.ts` (LOOKS, scale, `boyFace`), `npcs.ts` (`choose`).

### 21. Clouds are too big, heavy and frequent
- **Done:** fewer and smaller fair-weather clouds with soft edges.
- **Where:** the sky by day; `14_north_bridge`, `15_west_bridge`.
- **Game:** huge dense cumulus with grey flat bases, often a third of the sky, much alike.
- **Real:** summer is mostly clear deep blue with haze. Cumulus is smaller, broken and scattered; July has about 3 mm of rain (`docs/research.md`). The right amount is an estimate.
- **Source:** [field 2019][field], [sky](https://www.flickr.com/photo.gne?id=6387930355).
- **Fix:** S. `sky.ts` (`MOODS`, cloud size in `LAYOUT`, default cover).

### 22. Paved roads vanish beyond about 430 m
- **Done:** tar stays visible from afar.
- **Where:** every view from the cliff or Gholghola.
- **Game:** asphalt fades at 300 to 430 m into the same tan as dirt tracks.
- **Real:** the tarred, tree-lined roads draw clear lines across the valley.
- **Source:** [world heritage view][whc], [panorama][pano], [SAT] at (0,0).
- **Fix:** S. Mark paved roads in the ground colour map; fade and cull are in `ground.ts`.

### 23. Roads have no edges or wear, and bridge decks are blank slabs
- **Done:** wheel paths and weedy verges on dirt roads, worn dusty bridge decks, and earth over the tar where it ends or meets a bridge. Seen in cloud pictures, not yet on the Mac.
- **Where:** country roads; west bridge (-285,-95); `15_west_bridge`, `46_river_close`.
- **Game:** dirt roads melt into the dust with no ruts or verges. The bridge deck is flat grey with a hard diagonal seam, and tar starts with a knife edge in sand.
- **Real:** pale wheel tracks, loose stones, verges, puddles. Tar fading into dust at the edge, gravel shoulders and dusty textured decks are (estimate).
- **Source:** [road](https://www.flickr.com/photo.gne?id=1014144003), [track](https://www.flickr.com/photo.gne?id=3070778477), [tar edge](https://www.flickr.com/photos/crosroadz/11772064645/), [bridge](https://www.flickr.com/photo.gne?id=10774700176) (abutments only).
- **Fix:** M (deck alone S). `ground.ts`, `bridge()` in `town/extras.ts`.

### 24. The river is an even canal
- **Done:** a gravel bed 15 to 23 m wide behind the bazaar, with a stream that winds and parts round islands (`tools/geo/riverbed4.py`). The bends are made up, they change every year.
- **Where:** beside the bazaar (250,-320) and at both bridges; `22_south_mountains`.
- **Game:** one water ribbon of constant width with neat edges and grass tufts spaced like a planted row.
- **Real:** by the bazaar a gravel bed about 25 m wide between retaining walls, with a winding 4 to 8 m stream and gravel bars. Elsewhere cobble bars, split channels, riffles, scrub.
- **Source:** [SAT] at (250,-320) is the proof for the town. The photos show mountain reaches: [river](https://www.flickr.com/photo.gne?id=6053414034), [river 2004](https://www.flickr.com/photo.gne?id=1014144003).
- **Fix:** M. `water()` in `ground.ts`, `terrain.ts`, `deepen_rivers.py`.

### 25. Hills and bluffs are smooth sand, and the cliff stops like a slab
- **Partly done:** gullies and coloured bands on the hills. The end of the cliff is open.
- **Where:** behind the cliff (x -1200..100, z -700..-1100), bluffs south of the river, cliff ends near (-1167,-700) and (50,-983).
- **Game:** featureless tan mounds and a flat shelf behind the crest.
- **Real:** deeply gullied badlands with ochre, red-brown and grey outcrops, a large side ravine notching the cliff, raw steep bluff faces.
- **Source:** [SAT] at (-850,-550) and (-600,-900), [town 2019](https://commons.wikimedia.org/wiki/File:Bamyan.jpg), [hills](https://www.flickr.com/photo.gne?id=43021238845).
- **Fix:** L. `terrain.ts` (`gullies`), `height3.py`, `heritage/layout.ts`.
- **Done (cliff part):** a side ravine with two arms opens between the niches near (-532,-925), and both ends break up into gorges and torn bluffs (`src/world/ravines.ts` lowers the ground at load, `RAVINES` in `heritage/layout.ts` opens the wall). The west gorge lies about 20 m west of its real place, so that the halls beside the great niche stay inside the rock. Hills and bluffs: see the ground thread.

### 26. The main bazaar street is too clean
- **Done:** litter, rubble and goods on the street.
- **Where:** bazaar; `06_bazaar_west`, `48_garage_east`.
- **Game:** no litter or rubble on the main street (the side lanes already have some), and the drain barely reads.
- **Real:** paper and plastic litter, brick and rubble heaps, broken concrete, an open drain with slab crossings, wet patches.
- **Source:** [bazaar](https://www.flickr.com/photos/rics-pics/2511321051/), [2011](https://www.flickr.com/photos/unama/6586077773/), [open ditch 1976](https://commons.wikimedia.org/wiki/File:Hotel_%E2%80%9ETaj%E2%80%9D_przy_g%C5%82%C3%B3wnej_ulicy_-_Afganistan_-_001899n.jpg).
- **Fix:** M. Reuse the lanes' litter and rubble in `town/street/lay.ts`; `s_drain` in `draw.ts`.

### 27. No dust film on the road
- **Done:** a film of earth on the tar, thinner in the wheel paths, wide soft shoulders and curved tyre marks (`ground.ts`).
- **Where:** all roads.
- **Game:** cool grey asphalt with a crisp edge and clear air.
- **Real:** a pale grey-brown film on the tar, earth shoulders merging in, curved tyre tracks.
- **Source:** [street](https://www.flickr.com/photos/141515516@N07/26544103862/), [police 2012](https://commons.wikimedia.org/wiki/File:ANP-Bamyan.jpg).
- **Fix:** M. `ground.ts`. Wheel dust already exists in `vehicles/car.ts`; how it looks in motion was not checked.

### 28. The same bunting strung again and again (estimate)
- **Done:** one short run of bunting is left.
- **Where:** bazaar; `32_bazaar_dawn` to `34_bazaar_night`.
- **Game:** about 24 strings of identical small flags.
- **Real:** none in about 30 Bamyan street photos, only wires.
- **Source:** [bikes](https://www.flickr.com/photos/scott_in_kabul/8039749627/), [street b](https://www.flickr.com/photos/141515516@N07/26033599983/).
- **Fix:** S. Remove, or keep one short run. `bunting` in `street/lay.ts`.

### 29. Gholghola is a smooth sand dome
- **Done:** rock ledges and crags, and many more tiers of walls.
- **Where:** (886,560); `16_gholghola_far`, `17_gholghola_foot`.
- **Game:** a rounded mound with soft gullies; the sparse low ruins vanish at distance.
- **Real:** a broken, jagged pale cone: rock ledges and crags (strongest north-west), cave holes, towers and tiers of walls over almost the whole face, a gravel parking patch at the south-west foot.
- **Source:** [hill 2](https://commons.wikimedia.org/wiki/File:02-_Gholghola_Mountains.jpg), [hill 1](https://commons.wikimedia.org/wiki/File:01-_Gholghola_Mountains.jpg), [height](https://commons.wikimedia.org/wiki/File:06-_Gholghola.jpg), [summer 2005](https://www.flickr.com/photos/hazara/15952584564/), [SAT] at (900,580).
- **Fix:** L. `heritage/citadel.ts`, `rock.ts`. Leave the height: it already stands about 60 m above the ground to the south and 80 to 115 m on the other sides.

### 30. The ruins look like pillows and sausages
- **Done:** stepped, broken brick walls and domes. Not looked at by a second reviewer since the last changes.
- **Where:** all over the hill; `18_gholghola_path`, `20_gholghola_ruins_close`.
- **Game:** the same rounded boulders and round-topped logs, spread evenly. Walls look like melted putty.
- **Real:** thick mud-brick and rammed-earth walls with sharp broken tops, brick courses, square corners, arched doorways, hollow round towers, rubble in clumps.
- **Source:** [wall 14](https://commons.wikimedia.org/wiki/File:14-_Gholghola_Wall.jpg), [wall 20](https://commons.wikimedia.org/wiki/File:20-_Gholghola_Wall.jpg), [hill 4](https://commons.wikimedia.org/wiki/File:04-_Gholghola_Mountains.jpg).
- **Fix:** L. `citadel.ts`, `ruin.ts`.

### 31. The thin summit tower is missing
- **Done:** a tall, slim, tapering tower on the summit.
- **Where:** the summit; `16_gholghola_far`, `20_gholghola_ruins_close`.
- **Game:** a low wall and a short thick stump.
- **Real:** a tall, slim, tapering tower on rocks above the crown wall, the hill's signature in nearly every photo.
- **Source:** [tower](https://www.flickr.com/photos/118441095@N05/27195772142/), [hill 2](https://commons.wikimedia.org/wiki/File:02-_Gholghola_Mountains.jpg).
- **Fix:** S. Summit block in `citadel.ts`, `ruin.ts`.

### 32. Walls and yards are too clean and empty
- **Done:** rows of dung cakes, and washed-down mud, straw and stones at the foot of walls.
- **Where:** `37_home_yard`, `40_village_lane`, `44_shrine`.
- **Game:** smooth straight walls, the same cobble footing everywhere, bare ground at the base, a few identical dung cakes like stickers.
- **Real:** uneven tops, courses and patches, dense rows of dung cakes on ledges, heaps, straw and brush on walls and roofs.
- **Source:** [winter lane](https://www.flickr.com/photo.gne?id=3070778477), [wall a](https://www.flickr.com/photo.gne?id=6871343337), [wall b](https://www.flickr.com/photo.gne?id=5105341672).
- **Fix:** M. `town/house.ts` (`extras`), `extras.ts`, `yards/place.ts`, `material.ts`.

### 33. Women wear one cut with one print
- **Where:** bazaar; `27_people_group`, `28_person_face`.
- **Game:** mostly a long one-piece gown, often with the same small flower print. Colours vary, the cut hardly does.
- **Real:** a full skirt, a separate cardigan or tunic and a shawl, sometimes drawn over the face against dust, in different cloths. A blue burqa is uncommon but seen.
- **Source:** [people 5][people5].
- **Fix:** M. `tools/characters` (dresses), `actors/person.ts`.

### 34. Carried things are smooth blobs or a giant melon
- **Where:** about one person in ten; `26_person_single`.
- **Game:** a featureless lump or a huge netted melon held out in both hands.
- **Real:** loads on the shoulder or back, on a bicycle or donkey: sacks, net bags of onions, jerrycans, a shovel over the shoulder.
- **Source:** [boys 2012][boys], [people 5][people5].
- **Fix:** S-M. `actors/ambient.ts`, `rig.ts` (`hold`).

### 35. Low sun looks dull (evening part is an estimate)
- **Done:** shaded ground stays readable at low sun, crops and earth equally bright.
- **Where:** dawn and dusk; `33_bazaar_dusk`, `35_cliff_dusk`.
- **Game:** at 18:18 the cliff is muddy grey-brown; at 18:36 the road is navy-black under a bright sky.
- **Real:** at sunrise the cliff turns orange-gold against deep blue (both cliff photos are sunrise). That evening looks as warm, and that shaded ground stays readable, is an estimate.
- **Source:** [sunrise a](https://www.flickr.com/photo.gne?id=45233846625), [sunrise b](https://www.flickr.com/photo.gne?id=3067235233), [RFE/RL](https://www.rferl.org/a/bamiyan-central-afghanistan-buddha/24748103.html).
- **Fix:** M. `sky.ts`, `heritage/rock.ts`, `core/post`.

### 36. Blotchy light spots on the slope below the cliff (check on the Mac)
- **Done:** the shadow map cut slopes that hardly face a low sun into bright islands; the sun now fades out there (`terrain.ts`). Seen in cloud pictures, not yet on the Mac.
- **Where:** `35_cliff_dusk`, and dark stripes in `11_home_road`.
- **Game:** bright "leopard spot" islands on a dark hillside.
- **Real:** smooth slope shading with long soft shadows.
- **Source:** [sunrise a](https://www.flickr.com/photo.gne?id=45233846625). The cause was not looked into.
- **Fix:** S-M. `terrain.ts`, shadow settings.

### 37. The teahouse repeats itself and is nearly empty
- **Done:** rugs, pictures, flowers and varied cushions. Sitting guests are left to the people work.
- **Where:** (-36,-196), a story place; `12_teahouse`.
- **Game:** one carpet tile in a perfect grid, also copied on the wall, identical cushions, none or one person sitting. Sitting is rare in town. Cloths, tea sets and samovars are already there.
- **Real:** mixed rugs, pictures, plants, many men sitting (chai shop, 1970s); old men sit against walls with knees up.
- **Source:** [restaurant](https://www.rferl.org/a/bamiyan-central-afghanistan-buddha/24748103.html), [chai shop 1970s](https://commons.wikimedia.org/wiki/File:Interior_of_the_Marco_Polo_chai_shop_in_Bamyan.jpg), [men at wall](https://commons.wikimedia.org/wiki/File:Three_men_sitting_against_a_mud-brick_wall_in_Bamyan_Province.jpg).
- **Fix:** M. `teahouse()` in `town/extras.ts`, `takht()` in `shop.ts`, `actors/ambient.ts`.

### 38. The stairs inside the cliff are drawn inside out (a bug)
- **Done:** steps drawn the right way round, paler, with pipe handrails. The walls keep one texture.
- **Where:** the climb inside the big niche (missions go there).
- **Game:** steps show as thin dark slats, because `treads()` winds the stair faces backwards: tops face down, risers face uphill. Landings are right. No handrail, one wall texture.
- **Real:** solid cut or plank steps, pale tan to whitish plaster, pipe handrails.
- **Source:** [top of head 2007](https://commons.wikimedia.org/wiki/File:Top_of_Buddhas_Head_in_Bamiyan.jpg), [stair](https://www.flickr.com/photo.gne?id=16611958232).
- **Fix:** S for the winding, in `treads()` in `heritage/work.ts`. M with handrails (`furnish.ts`) and plaster (`rock.ts`). Windows already exist.

### 39. The niche foot has no rubble heap, and the stores turn their backs
- **Done:** fallen blocks and fragment stores that face the visitor. From the road the dune still hides most of the stores.
- **Where:** foot of the big niche; `03_bigniche_foot`.
- **Game:** two short rows of round boulders. The two fragment stores are open with racks and a rope fence, but only their blank backs show from the road.
- **Real:** a large heap of broken rock under white tarps, a blue sign; long low buildings with windows, stone footing, red-brown trim or blue-grey roofs.
- **Source:** [niche 2006][niche], [sheds](https://www.flickr.com/photo.gne?id=16608658002), [SAT] at (-1000,-700).
- **Fix:** S. `heritage/furnish.ts`, `site.ts` (`shed`).

### 40. The smaller seated-Buddha niches are pale stickers
- **Done:** deeper, shaded niches cut into the rock.
- **Where:** between the two big niches; `05_caves_close`.
- **Game:** a flat beige arch, paler than the rock, with no depth.
- **Real:** a deep shadowed recess with a stepped three-lobed outline and remains of the figure.
- **Source:** [seated niche](https://www.flickr.com/photo.gne?id=399686985).
- **Fix:** S-M. `heritage/work.ts`, `caves.ts`, `rock.ts`.

### 41. The old bazaar ruins are missing
- **Done:** broken walls and arcades of the old bazaar that run out into the ground.
- **Where:** between road and cliff, in front of the big niche; `02_bigniche_road`.
- **Game:** bare ground and a few whole box houses.
- **Real:** long stretches of broken roofless mud walls with pointed arches.
- **Source:** [ruins a](https://www.flickr.com/photo.gne?id=15913768878), [ruins b](https://www.flickr.com/photo.gne?id=4774338553), `docs/research.md`.
- **Fix:** M. `town/places/list.ts`. Take positions from the map or the satellite, not by eye.

### 42. Donkey loads look like giant striped nuts
- **Done:** rolled rugs, woven saddlebags, jerrycans, brushwood and sheaves, each roped over a pad that follows the back.
- **Where:** yards and roads, for example (161,-200).
- **Game:** one striped capsule on the back.
- **Real:** woven saddlebags and rolled rugs down both flanks, roped over cloth pads, or paired jerrycans.
- **Source:** [laden donkeys](https://commons.wikimedia.org/wiki/File:Laden_donkeys_on_a_lane_in_Bamyan.jpg), [people 5][people5].
- **Fix:** S-M. `world/animals/loads.ts` (`bale`).

### 43. Sheep, goats, cows and dogs look like moulded clay
- **Done:** all rebuilt by `tools/props/beasts.py` with wool, hair and coats as in the photos; cattle go with the village flocks; heads go up for horns and cars; dogs run beside passing cars.
- **Where:** yards and pastures.
- **Game:** one flat tone each with a flaky surface; a stick-like goat horn, a flap beard, a smooth orange humped cow, a small tan dog.
- **Real:** shaggy reddish-brown fat-tailed sheep without horns, mixed black, white and grey flocks, small dark cattle, big shaggy dogs.
- **Source:** [Hazaragi sheep](https://breeds.okstate.edu/sheep/hazaragie-sheep.html), [herders](https://commons.wikimedia.org/wiki/File:Herders_on_a_poplar-lined_lane_in_the_Bamiyan_Valley.jpg), [Kuchi dog](https://en.wikipedia.org/wiki/Kuchi_dog).
- **Fix:** M-L. `world/animals/{model,crowd,clips}.ts`.

### 44. Riders look like white mannequins
- **Where:** motorbikes and zarangs in traffic.
- **Game:** faceted figures in plain white and grey, stiff and alone.
- **Real:** riders in dark layered clothes. Head wraps, passengers and loads are an estimate.
- **Source:** [local people](https://commons.wikimedia.org/wiki/File:Local_people_in_Bamyan.JPG).
- **Fix:** M. `vehicles/riders.ts`.

### 45. The football ground is bare dirt and turned the wrong way
- **Done:** green pitch at the mapped place and angle, with lines, four goals, stands and a low wall. The boys play across its middle. It is 4 m short at the south end, where the bazaar shops stand.
- **Where:** (38,-327), pitch corners (21,-290), (80,-311), (49,-401), (-11,-380); `45_football`.
- **Game:** open dirt with goals at the east and west ends, no boundary.
- **Real:** a walled dark green pitch about 63 x 95 m, long axis about 18 degrees west of north, pale strips with stands at the sides. Green turf is in imagery taken 2018-10-21 (Wayback release 2021-07-21).
- **Source:** [SAT] at (40,-345); [Wayback 2018][wayback] at (38,-327); the map's own `pitch` outline matches.
- **Fix:** S. `case 'football'` in `town/sites.ts`, `airfield.ts` (`nets`).

### 46. The airport is broken-looking, small and empty
- **Done:** one pale apron with five pads as on the satellite picture, plot walls, a windsock and a plain parked plane. The road side has windows and a door.
- **Where:** apron (-117,1104); `23_airport`.
- **Game:** asphalt strips with sand holes (piece 120 x 36 m), no fence or windsock, no aircraft, a 50 m blank brick wall facing the road.
- **Real:** one pale concrete apron about 215 x 85 m with five parking pads (estimate), fence and compound walls, a windsock, a small white twin turboprop.
- **Source:** [flight 2007](https://commons.wikimedia.org/wiki/File:Flight_Arrives_to_Bamiyan.jpg), [Wayback 2018][wayback] at (-120,1110), [terminal 2016](https://www.flickr.com/photos/dreadfuldang/30344500624/), [JICA plan](https://www2.jica.go.jp/ja/evaluation/pdf/2011_1161430_1_s.pdf).
- **Fix:** M. `town/airfield.ts`, `sites.ts`, `places/civ.ts`. Plain plane, no logos; keep the game's airport name.

### 47. Crops look thin and the harvest barely shows
- **Done:** bigger potato plants; sheaves in rows and straw stacks on the cut wheat fields, seen up to 400 m away (`harvest.ts`). Where the stacks stand is made up.
- **Where:** potato and vegetable plots, wheat fields; `05_caves_close`, `13_fields_potato`.
- **Game:** separate small plants on bare soil, identical low-polygon cabbages. Sheaves, a threshing floor and a wheat-cutting job exist, but from any distance there are only a few small heaps.
- **Real:** a closed dark green potato canopy with white flowers; long rows of cut wheat, big straw stacks, threshing floors, people carrying sheaves. Rounder cabbages are an estimate.
- **Source:** [potatoes](https://www.flickr.com/photo.gne?id=14609119347), [harvest a](https://www.flickr.com/photo.gne?id=4210244947), [harvest b](https://www.flickr.com/photo.gne?id=5415880588).
- **Fix:** M. `nature.ts` (`potato`, `vegetable`, `cut()`), `game/life/farm.ts`.

### 48. No channels between plots, and the cliff ditch is a mountain river
- **Done:** the two channels below the cliff are narrow and calm between grassy banks (`tools/geo/jui4.py`); 86 small channels, 18 km in all, leave the mapped streams and run downhill along plot borders (`tools/geo/channels5.py`, drawn in the ground shader). OpenStreetMap has none of them and the free satellite pictures are too coarse, so their course is worked out, not mapped.
- **Where:** all fields; the ditch below the cliff (-262,-580) to (-190,-540); `47_jui_below_cliff`.
- **Game:** no water between plots (ditches beside lanes exist). The ditch below the cliff is a foaming stream 5 m wide in cobbles.
- **Real:** many small earth channels with grassy banks; the cliff ditch is 1 to 2 m of calm clear water under poplars.
- **Source:** [ditch](https://commons.wikimedia.org/wiki/File:Irrigation_channel_and_cliffs_in_the_Bamiyan_Valley.jpg), [channels](https://www.flickr.com/photo.gne?id=14772647066), [SAT] at (-210,-560).
- **Fix:** M. Width in `world.json` and its tool, `ditches()` and `water()` in `ground.ts`, `channels()` in `town/layout.ts`.

### 49. Vehicles have no number plates
- **Done:** on cars, vans, trucks and bikes, with invented numbers. Trucks have none at the back.
- **Where:** all vehicles.
- **Game:** blank or unreadable plates.
- **Real:** 420 x 175 mm plates in Dari and English with بامیان / BMN, white for private, yellow for taxi.
- **Source:** [plates](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Afghanistan), [bikes](https://www.flickr.com/photos/scott_in_kabul/8039749627/).
- **Fix:** S. `vehicles/model.ts`, `tools/props/v_*.py`. Invented numbers only.

### 50. The yurt hotel has the wrong yurts and no roof sign
- **Done:** mud round rooms and the iron letter sign. The map card says so too.
- **Where:** (-555,312); `43_yurts_hill`.
- **Game:** white felt domes with a red band and blue doors; a small flat board.
- **Real:** tan mud-plastered round rooms with low cone roofs and framed double doors, and a large "Roof of Bamiyan Hotel" sign of metal letters against the sky.
- **Source:** [2010](https://www.flickr.com/photos/ahmad_mandegar/4562778540), [2004](https://www.flickr.com/photos/27994793@N06/2607952539/), [2008](https://www.flickr.com/photos/mabsuuta/3062779623).
- **Fix:** S-M. `yurts` in `town/sites_build.ts`, `places/list.ts`. The map card's "felt tents" line needs checking too.

## Also found, below the 50

- **Done.** Bakery bread looked like wooden tiles; real naan is long and grooved ([Afghan bread, photographed in Delhi](https://www.flickr.com/photos/mayankaustensoofi/36757651444/)). `naan()` in `town/sites_build.ts`.
- Gholghola has only white stones, though its ticket card says red stones mean stay out ([Wikivoyage](https://en.wikivoyage.org/wiki/Bamiyan)).
- Passenger tuk-tuks drive in town; photos show only the open cargo zarang (estimate).
- Two-storey buildings lack glazed upper bays, outside stairs and grilles ([street](https://www.flickr.com/photos/undpafghanistan/24474892375/)).
- No cave looks lived in: no tarps, washing, stove pipes or jerrycans ([cave home](https://www.flickr.com/photo.gne?id=9112543277), place and date not confirmed).
- **Done.** The walled vehicle yard east of the bazaar (930,-170) was nearly empty; [SAT] shows dozens of vehicles.
- The pakol is a stack of smooth discs, and hair pokes through a skullcap.
- Gholghola's restored terrace domes barely show from below ([wall 13](https://commons.wikimedia.org/wiki/File:13-_Ghoghola_Wall.jpg)).
- "Bamyan Park" was bare ground in 2018 imagery; today it holds young trees, not tall poplars.
- Stone steps of a house below the yurt hill near (-556,320) hang above the slope.
- The small niche's paint remains look like holes in the rock (estimate).
- The night cliff is evenly lit and a cloud shows as a black blob (estimate).
- Seen but not compared: garage doors at (766,-262) show only frames, roller shutters have a sawtooth shade, the grave posts below the cliff visibly repeat.

## Second list: the 20 biggest differences at eye level, and in the evening

Made at 4403862 by a second reviewer from 28 pictures at 1.65 m above the street (morning, day, dusk and night; "Walking the streets" in `docs/look_views.md`). Most visible first. People, vehicles, trees, fields and sky were left out. No usable night photo of Bamyan was found: entries 1 and 14 rest on other places and are **estimates**.

| # | Where | Game | Real | Source | Fix | Done |
|---|---|---|---|---|---|---|
| E1 | `baz_night`, `baz_eve` | an even warm wash; open shops no brighter than closed ones | light comes from open shop mouths and tubes; closed fronts are dark (Kabul) | [Kabul at night](https://en.prothomalo.com/photo/eglrif4z19) | lamps in the open shops with a spill on the walk, small street lamp pools, dark gaps; fewer shops open late | lamps.ts: open shops lit with their own closing hour, white street lamps, light pools |
| E2 | `baz_day`, `baz_dawn`, `baz_dusk` | awnings form one thin straight line | sagging tarps in many colours, some down to head height, brush on top | [street](https://www.flickr.com/photos/141515516@N07/26033599983) | more cloth, sag, front flaps, varied depth | more cloth, tarps, sag and patches |
| E3 | `baz_day`, `baz_dusk` | two-storey fronts are long uniform blocks | every building differs; glazed upper bays, boards upstairs, outside stairs | [main street](https://www.induscaravan.com/blog/re-discovering-afghanistan%EF%BC%9Abamiyan-valley/) | units of their own height and stuff, glazed bays, upper boards | rows split into houses of 1 to 3 bays, glazed upper floors |
| E4 | `vill_lane`, `vill_dusk` | field walls look like crazy paving of one height | loose stones piled unevenly, or mud walls with soft tops | [terraced fields](https://mattreichel.com/work/hazarajat), [wall](https://www.flickr.com/photos/raynayler/327860049) | mud, loose stone and earth banks in turn, broken outline | mud, loose stone and earth banks take turns |
| E5 | `lane_town`, `lane_dusk`, `plot_in` | the same green window in a ruled row, no doors | mostly blank wall, windows of all sizes, plank doors and gates | [Wibowo](https://agustinuswibowo.com/3049/bamiyan-three-years-after/) | blind bays, mixed windows and frames, a door per house | uneven windows, blind stretches, doors to the lane |
| E6 | `plot_in`, `plots_lane` | new brickwork with dark joints | mud plaster or rammed earth, few courses | [wall](https://www.flickr.com/photos/raynayler/327860049) | more mud and rammed earth, softer joints | half as many bare brick walls, joints washed over |
| E7 | `lane_town`, `lane_dusk`, `plots_lane` | drains are flat grey ribbons | real trenches with sides, rubbish and slabs | [street works](https://www.flickr.com/photos/unama/6586077773) | depth, lip, litter, slabs at doors | silt, a thread of water, slabs and poles to cross |
| E8 | `lane_town`, `baz_day`, `hillvil` | rooflines are bare and ruled | brush, straw, pole ends and junk at the edge | [terraced fields](https://mattreichel.com/work/hazarajat) | dishes and panels near the street edge, pole ends, uneven tops | brush, poles, dishes and panels at the edge |
| E9 | lanes, `baz_day` | no wires in the lanes, none to the shops | bundles along the fronts, poles in village roads | [main street](https://www.induscaravan.com/blog/re-discovering-afghanistan%EF%BC%9Abamiyan-valley/) | poles in built lanes, drops to shops and houses | bundles along the fronts, more lane poles |
| E10 | all fronts | no steel grilles | bars on shop fronts and windows, painted white or green | [street works](https://www.flickr.com/photos/unama/6586077773) | grilles on part of the ground windows and fronts | grilles on ground windows and four in ten shop doors |
| E11 | `hillvil`, `lane_town` | mud close up is popcorn or flat paint | straw, layers, streaks, patches, matt | [Wibowo](https://agustinuswibowo.com/3049/bamiyan-three-years-after/) | softer relief, layers, streaks | half the relief, courses and straw |
| E12 | `lane_town`, `plots_lane` | nothing leans against lane walls | poles, timber, stone heaps, brush | [bike shop](https://www.flickr.com/photos/rics-pics/2511321051) | one thing every 8 to 10 m | yards/lean.ts |
| E13 | all town pictures | writing only on neat boards | painted letters on walls, notices | [mud wall](https://www.flickr.com/photos/141515516@N07/26544112002) | painted numbers, notices, painted shop names | survey numbers and notices |
| E14 | `vill_night`, `southt_eve` | villages show no light at all | a solar grid supplies the town all day and night | [solar grid paper](https://proceedings.ises.org/conference/swc2015/papers/swc2015-0051-Foster.pdf) | a small warm window in a quarter of the houses until 22:00 | far windows glow, a bulb over one door in three, lights go out by the hour |
| E15 | `ghol_street`, Mac picture 13 | boulders with an even toy battlement; smooth faces end in a hard line | broken walls over most of the upper hill | [hill behind poplars](https://www.induscaravan.com/blog/re-discovering-afghanistan%EF%BC%9Abamiyan-valley/) | broken wall pieces in tiers, irregular tops | more broken walls in tiers, lower rock |
| E16 | `cliff_foot`, `vill_house` | grooves at equal spacing, level top; the west end is too smooth | unequal buttresses, deep clefts, jagged crest | [gallery](https://storypictureagency.photoshelter.com/gallery/Bamyan-Afghanistan-3/G0000KRuNpG7lg6o) | uneven spacing and depth, small crags at the west end | uneven grooves, ridges and crags at both ends |
| E17 | `cliff_foot`, `cliff_dusk` | caves are flat black holes | lit side walls, broken rooms, walled-up fronts | [cave homes](https://mattreichel.com/work/hazarajat) | a lit bevel, brown back wall, some mud-brick fronts | lit side walls, brown insides, walled-up rooms |
| E18 | `cliff_dusk`, `comp_dusk` | low sun leaves the cliff grey-brown | golden rock with strong shadows | [gallery](https://storypictureagency.photoshelter.com/gallery/Bamyan-Afghanistan-3/G0000KRuNpG7lg6o) | warmer low sun, more light in the shade | in the rock shader only, the sky is unchanged |
| E19 | `lane_town` | litter looks like toy blocks | dull crumpled scraps along drains | [bike shop](https://www.flickr.com/photos/rics-pics/2511321051) | crumpled shapes, dull colours, along the edges | faded crumpled scraps |
| E20 | `comp_day`, `comp_dusk` | the old arcade wall looks newly built | ragged tops, open arches, bare courses | [ruins](https://www.istockphoto.com/photo/view-of-bamiyan-valley-afghanistan-gm514776300-88258129) | broken top, two or three open arches, earth at the foot | bitten crest, open arches, bare bricks |

**Faults seen in the same pictures:** a plank floats over a wall and pale slivers stand off a wall end (`hillvil`); a box sign hides the last word of a shop name and wire ends hang loose beside signs (Mac pictures 33, 34); ruins on the cliff look melted and unclear white heaps lie at its foot (Mac picture 02); a lamp glow shows through a van (`baz_eve`). Done: the plank (a rain spout), the box sign, the wire ends. Open: the pale slivers, the melted ruins and white heaps, the glow through the van.

## Not checked

Anything that moves (walking, wind, water, traffic, dust, pop-in) and speed: these are still pictures from a cloud machine. No real night photo and no close summer set of today's bazaar was found. The shrine front, fuel stations and most government buildings and hotels had no usable photo. Horses, cats and the threshing team were not looked at. Many Flickr photo dates could not be read.

[SAT]: https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9
[wayback]: https://livingatlas.arcgis.com/wayback/
[p2012]: https://commons.wikimedia.org/wiki/File:Bamyan_Valley_in_2012.jpg
[p2007]: https://commons.wikimedia.org/wiki/File:The_City_of_Bamiyan.jpg
[pano]: https://commons.wikimedia.org/wiki/File:Bamyan,_Afghanistan_-_panoramio_(1).jpg
[whc]: https://commons.wikimedia.org/wiki/File:Cultural_Landscape_and_Archaeological_Remains_of_the_Bamiyan_Valley-109160.jpg
[field]: https://commons.wikimedia.org/wiki/File:Bamyan_field.jpg
[niche]: https://commons.wikimedia.org/wiki/File:Cultural_Landscape_and_Archaeological_Remains_of_the_Bamiyan_Valley-109152.jpg
[shadow]: https://commons.wikimedia.org/wiki/File:Giant_standing_Buddhas_of_Bamiyan_still_cast_shadows_120617-A-ZU930-013.jpg
[boys]: https://commons.wikimedia.org/wiki/File:Boys_with_bicycles_in_Bamyan-2012.jpg
[people4]: https://commons.wikimedia.org/wiki/File:People_of_Bamyan-4.jpg
[people5]: https://commons.wikimedia.org/wiki/File:People_of_Bamyan-5.jpg
