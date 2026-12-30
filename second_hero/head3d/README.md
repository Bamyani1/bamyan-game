# Laila's head: how to build, draw and measure it (state of 30 Dec, 05:25 UTC, the head on head_beside_portrait_3.jpg)

Set up: `bash /mnt/project-files/characters/second_hero/handover_eyes/setup.sh` (all paths in the scripts are /tmp/w). If the paint reads a picture it has not seen before, it also needs normal-model-vitl16_384.onnx from github.com/microsoft/DAViD (MIT) in /tmp/w/models/.
The scripts are also on branch ma/project-thread-cqhyin in second_hero/head3d/ (from commit 75229fbb), so changes can be merged there. Copy them to /tmp/w/h3 before running.

## Commands
- Always first: `. /tmp/w/h3/env.sh` (then you are in /tmp/w/h3; `q` filters the noise).
- Only the front, no new paint, 25 s: `bash quick.sh fit8 <free port>` gives `o/plait_f.jpg` (3200 px, same camera and cut as the photo).
- Paint, 2 min: `python3 painther.py fit8 fit8 left=/tmp/w/views/clean_side.png:90 right34=/tmp/w/views/clean_turn.png:-44`
- All views in soft light, 40 s: `bash round.sh /tmp/w/h3/fit8 <port>`. All views, light of the game and the sheet: `bash all.sh <port>` (`PAINT=1` before it paints first) gives /tmp/w/t4/cmp.jpg.
- Measure the eyes against the photo in mm and lay both pairs side by side: `python3 eyes.py fit8 o/plait_f.jpg <out.jpg>`. Close pieces: `python3 zoom.py`, `closer.py`.
- Photo: /tmp/w/v2/pH2.png (1024 px, approved, with the braid). /tmp/w/h3/pics/f3.png is the same face at 1.85 times the size. The cut on the sheet is (150, 50, 874, 774) of pH2.png. `mass.cam(points)` gives the pixel in f3.png for points in tool axes (x to her left, y backwards, z up, metres).

## Where the eyes are
- Shape of lids and eyeballs: `fit8/face3.npz` (with `body.npz`). Traced lid lines of the photo: `photolids.py`, `linesher.py`. The shape is moved onto them in `fither.py` and `touch.py`; `rounder.py` gives the points after the finer mesh.
- Eyeballs, iris colour, shade of the lid on the ball, lashes: `head/head3.py`, the lines `for e in h.eyes(1)` and `def lashes`; made by `head.py` of Arman's tools (`h.lid`, `eyes`, `hairs`, `solid`).
- Shine, iris size, fibres, wetness: shader of tools/characters/jan/look_page.ts, changed for her only by the replacements in `head/look6.mjs` (the ones with `vEye`).
- Brows and skin round the eyes: painted from the photo in `painther.py` (`brow`, `eye`, `edge`, `crease`, and the block `the lids straight from the photo`, line 94 on); brow mass is paint, no strands. Correction of tone: `tonefix.py`, `fit8/tone_fix.npy`.

## Known differences at the eyes
- Measured, photo then 3D: width 24.9/25.0 and 24.2/23.9 mm, open 9.6/9.5 and 8.8/8.8, slant 7.4/7.4 and 8.6/7.3 degrees, iris 11.2 and 11.0, iris under the lid 18 and 17 percent.
- Seen on the sheet: the upper lid fold is a sharper, straighter line than in the photo, the lashes are thinner and stand apart, the white is greyer and darker towards the corners, the inner corner is a hard point without the pink part, and the lower lid has no wet edge or soft thickness.
- From the side the outer corner sits too far forward (about 3 mm), so the white behind the iris is hardly visible.

## Not to change here
Ears, hair, braid (`head/hair2.py`, `hair3.py`, `mass.py`, `hairfix.py`, the lines with `ear_`, `zone`, `nape_`, `shade` in `painther.py`) and clothes: thread "Add a woman as second main character". The rest of the face stays as it is.
Give back: the changed scripts, `face3.npz` and `body.npz` with the same points in the same order (ears are moved here, eyes there, the two moves are added), and the changed part of the paint.

# Ears, hair and braid (state of 30 Dec, 06:05 UTC)
`face3.npz` and `body.npz` are unchanged since sheet 3. Copy the small files (`braid_way.npy`, `hair_fix.npy`, `m_front.npy`, `side_line.npy`, `edge.npy`) to /tmp/w/h3 and `under_fix.npy` to /tmp/w/h3/fit8.
- Ears: `earmodel.py` holds the folds traced from the side view (heights in mm over the rim plane), `earpiece.py` makes the mesh (`make`), presses the old ear flat under it (`press`) and lays the picture into the skin (`lay`, last step of `painther.py`; alone: `python3 earpiece.py fit8`). The right ear mirrors the left one until the new right profile is there.
- Hair brightness: `bash fixshots.sh fit8 <port>`, then `python3 hairfix.py fit8`, then `fixshots.sh` again. It compares front, side, turned and back with the photo. The correction is kept within .55 to 1.7 of its middle. Without that limit, places hidden behind a lock turned black after a few runs.
- Braid: way in `braid_way.npy` (low at the nape, over her left shoulder), strands in `head/hair2.py` and `hair3.py`. Fine strands before the ears: `fall()` in `hair3.py`.
- Pictures: `bash earshots.sh <port> <out.jpg>` for the ears (`CLAY=1` bare shape), `python3 fourpic.py` for everything on one picture.
- Measured photo/3D brightness of the hair, middle value: front 1.30, side 1.00, turned 1.01, back 1.44 (before the last limit). Triangles: hair 37,300, each ear 1,406.
