# More faces, from other people of the same library: build.sh [names]; `to` in faces.json is a folder of its own beside the others. Needs WORK, NODE_LIBS (as in cloth/clothes.sh); $WORK/faces/raw and tex are made by raw.py
set -e; F=$(cd "$(dirname "$0")" && pwd); C=$F/../cloth; K=$F/../friends; A=$F/../../../public/assets/characters; O=$WORK/faces/from; N=$WORK/faces/new; mkdir -p "$O" "$N"; export WORK NODE_LIBS
get() { python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]].get(sys.argv[3], ""))' "$F/faces.json" $1 $2; }
for f in ${*:-$(python3 -I -c 'import json,sys; print(*[k for k, v in json.load(open(sys.argv[1])).items() if "base" in v])' "$F/faces.json")}; do b=$(get $f base); t=$A/$(get $f to); mkdir -p "$t"
  [ -f "$O/$b.json" ] || node "$K/take.mjs" "$A/$b.glb" "$O/$b.json"
  if [ -n "$(get $f strands)" ]; then python3 "$F/strands.py" "$O/$b.json" "$N"; node "$K/give.mjs" "$A/$b.glb" "$N/$f.json" "$t/$f.glb"; node "$K/far.mjs" "$N/${f}_farsrc.json" "$N/${f}_far.json" 0.16; node "$K/give.mjs" "$A/${b}_lod1.glb" "$N/${f}_far.json" "$t/${f}_lod1.glb"; continue; fi
  python3 "$F/face.py" $f "$O" "$WORK/faces" "$N"; python3 -I "$C/paint.py" "$N/${f}_head_c.webp" "$N/${f}_p.webp" $f; mv "$N/${f}_p.webp" "$N/${f}_head_c.webp"; [ -z "$(get $f hairs)" ] || python3 "$F/hairs.py" "$N/${f}_head_c.webp" $f; node "$K/give.mjs" "$A/$b.glb" "$N/$f.json" "$t/$f.glb"
  python3 -I - "$N/$f.json" <<'P'
import sys, json; from PIL import Image
for p in json.load(open(sys.argv[1]))['parts']:
    if p.get('c'): Image.open(p['c']).resize((256, 256), Image.BOX).save(p['c'].replace('_c.webp', '_cl.webp'), quality=80, method=6)
P
  node "$K/far.mjs" "$N/$f.json" "$N/${f}_far.json" 0.16; node "$K/give.mjs" "$A/${b}_lod1.glb" "$N/${f}_far.json" "$t/${f}_lod1.glb"
done
