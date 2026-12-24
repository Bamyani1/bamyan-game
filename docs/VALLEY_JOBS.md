# Work in the valleys and at the lakes

The land outside the town is large. These jobs give people a reason to go there. They work like the side jobs of the town (`src/game/life`, class `Act`): E starts them, the journal (J) and the map show them, they pay in afghani and hide while a mission runs. The code is in `src/game/life/far`.

## What people there really do

| What | Source |
|---|---|
| Families at Band-e Amir keep sheep, goats, cattle, donkeys and horses, and gather about 3.1 tonnes of shrubs and 0.4 tonnes of dung a year to burn | Survey of 116 households in 15 villages, "Residents' resource uses and nature conservation in Band-e-Amir National Park", https://serval.unil.ch/notice/serval:BIB_7F45FC812C54 |
| Wardens of the park, women among them, help visitors, teach children and see that nobody harms the park | https://www.aljazeera.com/gallery/2015/5/13/afghanistans-women-rangers |
| Potatoes are the main crop of Bamyan; frost spoils what has no cool, closed store | https://www.thenewhumanitarian.org/report/84876/afghanistan-uphill-struggle-potato-farmers-bamyan-province |
| Shared cars and minivans run down the valley, 150 afghani a person to Toopchi or the foot of Shahr-e Zuhak | https://visit-bamyan.com/shahr-zuhak-red-city |
| Tea houses with green tea along the road, minivans to the lakes | https://en.wikivoyage.org/wiki/Bamiyan |
| Swan boats at the lakes, water mills at the dams | docs/BAND_E_AMIR.md |

Place names come from `tools/geo/valley_names.json`, each with its source. The people have no names, only a trade. What they say is made up.

## The list

| # | Job | Where | What the player does | State |
|---|---|---|---|---|
| 1 | The valley minivan (`line`) | east end of the bazaar, then the main road to Shahr-e Zuhak | drives passengers to seven real villages; a soft ride pays more; people for the way back | built |
| 2 | Water for the house (`cans`) | Foladi, Qal'ah-ye Ghamay | fills two cans at the stream, walks home without spilling | built |
| 3 | Potato harvest (`dig`), autumn only | Kakrak | puts the shovel in beside each plant, not into it, then gathers the row | built |
| 4 | The clean shore (`shore`) | Band-e Haibat | with a park warden, picks up what visitors left before the wind blows it into the lake | built |
| 5 | Boats adrift (`adrift`) | Band-e Haibat | pedals out, ties three loose swan boats on and tows them home | built |
| 6 | Tea at the Red City (`roadtea`) | road below Shahr-e Zuhak | remembers what three guests ordered and pours it, three rounds | built |
| 7 | A push for the car (`stuck`) | three places on the main road, another one each day | pushes in the rhythm of his breath until the engine catches; not in the journal, met by chance | built |
| 8 | Firewood (`wood`) | Foladi, Du Abi | turns the crack of a poplar log to the axe, swings as high as its thickness needs; ten logs | built |
| 9 | Pictures for families (`family`) | view point of Band-e Haibat | gets all five into one picture while they look at him | built |
| 10 | More views for the hotel | the Red City, Foladi, Band-e Haibat | three more places for the photo list | built |

Left out: a flock at the river. The town already has "Bring the sheep home", and it would have been the same work again.

## Test

`npm run replay -- far:line` (or another id). Without a graphics chip: `BLIND=1 npm run replay -- far:line`. The bot uses key presses only; long ways are shortened by putting it down some hundred metres before each goal.
