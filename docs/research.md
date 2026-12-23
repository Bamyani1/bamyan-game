# Bamyan, summer, pre-2021: build reference

Photos: `../refs/photos/` (40). Tags: **[S]** sourced, **[P]** seen in a reference photo, **[E]** my estimate from photos/maps, **[G]** general knowledge not checked against a source. Ask the owner (from Bamyan) to check every [E] and [G].

## Top 25 details that make it read as Bamyan

1. One long south-facing tan-pink cliff, flat-topped, ribbed by vertical erosion flutes, running about 1.3-1.5 km. [S][P]
2. Two huge empty niches near its ends, about 820 m apart: the west one bigger and trilobed, the east one a tall narrow arch. [S][P]
3. Hundreds of small black cave holes scattered and clustered between and around the niches, some with wooden doors. [S][P]
4. A faint ghost outline of the Buddha and a grid of square peg holes on the niche back wall. [P]
5. Heaps of rubble, white tarps, rope fences and shelters of stone fragments at the niche feet. [S][P]
6. Scaffolding (grey steel tube, yellow planks, yellow safety net) in a niche. [P]
7. Smooth bare pink-ochre hills rising behind and above the cliff. [P]
8. Snow streaks still on the blue Koh-e Baba to the south in summer. [P]
9. A very deep blue high-altitude sky (2500 m), hard sun, crisp shadows, dust near the ground. [P][S]
10. Dense rows of tall, thin, white-trunked poplars along roads, ditches and field edges; willows by water. [P]
11. Small irregular fields: potatoes (dark green ridges), golden wheat in July-August, alfalfa, a few sunflowers. [P][S]
12. Stone- and earth-banked irrigation ditches (jui) with fast clear water. [P]
13. Blank mud-walled compounds 2-3 m high with one door; flat mud roofs; corner towers on old qalas. [P]
14. One-storey bazaar units in mud brick, concrete and recycled shipping containers with windows cut in. [S][P]
15. Ruined mud-brick arcades of the old bazaar near the cliff. [P][S]
16. Donkeys carrying yellow jerrycans or huge striped woven sacks. [P]
17. Single-speed roadster bicycles and small 125 cc motorbikes, often red. [P]
18. Women in bright long dresses (pink, red, teal) with headscarves, faces mostly uncovered; schoolgirls in black dress and white scarf. [P]
19. Men in mixed dress: perahan tunban with waistcoat or jacket, but also jeans, work shirts, baseball caps. [P]
20. Dark green police Ford Rangers with "پولیس POLICE" and "بامیان" on the side, blue light bar, roll bar. [P]
21. Shahr-e Gholghola: a conical tan rubble hill with broken arcaded walls, a crown wall and a thin tower stub, facing the niches. [P]
22. Red and white painted stones marking uncleared and cleared ground around ruins. [S]
23. Gravel-and-plateau airport south of town with a small white turboprop and nothing much else. [P][S]
24. Chaikhana with a big metal samovar, floral teapots, red carpets, floor seating. [P, 1970s][G]
25. Hazaragi speech: ata (father), aba (mother), birar (brother), "shumo". [S]

## Hex palette

Sampled values are the median of a patch in one photo (camera and film casts included). The "albedo" column is my suggested texture colour before lighting [E].

| Surface | Sampled in sun | Sampled in shade / haze | Suggested albedo |
|---|---|---|---|
| Cliff conglomerate | #CDAE8D (close), #EEB66E (saturated film noon) | #6C5448; #8E7871 overcast | #B9987A |
| Cliff, evening | #E29442 | #7D6D6D cloudy red evening | (light, not albedo) |
| Cliff, summer morning backlit | | #5C554B | |
| Niche interior | #4A3A23 (warm back wall) | #46423F, #4F4849, #362B27 | #A88565 |
| Talus / rubble | #B8A395 | | #A8927F |
| Ground dust | #A8947F | | #A8947F |
| Dirt road | #ACA18B | #979390 | #A39684 |
| Cave floor / fresh cut rock | #D8B28D | | #C49C7A |
| Rammed earth parapet | #A06034 | | #9A6A48 |
| Mud-straw wall | | #857666 | #A58A6C |
| Flat mud roof | #9D9185 | | #9C8B78 |
| White paint | #D6D5D0 | | #DAD8D0 |
| Blue window paint | #C8E5F3 (highlight) | | #7FB4D0 |
| White headscarf | | #C0B5B1 | #E4E0DA |
| Police green | | | #1E5A44 [E] |
| Ripe wheat | #9D7D40 | | #B89A50 |
| Alfalfa | #3F5C19 | | #55782A |
| Potato plants | #556B44 | | #54703F |
| General field green | | #3A4E33 | |
| Tree foliage | | #2B371F; poplar #1E2919 | #3F5A2C |
| Poplar bark | #847270 | | #B5ADA0 |
| Sky zenith | #6AA8DB clear; #6C8BB7; #94A4BA hazy | | #5E8FC8 |
| Sky horizon | #C5C9C8 / #9FAABE | | #BCCCD8 |
| Far mountains | #B1CAE8 / #AAABAF | #79808F | #8C9CB8 |
| Foothills | #9A9377 | | |
| Hills behind cliff | | #75685F | #AD8E70 |
| Gholghola earth | #BFAC8B | #867666 hazy | #B39A78 |
| River glint | #8DA7C8 | | water #6F8A86 [E] |
| 2015 projection body / face | #AC9255 / #CDB26F | dusk cliff #373743 | emissive #D9B866 |

## Coordinate frame for the map [S: OpenStreetMap, ODbL; elevations open-meteo 90 m DEM]

