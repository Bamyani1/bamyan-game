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
node "$D/points.mjs" "$SRC/hero.glb" "$S/hero_new.json" "$A/hero.glb"; python3 -I "$D/hands.py" "$S/hero_c.webp" "$S/hero_c.webp"; node "$D/tex.mjs" "$A/hero.glb" body_c="$S/hero_c.webp" body_n="$S/hero_body_n.png" vest_c="$S/hero_vest_c.webp" vest_n="$S/hero_vest_n.webp"
man() { n=$1; f=$2; node "$D/open.mjs" "$f" "$O/$n"; py share "$n" "$3"; py col hero head "$O/${n}_body_c.webp" 1024 "$S/${n}_c.webp"; node "$D/points.mjs" "$f" "$S/${n}_new.json" "$A/$n.glb"; node "$D/tex.mjs" "$A/$n.glb" body_c="$S/${n}_c.webp" body_n="$S/${n}_n.webp"; }
for n in c_plain c_coat c_chapan; do node "$D/shoes.mjs" "$SRC/$n.glb" "$SRC/man_a.glb" "$WORK/$n.glb" 0.31,0.905; man $n "$WORK/$n.glb" 1; done
for n in man_a man_b man_c elder_man looter_a; do man $n "$SRC/$n.glb" 1; done; man boy "$SRC/boy.glb" 0.8
for n in man_b man_c elder_man boy looter_a; do py vest man_b man_b_vest 512 "$O/${n}_vest_c.webp" "$O/man_b_vest_n.webp" "$S/${n}_vest_c.webp"; node "$D/tex.mjs" "$A/$n.glb" vest_c="$S/${n}_vest_c.webp" vest_n="$S/man_b_vest_n.webp"; done
for n in hero c_plain c_coat c_chapan man_a man_b man_c elder_man looter_a boy; do node "$D/open.mjs" "$A/$n.glb" "$WORK/$n"; for x in c n; do py calm "$WORK/${n}_body_$x.webp" "$WORK/${n}_$x.webp" 88; done; node "$D/tex.mjs" "$A/$n.glb" body_c="$WORK/${n}_c.webp" body_n="$WORK/${n}_n.webp"; done
for n in coat chapan; do node "$D/smooth.mjs" "$A/c_$n.glb" c_${n}_coat; done
# The backs of the waistcoats: seams, yoke, strap and buckle; and the fold of Jan's scarf that stuck out at the nape
for n in hero man_b man_c elder_man looter_a boy; do node "$D/open.mjs" "$A/$n.glb" "$WORK/v_$n"; V=$WORK/v_$n; py back "$V.json" ${n}_vest "${V}_vest_c.webp" "${V}_vest_n.webp" "$V.c.webp" "$V.n.webp" $([ $n = hero ] || echo 512); node "$D/tex.mjs" "$A/$n.glb" vest_c="$V.c.webp" vest_n="$V.n.webp"; done
node "$D/relax.mjs" "$A/hero.glb" _cowl -0.057 0.652 -0.144 0.045
# The armholes lie on the shoulder. A new run comes out up to 2 cm different from the files in the game and can leave thin slits on Jan: look at him afterwards
for n in hero man_b man_c elder_man looter_a boy; do node "$D/pose.mjs" $n "$S/$n.pose.json"; py armhole "$S/$n.pose.json" $n "$S/$n.arm.json"; node "$D/skin.mjs" "$A/$n.glb" "$S/$n.arm.json" _vest; done
# Jan's head: an even skin, the painted cap of hair lower, softer shade; then his hair is grown again
node "$D/open.mjs" "$A/hero.glb" "$O/hero"; python3 -I "$D/seam.py" "$O/hero.json" _body "$O/hero_body_c.webp" "$O/hero_b.webp" 1920,1200,1992,1335 1505,1200,1540,1262 50,1150,135,1310 505,1150,550,1310; node "$D/tex.mjs" "$A/hero.glb" body_c="$O/hero_b.webp"
node "$D/open.mjs" "$A/hero.glb" "$O/hero"; py tone "$O/hero_head_c.webp" "$O/hero_c.webp" 0.6 strip; python3 -I "$D/paint.py" "$O/hero_c.webp" "$O/hero_c.webp"; py scalp "$O/hero.json" "$O/hero_head_c.webp" "$O/hero_scalp.json"; bl heads hero 1024 32; py gloss hero 1024
node "$D/points.mjs" "$A/hero.glb" "$O/hero_scalp.json" "$A/hero.glb" _head; node "$D/tex.mjs" "$A/hero.glb" head_c="$O/hero_c.webp" head_orm="$O/hero_orm.webp"; echo "now run hair.mjs for the hero"
for n in hero c_plain man_a man_b man_c elder_man looter_a boy; do node "$D/sleeves.mjs" "$A/$n.glb"; done; for n in c_coat c_chapan; do node "$D/sleeves.mjs" "$A/$n.glb" 0.85; done
# The light bodies (drawn far away, and the shadow nearby) get the same folds and colours
for n in c_plain c_coat c_chapan man_a man_b man_c elder_man looter_a boy; do B=$SRC/$n.glb; case $n in c_*) B=$WORK/$n.glb;; esac; node "$D/open.mjs" "$B" "$WORK/f_a"; node "$D/open.mjs" "$A/$n.glb" "$WORK/f_b"; node "$D/open.mjs" "$SRC/${n}_lod1.glb" "$WORK/f_l"; cp "$SRC/${n}_lod1.glb" "$A/${n}_lod1.glb"
  for p in _body _coat; do case $n$p in c_coat_coat|c_chapan_coat|*_body) py far "$WORK/f_a.json" "$WORK/f_b.json" "$WORK/f_l.json" $p "$WORK/f_n.json"; node "$D/points.mjs" "$A/${n}_lod1.glb" "$WORK/f_n.json" "$A/${n}_lod1.glb" $p;; esac; done
  python3 -I -c 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").resize((512, 512), Image.BOX).save(sys.argv[2], quality=82, method=6)' "$WORK/f_b_body_c.webp" "$WORK/f_c.webp"; node "$D/tex.mjs" "$A/${n}_lod1.glb" body_cl="$WORK/f_c.webp"; done
