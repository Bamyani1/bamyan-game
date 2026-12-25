# Signs of life

What makes a body on the screen a living person, and where the numbers come from.
Code: `src/actors/alive.ts` (breath, cold, a start, the face: every body has them), `src/actors/mind.ts` (what the hero notices and feels, the words on his lips), the face itself in `Rig.live()`.
Tools: `node tools/qa/vital.mjs <dir>` shows one person without the game in a few seconds; `node tools/qa/alive.mjs <scenes> --out <dir>` films the hero in the real game.

## Who writes what

Movement writes the pose (legs, hips, arm swing), a gun writes the arms. The signs of life come on top and never move hips or feet:
head and eyes, face, breath in chest and shoulders, and the hands only while they are free (`Self.free`).
His hand signs are put on last (`Mind.hands`, after the pose of daily life and after a gun), and only on palms that nobody else moved since he left them.
A greeting he answers so that it shows from behind too: chest and head turn to the greeter; near and slow he lays the right hand on the heart and bows a little, otherwise he raises the right hand; at a sprint he only nods.
Others reach the hero through `senses` in `mind.ts`: `hail(who, warm)` when somebody greets him, `sights` for what is worth a look (his wolf), `speaker` and `words` for the line on the screen.

## Numbers

| What | Value | Source |
| --- | --- | --- |
| Blinks a minute: at rest, speaking, reading | 17, 26, 4.5 | Bentivoglio et al. 1997, pubmed 9399231 |
| One blink | 0.25 to 0.45 s | PMC10466800 |
| Eyes on the other and away while speaking | 3.1 s and 0.93 s | Lee, Badler, Badler: Eyes Alive, 2002 |
| The same while listening | 7.9 s and 0.43 s | Eyes Alive |
| Eyes alone reach | about 35 degrees, then the head turns | Eyes Alive |
| Breaths a minute at rest | 12 to 18 | MedlinePlus |
| Breaths a minute after the hardest effort | 50 ± 9 | PLOS ONE 0113884 |
| Breath coming back: at the stop, after 1, 3, 5 minutes | 41, 32, 29, 26 | PMC5509582 |
| Shivering | bursts every 5 to 10 s, 4 to 8 shakes a second | found in this thread's search; the source was not checked again |
| A start: eyelids, neck, arms | 30 to 40, 55 to 85, 85 to 100 ms after the bang | found in this thread's search; the source was not checked again |

In the game the breath comes back faster than in life (hard panting for about 4 s, heavy for 10 s, calm after 25 s), because his stamina is full again after 6 s.

## What it costs

`Vital.step` and `Vital.bend` run only for bodies that are near and drawn in full (`lod` 0 and not coarse). The mind of the hero runs once a frame; people, cars and the roof over him are asked 2 to 10 times a second. No new materials, textures or meshes.

Measured in the cloud, script time only, nothing drawn (`node tools/qa/alive.mjs cost`): a whole frame of the game 2.48 ms with his mind and 2.57 ms without, so no difference that can be measured; `Mind.step` alone 0.016 ms. On the bench (`vital.mjs`, scene `cost`): a whole near body 0.036 ms a frame, of that `Vital.step` and `bend` 0.0004 ms and the face 0.0015 ms. Not measured on the Mac.

## Mouth shapes from text

`Words` in `mind.ts` reads the line letter by letter, Dari first: lips shut on ب پ م, lower lip to the teeth on ف, round on و, wide on ی, open on ا. Dari is written without its short vowels, so one is put between two consonants. The pace fits the time the line is shown.
