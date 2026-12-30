#!/bin/bash
# Laila from her pieces into the game: lays the braid, thins, bakes and packs her. About three minutes; with --again as the last word only hair and braid are new, 45 seconds.
# Usage: [BRAID=front] tools/characters/laila/all.sh <her folder> <out> <node_modules: gltf-transform as for ../jan/all.sh> [--again]
# Her folder: /mnt/project-files/characters/second_hero/source (body.npz, line.json, face, head.json, head.bin, tex, weights.json) and dress.pkl from ../clothes.
# dress.pkl comes from dress.py, its pictures in tex from dye.py. Python packages: bpy, scipy, opencv, xatlas, embreex.
set -eo pipefail; H=$(cd "$(dirname "$0")" && pwd); S=$1; mkdir -p "$2"
python3 "$H/sit.py" "$S/body.npz" "$S/dress.pkl" "$S/head" "$S/line.json" "$2/head_sat"
python3 "$H/into_game.py" "$S" "$S/face" "$S/head" "$2/head_sat" "$2" --tex "$S/tex" --rig "$S/weights.json" $4
node "$H/../jan/glb.mjs" "$3" "$2/raw" "$H/../../../public/assets/characters" laila 1.7 0.97
