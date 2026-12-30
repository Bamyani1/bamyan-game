import cv2, numpy as np, sys
a=cv2.imread('/tmp/w/v2/pH2.png')[50:774,150:874]; a=cv2.resize(a,(1000,1000),interpolation=cv2.INTER_CUBIC)
o=[a]+[cv2.resize(cv2.imread(f),(1000,1000),interpolation=cv2.INTER_AREA) for f in sys.argv[2:]]
cv2.imwrite(sys.argv[1],np.hstack([x[100:950] for x in o]))
