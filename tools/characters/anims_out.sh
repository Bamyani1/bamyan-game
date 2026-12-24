#!/bin/bash
R=$(cd "$(dirname "$0")/../.." && pwd); export W=${W:-$R/work/characters}; T=$R/tools/characters
[ "$BUILD" = 1 ] && ONLY=ride /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $T/anims.py 2>&1 | grep -E 'Error|line |@@ ride'
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $T/export_anims.py 2>&1 | grep -E '@@|Error|line '
[ -f $W/out/glb/anims.glb ] && bash $T/publish.sh anims