Local metres, origin 34.8250 N, 67.8280 E (bazaar west end). x east = (lon-67.828)*91383, z north = (lat-34.825)*110950. In Three.js use (x, height, -z). Content spans about x -2000..+2200, y(north) -2200..+800.

| Feature | lat, lon (first point) | local (east, north) metres, polyline where several |
|---|---|---|
| West niche (55 m Buddha, Salsal) | 34.8295, 67.818 | (-914,499) |
| East niche (38 m, Shahmama) | 34.8317, 67.8266 | (-128,743) |
| Cliff foot line | 34.8288, 67.8166 | (-1042,422) (-713,599) (-439,710) (-329,743) (-27,721) (146,732) |
| Main through road (cliff side) | 34.8182, 67.8682 | (3674,-754) (2010,-133) (1206,277) (777,344) (320,455) (-256,455) (-521,377) (-813,344) (-1261,222) (-1426,255) |
| Bazaar street (خیابان بازار) | 34.8248, 67.8285 | (46,-22) (695,67) (1362,-100) |
| North-south link road (concrete) | 34.8239, 67.8258 | (-201,-122) (-247,399) |
| Shahid Mazari street | 34.8148, 67.8268 | (-110,-1132) (-183,-655) |
| River, flows east | 34.807, 67.7981 | (-2732,-1997) (-1426,-1287) (-302,-277) (-192,-155) (1188,178) (1965,-521) (3052,-555) |
| North jui below cliff | 34.8287, 67.8254 | (-238,411) (749,255) |
| West stream | 34.8237, 67.8134 | (-1334,-144) (-247,411) |
| Kakrak stream (joins from south) | 34.797, 67.8457 | (1617,-3107) (3244,-777) |
| Runway, asphalt 30 m wide, 2.2 km | 34.8058, 67.8062 | (-1992,-2130) (73,-1387) |
| Shahr-e Gholghola centre | 34.8182, 67.839 | (1005,-754) |
| Gholghola extent SW, NE (about 350x480 m) | 34.8165, 67.8364 | (768,-943) (1243,-588) |
| Sayed Ali Yakhsuz shrine + grove | 34.8283, 67.8228 | (-475,366) |
| Dept of Culture and Information | 34.82171, 67.8256 | (-219,-365) |
| Provincial assembly | 34.82146, 67.829 | (91,-393) |
| Police station | 34.80599, 67.82869 | (63,-2109) |
| Quran square | 34.81939, 67.82593 | (-189,-622) |
| Shuhada square | 34.81357, 67.83196 | (362,-1268) |
| Government hotel | 34.81991, 67.8255 | (-228,-565) |
| Silk Road Hotel | 34.822081, 67.823259 | (-433,-324) |
| Roof of Bamiyan hotel (hill, yurts) | 34.82054, 67.82297 | (-460,-495) |
| Zuhak hotel | 34.8254, 67.8385 | (960,44) |
| Old university | 34.82923, 67.83607 | (737,469) |
| Kakrak caves and small niche | 34.8165, 67.8513 | (2129,-943) |

Heights (approximate, DEM): bazaar 2496 m; river 2504; cliff foot 2508-2514; ground just above cliff 2600-2650; Gholghola summit 2598 over a 2527 base; airport 2572-2575. Build: cliff 90-110 m above its foot, Gholghola hill 70-100 m, airport plateau 70-80 m above the river. The DEM is coarse, so check against photos.

## 1. The cliff and niches

**Cliff**
- Length: OSM cliff line 1.3 km; "about 1.5 km" (Wikipedia); site "more than 1000 m" laser scanned (Toubekis). [S] Faces south.
- Rock: soft conglomerate and sandstone/siltstone. Horizontal beds with rounded pebbly bulges; vertical rain flutes and gullies, strongest in the top third; pale rounded talus aprons between buttresses. [P]
- Silhouette: long near-level top with vertical ribs, a few notches and one taller buttress; niches sit toward both ends; higher smooth hills behind. See `cliff_wall_1977_before_destruction`, `cliff_full_from_road_morning_2021`. [P]
- Foot: bare trodden dust, then long low flat-roofed sheds/depots and ruined mud walls, then fields and poplars. [P]

**Niches**

| | West (Salsal, male) | East (Shahmama, female) |
|---|---|---|
| Statue height [S] | 55 m | 38 m |
| Niche height [S] | 58 m | 38 m (one rock report says about 40) |
| Width [E] | 22-25 m at base, about 15 m at head | 14-16 m |
| Depth [E] | 12-18 m | 8-12 m |
| Shape [S][P] | trilobed: round head alcove, stepped-in shoulders, wide body flaring slightly down | tall straight-sided arch, rounded top, slightly narrower at head |

- No published width or depth found. Proxies [S]: the west rubble heap was measured at 8 m high, 22 m wide, 16 m deep (about 1400 m3, ICOMOS); Maitland (1885) put niche depth at about twice the figure's thickness.
- Inside today (2004-2021) [P][S]: no statue. Ghost relief of shoulders, robe and legs on the back wall; rows of square beam/peg holes; broken stubs of the lower legs and feet; old brick buttress repairs (Indian restoration 1969-78) and newer consolidation; rubble with tarps at the foot; post-and-rope fence; blue information sign. East niche was fully scaffolded during consolidation in the mid-2000s; the west niche held scaffolding from the mid-2010s. Exact scaffold state by year is uncertain.
- Between the two: smaller niches, including two for seated Buddhas, roughly equally spaced (Maitland: about 137 m steps). One is empty with shoulders, about 18-21 m; one had a seated figure about 12 m, called "Bacheh" (child). Exact positions not found; place them near x -650 and -390 along the cliff line [E]. [S for existence and sizes]

