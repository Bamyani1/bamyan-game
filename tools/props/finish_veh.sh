#!/bin/zsh
# finishing args of every vehicle
T=${0:a:h}; export PROPS_W=${PROPS_W:-${T:h:h}/work/props}; A=${T:h:h}/public/assets/vehicles; cd $PROPS_W/build
J(){ echo '{"tex":{"tyre":{"col":"tyre_col.png","nor":"tyre_nor.png","arm":"tyre_arm.png","white":1},"*":{"col":"'$1'_col.png","arm":"'$1'_arm.png"}},"skip":["glass","rim","void"]}'; }
node $T/finish.mjs van.glb $A/van.glb "$(J van)"
node $T/finish.mjs corolla.glb $A/corolla.glb "$(J corolla)"
node $T/finish.mjs hilux.glb $A/hilux.glb '{"tex":{"*":{"col":"hilux_col.png","arm":"hilux_arm.png"}},"skip":["glass","headlight","lampglass","taillight","tailglass","grille","under","under2","rims","tiers","steer"]}'
node $T/finish.mjs truck.glb $A/truck.glb '{"tex":{"glass":{"color":[0.16,0.18,0.18,1],"rough":0.22},"paint":{"col":"truck_hull_neutral.png"},"bed_paint":{"col":"truck_bed_neutral.png"},"tarp":{"col":"truck_tarp.png"},"ornament":{"col":"ornament.png"}}}'
node $T/finish.mjs motorbike.glb $A/motorbike.glb '{"tex":{"moto":{"col":"moto_neutral.png"},"paint":{"col":"moto_neutral.png"}}}'
node $T/finish.mjs zarang.glb $A/zarang.glb '{"tex":{"tuk_body":{"col":"tuk_neutral.png"},"paint":{"col":"tuk_neutral.png"},"LighTex_And_number":{"col":"tuk_lights.png"}}}'
