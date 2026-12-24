#!/bin/zsh
# plants, rocks: build, finish; run through tools/qa/heavy.mjs
T=${0:a:h}; export PROPS_W=${PROPS_W:-${T:h:h}/work/props}; O=${T:h:h}/public/assets/nature; P=(shrub_1 shrub_2 shrub_3 grass_1 grass_2 wheat potato_plant)
$T/bl.sh $T/plants.py $P | grep -vE "^00|Deprec|use_nodes|WARNING"; $T/bl.sh $T/props_src.py rock_1 rock_2 rock_3 rock_4 rock_5 | grep -E "EXPORT|Error|FAILED|line"; cd $PROPS_W/build
for s in $P; do node $T/finish.mjs $s.glb $O/$s.glb '{"mask":["*"],"cutoff":0.4,"keepColor":1,"nmax":512,"max":1024}' | grep tri; done
for k in 1 2 3 4 5; do sat=0.6; [[ $k == 2 ]] && sat=0.32; node $T/finish.mjs rock_$k.glb $O/rock_$k.glb '{"max":1024,"mod":{"saturation":'$sat',"brightness":1.28}}' | grep tri; done