**Caves**
- About 700 (ICOMOS) to more than 1000 (Toubekis, Wikipedia). [S]
- Openings mostly 1-2.5 m, arched, square or round-topped, some in a recessed arch; a few have rough wooden door frames; many are just dark holes. Irregular horizontal tiers, densest around the niches and low down. [P]
- Interiors: plastered square or octagonal rooms, domed or lantern ceilings, rings of small arched niches, soot-blackened. Wall-painting traces in a minority. [S][P `caves_inside`]
- Lived in: historically and by returnees after 2001, with low mud walls screening entrances. By the 2010s many families had been moved out. [S, resettlement detail uncertain] In game, show a few inhabited caves away from the niches: curtain, door, smoke stain, laundry, jerrycans [E].

**Stairs, galleries, top of head**
- Rock-cut stair corridors inside the cliff on both sides of a niche, about 1.2 m wide, rounded ceiling, grey-white plaster, worn or wooden-plank steps, steel pipe handrail, dark, with window openings into the niche. [P `niche_top_of_head`, `niche_stairway_top`]
- The climb in the east niche reaches a gallery at head height behind where the head was; visitors go with a guide/key holder. Railings are steel pipe with a wooden toe board; some flights are rebuilt in baked brick. [S][P]
- Tickets: about 300 Afs, sold at a pink building south of the road facing the large Buddha; one ticket also covers Gholghola and Zuhak (Wikivoyage). [S]

Sources: https://en.wikipedia.org/wiki/Buddhas_of_Bamiyan · https://en.wikipedia.org/wiki/Bamyan · https://www.icomos.de/data/pdf/xix-0421-1302-46.pdf · https://www.cipaheritagedocumentation.org/wp-content/uploads/2018/12/Toubekis-e.a.-Preservation-and-Management-of-the-UNESCO-World-Heritage-Site-of-Bamiyan_Laser-Scan-Documentation-and-Virtual-reconstruction-of-the-Dest.pdf · https://en.wikivoyage.org/wiki/Bamiyan · openstreetmap.org · api.open-meteo.com

## 2. Town and bazaar

**Layout**
- A linear town. The through road runs east-west just below the cliff; the newer bazaar street runs east-west about 500 m south of it; a concrete link joins them. Fields and compounds fill the gap between bazaar and cliff. Government, NGO and hotel buildings climb the slope south-west and south; the airport plateau is beyond. [S OSM][P `town_bamyan_panorama_2`]
- The old bazaar at the cliff foot was destroyed in the 1990s; its ruined pointed-arch bays (about 4 m) remain. [S][P `town_local_people`]
- "New town" areas lie on the southern plateau near the airport and new university campus: wider graded roads, scattered concrete buildings on bare ground. [S OSM for positions, E for look]

**Bazaar kit** [S][P][E for sizes]
- Unit: 3-4 m wide, 3 m high, one storey, flat roof with timber pole ends; some two-storey concrete with balconies and green metal railings.
- Front: folding wooden plank doors (older) or steel roller/leaf shutters painted blue, green or red; a small awning of corrugated sheet or cloth; goods spilling onto the step.
- Shipping containers (teal, rust, blue) used as shops with a cut-in window.
- Signs: hand-painted or printed vinyl, Dari first, some English; e.g. "هوتل / HOTEL" on a red board.
- Goods: flour and rice sacks, potatoes, onions, cabbages, melons, naan, cooking oil tins, cloth bolts, clothes, plastic jugs, jerrycans, hardware, solar panels and batteries, phone cards, felt rugs (namad), kilims (gelim), jewellery, books, car and motorbike repair.
- Street: packed gravel or cracked asphalt, open stone-edged ditch along one side, parked motorbikes, handcarts, dogs.

**Materials and compounds**
- Pakhsa (rammed mud in 0.5-0.8 m lifts) and sun-dried brick with straw-mud plaster; fired brick and concrete block for newer work; stone footings. [P][G]
- Compound walls 2-3 m, one metal or wooden gate (blue or green common [G]), house inside, small windows, wooden roof spout, fodder and dung cakes stacked on roofs. [P][E]
- Roofs: flat mud over poplar poles, slight parapet; new public buildings have pitched blue or red corrugated metal. [P][G]
- Power: thin wooden or metal poles, sagging wires; unreliable supply, many solar panels and small generators. [S][P]
- Mosques: modest, flat or small white dome, loudspeakers on a thin steel lattice "minaret". No grand historic minaret in the valley core. [P]
- Sayed Ali Yakhsuz shrine sits in a tree grove just east of the bazaar per travel writing; OSM places a node west at x -475. Confirm with the owner.

**Civic places**
- Department of Information and Culture, provincial assembly, municipality, police, hospital, university: see coordinate table. The UNESCO Bamiyan Cultural Centre was designed by competition in 2015 and under construction before 2021 on a slope facing the cliff [G]; do not model it as finished. A site depot/store of artefacts stood near the west niche and by the Culture department (The Art Newspaper). [S]
- Hotels: Silk Road, Highland, Roof of Bamiyan (yurts on a hill), Zuhak, government hotel. Restaurants serve kebab and rice; upstairs terraces look at the cliff. [S]
- Women's craft bazaar near the cliff sells felt, kilims, spices. [S]

Sources: openstreetmap.org · https://en.wikivoyage.org/wiki/Bamiyan · https://www.afghanistan-analysts.org/en/reports/context-culture/traveling-bamyan/ · amu.tv · https://www.theartnewspaper.com/2022/02/10/afghanistans-bamiyan-valley-will-collapse-in-the-next-ten-years

