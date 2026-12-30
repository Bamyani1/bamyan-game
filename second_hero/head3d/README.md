# Laila's head: how to build, draw and measure it (newest part: "Nose, profile and hair" at the end, the head on head_beside_portrait_5.jpg)

Set up: `bash /mnt/project-files/characters/second_hero/handover_eyes/setup.sh` (all paths in the scripts are /tmp/w). If the paint reads a picture it has not seen before, it also needs normal-model-vitl16_384.onnx from github.com/microsoft/DAViD (MIT) in /tmp/w/models/. If it stops with `libEGL.so.1`: `apt-get install -y libegl1 libgles2`.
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
- `eyepaint.py <fit> <tex>`: paints skin and brows round the eyes from the photo. It runs after `painther.py` and only writes the pictures of the page. `eyetone.py`: tone against the photo (`eye_fix.npy`). `tune.sh <port> 3` makes eye_fix.npy anew (75 s), measured with the lids as on the photo, and then paints the chosen shape: do this once after every new paint.
- `head/eyeshader.mjs`: iris behind a clear front, white, shine. Joined to the look page by `head/look6.mjs`.
- `photocam.py`: the camera of the photo in the page. View `f` of look6.mjs now uses it. The old view stood about 6 cm lower and was 0.8 degrees less tilted, and the export made the head 1.5 percent too narrow for its height (Kh in head3.py, now .97 for all three).
- After a new paint: `bash eyes.sh <port> front`, `bash tune.sh <port> 3`, then `bash eyes.sh <port> all look` and `bash states.sh <port>`, then `python3 eyesheet.py o <out.jpg>` for the sheet of the eyes.
- `eyes.sh <port> [front|all] [look]` builds, paints and draws; `states.sh <port>` draws half shut, shut and looking aside (`BLINK`, `GAZE` for head3.py). `check/go.sh` also lays the eyes beside the photo and measures colours.

### Narrower, with an Asian look (Bamyani chose E3 on 30 Dec, eyes_narrower_1.jpg)
- E3 is what head3.py and eyepaint.py make without any setting. `almond.py` moves the traced lines of the lids; `EYES_SHAPE` is the strength (0 as on the photo, .4 = E1, .7 = E2, 1 = E3) and has to be the same for both scripts.
- The lids no longer lie where they do on the photo, on purpose: `check/pair.py`, `check/meas.py` and `eyes.py` only fit strength 0. The skin keeps the paint of the photo, moved along with the lids.
- `bash shapes.sh <port> front|all e1=.4 e2=.7 e3=1` builds, paints and draws them (35 s or 2 min), each with its own pictures in tex/<name>. `python3 shapesheet.py o <out.jpg> "plait=Now" "e1=E1  light" ...` lays them on one sheet.
- Measured open at the middle, her left and right eye: now 9.9 and 10.1 mm, E1 9.0 and 9.2, E2 8.3 and 8.5, E3 7.7 and 7.9. The lids shut fully at every strength and never touch the ball.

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

# Ears, hair and braid (state of 30 Dec, 06:05 UTC)
`face3.npz` and `body.npz` are unchanged since sheet 3. Copy the small files (`braid_way.npy`, `hair_fix.npy`, `m_front.npy`, `side_line.npy`, `edge.npy`) to /tmp/w/h3 and `under_fix.npy` to /tmp/w/h3/fit8.
- Ears: `earmodel.py` holds the folds traced from the side view (heights in mm over the rim plane), `earpiece.py` makes the mesh (`make`), presses the old ear flat under it (`press`) and lays the picture into the skin (`lay`, last step of `painther.py`; alone: `python3 earpiece.py fit8`). The right ear mirrors the left one until the new right profile is there.
- Hair brightness: `bash fixshots.sh fit8 <port>`, then `python3 hairfix.py fit8`, then `fixshots.sh` again. It compares front, side, turned and back with the photo. The correction is kept within .55 to 1.7 of its middle. Without that limit, places hidden behind a lock turned black after a few runs.
- Braid: way in `braid_way.npy` (low at the nape, over her left shoulder), strands in `head/hair2.py` and `hair3.py`. Fine strands before the ears: `fall()` in `hair3.py`.
- Pictures: `bash earshots.sh <port> <out.jpg>` for the ears (`CLAY=1` bare shape), `python3 fourpic.py` for everything on one picture.
- Measured photo/3D brightness of the hair, middle value: front 1.30, side 1.00, turned 1.01, back 1.44 (before the last limit). Triangles: hair 37,300, each ear 1,406.

