#!/bin/bash
# Jan from his pieces into the game: builds, thins, bakes and packs him. About two minutes.
# Usage: tools/characters/jan/all.sh <work: body.npz, face3.npz, teeth.npz from teeth.py> <out> <pictures of cloth and skin> <pip folder: xatlas, embreex> <node_modules: gltf-transform, meshoptimizer>
set -eo pipefail; H=$(cd "$(dirname "$0")" && pwd); G=$H/../../../public/assets/characters
mkdir -p "$2"; python3 "$H/build.py" "$1" "$2"
python3 "$H/export.py" "$1" "$2" --tex "$3" --libs "$4" --hero "$G/hero.glb"
node "$H/glb.mjs" "$5" "$2/raw" "$G"
