"""Laila's traced lines, put into lines.py of the tools in place of Arman's. Import this before fit and skin are used."""
import sys; sys.path[:0]=['/tmp/w/janpy']
import numpy as np, lines
from scipy.interpolate import PchipInterpolator
S=1.85; m=np.load('/tmp/w/h3/m_front.npy')    # f3: the approved portrait, S times as large; m: the finder's marks on it as it was
mm=lambda P,flip=1:(np.array(P,float)-(500,350))/20*[flip,-1]
L=dict(up=mm([(222,425),(250,385),(300,342),(350,300),(400,270),(450,256),(500,250),(560,258),(620,278),(680,308),(730,345),(765,378)]),
 low=mm([(222,425),(243,446),(290,442),(330,444),(400,464),(480,478),(540,474),(600,456),(660,430),(710,402),(765,378)]),
 fold=mm([(240,335),(275,290),(310,240),(350,205),(420,180),(500,172),(580,170),(650,178),(710,205),(760,250),(800,300)]))
R=dict(up=mm([(778,465),(750,415),(700,360),(650,322),(600,292),(540,268),(480,262),(420,268),(360,285),(300,312),(250,340),(205,375)],-1),
 low=mm([(778,465),(720,452),(650,458),(580,470),(500,485),(420,478),(350,455),(290,428),(240,402),(205,375)],-1),
 fold=mm([(735,300),(700,262),(650,225),(600,208),(540,200),(460,203),(380,208),(300,222),(240,248),(190,288),(165,320)],-1))
def mean(a,b,n=12):
    t=np.linspace(0,1,n); return (lines.along(a,t)+lines.along(b,t))/2
lines.UPPER,lines.LOWER,lines.FOLD=(mean(L[k],R[k]) for k in ('up','low','fold'))
def seen(k,cx,sg,up=.55,low=.20):
    from photolids import SEE
    f=lambda n,dy:np.array([((x-cx)/5.77*sg,-(y-839.7)/5.77+dy) for x,y in SEE[k][n]][::-1]); a=f('up',0); a[:,1]+=up*np.clip(np.minimum(np.arange(len(a)),np.arange(len(a))[::-1])/3,0,1); b=f('low',0); b[:,1]-=low; return dict(up=a,low=b,fold=f('fold',0))   # the skin is taken a little beside the dark line of the lashes
new_=dict(L=seen('L',1108.4,1),R=seen('R',774.4,-1)); lines.SEEN={'eyes':new_,'f3':new_}
mid=(m[61]+m[291])/2*S
lip=lambda *q:np.array([(mid[0]+(x-700)/3,mid[1]+(y-400)/3) for x,y in q])
lines.LIPS=dict(up=lip((310,398),(370,365),(440,325),(500,295),(550,270),(595,260),(640,275),(688,287),(735,272),(780,256),(830,270),(880,295),(940,330),(1000,365),(1075,398)),
 low=lip((310,398),(360,430),(420,475),(480,520),(540,553),(600,568),(690,575),(780,568),(850,550),(920,515),(980,475),(1030,435),(1075,398)),
 seam=lip((310,398),(400,393),(470,388),(530,380),(580,379),(640,388),(700,392),(760,380),(830,378),(890,386),(960,392),(1075,398)))
lines.OUTLINES=[]; lines.NOSE={}; lines.SIDE=[]
at=lambda *q:[(440+x/1.5,780+y/1.5) for x,y in q]
lines.OUTLINES=[('f3',at((248,430),(262,500),(275,560),(290,610),(310,652),(335,692),(357,724),(385,768),(415,800),(450,832),(500,870),(545,905),(590,936),(640,964),(700,981),(775,987),(840,978),(900,955),(960,920),(1010,880),(1060,835),(1100,795),(1135,755),(1165,715),(1190,665),(1215,600),(1235,530),(1250,470),(1262,430)),1.0,0.0)]
