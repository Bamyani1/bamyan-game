#!/bin/zsh
# look.sh views W H cols file... : unpack delivered GLBs, render, contact sheet at render/s.jpg
T=${0:a:h}; v=$1;w=$2;h=$3;c=$4;shift 4; mkdir -p $PROPS_W/verify; rm -f $PROPS_W/verify/*; node $T/unpack.mjs $PROPS_W/verify "$@"
V=${V:-0} $T/bl.sh $T/preview.py $PROPS_W/render $w $h $v $PROPS_W/verify/*.glb | grep -E "^(##|FAIL|   )|Error"
fs=(); for f in $PROPS_W/verify/*.glb; do for i in {0..$((${#${(s:,:)v}}-1))}; do fs+=($PROPS_W/render/${f:t:r}_$i.png); done; done
$PROPS_W/venv/bin/python $T/sheet.py $PROPS_W/render/s.jpg $c $w $fs
