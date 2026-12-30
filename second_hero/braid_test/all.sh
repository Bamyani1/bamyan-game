# all moves in three browsers side by side: all.sh <out dir>
cd /home/user/bamyan-game; i=0; for m in stand,walk,wind run,turn,back sprint,stop,crouch,slow; do i=$((i+1)); (MOVES=$m timeout 110 node second_hero/braid_test/run.mjs $1 $((5450+i)) 2>&1 | grep -v "^rest" > $1.$i) & done; wait; cat $1.1 $1.2 $1.3
