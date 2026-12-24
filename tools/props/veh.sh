#!/bin/zsh
# veh.sh name [extra finish json] : build, finish, render one untextured-body vehicle
T=${0:a:h}; export PROPS_W=${PROPS_W:-${T:h:h}/work/props}; A=${T:h:h}/public/assets; n=$1
$T/bl.sh $T/v_$n.py | grep -vE "^  |Deprec"
node $T/finish.mjs $PROPS_W/build/$n.glb $A/vehicles/$n.glb "$2" | grep tri
[[ -f $PROPS_W/hdri_prev.hdr ]] && export HDRI=$PROPS_W/hdri_prev.hdr
$T/look.sh ${3:-35:12,-150:15,90:3,180:5} 900 560 2 $A/vehicles/$n.glb
