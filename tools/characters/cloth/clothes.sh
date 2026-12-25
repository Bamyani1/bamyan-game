# Folds for every man from one simulation, because all male bodies share one bind pose and one texture layout.
# WORK=<empty folder> NODE_LIBS=<folder with node_modules> BPY=<python with bpy 4.5> SRC=<folder with the files before the cloth> sh tools/characters/cloth/clothes.sh
# The two slow results (hero_shirt_sim.npz, hero_trouser_sim.npz) lie in the project folder under characters/cloth; put them into $WORK/sew to skip sim.py.
set -e; D=$(cd "$(dirname "$0")" && pwd); A=$D/../../../public/assets/characters; mkdir -p "$WORK/sew" "$WORK/ao" "$WORK/tex"; S=$WORK/sew; O=$WORK/ao; export WORK NODE_LIBS
py() { f=$1; shift; python3 -I "$D/$f.py" "$@"; }; bl() { f=$1; shift; "$BPY" -I "$D/$f.py" "$@"; }
node "$D/pose.mjs" hero "$S/hero.json"; node "$D/pose.mjs" man_b "$S/man_b.json"; py prep hero
[ -f "$S/hero_trouser_sim.npz" ] || bl sim hero trouser 1 40 0.03; [ -f "$S/hero_shirt_sim.npz" ] || bl sim hero shirt 1 40 0.03 "$S/hero_trouser_sim.npz"
node "$D/open.mjs" "$SRC/hero.glb" "$O/hero"; node "$D/open.mjs" "$SRC/hero.glb" "$WORK/tex/hero"; T=$WORK/tex/hero
hero() { py put hero 2048 "${T}_body_n.webp" 14; }
hero; bl shade hero 1024 24 all; bl shade hero 1024 24 head; py col hero all "${T}_body_c.webp" 2048 "$S/hero_c.webp"
bl vest_shade hero hero_vest 512; bl vest_shade man_b man_b_vest 512; py vest hero hero_vest 1024 "${T}_vest_c.webp" "${T}_vest_n.webp"
node "$D/points.mjs" "$SRC/hero.glb" "$S/hero_new.json" "$A/hero.glb"; node "$D/tex.mjs" "$A/hero.glb" body_c="$S/hero_c.webp" body_n="$S/hero_body_n.png" vest_c="$S/hero_vest_c.webp" vest_n="$S/hero_vest_n.webp"
man() { n=$1; f=$2; node "$D/open.mjs" "$f" "$O/$n"; py share "$n" "$3"; py col hero head "$O/${n}_body_c.webp" 1024 "$S/${n}_c.webp"; node "$D/points.mjs" "$f" "$S/${n}_new.json" "$A/$n.glb"; node "$D/tex.mjs" "$A/$n.glb" body_c="$S/${n}_c.webp" body_n="$S/${n}_n.webp"; }
for n in c_plain c_coat c_chapan; do node "$D/shoes.mjs" "$SRC/$n.glb" "$SRC/man_a.glb" "$WORK/$n.glb" 0.31,0.905; man $n "$WORK/$n.glb" 1; done
for n in man_a man_b man_c elder_man looter_a; do man $n "$SRC/$n.glb" 1; done; man boy "$SRC/boy.glb" 0.8
for n in man_b man_c elder_man boy looter_a; do py vest man_b man_b_vest 512 "$O/${n}_vest_c.webp" "$O/man_b_vest_n.webp" "$S/${n}_vest_c.webp"; node "$D/tex.mjs" "$A/$n.glb" vest_c="$S/${n}_vest_c.webp" vest_n="$S/man_b_vest_n.webp"; done
for n in hero c_plain c_coat c_chapan man_a man_b man_c elder_man looter_a boy; do node "$D/open.mjs" "$A/$n.glb" "$WORK/$n"; for x in c n; do py calm "$WORK/${n}_body_$x.webp" "$WORK/${n}_$x.webp" 88; done; node "$D/tex.mjs" "$A/$n.glb" body_c="$WORK/${n}_c.webp" body_n="$WORK/${n}_n.webp"; done
for n in coat chapan; do node "$D/smooth.mjs" "$A/c_$n.glb" c_${n}_coat; done
