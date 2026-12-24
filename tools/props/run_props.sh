#!/bin/zsh
# run_props.sh [built|src|fin] names... : build and finish props; run through tools/qa/heavy.mjs
T=${0:a:h}; export PROPS_W=${PROPS_W:-${T:h:h}/work/props}; O=${T:h:h}/public/assets/props; m=$1; shift; f=/^00\|Deprec\|use_nodes\|WARNING/d
[[ $m == built ]] && { $T/bl.sh $T/props_build.py $@ | sed "$f"; }
[[ $m == src ]] && { $T/bl.sh $T/props_src.py $@ | sed "$f"; }
cd $PROPS_W/build
for s in $@; do
 case $s in
  relic|relief) a='{"tex":{"*":{"col":"'$s'_col.png","nor":"'$s'_nor.png","arm":"'$s'_arm.png"}},"max":1024}';;
  camera|lantern|bicycle|charpai|samovar|sack*|door*) a='{"max":1024,"nmax":1024,"q":80}';;
  thermos) a='{"max":512,"nmax":512}';;
  *) if [[ $m == src ]]; then a='{"max":512,"nmax":512,"q":84}'; else a='{"max":1024,"nmax":512,"keepColor":1}'; fi;;
 esac
 g=$s; [[ $s == gate ]] && { for g in gate_blue gate_green; do node $T/finish.mjs $g.glb $O/$g.glb $a | grep tri; done; continue; }
 [[ $s == window ]] && { for g in window_frame window_frame_wood; do node $T/finish.mjs $g.glb $O/$g.glb $a | grep tri; done; continue; }
 [[ $s == crate_empty ]] && g=crate_wood; [[ $s == stall_goods ]] && g=market_stall_goods
 node $T/finish.mjs $g.glb $O/$g.glb $a | grep tri
done
