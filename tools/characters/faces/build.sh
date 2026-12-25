# Twelve more faces, from other people of the same library: build.sh [names]. Needs WORK, NODE_LIBS (as in cloth/clothes.sh); $WORK/faces/raw and tex are made by raw.py
set -e; F=$(cd "$(dirname "$0")" && pwd); C=$F/../cloth; K=$F/../friends; A=$F/../../../public/assets/characters; O=$WORK/faces/from; N=$WORK/faces/new; mkdir -p "$O" "$N"; export WORK NODE_LIBS
for f in ${*:-$(python3 -I -c 'import json,sys; print(*json.load(open(sys.argv[1])))' "$F/faces.json")}; do b=$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]]["base"])' "$F/faces.json" $f)
  [ -f "$O/$b.json" ] || node "$K/take.mjs" "$A/$b.glb" "$O/$b.json"
  python3 "$F/face.py" $f "$O" "$WORK/faces" "$N"; python3 -I "$C/paint.py" "$N/${f}_head_c.webp" "$N/${f}_p.webp" $f; mv "$N/${f}_p.webp" "$N/${f}_head_c.webp"; node "$K/give.mjs" "$A/$b.glb" "$N/$f.json" "$A/$f.glb"
  python3 -I - "$N/$f.json" <<'P'
import sys, json; from PIL import Image
for p in json.load(open(sys.argv[1]))['parts']:
    if p.get('c'): Image.open(p['c']).resize((256, 256), Image.BOX).save(p['c'].replace('_c.webp', '_cl.webp'), quality=80, method=6)
P
  node "$K/far.mjs" "$N/$f.json" "$N/${f}_far.json" 0.16; node "$K/give.mjs" "$A/${b}_lod1.glb" "$N/${f}_far.json" "$A/${f}_lod1.glb"
done
