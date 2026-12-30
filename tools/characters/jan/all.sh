#!/bin/bash
# Jan from his pieces into the game: builds, thins, bakes and packs him. About five minutes; with --only head export.py leaves his clothes as they are and takes one.
# Usage: tools/characters/jan/all.sh <work: body.npz, face3.npz, teeth.npz from teeth.py> <out> <pictures of cloth and skin, several folders with commas; the hairs are drawn into the first> <pip folder: xatlas, embreex> <node_modules: gltf-transform, meshoptimizer>
set -eo pipefail; H=$(cd "$(dirname "$0")" && pwd); G=$H/../../../public/assets/characters
mkdir -p "$2"; P=${3%%,*}; python3 "$H/hair.py" "$P"; (cd "$H" && python3 -c "import sys, bpy, beard, lash; beard.picture(sys.argv[1]); lash.picture(sys.argv[1] + '/lash.png')" "$(realpath "$P")")  # the single hairs
python3 "$H/build.py" "$1" "$2"
python3 "$H/export.py" "$1" "$2" --tex "$3" --libs "$4" --hero "$G/hero.glb"
node "$H/glb.mjs" "$5" "$2/raw" "$G"
