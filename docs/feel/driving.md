# How the vehicles drive

`node tools/qa/drive.mjs` drives all 14 vehicles with the game's own physics on a flat test ground and compares about 40 figures each with the real vehicle. It takes half a minute, needs no graphics chip and gives the same numbers every time. `--only brake,corner` runs a part, `--json a.json` keeps the figures, `--against docs/feel/driving.json` shows what changed since the last tuning. The allowed ranges are in `tools/qa/drive-real.mjs`.

## The model
- `vehicles/tyres.ts`: each wheel pushes with the weight that rests on it at that moment. A tyre holds best at a small slip angle (7 degrees on tar, 11 on dirt, 14 on snow), gives way past it, and shares its hold between pulling, braking and turning. The push acts at the road, so the body leans, squats and dives by itself. Rapier still does the springs, the collisions and where each wheel stands.
- `vehicles/car.ts`: engine power by gear, so the pull drops at each change; steering up to what the front tyres can use at that speed; countersteer once the tail is out.
- `vehicles/specs.ts`: the figures of each vehicle and the hold of each ground.
- Front-wheel drive: Corolla and estate car. Rear: van, buses, trucks, two and three wheels. Pickups and jeeps: rear on tar, all four on loose ground and climbs.

## Help for the player that real cars do not give
Brakes never lock (only the handbrake locks the rear wheels), the driver eases off the gas while the tail is out, the rear holds 5 percent more than the front, a climb gives a little more pull, and past 12 degrees of lean the body is eased back. Other drivers hold 10 percent better, and in snow more, as if with chains.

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

Still off: the van corners at 0.14 g in snow, the range starts at 0.16. Several estimated ranges were widened a little while tuning (climbing without low gear, the push from behind, the answer of the motorbike, overshoot, cornering in snow), so a pass there says less than for the figures with a source.

## Before and after
| | Corolla before | now | Pickup before | now | Truck before | now | Motorbike before | now |
|---|---|---|---|---|---|---|---|---|
| 0 to 50 km/h, s | 3.15 | 4.28 | 3.02 | 4.17 | 5.58 | 11.82 | 3.28 | 4.95 |
| stop from 60 (truck 50), tar, m | 14.1 | 16.4 | 14.7 | 17.9 | 12.5 | 15.5 | 15.9 | 16.8 |
| stop from 60 (truck 50), dirt, m | 17.1 | 20.9 | 17.3 | 22.8 | 12.9 | 19.4 | 17.6 | 21 |
| stop from 60 (truck 50), snow, m | 32.3 | 42.4 | 32.7 | 46 | 23.8 | 37.3 | 32.7 | 40.3 |
| cornering, tar, g | 1.04 | 0.71 | 1 | 0.64 | 0.55 | 0.42 | 1.01 | 0.74 |
| cornering, snow, g | 0.38 | 0.21 | 0.37 | 0.19 | 0.27 | 0.15 | 0.35 | 0.19 |
| lean per g, deg | 3.7 | 5.8 | 5.4 | 8.5 | 1.8 | 5.1 | - | - |
| climbs, snow, deg | 20 | 8 | 20 | 16 | 16 | 8 | 20 | 12 |
| turning circle, m | 10.3 | 10.3 | 12.9 | 13.2 | 20 | 18 | 5.3 | 4.8 |