## 3. Nature, light, climate

- **River**: small. A shallow braided stream, roughly 5-15 m of water in a wider gravel bed [E], gravel bars, grassy and willow banks; grey-green to reflective blue, browner after spring melt. Folady and Kakrak side streams. [S OSM][P `nature_river_zuhak`, which is east of the map]
- **Jui**: 0.5-3 m wide, stone or earth banks, footbridges of poles or a stone slab, fast clear water. [P]
- **Trees**: Lombardy-type poplars 10-20 m, narrow, pale trunks, planted in tight rows and clumps; round-crowned willows along water; a few apricot/apple in yards [G].
- **Fields**: irregular plots 20-60 m [E] with low earth or stone edges. Potato (the main cash crop) on ridges, wheat and barley, field pea, beans, alfalfa. In July green with golden patches; harvest stooks and threshing floors in August-September. [S][P]
- **Slopes**: bare, no trees; scattered grey-green thorn tufts. [P]
- **Koh-e Baba**: south/south-west horizon, peaks to about 5000 m [S/G], blue-grey with thin summer snow streaks, not a full white wall. [P `cliff_whc_b`]
- **Climate** (NOAA 1961-90 via Wikipedia) [S]

| | Jun | Jul | Aug |
|---|---|---|---|
| High C | 24.1 | 26.3 | 26.1 |
| Low C | 8.5 | 10.0 | 8.8 |
| Rain mm | 9.5 | 3.1 | 1.7 |
| Sun hours | 357 | 373 | 358 |

- **Sun** (computed for 34.8 N, UTC+4:30, solar noon about 12:00): mid-June sunrise azimuth about 61 deg, sunset about 299 deg, noon altitude about 79 deg (hill horizons delay actual rise). The south-facing cliff gets direct sun only from roughly 09:00 to 15:00; early and late it is backlit or grazed. Noon sun is steep, so niche tops throw deep shadow. Best golden light on the niches is mid-morning.
- **Atmosphere**: clear deep blue mornings, pale horizon, afternoon wind lifting dust, dust plumes behind vehicles, puffy cloud sometimes, cool nights. [P][G]

Sources: https://en.wikipedia.org/wiki/Bamyan · openstreetmap.org · reference photos

## 4. Shahr-e Gholghola

- "City of Screams/Sighs": fortified citadel of about the 11th-12th century (Ghurid period), about 16 ha, taken by Genghis Khan in 1221. [S]
- Legend [S]: Genghis's grandson Mutugan is killed by an arrow; in revenge the city is destroyed. A princess (Lala Khatun), angry at her father's remarriage, betrays the secret water channel. Versions differ; tell it as a legend.
- Shape [P]: one isolated conical hill about 350 x 480 m at the base, 70-100 m high [E]; tan-grey earth and boulders; stepped rings of broken walls; arched openings and blind arcades; round and square tower stubs on the flanks; a crowning rectangular wall; one thin standing fragment like a finger. Lower terrace has conserved domes (a row of four low mud-plastered domes) and capped walls.
- Around it: poplar grove and fields at the foot, ploughed brown plots, a small parking patch, utility poles. [P]
- Path: a winding dirt footpath, loose gravel; checkpoint/guard at the base; 15-20 minutes' walk from the centre. Summit view looks north-west to the whole cliff, the best establishing shot in the game. [S][P]
- Mines [S]: partly demined. Wikivoyage: white-painted rocks mark cleared paths, red-painted rocks mark uncleared ground. Use white/red stones as the in-world boundary; never make a mine explosion a gag.

Sources: https://en.wikipedia.org/wiki/Shahr-e-Gholghola · https://visit-bamyan.com/city-of-screams-gholghola/ · https://en.wikivoyage.org/wiki/Bamiyan

## 5. People and daily life

**Summer clothing** [P][S, colours partly E]

| Who | Wear | Colours |
|---|---|---|
| Men | perahan o tunban (knee-length shirt, loose trousers) + waistcoat or suit jacket; or work shirt/T-shirt with jeans or tunban; sandals, plastic shoes, sneakers | grey-green, olive, tan, brown, navy, maroon, black |
| Head (men) | bare, baseball cap, embroidered skull cap, white scarf tied for field work; turban mostly on older men (white, black, blue-grey) | |
| Elders | longer coat, pale shawl (patu), beard, turban or wool cap, stick | cream, grey, brown |
| Women | long dress or skirt, loose trousers, large headscarf (chador) sometimes drawn across the face in dust; silver jewellery for occasions | pink, red, maroon, teal; black or grey shawl; older women darker |
| Schoolgirls | black dress, white cotton scarf | |
| Boys | jackets, sweaters, jeans or tunban, often bare-headed | dark with one bright item, teal backpack |
| Girls | bright dresses over trousers, small scarf | |

- Fabric: barak (handwoven wool) for coats in cold months; not a summer look. Faces: rosy sunburnt cheeks on children. [S][P]
- Cliches to avoid: every man turbaned or armed; women in blue burqas (very rare here [G]); camels as Hazara transport (those are mostly seasonal Kuchi nomads); uniform dusty brown clothes.

**Trades** [P][S]: potato and wheat farmer (long-handled shovel, bel), herder, donkey carter, water carrier, shopkeeper, baker (tandoor), chaikhana keeper, potter, mason making mud bricks, mechanic, money changer [G], guide/site guard, teacher, NGO driver, handicraft woman (felt, embroidery).