## Since sheet 3 (30 Dec, 06:42 UTC)
- The one sheet: `eyes.sh <port> front`, `tune.sh <port> 2`, then side by side `eyes.sh <port> all look`, the four views `sh_s`, `sh_m`, `sh_b`, `sh_q` with `head/look6.mjs` (yaw 1.5, -.77, 3.1416, .6; x and height 1.36, 1.57; 1500 px; GREY=1 ZOOM=2.05) and `earshots.sh <port> <out.jpg>`, then `python3 headsheet.py <out.jpg>`. `fixshots.sh` takes the paint of the eyes away again, so run the eyes after it.
- Temples: `templeline.py` reads the lower hairline from the side photo into `TEMPLE` in `head/hair3.py`; `temple()` lays the strands, the last block of `fall()` the short ones before the ear. Cards must be thin at both ends there: a wide root shows as a black step from the front.
- Kinds of strands: 0-1 full, 2-3 with gaps, 4-5 run to a point, 6 short, 7 single hairs (nearly empty).
- `neck.py` takes out the colour step at the seam under the ear. `earcmp.py` lays the ears beside the photo at the same scale.
- `hairfix.py`: run it only once after a change of camera or shape. Run again and again it makes hidden places black.
- Still off: hair from the side a little greyer and less smooth than the photo, nose in profile a little more pointed, right ear and right profile mirrored from the left until the photo is there.

# Nose, profile and hair (30 Dec, 08:00 UTC, sheet 5)
Where this part differs from the parts above, this part counts. `hairfix.py`, `fixshots.sh`, `hair_fix.npy`, `edge.npy` and `TEMPLE` are no longer used by the hair.
- Cameras of the photos: `photocam.views()` writes `photo_cam_side/turn/back/left.json` at each build. The views `side`, `turn`, `back`, `left` of `head/look6.mjs` stand exactly where the photo was taken. The side photo is seen from 84 degrees, a little from above and tilted by 3 degrees, so a plain side view makes every nose look more hooked. `view_left.npz` is the new front-left photo (`look/leftcam.py`).
- Nose and profile: `sil.py fit8` compares the outline of the face with the side photo row by row. `nosework.py fit8_e3 fit8` moves the outline onto it and builds the wings of the nose with their crease (table WING). Only `points` in `body.npz` changed, at most 8.5 mm (under the hair), 4.5 mm in the finished skin; the order of the points is the same.
- Paint: `painther.py` darkens the crease behind the wings, keeps the way into the nostrils soft and paints hair on the skin of the temple.
- Hair: `head/flow.py` combs it. It solves how hair flows from the hairline (`FRONT`, `EAR`, `NAPE` in `head/hair3.py`, degrees round the head and up) to the braid, over the ear along its edge. `shell()` lays one closed surface along these ways and fits it to the outlines of the photos, `mass.drawn()` draws every strand into `mass_col.png` and thins the edges in its alpha, which costs no triangles. `comb()` and `wisps()` lay a few fine strands on it, `fall()` the loose ones before the ear.
- `crown()`: the three strands of the braid go on upwards over the back of the head. They are the first 1,248 points of the part `braid`; all points after them are the braid as it was, unmoved. `braid_way.npy` is unchanged.
- Shine of the hair: only in `head/look6.mjs`, `vec3( .040, .042, .047 )` in place of `vec3( .050, .053, .060 )`, in every light. `eyeshader.mjs` is unchanged.
- Build and look, 35 s: `bash look/hair.sh <tag>`, then `look/big.py <tag>`. Nose from near, also as clay: `look/nose.sh <port> <tag>`. Sheet with before and now: `look/final.sh <port>`, then `headsheet2.py <out.jpg>` (it expects the old head as `head_old` with its pictures in `tex/old`).
- Triangles: hair 34,010 (surface 14,000, fine strands 10,230, braid 9,780), before 43,870. Skin with ears 39,684, eyes 4,896, lashes 4,440.
- Still different from the photo: her hair is combed more evenly, with fewer loose tufts and curls; the braid starts smaller; the right side is mirrored until the photo is there.

## For a second head (Arman)
- `skin.py`, `eye3.py`, `eyeskin.py`, `lash.py`, `eyepaint.py`, `earmodel.py`, `earpiece.py`, `sil.py`, `photocam.py` and `head/flow.py` go by the point numbers of the MakeHuman head, so they should work on his if it has the same points (not tried yet). Per person are: the photos with their cameras (`view_*.npz`), the traced lines (`trace3.py`, `lines.py`, `earmodel.py`), the hairline and the table in `nosework.py`.
- Paths (/tmp/w/h3, /tmp/w/views, pH2.png) are fixed in the scripts, so use a copy of the folder for him. The scripts in `look/` lie in /tmp/w/eye when they run.
- Four photos of the same face are needed: front, side, front-left and back, with even light. Fit their cameras first: a side view from the wrong angle looked like a wrong nose here.

