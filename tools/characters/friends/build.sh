# Roya and Ali from the bodies and heads of the game: build.sh [w_roya c_dress3 h_ali c_coat2]. Needs WORK (dumps of the parts they start from, made here once), NODE_LIBS (as in clothes.sh), BPY
set -e; F=$(cd "$(dirname "$0")" && pwd); C=$F/../cloth; A=$F/../../../public/assets/characters; O=$WORK/from; N=$WORK/new; mkdir -p "$O" "$N"; export WORK NODE_LIBS
for f in w_young h_curly c_plain c_coat c_dress2 h_goatee; do [ -f "$O/$f.json" ] || node "$F/take.mjs" "$A/$f.glb" "$O/$f.json"; done
far() { python3 -I - "$N/$2.json" <<'P'
import sys, json; from PIL import Image
for p in json.load(open(sys.argv[1]))['parts']:
    if p.get('c'): Image.open(p['c']).resize((256, 256), Image.BOX).save(p['c'].replace('_c.webp', '_cl.webp'), quality=80, method=6)
P
  node "$F/far.mjs" "$N/$2.json" "$N/$2_far.json" "$4"; node "$F/give.mjs" "$A/${3}_lod1.glb" "$N/$2_far.json" "$A/$1_lod1.glb"; }
paint() { python3 -I "$C/paint.py" "$N/$1_head_c.webp" "$N/$1_p.webp" "$2"; mv "$N/$1_p.webp" "$N/$1_head_c.webp"
  python3 -I -c 'import sys, json, numpy as np; from PIL import Image; json.dump(np.median(np.asarray(Image.open(sys.argv[1]).convert("RGB"))[300:380, 380:440].reshape(-1, 3), 0).tolist(), open(sys.argv[2], "w"))' "$N/$1_head_c.webp" "$N/$1_skin.json"; }  # the hands follow this colour
for f in ${*:-c_dress3 w_roya h_ali c_coat2}; do case $f in
  c_dress3) [ -f "$O/d3f.json" ] || { echo "first the cloth: BPY fold.py, see its head"; exit 1; }; python3 -I "$F/roya.py" "$O/d3f.json" "$O" "$N"; node "$F/give.mjs" "$A/c_dress2.glb" "$N/roya.json" "$A/$f.glb"; far $f roya c_dress2 0.16;;
  w_roya) python3 -I "$F/face.py" roya "$O/w_young.json" "$O" "$N" "$N/roya.json"; paint roya $f; node "$F/give.mjs" "$A/w_young.glb" "$N/roya_head.json" "$A/$f.glb"; far $f roya_head w_young 0.11;;
  h_ali) python3 -I "$F/face.py" ali "$O/h_curly.json" "$O" "$N"; paint ali $f; node "$F/give.mjs" "$A/h_curly.glb" "$N/ali_head.json" "$A/$f.glb"; node "$C/../hair.mjs" "$NODE_LIBS" "$A/$f.glb" $f; far $f ali_head h_curly 0.11;;
  c_coat2) python3 -I "$F/ali.py" "$O" "$N" "$N/ali_skin.json"; node "$F/give.mjs" "$A/c_plain.glb" "$N/ali.json" "$A/$f.glb"; far $f ali c_plain 0.16;;
esac; done