**Daily life**
- Chaikhana: samovar with flue pipe, teapot per customer, green or black tea, glasses, sugar/sweets, cushions on raised carpeted floor; travellers sleep there. [P][S]
- Food [G]: naan from a tandoor (long flat loaves stacked), bolani (fried flatbread filled with potato or leek), qurut (dried yoghurt balls) and the qurut bread dish, boiled potatoes, shorwa, dugh, apricots and mulberries in season.
- Dambura: two-string long-necked lute, the Hazara sound; play it from a chaikhana radio. [G]
- Buzkashi: mounted game, mainly a cooler-season or festival event, so keep it as talk or a poster in summer. [S Tolo/G]
- Women's cycling: Bamyan team of about 12, coach Zahra Hussaini, cycling arrived around the early-to-mid 2010s. A game NPC may be "a girl with a bicycle"; do not use real names. [S] Skiing: Bamyan Ski Club and a winter tourism festival exist; in summer only a sticker or poster. [G]
- Animals: donkeys (very common), fat-tailed sheep, goats, small cattle, chickens, shaggy black-and-tan dogs. [P]

Sources: https://en.wikipedia.org/wiki/Hazara_clothing · https://en.wikipedia.org/wiki/Hazara_culture · https://pajhwok.com/?p=230641 · https://www.aljazeera.com/sports/2015/11/24/female-cyclists-face-challenges-in-afghanistan · https://tolonews.com/node/161157 · reference photos

## 6. Vehicles

- **Drive on the right.** Many cars are used Japanese imports, some with the wheel on the right, mixed with left-hand drive. [S plates article / G]
- Common [G unless marked]: Toyota Corolla sedan and estate (white, silver, beige; yellow-and-white as Kabul taxi), shared Toyota HiAce/TownAce minivans (white, Kabul route) [S], Hilux, Land Cruiser (white, UN/NGO with whip antennas), 125 cc motorbikes (red, black) with carpet seat covers [P], zarang three-wheeled cargo motorbikes (red/blue), Kamaz and old Mercedes trucks with painted panels and chains, tractors with trailers, bicycles [P].
- Roof loads: sacks of potatoes, bedding, jerrycans, lashed high.
- **Plates** [S]: 420 x 175 mm, bilingual, province بامیان / code BMN. Private white with black (PRV/ش), taxi yellow with black (T/ت), lorry white (ل), motorcycle (م), rickshaw (TRC/ر), government black with white, UN blue, bus yellow. Use invented numbers.
- **Police** [P `police_bamyan_ranger_2008`, `_2013`]: Ford Ranger double cab, dark green; white "پولیس POLICE" and "بامیان" on doors, round police emblem, large white unit number; blue light bar with white spotlight; black bull bar; roll bar in the bed, sometimes with a mounted machine gun; unit text in white Persian on the hood. Officers 2008: grey-blue uniform and field cap; 2013: black fleece. The 2013 truck has a portrait sticker on the windscreen: omit it.
- Town wrecks: OSM marks two old tank hulks (local about (-920,340) and (-100,-510)). Optional; keep unmarked.

Sources: https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Afghanistan · https://taskandpurpose.com/news/hell-afghan-army-pickup-trucks-iraq/ · https://en.wikivoyage.org/wiki/Bamiyan · Commons police photos

## 7. Language

Codes: **H** Hazaragi word sourced from Wikipedia (fa/en); **K** Hazaragi glossary on kabulpress.org or mashal.org; **D** standard Dari from DLI course or Wikivoyage phrasebooks; **C** line composed by me from those words or from general Dari. **Every C line needs the owner's check before voice recording.** "bachekhu" and "khobe?" came with the brief; I found no source for them (the particle "khu" and "bacha" = boy are sourced).

| # | Persian script | Latin | English | Src |
|---|---|---|---|---|
| 1 | سلام | salaam | hello | D |
| 2 | سلام علیکم | salaam alaikum | peace be upon you | D |
| 3 | چطور استین؟ | chetor asten? | how are you? | D |
| 4 | خوب استم | khub astom | I'm fine | D |
| 5 | خوب استی؟ جور استی؟ | khub asti? jor asti? | you well? in good health? | C |
| 6 | مانده نباشی | manda nabashi | may you not be tired (greeting a worker) | C |
| 7 | زنده باشی | zenda bashi | may you live (reply/thanks) | C |
| 8 | تشکر | tashakor | thank you | D |
| 9 | قابل تشکر نیست | qabel-e tashakor nest | don't mention it | D |
| 10 | بفرمایین | befarmayin | please, come in / help yourself | D |
| 11 | ببخشین | bebakhshin | excuse me | D |
| 12 | خدا حافظ | khoda hafez | goodbye | D |
| 13 | صبح بخیر | sobh bakhair | good morning | D |
| 14 | شب بخیر | shaw bakhair | good night (shaw = night, H) | D/H |
| 15 | شباش! | shabash! | well done! | H |
| 16 | نامت چیه؟ | namet chiya? | what's your name? | C |
| 17 | آته! | ata! | father! | H |
| 18 | آبه! | aba! | mother! | H |
| 19 | بیرار، کمک کو | birar, komak ko | brother, help | H/C |
| 20 | آو بیار | aw biyar | bring water | H/C |
| 21 | موری؟ | mori? | are you going? | K |
| 22 | کجا موری؟ | kuja mori? | where are you going? | K/C |
| 23 | قه ره؟ | qa ra? | really? | K |
| 24 | خو! | khu! | oh! / right | H |
| 25 | توخ کو! | tokh ko! | look! | K |
| 26 | سیل کو | sayl ko | have a look | D |
| 27 | اموتر که مه موگوم کو | amutar ke ma mogom ko | do as I say | C (ma, mogom: H/K) |
| 28 | چای تازه دم! | chai-ye taza dam! | fresh tea! (call) | C |
| 29 | نان گرم! | nan-e garm! | hot bread! | C |
| 30 | کچالوی بامیان! | kachalu-ye Bamyan! | Bamyan potatoes! | C |
| 31 | بیا که ارزان است | biya ke arzan ast | come, it's cheap | C |
| 32 | چند است؟ | chand ast? | how much? | D |
| 33 | بسیار قیمت است | besyar qimat ast | too expensive | C |
| 34 | مواظب باش! | movazeb bash! | watch out! | D |
| 35 | کمک! | komak! | help! | D |
| 36 | دزد ره بگیرین! | dozd ra begirin! | catch the thief! | C (ra: H) |
| 37 | قوله غای! | qola-ghay! | thief! (local word) | K/H |
| 38 | پولیس ره خبر موکنم | polis ra khabar mokonom | I'll tell the police | C |
| 39 | ایستاد شو! | estad sho! | stop! | C |
| 40 | دست نزن! | dast nazan! | don't touch! | C |
| 41 | پت شو! | put sho! | hide! | C |
| 42 | اونجی نرو، ماین است | onji naro, mayn ast | don't go there, mines | C |
| 43 | چوغزگ | chughzak | spy, informer | K |
| 44 | چور کدو | chur kadu | stealing/looting | K |
| 45 | گیته | gita | keeping watch, guard | K |
| 46 | چل قاو | chal-qaw | liar, smooth talker | K |
| 47 | جی بولغه | ji-bulgha | lazybones | K |
| 48 | بی عقل! | be-aql! | idiot (mild) | C |
| 49 | مندخسو استم | mandakhso astom | I'm worn out | K/C |
| 50 | غم نداری، بز بخر | gham nadari, boz bekhar | no worries? buy a goat (proverb) | H |

