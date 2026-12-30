# earshots.sh <port> <out.jpg>: both ears from the side, turned and from the front; CLAY=1 without paint and hair
. /tmp/w/h3/env.sh; [ -n "$CLAY" ] && python3 -c "import cv2,numpy as np; cv2.imwrite('/tmp/w/pageh/l/tex/face_plait.jpg',np.full((512,512,3),150,np.uint8))"; [ -n "$CLAY" ] && export HIDE=2,3,4; cd /home/user/bamyan-game
SHOTS='[["e0",0,1.5708,1.36,1.565,1200,1200,1.565],["e1",0,-1.5708,1.36,1.565,1200,1200,1.565],["e2",0.03,0.8,1.36,1.565,1200,1200,1.565],["e3",-0.03,-0.8,1.36,1.565,1200,1200,1.565],["e4",0.055,0,1.36,1.565,1200,1200,1.565],["e5",-0.055,0,1.36,1.565,1200,1200,1.565]]' GREY=1 ZOOM=8 timeout 90 node /tmp/w/h3/head/look6.mjs /tmp/w/h3/o $1 plait | tail -3; rm -f /tmp/w/pageh/l/tex/face_plait.jpg
python3 - $2 <<'P'
import sys; from PIL import Image
W=Image.new('RGB',(2100,1400))
for i in range(6): W.paste(Image.open(f'/tmp/w/h3/o/plait_e{i}.jpg').resize((700,700),Image.LANCZOS),(i//2*700,i%2*700))
W.save(sys.argv[1],quality=92)
P
