# Views used for `docs/plan.md`

Retake a picture before and after a fix, with `npm run dev` running:

```
node tools/qa/views.mjs <outdir> "qa&quality=high" <view> <view> ...
```

Each view is `name:hour:camX,camY,camZ,targetX,targetY,targetZ`. Heights are metres above the ground.

## Cliff and bazaar

```
01_cliff_wide:10.5:-480,25,-260,-650,35,-760
02_bigniche_road:10.5:-900,3,-570,-1004,28,-718
03_bigniche_foot:11:-975,2,-678,-1004,22,-720
04_smallniche:11:-170,3,-860,-216,18,-952
05_caves_close:11:-560,3,-720,-610,18,-800
06_bazaar_west:10:-14,1.7,-205,80,2,-214
07_bazaar_mid:10:250,1.7,-232,340,2,-242
08_bazaar_east:16:520,1.7,-262,620,2,-273
09_bazaar_front:10:196,1.7,-228,200,1.5,-212
10_bazaar_air:10:180,55,-120,420,0,-280
11_home_road:9:-618,1.7,-556,-660,2,-590
12_teahouse:12:-30,1.6,-190,-38,1.3,-200
```

## Fields, bridges, Gholghola, town, airport

```
13_fields_potato:10:600,2,495,660,1,525
14_north_bridge:10:692,3,-438,655,0.5,-482
15_west_bridge:15:-246,3,-60,-285,0,-95
16_gholghola_far:10:420,6,330,890,55,590
17_gholghola_foot:15.5:742,2,748,850,30,610
18_gholghola_path:16:797,2,708,860,20,620
19_gholghola_summit_view:10:882,3,558,-200,-40,-700
20_gholghola_ruins_close:16.5:862,3,590,892,3,555
21_town_air:11:250,260,500,0,0,-450
22_south_mountains:10:-500,8,-520,-700,60,600
23_airport:11:-90,2,1045,-320,3,1150
24_south_town:11:-260,2,330,-275,2,460
```

## People, niche, stairs, other hours

```
25_person_pair:11:-1.1,1.6,-209.9,-1.1,1.2,-212.3
26_person_single:11:4.5,1.6,-202.7,6.5,1.2,-202.9
27_people_group:11:10,1.6,-205.5,26,1.3,-204
28_person_face:11:14.2,1.6,-203.9,15.1,1.6,-203.7
29_niche_gallery_view:10:-1014.8,57.4,-732.5,-960,20,-660
30_niche_inside_up:11:-996,1.7,-705,-1008,35,-724
31_stairs_inside:11:-991.1,1.6,-727,-1000,6,-732
32_bazaar_dawn:6:150,1.7,-222,250,2,-232
33_bazaar_dusk:18.6:150,1.7,-222,250,2,-232
34_bazaar_night:21.5:150,1.7,-222,250,2,-232
35_cliff_dusk:18.3:-900,3,-570,-1004,28,-718
36_cliff_night:22:-900,3,-570,-1004,28,-718
```

## Yards, lanes, shops, river

```
37_home_yard:9:-654,2,-552,-642,1.5,-575
38_bazaar_to_cliff:10:96,2.2,-190,60,14,-400
39_compound_lane:10:-395,1.7,-160,-380,1.5,-190
40_village_lane:16:-700,1.7,-170,-712,1.5,-140
41_behind_hilux_road:16:-668,2.4,-584,-690,1,-590
42_bakery_inside:10:88,1.6,-209,88,1.4,-196
43_yurts_hill:11:-520,4,290,-570,1,320
44_shrine:11:-560,2,-566,-570,2,-590
45_football:17:5,3,-300,45,1,-345
46_river_close:11:-300,4,-110,-265,0,-70
47_jui_below_cliff:10:-258,2,-578,-215,0.3,-553
48_garage_east:15:736,1.8,-276,790,2,-290
```

## From above (compare with satellite imagery)

```
top_cliff_west:12:-850,650,-549,-850,0,-550
top_cliff_east:12:-150,650,-699,-150,0,-700
top_bazaar:12:350,650,-199,350,0,-200
top_gholghola:12:850,650,601,850,0,600
```

## Walking the streets (second list, 1.65 m above the ground)

```
baz_day:10:300,1.65,-238,380,2,-248
baz_walk:16:180,1.65,-229,150,1.6,-218
baz_dawn:6.2:150,1.65,-222,250,2,-232
baz_dusk:18.5:300,1.65,-238,240,2,-230
baz_eve:19.6:180,1.65,-229,150,1.6,-218
baz_night:21.5:420,1.65,-254,360,2,-245
lane_town:10:340,1.65,-294,390,1.8,-300
lane_dusk:18.5:340,1.65,-294,300,1.8,-288
vill_house:10:-660,1.65,-560,-675,1.6,-575
vill_lane:16:-737,1.65,69,-710,1.7,36
vill_dusk:18.6:-737,1.65,69,-765,1.7,100
vill_night:20.5:-1244,1.65,-589,-1200,1.8,-586
plots_lane:10:86,1.65,1236,140,1.7,1240
plots_eve:19.3:-275,1.65,1700,-300,1.7,1760
main_south:16:283,1.65,740,278,2,800
gate_wall:8:-1059,1.65,-439,-1066,1.6,-400
ghol_street:17:690,1.65,700,800,20,640
cliff_foot:7:-560,1.65,-780,-600,14,-860
cliff_dusk:18.4:-930,1.65,-610,-1004,24,-718
comp_day:10:-395,1.65,-160,-380,1.5,-190
comp_dusk:18.8:-395,1.65,-160,-380,1.5,-190
southt_day:16:-260,1.65,330,-275,1.8,400
southt_eve:19.6:-260,1.65,330,-275,1.8,400
plot_in:10:104,1.65,990,104,1.8,930
plot_night:20.6:104,1.65,990,104,1.8,930
hillvil:16:-1470,1.65,-900,-1474,2,-860
hillvil_eve:19:-1470,1.65,-900,-1474,2,-860
```