Grammar flavour [H]: ده = in, ره = object marker, مه = I/my, شمو = you, -شی = his/her ("khana-shi"), -واری = like, echo plurals ("bacha-macha", "kitab-mitab"), "aga" if, "lakin" but, "paqat" only. Delivery: n often becomes w/u (mehman to mehmu), b to w (aftab to aftaw). [K]

**Names** [G, common Afghan Shia names, not a sourced ranking; Shia names being common among Hazara is sourced]
- Male: Ali, Hussain, Hassan, Reza, Mohammad, Jawad, Mahdi, Abbas, Qasim, Sakhi, Juma, Nadir, Karim, Yaqub, Sharif.
- Female: Fatima, Zahra, Zainab, Sakina, Masuma, Maryam, Gulsum, Gul Bibi, Shirin, Latifa, Marzia, Nargis, Razia, Halima, Amina.
- Honorifics: Kaka (uncle/older man), Mama (maternal uncle), Khala (maternal aunt), Ama (paternal aunt), Bibi (elder woman), Haji, Karbalayi, Sayed, Agha, Ustad (master/teacher), Arbab (village headman [S]), -jan (dear). "Bola" as buddy/cousin is unverified.

Sources: https://fa.wikipedia.org/wiki/گویش_هزارگی · https://en.wikipedia.org/wiki/Hazaragi_dialects · https://www.kabulpress.org/article49959.html · https://mashal.org/blog/ترجمه-ی-لهجه-و-گویش-هزاره-گی-به-دری/ · https://en.wikivoyage.org/wiki/Dari_phrasebook · https://en.wikivoyage.org/wiki/Persian_phrasebook · DLIFLC Dari course (fsi-languages.yojik.eu)

## 8. Looting, protection, and the 2015 projection

**What is sourced**
- Looters have cut wall paintings from Bamyan caves, sold on to markets including the UK and Japan; professional cutters from Pakistan are mentioned. [S]
- Buddhist manuscripts on birch bark, palm leaf and vellum (over 10,000 fragments in the Schoyen Collection) are said to come from caves in the Bamyan area; exact find spot unknown and provenance disputed. [S]
- The usual exit for Afghan antiquities is Pakistan (Peshawar, on to Karachi); one reported method hid pieces in drums of honey (not a Bamyan case). [S]
- After August 2021, site depots were raided (a Buddha head and coins). Outside the game's period; use only as proof of plausibility. [S]
- UNESCO supported the Ministry of Information and Culture with site guards and security from 2008; the property has been on the World Heritage in Danger list since 2003. [S]

**Objects for missions** [S/G]: small stucco or clay Gandharan-style Buddha heads (10-30 cm, buff, traces of paint), birch-bark rolls in a clay pot or tin, copper and silver coins, cut wall-painting squares on plaster backed with cloth (ochre, red, lapis blue), carved schist fragments, pottery.

**Mission logic** [E, invented]: night digging in unwatched caves and on Gholghola's flanks; objects moved in potato sacks, flour sacks or under a minivan seat; middleman in the bazaar; out by road east (Shibar) or south-east (Hajigak) to Kabul, then Pakistan. Protectors: Information and Culture staff, unarmed or lightly armed site guards, police, village elders, archaeologists. Keep villains as invented individuals driven by money; no ethnic, national or religious label as the villain.

**2015 light projection** [S][P `projection_2015_*`]
- 6-7 June 2015, by a Chinese couple (Zhang Xinyu and Liang Hong; some reports print other names), with a projector reported at about US$100-120k. Some 150 local people watched; there was music.
- Look: after dark, a full-height standing Buddha filling the niche, warm gold/amber, semi-translucent so the rock texture and dark horizontal bands show through; face with half-closed eyes, ushnisha, long robe with concentric folds; soft edges; slight glow on the niche walls. Surrounding cliff near black-blue, a few lit tents and vehicle lights.
- Rig: projector on a scaffold tower about 3-4 m high facing the niche, generator [E], white tent/gazebo, parked vehicles, cables, crowd sitting and standing on bare ground.
- Which niche: reports say the tallest (west), but the niche outline in the available photos does not clearly show the trilobed shape. Treat as west niche, unconfirmed.
- In engine: additive emissive decal/projective texture multiplied by rock albedo, core #D9B866, face #E8CC80, flicker on start-up, dust in the beam.

