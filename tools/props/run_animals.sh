#!/bin/zsh
# run_animals.sh names... : build and finish the rigged animals; run through tools/qa/heavy.mjs
T=${0:a:h}; export PROPS_W=${PROPS_W:-${T:h:h}/work/props}; O=${T:h:h}/public/assets/animals
$T/bl.sh $T/quad.py build $@ | grep -vE "Deprec|use_nodes|WARNING|^00"; cd $PROPS_W/build
for s in $@; do a='{"max":1024,"nmax":1024,"resample":1}'
 [[ $s == donkey ]] && a='{"max":1024,"nmax":512,"resample":1,"tex":{"Horse_Skin":{"col":"donkey_col.png","white":1}},"mask":["Tail"],"cutoff":0.35,"mod":{"saturation":0.25,"brightness":0.5},"modOnly":["Tail"]}'
 node $T/finish.mjs $s.glb $O/$s.glb $a | grep tri; done
