# How the vehicles drive

`node tools/qa/drive.mjs` drives all 15 vehicles with the game's own physics on a flat test ground and compares about 40 figures each with the real vehicle. It takes half a minute, needs no graphics chip and gives the same numbers every time. `--only brake,corner` runs a part, `--json a.json` keeps the figures, `--against docs/feel/driving.json` shows what changed since the last tuning. The allowed ranges are in `tools/qa/drive-real.mjs`.

## The model
- `vehicles/tyres.ts`: each wheel pushes with the weight that rests on it at that moment. A tyre holds best at a small slip angle (7 degrees on tar, 11 on dirt, 14 on snow), gives way past it, and shares its hold between pulling, braking and turning. The push acts at the road, so the body leans, squats and dives by itself. Rapier still does the springs, the collisions and where each wheel stands.
- `vehicles/car.ts`: engine power by gear, so the pull drops at each change; steering up to what the front tyres can use at that speed; countersteer once the tail is out.
- `vehicles/specs.ts`: the figures of each vehicle and the hold of each ground.
- Front-wheel drive: Corolla and estate car. Rear: van, buses, trucks, two and three wheels. Pickups and jeeps: rear on tar, all four on loose ground and climbs.

- Buggy: 720 kg, engine behind the seats, rear-wheel drive, 30 cm of soft spring travel and knobbly tyres that hold 14 percent better on loose ground (`Spec.loose`). It is quicker than every other vehicle on dirt and its tail slides out about 11 degrees in a fast bend there. No source gives figures for such a home-built car: its ranges in `drive-real.mjs` are estimates from weight and power. Its arms and springs are drawn by `vehicles/links.ts` from numbers in the model file. The wheels stand free, so its solid shape is a narrow body with a bar over each axle (`Spec.open`).

## Help for the player that real cars do not give
Brakes never lock (only the handbrake locks the rear wheels), the driver eases off the gas while the tail is out, the rear holds 5 percent more than the front, a climb gives a little more pull, and past 12 degrees of lean the body is eased back. Other drivers hold 10 percent better, and in snow more, as if with chains.

In snow the player's vehicles have chains too (they are not drawn): up to 60 percent more hold below 14 km/h, nothing above 32 km/h. So every vehicle gets up the steep last bends, and a fast corner is as slippery as before. A bicycle is pushed where it is too steep to pedal.

## Real figures
| What | Real | Source |
|---|---|---|
| Corolla E110 1.6 | 1080 kg, 0 to 100 in 10.2 s, 195 km/h | auto-data.net, car 3333 |
| Hilux 2.5 D-4D double cab 4x4 | 1810 to 1905 kg, 0 to 100 in 15.2 s, 155 km/h, turning circle 13.2 m | auto-data.net, car 43701 |
| HiAce, loaded | 0 to 48 km/h in 4.5 s, 0 to 80 in just under 19 s, turning circle 12.2 m | Commercial Motor, 2 June 1984 |
| 125 cc motorbike (Honda CB125 Hornet, a newer model) | 0 to 60 in 5.8 s, stops from 60 in 18.0 m | Autocar India |
| Truck of 16 t (Mercedes 1617) | stops from 64 km/h in 37.6 m, turning circle under 18.3 m | Commercial Motor, 9 April 1976 |
| Hold of tyres, best and sliding | dry tar 0.8 to 0.9 and 0.75, wet tar 0.5 to 0.7, gravel 0.6, dry earth 0.68, packed snow 0.20 | hpwizard.com, tire friction |

The ranges are wider than these figures, because cars in Bamyan are old, loaded and not all the same model. No measured source was found for body lean, cornering of each model, the three-wheelers, the tractor and the bicycle: those ranges are estimates from weight, height and track. Snow is kept a little better than the source (about 0.27 instead of 0.20) so that winter stays playable. The thin air at 2,550 m, which takes about a fifth of the power, is not counted.

Several estimated ranges were widened a little while tuning (climbing without low gear, the push from behind, the answer of the motorbike, overshoot, cornering in snow), so a pass there says less than for the figures with a source. The ranges for climbing in snow are estimates for chains, set after the chains were added.

