# Laila's head: how to build, draw and measure it (state of 30 Dec, 05:25 UTC, the head on head_beside_portrait_3.jpg)

Set up: `bash /mnt/project-files/characters/second_hero/handover_eyes/setup.sh` (all paths in the scripts are /tmp/w). If the paint reads a picture it has not seen before, it also needs normal-model-vitl16_384.onnx from github.com/microsoft/DAViD (MIT) in /tmp/w/models/.
The scripts are also on branch ma/project-thread-cqhyin in second_hero/head3d/ (from commit 75229fbb), so changes can be merged there. Copy them to /tmp/w/h3 before running.

## Commands
- Always first: `. /tmp/w/h3/env.sh` (then you are in /tmp/w/h3; `q` filters the noise).
- Only the front, no new paint, 25 s: `bash eyes.sh <free port>` gives `o/plait_f.jpg` (3200 px, same camera and cut as the photo).
- Paint, 2 min: `python3 painther.py fit8 fit8 left=/tmp/w/views/clean_side.png:90 right34=/tmp/w/views/clean_turn.png:-44`
- All views in soft light, 40 s: `bash round.sh /tmp/w/h3/fit8 <port>`. All views, light of the game and the sheet: `bash all.sh <port>` (`PAINT=1` before it paints first) gives /tmp/w/t4/cmp.jpg.
- Measure the eyes against the photo in mm and lay both pairs side by side: `python3 eyes.py fit8 o/plait_f.jpg <out.jpg>`. Close pieces: `python3 zoom.py`, `closer.py`.
- Photo: /tmp/w/v2/pH2.png (1024 px, approved, with the braid). /tmp/w/h3/pics/f3.png is the same face at 1.85 times the size. The cut on the sheet is (150, 50, 874, 774) of pH2.png. `mass.cam(points)` gives the pixel in f3.png for points in tool axes (x to her left, y backwards, z up, metres).

## The eyes (rebuilt, branch ma/project-thread-9p3rm2)
Nothing in `face3.npz`, `body.npz` or the pictures of `painther.py` changed. The skin inside the ninth ring round each old eye is cut out of the finer mesh and a new piece is set in when the head is put together, so ears, hair and clothes merge without touching it.
- `trace3.py`: lines of the lids, the fold and the pupils, traced on f3.png. `eye3.py`: the new lids with a thick edge, one fold, the pink corner and an eyeball of 12 mm; heights from the scanned eye of ICT-FaceKit (MIT, github.com/USC-ICT/ICT-FaceKit). `eyeskin.py` sets them into the skin. `lash.py` draws lash.png and its sheets.
- `eyepaint.py <fit> <tex>`: paints skin and brows round the eyes from the photo. It runs after `painther.py` and only writes the pictures of the page. `eyetone.py`: tone against the photo (`eye_fix.npy`). `tune.sh <port> 3` makes eye_fix.npy anew (45 s): do this once after every new paint.
- `head/eyeshader.mjs`: iris behind a clear front, white, shine. Joined to the look page by `head/look6.mjs`.
- `photocam.py`: the camera of the photo in the page. View `f` of look6.mjs now uses it. The old view stood about 6 cm lower and was 0.8 degrees less tilted, and the export made the head 1.5 percent too narrow for its height (Kh in head3.py, now .97 for all three).
- `eyes.sh <port> [front|all] [look]` builds, paints and draws; `states.sh <port>` draws half shut, shut and looking aside (`BLINK`, `GAZE` for head3.py). `check/go.sh` also lays the eyes beside the photo and measures colours.

### For the game
- The balls turn round new middles, tool axes in metres: L (0.02915, -0.08203, 1.63742), R (-0.02897, -0.08178, 1.63782), before the pose and the scale of the export.
- Weights of the lids and lashes: `eyeblink.Lids(e, r).patch()` and `.lash()`, upper and lower lid. They need `F.shut = [0.015, 0.0029]` and 0.0016 forward instead of the fixed 0.0035 in src/actors/face.ts, times the size of the head.
- The shader of the eye in src/actors/jan.ts belongs to a ball of 16.6 mm. Hers has to be added there; `uv` of the eye is the place on the ball seen from the front, in radii.

### Still different from the photo
- The skin of the photo is only sharp to about 0.3 mm, so the lashes are drawn, not copied: they are thinner and more even than hers.
- The pink corner is a little lighter and has fewer small lights.
- The shade of the lid is part of the ball and turns with it by a few degrees when she looks aside.

## Not to change here
Ears, hair, braid (`head/hair2.py`, `hair3.py`, `mass.py`, `hairfix.py`, the lines with `ear_`, `zone`, `nape_`, `shade` in `painther.py`) and clothes: thread "Add a woman as second main character". The rest of the face stays as it is.
Give back: the changed scripts, `face3.npz` and `body.npz` with the same points in the same order (ears are moved here, eyes there, the two moves are added), and the changed part of the paint.
