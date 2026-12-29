# How the vehicles drive

`node tools/qa/drive.mjs` drives all 15 vehicles with the game's own physics on a flat test ground and compares about 40 figures each with the real vehicle. It takes half a minute, needs no graphics chip and gives the same numbers every time. `--only brake,corner` runs a part, `--json a.json` keeps the figures, `--against docs/feel/driving.json` shows what changed since the last tuning. The allowed ranges are in `tools/qa/drive-real.mjs`.

## The model
- `vehicles/tyres.ts`: each wheel pushes with the weight that rests on it at that moment. A tyre holds best at a small slip angle (7 degrees on tar, 11 on dirt, 14 on snow), gives way past it, and shares its hold between pulling, braking and turning. The push acts at the road, so the body leans, squats and dives by itself. Rapier still does the springs, the collisions and where each wheel stands.
- `vehicles/car.ts`: engine power by gear, so the pull drops at each change; steering up to what the front tyres can use at that speed; countersteer once the tail is out.
- `vehicles/specs.ts`: the figures of each vehicle and the hold of each ground.
- Front-wheel drive: Corolla and estate car. Rear: van, buses, trucks, two and three wheels. Pickups and jeeps: rear on tar, all four on loose ground and climbs.

- Buggy: 720 kg, engine behind the seats, rear-wheel drive, 30 cm of soft spring travel and knobbly tyres that hold 14 percent better on loose ground (`Spec.loose`). It is quicker than every other vehicle on dirt and its tail slides out about 11 degrees in a fast bend there. No source gives figures for such a home-built car: its ranges in `drive-real.mjs` are estimates from weight and power. Its arms and springs are drawn by `vehicles/links.ts` from numbers in the model file. The wheels stand free, so its solid shape is a narrow body with a bar over each axle (`Spec.open`).
- Bugatti: 1995 kg, 1103 kW in the real one, all four wheels driven, 0 to 100 in 2.7 s, 320 km/h. S brakes harder than any real car (`Spec.bite`): from 130 km/h 25 m on tar, 31 m on dirt. Space is not a handbrake but a second, soft brake on all four wheels (`Spec.halt`): it comes in over half a second and lets go a little before the car stands. From 60 km/h 11 m in 1.3 s, from 130 km/h 43 m in 2.4 s, from 280 km/h 147 m in 4.1 s. It can still be steered then, and in the air it does nothing. Until December 2026 it stopped the car within 3 m, which was too harsh. `Spec.calm` keeps its tail in on loose ground.
- Urus for rough ground: 2380 kg, all four wheels driven, big tyres. 0 to 100 in 3.8 s, 252 km/h, climbs 44 to 50 degrees. `Spec.loose` gives it more hold on dirt and grass than other cars.
- Nissan Patrol for rough ground: 2480 kg, 35 inch tyres, 34 cm of spring travel, a strong diesel. `Spec.crawl` is its low gear with both axles locked: while it climbs or crawls below about 6 m/s it holds and pulls up to 1.95 times as much, and the pull goes to the wheels that carry weight (`Car.low`, `tyres.ts`); at speed that fades out and it is an ordinary heavy 4x4. No real car climbs like this; it is wanted. `node tools/qa/drive-climb.mjs` measures it against the others:

| From a stand | Patrol | Urus | Buggy | Jeep, Surf, pickup |
|---|---|---|---|---|
| Up dirt / rock | 56 / 58 deg | 49 / 50 | 37 / 40 | 23 to 24 |
| Up a ledge | 75 cm | 60 | 35 | 55 to 65 |
| Over a field of rocks | 80 cm | 60 | 50 | 40 to 50 |
| Rocks of 25 cm on a slope | 50 deg | 45 | 35 | 20 |
| Along a slope | 50 deg | 44 | 34 | 32 to 34 |

  Its solid axles, springs and shocks are drawn by `vehicles/links.ts`, where one form can reach from the left wheel to the right one.
- Utopia: 1450 kg, only the rear wheels driven, short lag, seven gears. 0 to 100 in 3.0 s, 331 km/h, turning circle 12 m. Space and W while standing revs the engine.
- What only these four can do is in `Spec.skills` and `vehicles/special.ts`: ways of driving on Q, launch or burnout with both pedals, wing and flaps, winch (`vehicles/winch.ts`) and roof lamps. Shift holds a drift, which earns points (`Spec.drift`, `score()` in `vehicles/index.ts`). Parts that move are nodes `move_*` of the model (`vehicles/moves.ts`). Bugatti from a stand to 100: 2.8 s, with launch 2.35 s; Urus 3.75 s and 3.1 s. The winch pulls the Patrol 12 m up a slope of 38 degrees in 8 s. `node tools/qa/drive.mjs skill halt` measures it without graphics, `tools/qa/skills.mjs` tries it in the whole game with real keys.
- Their gauges are painted by `vehicles/gauges.ts` on panels that the model names in its steering wheel node; steering wheels, dashboards and vents come from `tools/props/cockpit.py`.
- The buggy felt sleepy and was woken up in December 2026. Only this vehicle changed:

| Buggy | Before | Now |
|---|---|---|
| 0 to 50 km/h, tar / dry dirt | 2.8 s / 3.5 s | 2.5 s / 3 s |
| 0 to 80 km/h on dry dirt | 6.3 s | 5.2 s |
| 0 to 100 km/h | 8.8 s | 6.7 s |
| Top speed | 130 km/h | 140 km/h |
| Gear change | 0.2 s | 0.12 s |
| His arm turns the wheel all the way, slow / at 110 km/h | 0.2 s / 0.36 s | 0.14 s / 0.25 s (`Spec.quick`) |
| Nose up when pulling away, down when braking | 1.5 / 2 deg | 2.2 / 2.8 deg (`Spec.squat`) |
| Angle of view at 90 km/h | 74 deg | 82 deg, and the view comes nearer, so the car stays as large |

  `Spec.wild` marks it for the view and the dust: the view falls back a little when it pulls away and closes in when it brakes, a landing pushes it down once (`Car.land`, `kick()`), and the wheels throw about twice the dust and some clods. With guns on the cage the picture trembles a little too, but never while he aims or shoots. Its ranges for 0 to 50, 0 to 100 and stopping in snow were widened for this. `drive.mjs --only track,drop` measures dirt, climbs and landings.

## What hands and eyes get
`node tools/qa/drive-feel.mjs` measures what the 40 figures above leave out, on the same test ground: how soon the car answers a key, a stick and a trigger, how calm it is near its top speed, what the camera does, and whether a stuck car gets free. Its ranges are not from real cars but from what finished driving games do; they stand at the top of the script. What was wrong in December 2026, worst first, and what it is now (Corolla unless said):

| | Before | Now |
|---|---|---|
| R with the belly on a block, wheels in the air, no road within 40 m | nothing, all 7 vehicles | back 5 to 9 m, to where it last drove |
| Nose jammed in a narrowing gap at 40 km/h, then reverse for 4 s | 0 m: Corolla, pickup, truck, zarang | 9 to 20 m, all |
| Stick half way: share of the full turn | 0.89 to 1.04 | 0.44 to 0.52 |
| Stick a tenth past its dead middle | 0.5 to 0.63 | 0.05 to 0.07 |
| A key tapped for 0.12 s at 100 km/h turns the car by | 4.5 deg, 17 deg/s | 0.8 deg, 3.5 deg/s |
| Steering answers at 50 km/h after | 0.17 s | 0.23 s |
| In a slide the camera follows | the nose | the nose and, by 60 percent of the slide, the way it goes |
| On a climb or a descent the camera | keeps its angle | tilts by half the slope (measured: 5° on a 10° climb, all seven) |
| Picture trembles on loose ground at speed | not at all | a little from 30 km/h on, an eighth of a degree at 110 km/h |
| Horns around a walker in the bazaar, 6 minutes | 34.5 | 16 |
| Dry dirt, 60 km/h, gas and full lock: tail out | pickup 7 deg, buggy 15 | pickup 10, buggy 23, no spin |
| Controller in the hand | shakes in a crash only | also on loose ground and while tyres slide |
| Wheels in the air, foot down | revs of the road speed | it revs up |
| Dry dirt: tail out, then all keys let go but the gas | buggy and van went on turning for 3 s and more, the zarang spun | all seven straight again in 0.55 to 1.25 s |
| Motorbike on dry dirt, gas in a bend from 28 km/h: tail out | 5 deg | 12 deg, straight again 0.8 s after, leans 32 deg |
| Motorbike on dry dirt, rear wheel locked for 0.7 s at 45 km/h | 10 deg | 21 deg, straight again 0.8 s after, no spin |
| Camera at 100 km/h, compared with standing | 2 m further away, the car half as large | as near (0.3 m), the view opens to 76 deg as before |
| Camera moves in when braking hard from 50 km/h | 1.8 m | 0.85 m |

