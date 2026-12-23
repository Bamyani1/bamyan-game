#!/bin/bash
export W=/private/tmp/claude-501/s/074594854802/scratchpad/characters; T=/Users/bamyani/Desktop/test/tools/characters
[ "$BUILD" = 1 ] && ONLY=ride /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $T/anims.py 2>&1 | grep -E 'Error|line |@@ ride'
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $T/export_anims.py 2>&1 | grep -E '@@|Error|line '
[ -f $W/out/glb/anims.glb ] && bash $T/publish.sh anims
