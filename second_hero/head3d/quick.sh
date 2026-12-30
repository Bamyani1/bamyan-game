# quick.sh <fit> <port>: only the front picture
export TEX=/tmp/w/pageh/l/tex; export PYTHONPATH=/tmp/w/janpy:/tmp/w/pip:/tmp/w/pip2; cd /tmp/w/h3
if [ -n "$PAINT" ]; then python3 painther.py $1 $1 2>&1 | grep -v -E "^(I|W|E)[0-9]{4}|INFO" | tail -4; fi
for n in col nor rough; do cp $1/face_$n.jpg /tmp/w/pageh/l/tex/; done; python3 head/head3.py plait $1 /tmp/w/pageh/l 2>&1 | grep -v -E "^(I|W|E)[0-9]{4}|INFO" | tail -2
cd /home/user/bamyan-game; SHOTS='[["f",0.0006,-0.0152,1.2775,1.6017,3200,3200,1.6025]]' GREY=1 ZOOM=2.863 timeout 100 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $2 plait 2>&1 | tail -4