## Before and after
| | Corolla before | now | Pickup before | now | Truck before | now | Motorbike before | now |
|---|---|---|---|---|---|---|---|---|
| 0 to 50 km/h, s | 3.15 | 4.28 | 3.02 | 4.17 | 5.58 | 11.82 | 3.28 | 4.95 |
| stop from 60 (truck 50), tar, m | 14.1 | 16.4 | 14.7 | 17.9 | 12.5 | 15.5 | 15.9 | 16.8 |
| stop from 60 (truck 50), dirt, m | 17.1 | 20.9 | 17.3 | 22.8 | 12.9 | 19.4 | 17.6 | 21 |
| stop from 60 (truck 50), snow, m | 32.3 | 40 | 32.7 | 43.5 | 23.8 | 34.5 | 32.7 | 39 |
| cornering, tar, g | 1.04 | 0.71 | 1 | 0.64 | 0.55 | 0.42 | 1.01 | 0.74 |
| cornering, snow, g | 0.38 | 0.21 | 0.37 | 0.19 | 0.27 | 0.15 | 0.35 | 0.19 |
| lean per g, deg | 3.7 | 5.8 | 5.4 | 8.5 | 1.8 | 5.1 | - | - |
| climbs, snow, deg | 20 | 16 | 20 | 20 | 16 | 12 | 20 | 16 |
| turning circle, m | 10.3 | 10.3 | 12.9 | 13.2 | 20 | 18 | 5.3 | 4.8 |

## Reaching every place in snow
`node tools/qa/drive-reach.mjs` drives all 15 vehicles from the bazaar to home, the tea house, the potato field, the depot, the garage, both Buddhas and Shahr-e Gholghola, and back. Before the chains 22 of 220 drives got stuck in snow; now all 224 arrive. (The first count used a few more places and fewer vehicles.) The test has no bridge decks, so a vehicle that sinks into the ditch below one is put on the far side.

## The other drivers
`node tools/qa/drive-traffic.mjs` counts what goes wrong around someone who walks through the bazaar, with stand-ins for people and animals. Average of 10 minutes, four runs each:

| | Dry before | now | Snow before | now |
|---|---|---|---|---|
| crashes over 3 m/s | 15 | 0.3 | 24.8 | 0.3 |
| people hit | 13.8 | 1.5 | 14.3 | 0.5 |
| closer than 0.7 s behind another, % of the time | 28.4 | 1.2 | 27.4 | 2.4 |
| very hard braking | 220 | 66 | 193 | 49 |
| stops over 15 s | 1 | 0 | 2 | 0.5 |
| got free by driving through others | 5 | 1.8 | 8.3 | 0.8 |
| time standing still, % | 6.8 | 4.5 | 8.1 | 5.5 |

They keep a second of distance, expect people to go on walking, overtake only when the other lane stays free long enough, move to the right for each other in narrow lanes, and break off when somebody comes. Lanes under 5 m have one usual direction. The numbers change a little from run to run.

## What a vehicle shows
Dust as before. Mud (`Car.mud`) flies up from wet ground, dries to dust, and washes off in rain and in the river. Snow lies on everything that is parked and blows off what drives (`Car.bare`). Dents are deeper and wider than before.

With the people and animals of the game itself (`node tools/qa/drive-traffic.mjs --own`), 16 minutes in the bazaar gave one light scrape and one person touched at 1.8 m/s.

## Long roads
`node tools/qa/drive-long.mjs <from x,z> <to x,z>` drives a whole road with the keys and lists every kilometre. On the way to the Red City:

| | Before | Now |
|---|---|---|
| speed on the open asphalt, km/h | 31 to 59, mostly 41 | 48 to 77 |
| vehicles coming the other way, each km | 1 to 5 | 4 to 9 |
| longest stretch with nothing to see, m | 514 | 316 |

- `Roads.open(x, z)` is 1 where no houses stand within about 100 m and 0 in a village. There the limit rises from 47 to 74 km/h (asphalt, main road), and to 50 at most on dirt. Lorries and three-wheelers stay slower, and the others pass them.
- One lonely road gets 7 or 8 vehicles instead of 18. Most of them appear ahead and come the other way: more lorries, vans and pickups, hardly any taxi.
- Other drivers also use the long valley roads that end somewhere, and turn round at the end.

## The edge of the map
An unseen wall stands 14 m inside the edge (`world/terrain.ts`). `Car.verge` brakes the player just before it. `node tools/qa/drive-edge.mjs` drives eight kinds of vehicle against it, straight and at a slant.

## Fuel, lamps and the driver's seat
- A full tank lasts 42 km (`fuel.ts`). Below 12 % the gauge warns. The four fuel stations fill up for 60 to 480 afghani, by size of the vehicle. An empty tank still crawls. During a mission it never falls below 15 %.
- `beam.ts` gives the one spot light of the player's vehicle the shape of a dipped beam. Other vehicles only have glowing lamps, because more real lights would cost too much.
- `cabin.ts`: hands that go along with the wheel, the gauges, and how people lean. `node tools/qa/drive-cabin.mjs` tests all this and the fuel stations.