Found good and left alone: time to speed, stopping distance, turning circle and lean (all within the real ranges), the gas answers in 0.07 to 0.18 s and the brake in 0.05 s, the camera hangs 7 to 13 degrees behind in a bend and never turns faster than 33 degrees a second, the angle of view opens from 60 to between 64 and 76 degrees.

- Steering (`car.ts`): the player's arm turns the wheel in 0.2 s when slow and in 0.36 s at 110 km/h, a stick twice as fast, a truck and a motorbike slower; back to the middle 1.7 times quicker. The angle grows evenly with the arm: first what the bend needs at that speed, then, with the square of the arm, the extra angle that makes the front tyres slide. A full key gives the same lock as before. Other drivers steer as they did.
- A stick (`index.ts`) has nothing in its dead middle of 0.16, then a soft start (power 1.5) and full lock at 0.86, well before the rim: a thumb pushed up and sideways at once reaches only 0.71 there and still turns hard.
- Getting free (`Car.free`, the R key): on its roof with room around, it is turned over where it lies. Else it goes back along its own way: the car notes every 3 m where it drove with all wheels down, and R takes the newest such place that is more than a car's length away and free now (24 places, also the trail of a slide into a ditch). Without one: the nearest road, as before. `place()` and a new driver forget the trail.
- Jammed (`Car.heed`): foot down and no movement for half a second, and something touches the body: its sides lose their friction, and it is moved 6 cm at a time towards the gas if there is room for a slightly smaller body 30 cm further. So it backs out of a gap, and never goes through a wall.
- Camera (`ride()` in `actors/camera.ts`, lines of its own): the slide, the slope and the tremble are added to what the view did before; its distance, lag and angle of view are unchanged. The tremble uses the shake of a crash at a seventh of its strength, so a crash still shows.
- On dry loose ground the pickups and the buggy ease off the gas later (15 degrees of slide instead of 8), and a pickup at speed sends up to 75 percent of its pull to the back wheels instead of 55. Vans, cars, trucks, the zarang and two wheels are as before; so is everything in snow.
- Hands off (`car.ts`): with no steering key held, the front wheels turn the way the car is going (0.8 of the slide angle, at most 29 degrees), as a real steering does by its caster. A slide ends by itself; with a key held nothing changes.
- Motorbike on a dry track: while he holds the gas or the rear brake, the rider lets the tail hang out (he catches it from 10 degrees on instead of 2, with the rear brake from 16), eases off the gas later like the pickups, and the locked rear wheel may bring the bike round faster. On tar, in snow and for other riders nothing changes.
- Camera distance (one term in the line that sets it in `camera.ts`): the 1.6 m it moved away at speed became 1.1 m nearer, which the slower follow of its pivot eats up again. So the car keeps its place while the view widens, and the roadside passes faster.
- A calm car (`node tools/qa/shake.mjs`): the view trails behind the car, and how far behind depended on how long the last picture took. So each picture that the computer missed threw the car about on the screen: the armed buggy most (2.8 px of 1080 at 75 km/h, its view stands high over the guns), a Corolla 1.5 px; now about 0.1 px, like with an even clock. What follows something that moves uses `trail()` or `going()` in `actors/view_math.ts`, never `damp()` alone. The driver jerked in his seat for the same reason: two things straightened his back while the car leaned it (`reach.ts`, `sways`), and daily life took his hands off the wheel a little in each picture.
- A crash, measured and left alone: into a wall at 50 km/h a car stops within its nose, comes back 0.9 to 1.75 m (a tenth of its speed, as in crash tests), turns less than 3 degrees, stays on its wheels and loses 7 to 45 percent of its health; with the reverse key it is 3 m away after 0.9 to 1.4 s. With half its nose on the wall it turns 18 to 60 degrees and steers again after 0.75 to 1.4 s. A motorbike throws its rider.
- Wind, tyre and body sound, dust and dents were found to follow speed, ground and load already.
- Pictures: `node tools/qa/film.mjs dirt_buggy roll_truck --few` films any of the seven on the most open bare earth of the map, with the game's camera (`dirt_`) or from in front of the nose (`roll_`): full gas, a bend, the rear wheels locked, gas again.
- Not judged by a person yet: all of it. Numbers prove the answer of the car, not its feel.
- Looked at for method, nothing copied: ArcadeCarPhysics by Sergey Makeev (MIT; Ackermann steering, a speed curve) and the steering input of BeamNG.drive (its own licence; different rates for keys and stick, countersteer from the angle between heading and travel). Both do what is done here.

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
