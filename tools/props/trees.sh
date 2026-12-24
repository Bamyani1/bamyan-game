#!/bin/zsh
# trees.sh species... : build + finish the trees into public/assets/nature
T=${0:a:h}; export PROPS_W=${PROPS_W:-${T:h:h}/work/props}; O=${T:h:h}/public/assets/nature; $T/bl.sh $T/trees.py $@ | grep -E "EXPORT|cover|Error|line"; cd $PROPS_W/build
for s in $@; do for l in 0 1 2; do node $T/finish.mjs ${s}_lod$l.glb $O/${s}_lod$l.glb '{"mask":["'$s'_leaf","'$s'_billboard"],"cutoff":0.4,"keepColor":1,"nmax":512,"max":1024}' | grep tri; done; done
