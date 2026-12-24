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
| 2 | Water for the house (`cans`) | Foladi, Qal'ah-ye Ghamay | fills two cans at the stream, walks home without spilling | next |
| 3 | Potato harvest (`dig`) | Kakrak | digs rows with a fork, keeps the cut ones apart, carries sacks to the cool store | |
| 4 | The clean shore (`shore`) | Band-e Haibat | with a park warden, finds and picks up what visitors left | |
| 5 | Boats adrift (`adrift`) | Band-e Haibat | pedals out and tows loose swan boats back before evening | |
| 6 | Tea at the foot of the Red City (`tea2`) | road below Shahr-e Zuhak | remembers what each guest ordered and pours it | |
| 7 | Stuck on the road (`stuck`) | main road and Foladi road | small encounters: push a car, water for a boiling engine | |
| 8 | The flock at the river (`flock`) | Foladi | takes a flock to drink and keeps it out of the wheat | |
| 9 | Firewood (`wood`) | Foladi, Du Abi | turns the crack of a poplar log to the axe, swings as high as its thickness needs; ten logs | built |
| 10 | Pictures for families (`family`) | Band-e Amir view point | gets everybody and the lake into one picture | |
| 11 | More views for the hotel | Kakrak, Zuhak, lakes | new places for the photo list | |

## Test

`npm run replay -- far:line` (or another id). Without a graphics chip: `BLIND=1 npm run replay -- far:line`. The bot uses key presses only; long ways are shortened by putting it down some hundred metres before each goal.
