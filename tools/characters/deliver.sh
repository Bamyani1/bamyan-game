#!/bin/bash
# Characters end to end, one after another, in a single queue slot: deliver.sh <name>...   (tex=0 skips textures)
R=$(cd "$(dirname "$0")/../.." && pwd); export W=${W:-$R/work/characters} OMP_NUM_THREADS=3 VECLIB_MAXIMUM_THREADS=3
T=$R/tools/characters; cd $W
for n in "$@"; do
  [ "$tex" = 0 ] || venv/bin/python -I $T/textures.py $W $n || { echo "FAILED textures $n"; continue; }
  rm -f out/glb/$n.glb
  NAMES=$n EXPORT=1 RENDER=${RENDER:-1} /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $T/chars.py 2>&1 | grep -E '@@|Error|line |hole'
  [ -f out/glb/$n.glb ] && bash $T/publish.sh $n
done
