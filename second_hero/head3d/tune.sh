# tune.sh <port> <rounds>: paint the skin round the eyes, draw the front, correct the tone against the photo; again and again (the shape stays)
. /tmp/w/h3/env.sh; W=fit8; F='["f",0.0006,-0.0152,1.2775,1.6017,3200,3200,1.6025]'
for i in $(seq 1 $2); do for n in col nor rough; do cp $W/face_$n.jpg $TEX/; done; python3 eyepaint.py $W $TEX 2>&1 | q | grep -v painted; (cd /home/user/bamyan-game; SHOTS="[$F]" GREY=1 timeout 80 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $1 plait 2>&1 | tail -3); python3 eyetone.py $W o/plait_f.jpg; done
for n in col nor rough; do cp $W/face_$n.jpg $TEX/; done; python3 eyepaint.py $W $TEX 2>&1 | q
