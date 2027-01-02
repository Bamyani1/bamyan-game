# Groups of plain houses: schools, hospitals, offices

One file per group, one entry per place. `python3 -I tools/geo/city/campus.py /mnt/project-files/kabul --list --group schools` turns `schools.json` into `src/city/kabul/landmarks/schools/site.json` (a few seconds). Example to copy: `landmarks/schools/` (`plan.ts`, `shape.ts`, `index.ts`). Look at it with `SIGHT=schools node tools/qa/brick.mjs <out> name '{"at":[x,y,z],"to":[x,y,z]}'`.

| key | what it holds |
|---|---|
| `grounds` | id of the yard's outline in the open map (`wide/outlines.json`), or your own x, z pairs |
| `keep` | `true`: the map's small houses in the yard stay; else every house in the yard goes and the table must hold them all |
| `gone` | `[x, z, half a side]`: with `keep`, a square in which the map's house goes |
| `houses` | `[id, part, floors, metres a floor, walls, roof, front, doors, more]`, see below |
| `fields` | `[x, z, turn, half length, half breadth, "football" (lawn) or "dirt" (goals on bare ground) or "hoops" or "floor"]` |
| `groves` | outlines in which the dark crowns of December become pines |
| `crowns` | `[14, 7]`: trees on the dark spots of the December picture, at least 14 darker than round them, 7 m apart; houses, their shadows, slabs and pitches stay free. They replace the map's trees in the yard |
| `rows` | `[kind, metres apart, size, x, z, x, z, ...]`: a row of trees or bushes: `poplar`, `willow`, `fruit`, `bush`, `mulberry`, `pine` |
| `walls` | `kind` (`wall`, `fence`), `h`, `skin`, `in` (metres in from the outline), `along` (another outline or line, with `closed: false`), `gates`: `[x, z, width, { open, sign }]`, `fill` (metres: notches where a side street pokes in are closed up to twice as wide). The line is drawn in to the edge of the streets by itself |
| `tar`, `worn` | a point on each way to tar (`"all"` for all), on each footway that stays earth |
| `lawns`, `slabs`, `tars` | outlines; slabs and tar must bulge outwards everywhere |

A house: `id` of its outline, or `at:x,z,x,z,...`, or `ring:x,z` for houses that close a court. `part`: `[x0, z0, x1, z1]` or null. Roof: `flat`, `hip` (sloping sheets), `saw` (rows of skylights). Front: `class` (windows between piers), `dorm` (balconies), `hall`, `modern` (large panes), `grid` (sunshade), `curtain` (glass), `ribbon`, `library`, `plain` (wide flush windows), `lycee` (narrow arched windows between steel posts), `bands` (window bands between grey piers, canopy over the ground floor), `fins` (galleries behind upright fins). Walls: a skin of `src/city/brick/mesh.ts` (`cream`, `white`, `render`, `yard`, `rubble`, `marble`, `brick`, `pink`, `ochre`...). Doors: points near them.
`more`: `sign: [words, skin of the letters or "glow:red", skin of the board]`, `at: [x, z]` near the wall that carries it, `tall` metres a letter.
`fronts`: walls known from photos, `[x, z, [[metres, part, skin], ...]]`: a point near the wall, then its parts from left to right as seen from outside (stretched to fit). Parts: `rooms` (windows of the house's own front), `one` (a narrow window a floor), `glass` and `grille` over all floors, `blank`, `shades` (deep concrete shades). Example: Ghazi. `brim`: metres a flat roof reaches out over the walls. `attic`: metres of grey panels leaning out over the roof's edge. `base`: skin of the ground floor, `crown`: metres of a white storey for machines on the roof (needs `base`). `sheet`: skin of the roof sheets (`blush`: faded red). `courts`: outlines of courts the open map lacks. `slope`: of a sheet roof, 0.34 if not given.
- `who`: who waits at the gate: `sick` (people with bags, two ambulances in the yard), `boys` or `girls` (pupils on school days). Places are found by themselves near the first gate, or near the first door where there is no gate; `wait`: `[x, z]` another place to look round. `across`: ambulances stand with their nose to the house.