Sources: https://link.springer.com/chapter/10.1007/978-3-030-51316-0_4 · https://www.theartnewspaper.com/2002/09/01/oslo-buddhisms-dead-sea-scrolls-for-sale-to-norway · http://paul-barford.blogspot.com/2010/11/the-schoyen-manuscripts-bamiyan.html · https://www.newsweek.com/treasures-tombs-144695 · https://isac.uchicago.edu/sites/default/files/uploads/shared/docs/Research/Stein%202015-Afghan%20Cultural%20Heritage%20authorcopy%20copy.pdf · https://whc.unesco.org/en/soc/457 · https://tribune.com.pk/story/902541/ · https://www.chinadaily.com.cn/culture/2015-06/12/content_20988202.htm · https://www.lionsroar.com/afghanistans-giant-buddhas-rise-again-with-3d-light-projection/

## 9. Sensitivities

- No Taliban, militia or party flags, logos or slogans; no leader or martyr portraits (they appear on real windscreens and walls; leave them out). The pre-2021 black-red-green flag is accurate on official buildings; use sparingly.
- No sect or ethnic conflict as plot or banter; no ethnic slurs or slur-like nicknames; do not mock Hazara features or accent.
- No massacre, war grave or memorial content as scenery or spectacle. The statues' destruction is a fact the characters feel; do not stage it or make it destructible.
- Do not copy faces from the reference photos, especially children. No real private people, no real officials, guides or athletes by name.
- Shrines and mosques: no combat, looting, climbing or vehicles inside. Prayer is background, not a gag.
- The game must not teach real smuggling technique or reward looting; the player recovers objects.
- Women: show them working, studying, cycling, trading; no harassment gags, no forced unveiling, and NPCs may decline to be photographed.

## Not found or unconfirmed

- Niche widths and depths; positions of the seated-Buddha niches; true cliff height (DEM only).
- A summer close-up of the present-day bazaar street; town photos of the bazaar are distant, 1970s or partial.
- Sources for "bachekhu" and "khobe?"; a sourced ranking of Hazara names; native-checked dialogue.
- Which niche the 2015 photos show; a free-licence projection photo.

## Photo credits

Reuse or shipping needs attribution per licence; the two projection images are reference only. Many street, people and nature shots are from the 1970s or autumn: use them for shapes, not for season or vehicles.

