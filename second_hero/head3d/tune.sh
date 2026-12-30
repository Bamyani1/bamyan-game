# tune.sh <port> <rounds>: the tone of the skin round the eyes against the photo (eye_fix.npy); after every new paint. It is measured with the eyes in the shape of the photo (head_photo), then the chosen shape is painted
. /tmp/w/h3/env.sh; W=fit8; F='["f",0.0006,-0.0152,1.2775,1.6017,3200,3200,1.6025]'; mkdir -p $TEX/photo; export EYES_PKL=eyes_photo.pkl EYES_SHAPE=0
NAME=head_photo timeout 80 python3 head/head3.py plait $W /tmp/w/pageh/l 2>&1 | grep -E "Error|error"
for i in $(seq 1 $2); do python3 eyepaint.py $W $TEX/photo 2>&1 | q | grep -v painted; (cd /home/user/bamyan-game; SHOTS="[$F]" GREY=1 timeout 80 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $1 photo 2>&1 | tail -3); python3 eyetone.py $W o/photo_f.jpg; done
unset EYES_PKL EYES_SHAPE; python3 eyepaint.py $W $TEX 2>&1 | q