- `airport_flight_arrives.jpg` — CC BY 2.0; Tracy Hunter; 2007-09-15; https://commons.wikimedia.org/wiki/File:Flight_Arrives_to_Bamiyan.jpg
- `caves_closeup.jpg` — CC BY 2.0; Tracy Hunter from Kabul, Afghanistan; Unknown da; https://commons.wikimedia.org/wiki/File:Caves_near_the_Buddhas_of_Bamiyan.jpg
- `caves_inside.jpg` — CC BY 2.0; Tracy Hunter; 2007-09-14; https://commons.wikimedia.org/wiki/File:Inside_one_of_the_Caves_of_Bamiyan.jpg
- `cliff_2012_valley.jpg` — Public domain; Sgt. Ken Scar (U.S. Armed Forces); Taken on 1; https://commons.wikimedia.org/wiki/File:Bamyan_Valley_in_2012.jpg
- `cliff_full_from_road_morning_2021.jpg` — CC BY-SA 4.0; Hasefi88; 2021-04-02; https://commons.wikimedia.org/wiki/File:Morning_view_to_Buddha_from_the_road_April_2021.jpg
- `cliff_wall_1977_before_destruction.jpg` — CC BY 3.0; Paul Dober; 12 Septemb; https://commons.wikimedia.org/wiki/File:Bamiyan,_the_rockwall_with_the_statues_of_Buddha_in_1977_before_the_great_loss._-_panoramio.jpg
- `cliff_whc_a.jpg` — CC BY-SA 3.0 igo; Alessandro Balsamo; 2006-08-02; https://commons.wikimedia.org/wiki/File:Cultural_Landscape_and_Archaeological_Remains_of_the_Bamiyan_Valley-109152.jpg
- `cliff_whc_b.jpg` — CC BY-SA 3.0 igo; Ron Van Oers; ; https://commons.wikimedia.org/wiki/File:Cultural_Landscape_and_Archaeological_Remains_of_the_Bamiyan_Valley-109160.jpg
- `gholghola_mountains.jpg` — CC BY-SA 4.0; EFarid; 2020-03-04; https://commons.wikimedia.org/wiki/File:02-_Gholghola_Mountains.jpg
- `gholghola_overview.jpg` — CC BY-SA 4.0; WilliamEHenry; 2009-09-09; https://commons.wikimedia.org/wiki/File:Shahr-e-Gholghola.jpg
- `gholghola_wall_b.jpg` — CC BY-SA 4.0; EFarid; 2020-03-04; https://commons.wikimedia.org/wiki/File:20-_Gholghola_Wall.jpg
- `nature_bamyan_field.jpg` — CC BY-SA 4.0; Monikajoannah; 2019-07-27; https://commons.wikimedia.org/wiki/File:Bamyan_field.jpg
- `nature_compounds_poplars_autumn.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Compounds_and_autumn_poplars_in_the_Bamiyan_Valley.jpg
- `nature_herders_poplar_lane.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Herders_on_a_poplar-lined_lane_in_the_Bamiyan_Valley.jpg
- `nature_irrigation_channel_cliffs.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Irrigation_channel_and_cliffs_in_the_Bamiyan_Valley.jpg
- `nature_river_zuhak.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Shahr-e_Zuhak_and_the_river_in_the_Bamiyan_Valley.jpg
- `niche_scaffold_a.jpg` — CC BY 2.0; Tracy Hunter; 2007-09-12; https://commons.wikimedia.org/wiki/File:Scaffolding_in_Bamiyan.jpg
- `niche_scaffold_b.jpg` — CC BY 2.0; Tracy Hunter; 2007-09-12; https://commons.wikimedia.org/wiki/File:Scaffolding_in_Bamiyan_2.jpg
- `niche_shadows_2012.jpg` — Public domain; Sgt. Ken Scar; Taken on 1; https://commons.wikimedia.org/wiki/File:Giant_standing_Buddhas_of_Bamiyan_still_cast_shadows_120617-A-ZU930-013.jpg
- `niche_stairway_top.jpg` — CC BY 2.0; Tracy Hunter; 2007-09-12; https://commons.wikimedia.org/wiki/File:Stairway_to_the_top_in_Bamyan.jpg
- `niche_top_of_head.jpg` — CC BY 2.0; Tracy Hunter; 2007-09-12; https://commons.wikimedia.org/wiki/File:Top_of_Buddhas_Head_in_Bamiyan.jpg
- `people_boys_bicycles.jpg` — Public domain; Sgt. Ken Scar (U.S. Armed Forces); 2012-06-17; https://commons.wikimedia.org/wiki/File:Boys_with_bicycles_in_Bamyan-2012.jpg
- `people_farmers.jpg` — Public domain; Sgt. Ken Scar (U.S. Armed Forces); Taken on 1; https://commons.wikimedia.org/wiki/File:Afghan_farmers_in_Bamyan-2.jpg
- `people_group.jpg` — Public domain; Sgt. Ken Scar (U.S. Armed Forces); 2012-06-24; https://commons.wikimedia.org/wiki/File:People_of_Bamyan-4.jpg
- `people_men_mudbrick_wall.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Three_men_sitting_against_a_mud-brick_wall_in_Bamyan_Province.jpg
- `people_potato_boy.jpg` — Public domain; USAID, not specified; Not specif; https://commons.wikimedia.org/wiki/File:Bamyanpotatoboy.jpg
- `people_schoolgirls.jpg` — Public domain; Sgt. Ken Scar (U.S. Armed Forces); Taken on 1; https://commons.wikimedia.org/wiki/File:Hazara_schoolgirls_in_Bamyan,_Afghanistan.jpg
- `people_women_water.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Women_carrying_water_beneath_the_cliffs_of_the_Bamiyan_Valley.jpg
- `town_bamyan_panorama_2.jpg` — CC BY 3.0; seair21; Taken on 1; https://commons.wikimedia.org/wiki/File:Bamyan,_Afghanistan_-_panoramio_(1).jpg
- `town_chai_shop_interior.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Interior_of_the_Marco_Polo_chai_shop_in_Bamyan.jpg
- `town_city_overview.jpg` — CC BY 2.0; Tracy Hunter; 2007-09-18; https://commons.wikimedia.org/wiki/File:The_City_of_Bamiyan.jpg
- `town_donkeys_lane.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Laden_donkeys_on_a_lane_in_Bamyan.jpg
- `town_local_people.jpg` — CC BY-SA 3.0; Jaffnaanna; 2011-09-10; https://commons.wikimedia.org/wiki/File:Local_people_in_Bamyan.JPG
- `town_main_street_cliff_1970s.jpg` — CC BY-SA 3.0 pl; Marek Bero; 1976date Q; https://commons.wikimedia.org/wiki/File:G%C5%82%C3%B3wna_ulica_miasteczka._Widoczna_%C5%9Bciana_Budd%C3%B3w_-_Afganistan_-_001900n.jpg
- `town_overview_from_statues.jpg` — CC BY-SA 3.0; Jaffnaanna; 2011-09-10; https://commons.wikimedia.org/wiki/File:Overview_of_area_in_Bamyam,_from_Buddha_statues.JPG
- `view_from_niche_valley.jpg` — CC BY 2.0; Wendy Tanner; Autumn 197; https://commons.wikimedia.org/wiki/File:Bamiyan_Valley_from_the_Buddha_niches.jpg
- `police_bamyan_ranger_2008.jpg` — CC BY-SA 4.0; Viktor Pinchuk; 2008; https://commons.wikimedia.org/wiki/File:%D0%91%D0%B0%D0%BC%D0%B8%D0%B0%D0%BD,_%D0%BF%D0%BE%D0%BB%D0%B8%D1%86%D0%B8%D1%8F.jpg
- `police_bamyan_ranger_2013.jpg` — Public domain; Spc. Jenny Lui; 2013-03-10; https://commons.wikimedia.org/wiki/File:ANSF_in_Bamiyan_Province_130311-A-TT389-020.jpg
- `projection_2015_crowd_dusk.jpg` — news photo, COPYRIGHT, internal reference only, never ship; https://www.lionsroar.com/afghanistans-giant-buddhas-rise-again-with-3d-light-projection/
- `projection_2015_night_small.jpg` — news photo, COPYRIGHT, internal reference only, never ship; via Hyperallergic coverage of the 2015 projection (image file buddhasproject-front.jpg)
